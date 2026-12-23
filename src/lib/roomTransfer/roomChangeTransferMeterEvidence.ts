/**
 * Cross-room bed transfer — old-room meter evidence (reading + photo).
 * Same-room bed changes do not use this path.
 */
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { db } from '@/src/db/client';
import {
  auditLog,
  bedReservations,
  beds,
  floors,
  roomChangeRequests,
  roomTransferMeterReadings,
  rooms,
} from '@/src/db/schema';
import { firstOfMonth } from '@/src/services/billing';
import { toIstParts } from '@/src/lib/dates/ist';
import { resolveRoomPreviousMeterReading } from '@/src/services/roomMeterReadingSsot';
import {
  adminMeterLogImageUrl,
  isAllowedMeterPhotoRef,
  isCrossRoomBedTransfer,
  validateTransferMeterSubmission,
  validateTransferReadingAgainstBaseline,
} from '@/src/lib/roomTransfer/roomChangeTransferMeterEvidencePure';
import {
  roomChangeTransferMeterSchemaReady,
  roomTransferMeterReadingsReady,
} from '@/src/lib/roomTransfer/roomChangeTransferMeterSchema';

export {
  adminMeterLogImageUrl,
  isCrossRoomBedTransfer,
  validateTransferMeterSubmission,
  validateTransferReadingAgainstBaseline,
} from '@/src/lib/roomTransfer/roomChangeTransferMeterEvidencePure';

export type BedRoomContext = {
  bedId: string;
  roomId: string;
  roomNumber: string;
  bedCode: string;
};

export async function loadBedRoomContext(bedId: string): Promise<BedRoomContext | null> {
  const [row] = await db
    .select({
      bedId: beds.id,
      roomId: rooms.id,
      roomNumber: rooms.roomNumber,
      bedCode: beds.bedCode,
    })
    .from(beds)
    .innerJoin(rooms, eq(beds.roomId, rooms.id))
    .where(eq(beds.id, bedId))
    .limit(1);
  return row ?? null;
}

export async function crossRoomTransferRequired(
  fromBedId: string,
  toBedId: string,
): Promise<boolean> {
  const [from, to] = await Promise.all([
    loadBedRoomContext(fromBedId),
    loadBedRoomContext(toBedId),
  ]);
  if (!from || !to) return false;
  return isCrossRoomBedTransfer(from.roomId, to.roomId);
}

export type RoomChangeTransferMeterGateResult =
  | { ok: true; required: false }
  | { ok: true; required: true; satisfied: boolean; transferMeterLogId: string | null }
  | { ok: false; message: string };

export async function assessRoomChangeTransferMeterGate(input: {
  fromBedId: string;
  toBedId: string;
  transferMeterLogId?: string | null;
  skipTransferMeterEvidence?: boolean;
}): Promise<RoomChangeTransferMeterGateResult> {
  if (input.skipTransferMeterEvidence) {
    return { ok: true, required: false };
  }
  const required = await crossRoomTransferRequired(input.fromBedId, input.toBedId);
  if (!required) {
    return { ok: true, required: false };
  }
  const schemaReady = await roomChangeTransferMeterSchemaReady();
  if (!schemaReady) {
    return {
      ok: false,
      message: 'Room-change meter evidence is not available yet — try again shortly.',
    };
  }
  const logId = input.transferMeterLogId ?? null;
  return { ok: true, required: true, satisfied: Boolean(logId), transferMeterLogId: logId };
}

export async function assertTransferMeterEvidenceForBedMove(input: {
  fromBedId: string;
  toBedId: string;
  transferMeterLogId?: string | null;
  skipTransferMeterEvidence?: boolean;
}): Promise<{ ok: true } | { ok: false; message: string }> {
  const gate = await assessRoomChangeTransferMeterGate(input);
  if (!gate.ok) return gate;
  if (!gate.required) return { ok: true };
  if (gate.satisfied) return { ok: true };
  return {
    ok: false,
    message:
      'Meter reading required before changing rooms. Upload your current room meter photo and reading.',
  };
}

/** True once staff have recorded the closing reading that the request points at. */
export async function isTransferClosingReadingVerified(
  requestId: string,
  transferMeterLogId: string | null | undefined,
): Promise<boolean> {
  if (!transferMeterLogId || !(await roomTransferMeterReadingsReady())) return false;
  const [row] = await db
    .select({ id: roomTransferMeterReadings.id })
    .from(roomTransferMeterReadings)
    .where(
      and(
        eq(roomTransferMeterReadings.roomChangeRequestId, requestId),
        eq(roomTransferMeterReadings.meterLogId, transferMeterLogId),
        eq(roomTransferMeterReadings.source, 'staff'),
        eq(roomTransferMeterReadings.readingKind, 'old_room_closing'),
      ),
    )
    .limit(1);
  return Boolean(row);
}

