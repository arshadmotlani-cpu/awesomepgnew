/**
 * Staff side of cross-room transfers: record and verify the old-room closing and
 * new-room opening readings on the day of the move, then complete the move.
 * Occupancy and billing dates are unchanged — they still follow the scheduled date.
 */
import { and, asc, desc, eq, inArray, notInArray, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { db } from '@/src/db/client';
import {
  auditLog,
  bedReservations,
  beds,
  customers,
  floors,
  meterLogs,
  pgs,
  roomChangeRequests,
  roomTransferMeterReadings,
  rooms,
} from '@/src/db/schema';
import { toIstParts } from '@/src/lib/dates/ist';
import { adminCanAccessPg, adminHasPermission } from '@/src/lib/auth/roles';
import type { AdminSession } from '@/src/lib/auth/session';
import {
  buildRoomTransferMeterLogNote,
  isAllowedMeterPhotoRef,
  isCrossRoomBedTransfer,
  validateStaffTransferReadings,
} from '@/src/lib/roomTransfer/roomChangeTransferMeterEvidencePure';
import { isTransferClosingReadingVerified } from '@/src/lib/roomTransfer/roomChangeTransferMeterEvidence';
import { roomTransferMeterReadingsReady } from '@/src/lib/roomTransfer/roomChangeTransferMeterSchema';
import { firstOfMonth } from '@/src/services/billing';
import { resolveRoomPreviousMeterReading } from '@/src/services/roomMeterReadingSsot';
import { roomTransferNeedsIntervention } from '@/src/lib/roomTransfer/roomTransferIntervention';
import {
  cancelRoomChangeRequest,
  tryCompleteRoomChangeRequest,
} from '@/src/services/roomTransferLifecycle';

const CLOSED_STATES = ['COMPLETED', 'CANCELLED', 'EXPIRED', 'FAILED'] as const;

/** Moving people between beds is an occupancy action. */
export function canVerifyRoomTransfers(session: AdminSession): boolean {
  return adminHasPermission(session.role, 'bookings:write');
}

/** Both properties must be in scope: staff record a reading in each. */
function canAccessBothPgs(session: AdminSession, fromPgId: string, toPgId: string): boolean {
  const scope = { role: session.role, pgScope: session.pgScope };
  return adminCanAccessPg(scope, fromPgId) && adminCanAccessPg(scope, toPgId);
}

const fromBed = alias(beds, 'from_bed');
const toBed = alias(beds, 'to_bed');
const fromRoom = alias(rooms, 'from_room');
const toRoom = alias(rooms, 'to_room');
const fromFloor = alias(floors, 'from_floor');
const toFloor = alias(floors, 'to_floor');

function selectTransfers(requestId?: string) {
  return db
    .select({
      id: roomChangeRequests.id,
      bookingId: roomChangeRequests.bookingId,
      fromBedId: roomChangeRequests.fromBedId,
      expectedTransferDate: roomChangeRequests.expectedTransferDate,
      requestedShiftDate: roomChangeRequests.requestedShiftDate,
      transferMeterLogId: roomChangeRequests.transferMeterLogId,
      workflowState: roomChangeRequests.workflowState,
      expiresAt: roomChangeRequests.expiresAt,
      customerName: customers.fullName,
      pgName: pgs.name,
      fromPgId: fromFloor.pgId,
      toPgId: toFloor.pgId,
      fromRoomId: fromRoom.id,
      toRoomId: toRoom.id,
      fromRoomNumber: fromRoom.roomNumber,
      toRoomNumber: toRoom.roomNumber,
    })
    .from(roomChangeRequests)
    .innerJoin(customers, eq(customers.id, roomChangeRequests.customerId))
    .innerJoin(fromBed, eq(fromBed.id, roomChangeRequests.fromBedId))
    .innerJoin(toBed, eq(toBed.id, roomChangeRequests.toBedId))
    .innerJoin(fromRoom, eq(fromRoom.id, fromBed.roomId))
    .innerJoin(toRoom, eq(toRoom.id, toBed.roomId))
    .innerJoin(fromFloor, eq(fromFloor.id, fromRoom.floorId))
    .innerJoin(toFloor, eq(toFloor.id, toRoom.floorId))
    .innerJoin(pgs, eq(pgs.id, fromFloor.pgId))
    .where(
      and(
        notInArray(roomChangeRequests.workflowState, [...CLOSED_STATES]),
        requestId ? eq(roomChangeRequests.id, requestId) : undefined,
      ),
    )
    .orderBy(asc(roomChangeRequests.expectedTransferDate))
    .limit(200);
}

export type PendingRoomTransfer = {
  requestId: string;
  customerName: string;
  pgName: string;
  fromRoomNumber: string;
  toRoomNumber: string;
  scheduledTransferDate: string;
  dueNow: boolean;
  verified: boolean;
  needsIntervention: boolean;
  closingBaselineUnits: number;
  openingBaselineUnits: number;
  residentReading: { units: number; submittedAt: Date; photoHref: string | null } | null;
};

export async function listPendingRoomTransfers(
  session: AdminSession,
): Promise<PendingRoomTransfer[]> {
  if (!canVerifyRoomTransfers(session) || !(await roomTransferMeterReadingsReady())) return [];
  const rows = (await selectTransfers()).filter(
    (r) =>
      isCrossRoomBedTransfer(r.fromRoomId, r.toRoomId) &&
      canAccessBothPgs(session, r.fromPgId, r.toPgId),
  );
  if (rows.length === 0) return [];

  const submissions = await db
    .select()
    .from(roomTransferMeterReadings)
    .where(
      and(
        inArray(roomTransferMeterReadings.roomChangeRequestId, rows.map((r) => r.id)),
        eq(roomTransferMeterReadings.source, 'resident'),
      ),
    )
    .orderBy(desc(roomTransferMeterReadings.createdAt));

  const today = toIstParts(new Date()).dateYmd;
  const pending = await Promise.all(
    rows.map(async (row) => {
      const scheduled = row.expectedTransferDate ?? row.requestedShiftDate;
      const latest = submissions.find((s) => s.roomChangeRequestId === row.id);
      const month = { beforeBillingMonth: firstOfMonth(today) };
      const [closing, opening, verified] = await Promise.all([
        resolveRoomPreviousMeterReading(row.fromRoomId, month),
        resolveRoomPreviousMeterReading(row.toRoomId, month),
        isTransferClosingReadingVerified(row.id, row.transferMeterLogId),
      ]);
      return {
        requestId: row.id,
        customerName: row.customerName ?? 'Resident',
        pgName: row.pgName,
        fromRoomNumber: row.fromRoomNumber,
        toRoomNumber: row.toRoomNumber,
        scheduledTransferDate: scheduled,
        dueNow: today >= scheduled,
        verified,
        needsIntervention: roomTransferNeedsIntervention({
          crossRoom: true,
          readingVerified: verified,
          expiresAt: row.expiresAt,
          scheduledTransferDate: scheduled,
          todayIst: today,
          now: new Date(),
        }),
        closingBaselineUnits: closing.previousReadingUnits,
        openingBaselineUnits: opening.previousReadingUnits,
        residentReading: latest
          ? {
              units: Number(latest.units),
              submittedAt: latest.createdAt,
              photoHref: latest.photoUrl
                ? `/api/admin/room-transfer-reading/${latest.id}/image`
                : null,
            }
          : null,
      };
    }),
  );
  return pending.sort((a, b) => Number(b.needsIntervention) - Number(a.needsIntervention));
}

/** Cancels an open transfer. Submitted readings, photos and meter records are kept. */
export async function cancelRoomTransferByStaff(
  session: AdminSession,
  input: { requestId: string; reason: string },
): Promise<{ ok: true } | { ok: false; message: string }> {
  if (!canVerifyRoomTransfers(session)) {
    return { ok: false, message: 'You do not have permission to cancel room transfers.' };
  }
  const reason = input.reason.trim().slice(0, 500);
  if (!reason) return { ok: false, message: 'Enter a reason for cancelling.' };
  const [row] = await selectTransfers(input.requestId);
  if (!row || !canAccessBothPgs(session, row.fromPgId, row.toPgId)) {
    return { ok: false, message: 'Room change request not found.' };
  }
  return cancelRoomChangeRequest({
    requestId: row.id,
    actorType: 'admin',
    actorId: session.adminId,
    reason,
  });
}

export async function getRoomTransferReadingImage(
  session: AdminSession,
  readingId: string,
): Promise<{ photoUrl: string | null } | null> {
  if (!(await roomTransferMeterReadingsReady())) return null;
  const [row] = await db
    .select({ photoUrl: roomTransferMeterReadings.photoUrl, pgId: floors.pgId })
    .from(roomTransferMeterReadings)
    .innerJoin(rooms, eq(rooms.id, roomTransferMeterReadings.roomId))
    .innerJoin(floors, eq(floors.id, rooms.floorId))
    .where(eq(roomTransferMeterReadings.id, readingId))
    .limit(1);
  if (!row) return null;
  if (!adminCanAccessPg({ role: session.role, pgScope: session.pgScope }, row.pgId)) return null;
  return { photoUrl: row.photoUrl };
}

export async function verifyRoomTransferMeterReadings(
  session: AdminSession,
  input: {
    requestId: string;
    closingUnits: number;
    openingUnits: number;
    closingPhotoUrl?: string | null;
    openingPhotoUrl?: string | null;
  },
): Promise<{ ok: true; completed: boolean; message: string } | { ok: false; message: string }> {
  if (!canVerifyRoomTransfers(session)) {
    return { ok: false, message: 'You do not have permission to verify room transfers.' };
  }
  if (!(await roomTransferMeterReadingsReady())) {
    return { ok: false, message: 'Room-transfer readings are not available yet.' };
  }
  const [row] = await selectTransfers(input.requestId);
  if (!row || !canAccessBothPgs(session, row.fromPgId, row.toPgId)) {
    return { ok: false, message: 'Room change request not found.' };
  }
  if (!isCrossRoomBedTransfer(row.fromRoomId, row.toRoomId)) {
    return { ok: false, message: 'Meter readings are not required for a same-room bed change.' };
  }

  // Readings already verified: only retry the move itself.
  if (!(await isTransferClosingReadingVerified(row.id, row.transferMeterLogId))) {
    const recorded = await recordVerifiedReadings(session, row, input);
    if (!recorded.ok) return recorded;
  }

  const completion = await tryCompleteRoomChangeRequest(row.id);
  if (!completion.ok) {
    return { ok: true, completed: false, message: `Readings saved. Move not completed: ${completion.message}` };
  }
  return {
    ok: true,
    completed: completion.status === 'completed',
    message:
      completion.status === 'completed'
        ? 'Readings verified and the resident has been moved.'
        : `Readings saved. Move status: ${completion.status}.`,
  };
}

async function recordVerifiedReadings(
  session: AdminSession,
  row: Awaited<ReturnType<typeof selectTransfers>>[number],
  input: {
    closingUnits: number;
    openingUnits: number;
    closingPhotoUrl?: string | null;
    openingPhotoUrl?: string | null;
  },
): Promise<{ ok: true } | { ok: false; message: string }> {
  for (const photo of [input.closingPhotoUrl, input.openingPhotoUrl]) {
    if (photo && !isAllowedMeterPhotoRef(photo)) {
      return { ok: false, message: 'Upload the meter photo again.' };
    }
  }

  const [stay] = await db
    .select({ bedId: bedReservations.bedId })
    .from(bedReservations)
    .where(
      and(
        eq(bedReservations.bookingId, row.bookingId),
        eq(bedReservations.kind, 'primary'),
        eq(bedReservations.status, 'active'),
      ),
    )
    .limit(1);
  if (!stay || stay.bedId !== row.fromBedId) {
    return { ok: false, message: 'The resident is no longer on the old bed for this request.' };
  }

  // Staff photo first; otherwise the photo the resident sent (or a legacy submission).
  let closingPhoto = input.closingPhotoUrl?.trim() || null;
  if (!closingPhoto) {
    const [resident] = await db
      .select({ photoUrl: roomTransferMeterReadings.photoUrl })
      .from(roomTransferMeterReadings)
      .where(
        and(
          eq(roomTransferMeterReadings.roomChangeRequestId, row.id),
          eq(roomTransferMeterReadings.source, 'resident'),
        ),
      )
      .orderBy(desc(roomTransferMeterReadings.createdAt))
      .limit(1);
    closingPhoto = resident?.photoUrl ?? null;
  }
  if (!closingPhoto && row.transferMeterLogId) {
    const [legacy] = await db
      .select({ meterImageUrl: meterLogs.meterImageUrl })
      .from(meterLogs)
      .where(eq(meterLogs.id, row.transferMeterLogId))
      .limit(1);
    closingPhoto = legacy?.meterImageUrl ?? null;
  }

  const today = toIstParts(new Date()).dateYmd;
  const scheduled = row.expectedTransferDate ?? row.requestedShiftDate;
  const month = { beforeBillingMonth: firstOfMonth(today) };
  const [closingBaseline, openingBaseline] = await Promise.all([
    resolveRoomPreviousMeterReading(row.fromRoomId, month),
    resolveRoomPreviousMeterReading(row.toRoomId, month),
  ]);
  const check = validateStaffTransferReadings({
    todayIst: today,
    scheduledTransferDate: scheduled,
    closingUnits: input.closingUnits,
    closingBaselineUnits: closingBaseline.previousReadingUnits,
    openingUnits: input.openingUnits,
    openingBaselineUnits: openingBaseline.previousReadingUnits,
    hasClosingPhoto: Boolean(closingPhoto),
  });
  if (!check.ok) return check;

  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT id FROM room_change_requests WHERE id = ${row.id}::uuid FOR UPDATE`);
    const [locked] = await tx
      .select({
        workflowState: roomChangeRequests.workflowState,
        transferMeterLogId: roomChangeRequests.transferMeterLogId,
      })
      .from(roomChangeRequests)
      .where(eq(roomChangeRequests.id, row.id))
      .limit(1);
    if (!locked || (CLOSED_STATES as readonly string[]).includes(locked.workflowState)) {
      return { ok: false as const, message: 'This room change is no longer active.' };
    }
    if (locked.transferMeterLogId !== row.transferMeterLogId) {
      return { ok: false as const, message: 'This request changed while you were saving. Reload and check.' };
    }

    const [log] = await tx
      .insert(meterLogs)
      .values({
        pgId: row.fromPgId,
        roomId: row.fromRoomId,
        bookingId: row.bookingId,
        readingType: 'room_transfer',
        units: input.closingUnits.toString(),
        meterImageUrl: closingPhoto,
        recordedBy: 'admin',
        recordedById: session.adminId,
        recordedAt: today,
        notes: buildRoomTransferMeterLogNote(row.id),
      })
      .returning({ id: meterLogs.id });

    await tx.insert(roomTransferMeterReadings).values([
      {
        roomChangeRequestId: row.id,
        roomId: row.fromRoomId,
        readingKind: 'old_room_closing',
        source: 'staff',
        units: input.closingUnits.toString(),
        photoUrl: closingPhoto,
        readingDate: today,
        recordedById: session.adminId,
        meterLogId: log.id,
      },
      // Not written to meter_logs: the latest log of any type feeds deposit projections.
      {
        roomChangeRequestId: row.id,
        roomId: row.toRoomId,
        readingKind: 'new_room_opening',
        source: 'staff',
        units: input.openingUnits.toString(),
        photoUrl: input.openingPhotoUrl?.trim() || null,
        readingDate: today,
        recordedById: session.adminId,
      },
    ]);

    await tx
      .update(roomChangeRequests)
      .set({ transferMeterLogId: log.id, updatedAt: new Date() })
      .where(eq(roomChangeRequests.id, row.id));

    await tx.insert(auditLog).values({
      actorType: 'admin',
      actorId: session.adminId,
      entity: 'room_change_request',
      entityId: row.id,
      action: 'transfer_meter_verified',
      diff: {
        closingUnits: input.closingUnits,
        openingUnits: input.openingUnits,
        fromRoomId: row.fromRoomId,
        toRoomId: row.toRoomId,
        meterLogId: log.id,
        previousMeterLogId: row.transferMeterLogId,
        scheduledTransferDate: scheduled,
        actualTransferDate: today,
      },
    });
    return { ok: true as const };
  });
}