/**
 * Resident submission — kept for staff to check. It does not move the resident
 * and does not feed billing until staff record the closing reading.
 */
export async function submitRoomChangeTransferMeterEvidence(input: {
  requestId: string;
  customerId: string;
  readingUnits: number;
  meterImageUrl: string;
}): Promise<
  | { ok: true; readingId: string; idempotent: boolean }
  | { ok: false; message: string }
> {
  if (!(await roomTransferMeterReadingsReady())) {
    return { ok: false, message: 'Room-change meter evidence is not available yet.' };
  }

  const validation = validateTransferMeterSubmission({
    isCrossRoom: true,
    readingUnits: input.readingUnits,
    meterImageUrl: input.meterImageUrl,
  });
  if (!validation.ok) return validation;
  if (!isAllowedMeterPhotoRef(input.meterImageUrl)) {
    return { ok: false, message: 'Upload the meter photo again.' };
  }
  if (input.readingUnits >= 100_000_000) {
    return { ok: false, message: 'Meter reading is not a valid number.' };
  }

  const [request] = await db
    .select()
    .from(roomChangeRequests)
    .where(eq(roomChangeRequests.id, input.requestId))
    .limit(1);
  if (!request || request.customerId !== input.customerId) {
    return { ok: false, message: 'Room change request not found.' };
  }
  if (request.workflowState === 'COMPLETED' || request.status === 'completed') {
    return { ok: false, message: 'This room change is already complete.' };
  }
  if (['CANCELLED', 'EXPIRED', 'FAILED'].includes(request.workflowState)) {
    return { ok: false, message: 'This room change is no longer active.' };
  }
  if (await isTransferClosingReadingVerified(request.id, request.transferMeterLogId)) {
    return { ok: false, message: 'Staff have already verified the reading for this move.' };
  }

  const crossRoom = await crossRoomTransferRequired(request.fromBedId, request.toBedId);
  if (!crossRoom) {
    return { ok: false, message: 'Meter evidence is not required for a same-room bed change.' };
  }

  const [activeStay] = await db
    .select({ bedId: bedReservations.bedId })
    .from(bedReservations)
    .where(
      and(
        eq(bedReservations.bookingId, request.bookingId),
        eq(bedReservations.kind, 'primary'),
        eq(bedReservations.status, 'active'),
      ),
    )
    .limit(1);
  if (!activeStay || activeStay.bedId !== request.fromBedId) {
    return {
      ok: false,
      message: 'You can only submit a meter reading for your current room assignment.',
    };
  }

  const fromCtx = await loadBedRoomContext(request.fromBedId);
  if (!fromCtx) return { ok: false, message: 'Current room not found.' };

  const today = toIstParts(new Date()).dateYmd;
  const baseline = await resolveRoomPreviousMeterReading(fromCtx.roomId, {
    beforeBillingMonth: firstOfMonth(today),
  });
  const baselineCheck = validateTransferReadingAgainstBaseline({
    readingUnits: input.readingUnits,
    baselineUnits: baseline.previousReadingUnits,
  });
  if (!baselineCheck.ok) return baselineCheck;

  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT id FROM room_change_requests WHERE id = ${request.id}::uuid FOR UPDATE`);
    const [latest] = await tx
      .select()
      .from(roomTransferMeterReadings)
      .where(
        and(
          eq(roomTransferMeterReadings.roomChangeRequestId, request.id),
          eq(roomTransferMeterReadings.source, 'resident'),
        ),
      )
      .orderBy(desc(roomTransferMeterReadings.createdAt))
      .limit(1);
    if (
      latest &&
      Number(latest.units) === input.readingUnits &&
      latest.photoUrl === input.meterImageUrl.trim()
    ) {
      return { ok: true as const, readingId: latest.id, idempotent: true };
    }

    // A correction adds a new row; earlier submissions stay on record.
    const [reading] = await tx
      .insert(roomTransferMeterReadings)
      .values({
        roomChangeRequestId: request.id,
        roomId: fromCtx.roomId,
        readingKind: 'old_room_closing',
        source: 'resident',
        units: input.readingUnits.toString(),
        photoUrl: input.meterImageUrl.trim(),
        readingDate: today,
        recordedById: input.customerId,
      })
      .returning({ id: roomTransferMeterReadings.id });

    await tx.insert(auditLog).values({
      actorType: 'customer',
      actorId: input.customerId,
      entity: 'room_change_request',
      entityId: request.id,
      action: 'transfer_meter_evidence_submitted',
      diff: {
        readingId: reading.id,
        roomId: fromCtx.roomId,
        fromBedId: request.fromBedId,
        toBedId: request.toBedId,
        readingUnits: input.readingUnits,
        readingDate: today,
      },
    });

    return { ok: true as const, readingId: reading.id, idempotent: false };
  });
}

export type RoomTransferMeterEvidencePreview = {
  roomChangeRequestId: string;
  customerId: string;
  customerName: string;
  fromRoomLabel: string;
  fromBedCode: string;
  transferDate: string;
  occupancyStart: string | null;
  occupancyEnd: string;
  previousFinalizedReadingUnits: number | null;
  transferReadingUnits: number;
  meterLogId: string;
  meterPhotoViewUrl: string | null;
};

export async function loadRoomTransferMeterEvidenceForRoomMonth(input: {
  roomId: string;
  billingMonth: string;
}): Promise<RoomTransferMeterEvidencePreview[]> {
  const schemaReady = await roomChangeTransferMeterSchemaReady();
  if (!schemaReady) return [];

  const monthStart = firstOfMonth(input.billingMonth);
  const evidenceRows = await db.execute<{
    request_id: string;
    customer_id: string;
    customer_name: string;
    transfer_date: string;
    meter_log_id: string;
    transfer_units: string;
    from_bed_code: string;
    from_room_number: string;
    booking_id: string;
  }>(sql`
    SELECT rcr.id AS request_id,
           rcr.customer_id,
           c.full_name AS customer_name,
           coalesce(rcr.expected_transfer_date, rcr.requested_shift_date) AS transfer_date,
           rcr.transfer_meter_log_id AS meter_log_id,
           ml.units AS transfer_units,
           fb.bed_code AS from_bed_code,
           fr.room_number AS from_room_number,
           rcr.booking_id
    FROM room_change_requests rcr
    INNER JOIN customers c ON c.id = rcr.customer_id
    INNER JOIN meter_logs ml ON ml.id = rcr.transfer_meter_log_id
    INNER JOIN beds fb ON fb.id = rcr.from_bed_id
    INNER JOIN rooms fr ON fr.id = fb.room_id
    WHERE rcr.status = 'completed'
      AND fr.id = ${input.roomId}::uuid
      AND rcr.transfer_meter_log_id IS NOT NULL
      AND date_trunc('month', coalesce(rcr.expected_transfer_date, rcr.requested_shift_date)::date)::date
          = ${monthStart}::date
  `);

  const previews: RoomTransferMeterEvidencePreview[] = [];
  for (const row of evidenceRows) {
    const baseline = await resolveRoomPreviousMeterReading(input.roomId, {
      beforeBillingMonth: firstOfMonth(row.transfer_date),
    });

    const [stay] = await db
      .select({
        startDate: sql<string>`lower(${bedReservations.stayRange})::text`,
      })
      .from(bedReservations)
      .innerJoin(beds, eq(beds.id, bedReservations.bedId))
      .where(
        and(
          eq(bedReservations.bookingId, row.booking_id),
          eq(beds.roomId, input.roomId),
          eq(bedReservations.kind, 'primary'),
          inArray(bedReservations.status, ['active', 'completed']),
        ),
      )
      .orderBy(asc(sql`lower(${bedReservations.stayRange})`))
      .limit(1);

    previews.push({
      roomChangeRequestId: row.request_id,
      customerId: row.customer_id,
      customerName: row.customer_name ?? 'Resident',
      fromRoomLabel: `Room ${row.from_room_number}`,
      fromBedCode: row.from_bed_code,
      transferDate: row.transfer_date,
      occupancyStart: stay?.startDate ?? null,
      occupancyEnd: row.transfer_date,
      previousFinalizedReadingUnits: baseline.previousReadingUnits,
      transferReadingUnits: Number(row.transfer_units),
      meterLogId: row.meter_log_id,
      meterPhotoViewUrl: adminMeterLogImageUrl(row.meter_log_id),
    });
  }

  return previews;
}
