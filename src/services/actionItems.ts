import { adminPayoutPendingTitle } from '@/src/lib/payout/payoutDisplayTerminology';
import { paymentApprovalDeepLink } from '@/src/lib/approvals/approvalDeepLinks';
import { refundConsoleHref } from '@/src/lib/refund/refundConsoleLinks';
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { db } from '@/src/db/client';
import {
  actionItems,
  adminUsers,
  beds,
  bedReservations,
  bookings,
  customers,
  checkoutSettlements,
  depositLedger,
  electricityInvoices,
  floors,
  kycSubmissions,
  pgPaymentCategories,
  pgs,
  rentInvoices,
  rooms,
  vacatingRequests,
  unresolvedActions,
} from '@/src/db/schema';
import type { ActionItem } from '@/src/db/schema/actionItems';

type ActionItemType = ActionItem['type'];
import { canRunActionItemType } from '@/src/lib/admin/actionItemPermissions';
import { adminCanAccessPg } from '@/src/lib/auth/roles';
import type { AdminSession } from '@/src/lib/auth/session';
import type { ActionItemMetadata } from '@/src/lib/actionCenter/constants';
import { todayString } from '@/src/lib/dates';
import { formatPgDisplayName } from '@/src/lib/operationsCenterRules';
import { loadMoveOutPipelineBundle } from '@/src/services/moveOutPipelineService';
import { listPendingPaymentReviews } from '@/src/services/paymentProofQueue';
import { listPendingBookingApprovalsForSync } from '@/src/services/unifiedOperationsQueue';
import { resolveStalePaymentReviewArtifacts } from '@/src/services/paymentReviewIntegrity';
import {
  computeElectricityInvoiceEffectiveStatus,
  computeElectricityInvoiceOutstandingPaise,
  computeRentInvoiceEffectiveStatus,
  computeRentInvoiceOutstandingPaise,
} from '@/src/services/residentFinancialEngine';
import { syncResidentRequestActionItems } from '@/src/services/residentRequestActions';
import { syncAdminNotificationsFromActionItems } from '@/src/services/adminNotifications';
import { resolveStaleVacatingActionItems } from '@/src/services/vacatingPastDue';
import { resolveFixedStayCheckoutActionItems } from '@/src/services/fixedStayActionItems';
import { resolveStaleKycActionItems,
  syncUnresolvedActionsFromDomain,
} from '@/src/services/unresolvedActionSync';
import { repairTerminalCheckoutOperations } from '@/src/services/terminalCheckoutOperationsRepair';
import {
  isDismissedFromOperationsQueue,
  loadOperationsQueueDismissalIndex,
} from '@/src/services/operationsQueueDismissals';
import { resolveAction } from '@/src/services/unresolvedActions';
import { diffDays, formatDate, tryDiffDays } from '@/src/lib/dates';
import {
  asElectricityInvoiceRow,
  electricityInvoiceLegacySelect,
} from '@/src/lib/db/electricityInvoiceSelect';
import { operationsElectricityInvoiceFilter } from '@/src/lib/billing/electricityOperationsFilter';

export type ActionItemRow = {
  id: string;
  type: ActionItemType;
  title: string;
  pgId: string;
  roomId: string | null;
  bedId: string | null;
  residentId: string | null;
  amount: number | null;
  dueDate: string | null;
  status: 'open' | 'in_progress' | 'resolved';
  priority: 'low' | 'medium' | 'high';
  sourceKey: string;
  metadata: ActionItemMetadata;
  createdAt: Date;
  pgName: string;
  residentName: string | null;
  roomNumber: string | null;
  bedCode: string | null;
};

export type ActionItemDetail = ActionItemRow & {
  residentPhone: string | null;
  residentEmail: string | null;
  ledgerEntries: Array<{
    id: string;
    label: string;
    amountPaise: number;
    date: string;
    kind: string;
  }>;
  availableActions: Array<{
    type: string;
    label: string;
    href?: string;
  }>;
};

type UpsertInput = {
  type: ActionItemType;
  title: string;
  pgId: string;
  roomId?: string | null;
  bedId?: string | null;
  residentId?: string | null;
  amount?: number | null;
  dueDate?: string | null;
  priority: 'low' | 'medium' | 'high';
  sourceKey: string;
  metadata?: ActionItemMetadata;
};

function sessionCanAccessPg(session: AdminSession, pgId: string): boolean {
  return adminCanAccessPg({ role: session.role, pgScope: session.pgScope }, pgId);
}

async function upsertActionItem(input: UpsertInput): Promise<void> {
  await db
    .insert(actionItems)
    .values({
      type: input.type,
      title: input.title,
      pgId: input.pgId,
      roomId: input.roomId ?? null,
      bedId: input.bedId ?? null,
      residentId: input.residentId ?? null,
      amount: input.amount ?? null,
      dueDate: input.dueDate ?? null,
      priority: input.priority,
      sourceKey: input.sourceKey,
      metadata: input.metadata ?? {},
      status: 'open',
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: actionItems.sourceKey,
      set: {
        title: input.title,
        amount: input.amount ?? null,
        dueDate: input.dueDate ?? null,
        priority: input.priority,
        metadata: input.metadata ?? {},
        updatedAt: new Date(),
      },
      where: sql`${actionItems.status} != 'resolved'`,
    });
}

/** Drop open billing tasks when the underlying invoice is no longer due. */
export async function resolveStaleBillingActionItems(): Promise<{ resolved: number }> {
  const rentRows = await db.execute<{ id: string }>(sql`
    UPDATE action_items ai
    SET status = 'resolved', updated_at = now()
    WHERE ai.type = 'rent_due'
      AND ai.status IN ('open', 'in_progress')
      AND NOT EXISTS (
        SELECT 1 FROM rent_invoices ri
        WHERE ai.source_key = 'rent:' || ri.id::text
          AND ri.status IN ('pending', 'overdue')
      )
    RETURNING ai.id
  `);

  const elecRows = await db.execute<{ id: string }>(sql`
    UPDATE action_items ai
    SET status = 'resolved', updated_at = now()
    WHERE ai.type = 'electricity_due'
      AND ai.status IN ('open', 'in_progress')
      AND NOT EXISTS (
        SELECT 1 FROM electricity_invoices ei
        INNER JOIN bookings b ON b.id = ei.booking_id
        INNER JOIN customers c ON c.id = ei.customer_id
        WHERE ai.source_key = 'electricity:' || ei.id::text
          AND ei.status = 'pending'
          AND COALESCE(ei.is_pipeline_test, false) = false
          AND b.is_test = false
          AND c.is_test = false
          AND lower(trim(c.email)) <> 'arshadmotlani0@gmail.com'
      )
    RETURNING ai.id
  `);

  return { resolved: rentRows.length + elecRows.length };
}

/** Close financial audit tasks when a rent invoice already exists or was paid. */
export async function resolveStaleFinancialAuditActionItems(): Promise<{ resolved: number }> {
  const rows = await db.execute<{ id: string }>(sql`
    UPDATE action_items ai
    SET status = 'resolved', updated_at = now()
    WHERE ai.status IN ('open', 'in_progress')
      AND ai.source_key LIKE 'financial_audit:MISSING_RENT_INVOICE:%'
      AND EXISTS (
        SELECT 1 FROM rent_invoices ri
        WHERE ri.status NOT IN ('cancelled', 'expired')
          AND (
            ri.booking_id::text = split_part(ai.source_key, ':', 3)
            OR (ai.metadata->>'bookingId') IS NOT NULL
              AND ri.booking_id::text = ai.metadata->>'bookingId'
          )
      )
      OR EXISTS (
        SELECT 1 FROM bookings b
        WHERE b.duration_mode = 'fixed_stay'
          AND COALESCE(b.rent_received_paise, 0) > 0
          AND COALESCE(b.rent_received_paise, 0) >= GREATEST(
            0,
            COALESCE(b.subtotal_paise, 0) - COALESCE(b.discount_paise, 0) - COALESCE(b.deposit_paise, 0)
          )
          AND (
            b.id::text = split_part(ai.source_key, ':', 3)
            OR (ai.metadata->>'bookingId') IS NOT NULL
              AND b.id::text = ai.metadata->>'bookingId'
          )
      )
    RETURNING ai.id
  `);

  return { resolved: rows.length };
}

async function archiveNotificationsWithoutOpenTasks(): Promise<void> {
  const staleRows = await db.execute<{ dedupe_key: string }>(sql`
    SELECT DISTINCT n.dedupe_key
    FROM notifications n
    WHERE n.audience = 'admin'
      AND n.is_archived = false
      AND n.dedupe_key IS NOT NULL
      AND NOT EXISTS (
        SELECT 1 FROM action_items ai
        WHERE ai.source_key = n.dedupe_key
          AND ai.status IN ('open', 'in_progress')
      )
  `);

  const sourceKeys = staleRows
    .map((row) => row.dedupe_key)
    .filter((key): key is string => Boolean(key));
  await archiveAdminNotificationsForSourceKeys(sourceKeys);
}

async function syncRentDue(session: AdminSession): Promise<void> {
  const rows = await db
    .select({
      invoice: rentInvoices,
      pgId: rentInvoices.pgId,
      bedId: rentInvoices.bedId,
      roomId: rooms.id,
      residentId: rentInvoices.customerId,
      pgName: pgs.name,
      residentName: customers.fullName,
      residentPhone: customers.phone,
      residentEmail: customers.email,
      roomNumber: rooms.roomNumber,
      bedCode: beds.bedCode,
      bookingId: rentInvoices.bookingId,
    })
    .from(rentInvoices)
    .innerJoin(customers, eq(customers.id, rentInvoices.customerId))
    .innerJoin(pgs, eq(pgs.id, rentInvoices.pgId))
    .innerJoin(beds, eq(beds.id, rentInvoices.bedId))
    .innerJoin(rooms, eq(rooms.id, beds.roomId))
    .where(inArray(rentInvoices.status, ['pending', 'overdue']));

  for (const row of rows) {
    if (!sessionCanAccessPg(session, row.pgId)) continue;
    const projectedOutstanding = computeRentInvoiceOutstandingPaise(row.invoice);
    if (projectedOutstanding <= 0) continue;
    const isOverdue = computeRentInvoiceEffectiveStatus(row.invoice) === 'overdue';
    await upsertActionItem({
      type: 'rent_due',
      title: `${row.residentName} · Rent ${isOverdue ? 'overdue' : 'due'}`,
      pgId: row.pgId,
      roomId: row.roomId,
      bedId: row.bedId,
      residentId: row.residentId,
      amount: projectedOutstanding,
      dueDate: row.invoice.dueDate,
      priority: isOverdue ? 'high' : 'medium',
      sourceKey: `rent:${row.invoice.id}`,
      metadata: {
        residentName: row.residentName,
        residentPhone: row.residentPhone,
        residentEmail: row.residentEmail,
        pgName: formatPgDisplayName(row.pgName),
        roomNumber: row.roomNumber,
        bedCode: row.bedCode,
        bookingId: row.bookingId,
        invoiceId: row.invoice.id,
        isOverdue,
        billingMonth: row.invoice.billingMonth,
      },
    });
  }
}

async function syncElectricityDue(session: AdminSession): Promise<void> {
  const { listAdminElectricityInvoicesForReminders } = await import('@/src/db/queries/admin');
  const res = await listAdminElectricityInvoicesForReminders();
  if (!res.ok) return;

  for (const row of res.data) {
    if (!sessionCanAccessPg(session, row.pgId)) continue;
    const isOverdue = row.isOverdue;
    await upsertActionItem({
      type: 'electricity_due',
      title: `${row.customerFullName} · Electricity ${isOverdue ? 'overdue' : 'due'}`,
      pgId: row.pgId,
      roomId: null,
      bedId: null,
      residentId: row.customerId,
      amount: row.outstandingPaise,
      dueDate: row.dueDate,
      priority: isOverdue ? 'high' : 'medium',
      sourceKey: `electricity:${row.id}`,
      metadata: {
        residentName: row.customerFullName,
        residentPhone: row.customerPhone,
        pgName: formatPgDisplayName(row.pgName),
        roomNumber: row.roomNumber,
        bookingId: row.bookingId,
        invoiceId: row.id,
        isOverdue,
        billingMonth: row.billingMonth,
      },
    });
  }
}

async function resolvePgContextForCustomer(
  customerId: string,
): Promise<{ pgId: string; pgName: string; roomId: string | null; bedId: string | null; roomNumber: string | null; bedCode: string | null } | null> {
  const assigned = await db.execute<{
    pg_id: string;
    pg_name: string;
    room_id: string | null;
    bed_id: string | null;
    room_number: string | null;
    bed_code: string | null;
  }>(sql`
    SELECT
      f.pg_id::text AS pg_id,
      p.name AS pg_name,
      r.id::text AS room_id,
      bd.id::text AS bed_id,
      r.room_number,
      bd.bed_code
    FROM bookings b
    INNER JOIN bed_reservations br
      ON br.booking_id = b.id
      AND br.kind = 'primary'
      AND br.status = 'active'
      AND CURRENT_DATE <@ br.stay_range
    INNER JOIN beds bd ON bd.id = br.bed_id
    INNER JOIN rooms r ON r.id = bd.room_id
    INNER JOIN floors f ON f.id = r.floor_id
    INNER JOIN pgs p ON p.id = f.pg_id
    WHERE b.customer_id = ${customerId}::uuid
      AND b.status = 'confirmed'
    ORDER BY lower(br.stay_range) DESC
    LIMIT 1
  `);
  if (assigned[0]?.pg_id) {
    return {
      pgId: assigned[0].pg_id,
      pgName: assigned[0].pg_name,
      roomId: assigned[0].room_id,
      bedId: assigned[0].bed_id,
      roomNumber: assigned[0].room_number,
      bedCode: assigned[0].bed_code,
    };
  }

  const fromBooking = await db.execute<{ pg_id: string; pg_name: string }>(sql`
    SELECT DISTINCT f.pg_id::text AS pg_id, p.name AS pg_name
    FROM bookings b
    INNER JOIN bed_reservations br ON br.booking_id = b.id
    INNER JOIN beds bd ON bd.id = br.bed_id
    INNER JOIN rooms r ON r.id = bd.room_id
    INNER JOIN floors f ON f.id = r.floor_id
    INNER JOIN pgs p ON p.id = f.pg_id
    WHERE b.customer_id = ${customerId}::uuid
    LIMIT 1
  `);
  if (fromBooking[0]?.pg_id) {
    return {
      pgId: fromBooking[0].pg_id,
      pgName: fromBooking[0].pg_name,
      roomId: null,
      bedId: null,
      roomNumber: null,
      bedCode: null,
    };
  }

  const [fallbackPg] = await db
    .select({ id: pgs.id, name: pgs.name })
    .from(pgs)
    .where(eq(pgs.isActive, true))
    .orderBy(pgs.name)
    .limit(1);
  if (!fallbackPg) return null;

  return {
    pgId: fallbackPg.id,
    pgName: fallbackPg.name,
    roomId: null,
    bedId: null,
    roomNumber: null,
    bedCode: null,
  };
}

async function syncKycPending(session: AdminSession): Promise<void> {
  const rows = await db
    .select({
      id: kycSubmissions.id,
      residentId: kycSubmissions.customerId,
      pgId: floors.pgId,
      pgName: pgs.name,
      residentName: customers.fullName,
      residentPhone: customers.phone,
      residentEmail: customers.email,
      roomId: rooms.id,
      bedId: beds.id,
      roomNumber: rooms.roomNumber,
      bedCode: beds.bedCode,
      createdAt: kycSubmissions.createdAt,
    })
    .from(kycSubmissions)
    .innerJoin(customers, eq(customers.id, kycSubmissions.customerId))
    .leftJoin(bookings, eq(bookings.id, kycSubmissions.bookingId))
    .leftJoin(
      bedReservations,
      and(eq(bedReservations.bookingId, bookings.id), eq(bedReservations.kind, 'primary')),
    )
    .leftJoin(beds, eq(beds.id, bedReservations.bedId))
    .leftJoin(rooms, eq(rooms.id, beds.roomId))
    .leftJoin(floors, eq(floors.id, rooms.floorId))
    .leftJoin(pgs, eq(pgs.id, floors.pgId))
    .where(eq(kycSubmissions.status, 'pending'));

  const today = todayString();
  for (const row of rows) {
    let pgId = row.pgId;
    let pgName = row.pgName;
    let roomId = row.roomId;
    let bedId = row.bedId;
    let roomNumber = row.roomNumber;
    let bedCode = row.bedCode;
    let notifyAllAdmins = false;

    if (!pgId) {
      const resolved = await resolvePgContextForCustomer(row.residentId);
      if (!resolved) continue;
      pgId = resolved.pgId;
      pgName = resolved.pgName;
      roomId = resolved.roomId;
      bedId = resolved.bedId;
      roomNumber = resolved.roomNumber;
      bedCode = resolved.bedCode;
      notifyAllAdmins = !resolved.roomId;
    }

    if (!sessionCanAccessPg(session, pgId)) continue;
    const daysWaiting = Math.max(0, diffDays(formatDate(row.createdAt), today));
    await upsertActionItem({
      type: 'kyc_pending',
      title: `New KYC uploaded by ${row.residentName}`,
      pgId,
      roomId,
      bedId,
      residentId: row.residentId,
      priority: daysWaiting >= 3 ? 'high' : daysWaiting >= 1 ? 'medium' : 'low',
      sourceKey: `kyc:${row.id}`,
      metadata: {
        residentName: row.residentName,
        residentPhone: row.residentPhone,
        residentEmail: row.residentEmail,
        pgName: pgName ? formatPgDisplayName(pgName) : 'Unassigned',
        roomNumber: roomNumber ?? undefined,
        bedCode: bedCode ?? undefined,
        submissionId: row.id,
        notifyAllAdmins,
      },
    });
  }
}

async function syncVacatingAlerts(session: AdminSession): Promise<void> {
  const bundle = await loadMoveOutPipelineBundle(session, { syncSettlements: false });
  const vacatingById = new Map(bundle.vacatingRows.map((row) => [row.id, row]));
  const activeKeys = new Set<string>();

  for (const item of bundle.approvalItems) {
    const row = vacatingById.get(item.vacatingRequestId);
    if (!row?.pgId) {
      console.warn(
        '[syncVacatingAlerts] skip active pipeline row without PG context',
        item.vacatingRequestId,
        item.bookingId,
      );
      continue;
    }
    if (!sessionCanAccessPg(session, row.pgId)) continue;

    const daysRemaining = item.daysRemaining;
    const isPastDue = daysRemaining < 0;
    const daysPastDue = isPastDue ? Math.abs(daysRemaining) : 0;
    const title = isPastDue
      ? item.vacatingStatus === 'approved'
        ? `${item.customerFullName} · Move-out overdue (${daysPastDue}d) · complete checkout`
        : `${item.customerFullName} · Notice expired (${daysPastDue}d) · approve move-out`
      : item.vacatingStatus === 'pending'
        ? `${item.customerFullName} · Approve move-out notice · ${item.vacatingDate}`
        : `${item.customerFullName} · Vacating ${item.vacatingDate}`;

    const sourceKey = `vacating:${item.vacatingRequestId}`;
    activeKeys.add(sourceKey);

    await upsertActionItem({
      type: 'vacating_alert',
      title,
      pgId: row.pgId,
      residentId: item.customerId,
      dueDate: item.vacatingDate,
      priority: isPastDue ? 'high' : daysRemaining <= 3 ? 'high' : daysRemaining <= 7 ? 'medium' : 'low',
      sourceKey,
      metadata: {
        residentName: item.customerFullName,
        residentPhone: row.customerPhone ?? undefined,
        pgName: formatPgDisplayName(item.pgName),
        roomNumber: item.roomNumber !== '—' ? item.roomNumber : undefined,
        bedCode: item.bedCode !== '—' ? item.bedCode : undefined,
        bookingId: item.bookingId,
        vacatingRequestId: item.vacatingRequestId,
        settlementId: item.settlementId ?? undefined,
        isPastDue,
        daysPastDue: isPastDue ? daysPastDue : undefined,
      },
    });
  }

  const stale = await db
    .select({ sourceKey: actionItems.sourceKey })
    .from(actionItems)
    .where(
      and(
        eq(actionItems.type, 'vacating_alert'),
        inArray(actionItems.status, ['open', 'in_progress']),
      ),
    );

  for (const row of stale) {
    if (!activeKeys.has(row.sourceKey)) {
      await db
        .update(actionItems)
        .set({ status: 'resolved', updatedAt: new Date() })
        .where(eq(actionItems.sourceKey, row.sourceKey));
    }
  }
}

async function syncVacatingDateChangeRequests(session: AdminSession): Promise<void> {
  const { listPendingVacatingDateChangesForOps } = await import('@/src/services/vacatingDateChange');
  const pending = await listPendingVacatingDateChangesForOps(50);
  const activeKeys = new Set<string>();

  for (const row of pending) {
    if (!sessionCanAccessPg(session, row.pgId)) continue;

    const sourceKey = `vacating_date_change:${row.requestId}`;
    activeKeys.add(sourceKey);

    await upsertActionItem({
      type: 'vacating_date_change',
      title: `${row.customerName} requested a move-out date change`,
      pgId: row.pgId,
      residentId: row.customerId,
      dueDate: row.requestedVacatingDate,
      priority: 'high',
      sourceKey,
      metadata: {
        residentName: row.customerName,
        residentPhone: row.customerPhone ?? undefined,
        pgName: formatPgDisplayName(row.pgName),
        roomNumber: row.roomNumber,
        bedCode: row.bedCode,
        bookingId: row.bookingId,
        bookingCode: row.bookingCode,
        vacatingRequestId: row.vacatingRequestId,
        dateChangeRequestId: row.requestId,
        noticeCompliant: row.preview?.noticeCompliant,
        currentVacatingDate: row.currentVacatingDate,
        requestedVacatingDate: row.requestedVacatingDate,
        noticeGivenDate: row.noticeGivenDate,
      },
    });
  }

  const staleDateChanges = await db
    .select({ sourceKey: actionItems.sourceKey })
    .from(actionItems)
    .where(
      and(
        eq(actionItems.type, 'vacating_date_change'),
        inArray(actionItems.status, ['open', 'in_progress']),
      ),
    );

  for (const row of staleDateChanges) {
    if (!activeKeys.has(row.sourceKey)) {
      await db
        .update(actionItems)
        .set({ status: 'resolved', updatedAt: new Date() })
        .where(eq(actionItems.sourceKey, row.sourceKey));
    }
  }
}

async function archiveAdminNotificationsForSourceKeys(sourceKeys: string[]): Promise<void> {
  if (sourceKeys.length === 0) return;
  const adminRows = await db
    .select({ id: adminUsers.id })
    .from(adminUsers)
    .where(eq(adminUsers.isActive, true));
  const adminIds = adminRows.map((a) => a.id);
  if (adminIds.length === 0) return;
  const { archiveNotificationsByDedupeKeys } = await import('@/src/services/notificationEngine');
  await archiveNotificationsByDedupeKeys('admin', adminIds, sourceKeys);
}

/** Immediately clear pending move-out approval tasks after admin approves notice. */
export async function resolveVacatingApprovalActionItems(
  vacatingRequestId: string,
): Promise<{ resolved: number }> {
  const sourceKey = `vacating:${vacatingRequestId}`;
  const rows = await db.execute<{ id: string }>(sql`
    UPDATE action_items
    SET status = 'resolved', updated_at = now()
    WHERE source_key = ${sourceKey}
      AND type = 'vacating_alert'
      AND status IN ('open', 'in_progress')
    RETURNING id
  `);
  await resolveAction({ sourceKey: `unresolved:${sourceKey}` }).catch(() => undefined);
  await archiveAdminNotificationsForSourceKeys([sourceKey]);
  return { resolved: rows.length };
}

/** Clear settlement review tasks when admin finishes review. */
export async function resolveCheckoutReviewActionItems(
  settlementId: string,
): Promise<{ resolved: number }> {
  const sourceKey = `checkout_review:${settlementId}`;
  const rows = await db.execute<{ id: string }>(sql`
    UPDATE action_items
    SET status = 'resolved', updated_at = now()
    WHERE source_key = ${sourceKey}
      AND type = 'refund_request_submitted'
      AND status IN ('open', 'in_progress')
    RETURNING id
  `);
  await archiveAdminNotificationsForSourceKeys([sourceKey]);
  return { resolved: rows.length };
}

export async function upsertCheckoutReviewActionItem(input: {
  settlementId: string;
  vacatingRequestId: string;
  bookingId: string;
  customerId: string;
  residentName: string;
  pgId: string;
}): Promise<void> {
  await upsertActionItem({
    type: 'refund_request_submitted',
    title: `Action required — settlement review · ${input.residentName}`,
    pgId: input.pgId,
    residentId: input.customerId,
    priority: 'high',
    sourceKey: `checkout_review:${input.settlementId}`,
    metadata: {
      bookingId: input.bookingId,
      settlementId: input.settlementId,
      vacatingRequestId: input.vacatingRequestId,
      residentName: input.residentName,
    },
  });
}

async function syncCheckoutReviewActionItems(session: AdminSession): Promise<void> {
  const rows = await db.execute<{
    settlement_id: string;
    booking_id: string;
    customer_id: string;
    vacating_request_id: string;
    customer_name: string;
    pg_id: string;
  }>(sql`
    SELECT
      cs.id AS settlement_id,
      cs.booking_id,
      cs.customer_id,
      cs.vacating_request_id,
      c.full_name AS customer_name,
      loc.pg_id
    FROM checkout_settlements cs
    INNER JOIN customers c ON c.id = cs.customer_id
    INNER JOIN vacating_requests vr ON vr.id = cs.vacating_request_id
      AND COALESCE(vr.checkout_settlement_suppressed, false) = false
    LEFT JOIN LATERAL (
      SELECT p.id::text AS pg_id
      FROM bed_reservations br
      INNER JOIN beds bd ON bd.id = br.bed_id
      INNER JOIN rooms r ON r.id = bd.room_id
      INNER JOIN floors f ON f.id = r.floor_id
      INNER JOIN pgs p ON p.id = f.pg_id
      WHERE br.booking_id = cs.booking_id AND br.kind = 'primary'
      ORDER BY br.created_at DESC
      LIMIT 1
    ) loc ON true
    WHERE cs.status = 'awaiting_admin_review'
  `);

  const activeKeys = new Set<string>();

  for (const row of rows) {
    if (!row.pg_id || !sessionCanAccessPg(session, row.pg_id)) continue;
    const sourceKey = `checkout_review:${row.settlement_id}`;
    activeKeys.add(sourceKey);
    await upsertCheckoutReviewActionItem({
      settlementId: row.settlement_id,
      vacatingRequestId: row.vacating_request_id,
      bookingId: row.booking_id,
      customerId: row.customer_id,
      residentName: row.customer_name,
      pgId: row.pg_id,
    });
  }

  const stale = await db
    .select({ sourceKey: actionItems.sourceKey })
    .from(actionItems)
    .where(
      and(
        eq(actionItems.type, 'refund_request_submitted'),
        sql`${actionItems.sourceKey} LIKE 'checkout_review:%'`,
        inArray(actionItems.status, ['open', 'in_progress']),
      ),
    );

  for (const item of stale) {
    if (!activeKeys.has(item.sourceKey)) {
      await db
        .update(actionItems)
        .set({ status: 'resolved', updatedAt: new Date() })
        .where(eq(actionItems.sourceKey, item.sourceKey));
    }
  }
}

async function syncRefundsPending(session: AdminSession): Promise<void> {
  const today = todayString();
  const rows = await db
    .select({
      bookingId: bookings.id,
      pgId: floors.pgId,
      pgName: pgs.name,
      residentId: bookings.customerId,
      residentName: customers.fullName,
      residentPhone: customers.phone,
      residentEmail: customers.email,
      roomId: rooms.id,
      bedId: beds.id,
      roomNumber: rooms.roomNumber,
      bedCode: beds.bedCode,
      updatedAt: bookings.updatedAt,
      completedAt: vacatingRequests.resolvedAt,
      depositPaise: sql<number>`coalesce(sum(${depositLedger.amountPaise}), 0)::bigint`,
    })
    .from(bookings)
    .innerJoin(customers, eq(customers.id, bookings.customerId))
    .innerJoin(
      bedReservations,
      and(eq(bedReservations.bookingId, bookings.id), eq(bedReservations.kind, 'primary')),
    )
    .innerJoin(beds, eq(beds.id, bedReservations.bedId))
    .innerJoin(rooms, eq(rooms.id, beds.roomId))
    .innerJoin(floors, eq(floors.id, rooms.floorId))
    .innerJoin(pgs, eq(pgs.id, floors.pgId))
    .leftJoin(depositLedger, eq(depositLedger.bookingId, bookings.id))
    .leftJoin(
      vacatingRequests,
      and(
        eq(vacatingRequests.bookingId, bookings.id),
        eq(vacatingRequests.status, 'completed'),
      ),
    )
    .where(
      and(
        eq(bookings.adminDepositRefundStatus, 'pending'),
        eq(bookings.status, 'completed'),
        sql`NOT EXISTS (
          SELECT 1 FROM checkout_settlements cs
          WHERE cs.booking_id = ${bookings.id}
            AND cs.status IN ('completed', 'refund_paid', 'refund_pending')
            AND COALESCE(cs.final_refund_paise, 0) <= 0
        )`,
      ),
    )
    .groupBy(
      bookings.id,
      floors.pgId,
      pgs.name,
      bookings.customerId,
      customers.fullName,
      customers.phone,
      customers.email,
      rooms.id,
      beds.id,
      rooms.roomNumber,
      beds.bedCode,
      bookings.updatedAt,
      vacatingRequests.resolvedAt,
    );

  const activeKeys = new Set<string>();

  for (const row of rows) {
    if (!sessionCanAccessPg(session, row.pgId)) continue;
    const { getDepositSummaryForBooking } = await import('./deposits');
    const depositSummary = await getDepositSummaryForBooking(row.bookingId);
    const refundPaise = depositSummary?.refundableBalancePaise ?? 0;
    if (refundPaise <= 0) continue;
    const anchor = row.completedAt ?? row.updatedAt;
    const daysWaiting = Math.max(0, diffDays(formatDate(anchor), today));
    const sourceKey = `refund:${row.bookingId}`;
    activeKeys.add(sourceKey);
    await upsertActionItem({
      type: 'refund_pending',
      title: adminPayoutPendingTitle(row.residentName),
      pgId: row.pgId,
      roomId: row.roomId,
      bedId: row.bedId,
      residentId: row.residentId,
      amount: refundPaise,
      priority: daysWaiting >= 7 ? 'high' : daysWaiting >= 3 ? 'medium' : 'low',
      sourceKey,
      metadata: {
        residentName: row.residentName,
        residentPhone: row.residentPhone,
        residentEmail: row.residentEmail,
        pgName: formatPgDisplayName(row.pgName),
        roomNumber: row.roomNumber,
        bedCode: row.bedCode,
        bookingId: row.bookingId,
      },
    });
  }

  const stale = await db
    .select({ sourceKey: actionItems.sourceKey })
    .from(actionItems)
    .where(
      and(
        eq(actionItems.type, 'refund_pending'),
        inArray(actionItems.status, ['open', 'in_progress']),
      ),
    );

  for (const row of stale) {
    if (!activeKeys.has(row.sourceKey)) {
      await db
        .update(actionItems)
        .set({ status: 'resolved', updatedAt: new Date() })
        .where(eq(actionItems.sourceKey, row.sourceKey));
    }
  }
}

/** Resolve refund + checkout action items when settlement is done or wallet is empty. */
export async function resolveStaleRefundAndCheckoutActionItems(): Promise<{ resolved: number }> {
  const refundRows = await db.execute<{ id: string }>(sql`
    UPDATE action_items ai
    SET status = 'resolved', updated_at = now()
    WHERE ai.type = 'refund_pending'
      AND ai.status IN ('open', 'in_progress')
      AND (
        NOT EXISTS (
          SELECT 1 FROM bookings b
          WHERE ai.source_key = 'refund:' || b.id::text
            AND b.admin_deposit_refund_status = 'pending'
            AND b.status = 'completed'
        )
        OR EXISTS (
          SELECT 1 FROM checkout_settlements cs
          WHERE cs.booking_id::text = ai.metadata->>'bookingId'
            AND cs.status IN ('completed', 'refund_paid', 'refund_pending')
            AND COALESCE(cs.final_refund_paise, 0) <= 0
        )
      )
    RETURNING ai.id
  `);

  const checkoutRows = await db.execute<{ id: string }>(sql`
    UPDATE action_items ai
    SET status = 'resolved', updated_at = now()
    WHERE ai.type IN ('vacating_alert', 'fixed_stay_checkout_due')
      AND ai.status IN ('open', 'in_progress')
      AND EXISTS (
        SELECT 1
        FROM checkout_settlements cs
        INNER JOIN vacating_requests vr ON vr.id = cs.vacating_request_id
        WHERE cs.status IN ('completed', 'refund_paid', 'refund_pending')
          AND COALESCE(cs.final_refund_paise, 0) <= 0
          AND (
            ai.source_key = 'vacating:' || vr.id::text
            OR ai.source_key = 'fixed_stay_checkout:' || cs.booking_id::text
          )
      )
    RETURNING ai.id
  `);

  return { resolved: refundRows.length + checkoutRows.length };
}

async function syncPaymentReviews(session: AdminSession): Promise<void> {
  await resolveStalePaymentReviewArtifacts(session);
  const items = await listPendingPaymentReviews(session);
  const { paiseToInr } = await import('@/src/lib/format');
  const activeKeys = new Set<string>();
  for (const item of items) {
    const sourceKey = `payment_review:${item.key}`;
    activeKeys.add(sourceKey);
    await upsertActionItem({
      type: 'payment_received',
      title: 'New Payment Awaiting Verification',
      pgId: item.pgId,
      amount: item.amountPaise,
      priority: 'high',
      sourceKey,
      metadata: {
        pgName: formatPgDisplayName(item.pgName),
        paymentReviewKey: item.key,
        notes: item.subtitle,
        residentName: item.residentName,
        roomNumber: item.roomNumber ?? undefined,
        bedCode: item.bedCode ?? undefined,
        bookingCode: item.bookingCode ?? undefined,
        bookingId: item.bookingId ?? undefined,
        screenshotUrl: item.screenshotUrl || undefined,
        amountLabel: paiseToInr(item.amountPaise),
        paymentSubmittedAt: item.proofSubmittedAt ?? undefined,
      },
    });
  }

  const stale = await db
    .select({ sourceKey: actionItems.sourceKey })
    .from(actionItems)
    .where(
      and(
        eq(actionItems.type, 'payment_received'),
        inArray(actionItems.status, ['open', 'in_progress']),
      ),
    );

  for (const row of stale) {
    if (!activeKeys.has(row.sourceKey)) {
      await db
        .update(actionItems)
        .set({ status: 'resolved', updatedAt: new Date() })
        .where(eq(actionItems.sourceKey, row.sourceKey));
    }
  }
}

async function syncBookingApprovals(session: AdminSession): Promise<void> {
  const [pendingBookings, paymentReviews] = await Promise.all([
    listPendingBookingApprovalsForSync(session),
    listPendingPaymentReviews(session),
  ]);

  const bookingIdsWithPaymentProof = new Set(
    paymentReviews
      .filter((item) => item.bookingId)
      .map((item) => item.bookingId as string),
  );

  const activeKeys = new Set<string>();
  for (const booking of pendingBookings) {
    if (bookingIdsWithPaymentProof.has(booking.id)) continue;
    const sourceKey = `booking_approval:${booking.id}`;
    activeKeys.add(sourceKey);
    await upsertActionItem({
      type: 'booking_approval',
      title: `${booking.customerName} · Booking pending approval`,
      pgId: booking.pgId,
      amount: null,
      priority: 'high',
      sourceKey,
      metadata: {
        pgName: formatPgDisplayName(booking.pgName),
        bookingId: booking.id,
        bookingCode: booking.bookingCode,
      },
    });
  }

  const stale = await db
    .select({ sourceKey: actionItems.sourceKey })
    .from(actionItems)
    .where(
      and(
        eq(actionItems.type, 'booking_approval'),
        inArray(actionItems.status, ['open', 'in_progress']),
      ),
    );

  for (const row of stale) {
    if (!activeKeys.has(row.sourceKey)) {
      await db
        .update(actionItems)
        .set({ status: 'resolved', updatedAt: new Date() })
        .where(eq(actionItems.sourceKey, row.sourceKey));
    }
  }
}

async function resolveMaintenanceActionItems(): Promise<void> {
  await db
    .update(actionItems)
    .set({ status: 'resolved', updatedAt: new Date() })
    .where(
      and(
        eq(actionItems.type, 'maintenance_issue'),
        inArray(actionItems.status, ['open', 'in_progress']),
      ),
    );

  await db
    .update(unresolvedActions)
    .set({ status: 'CLOSED', resolvedAt: new Date(), updatedAt: new Date() })
    .where(
      and(
        eq(unresolvedActions.actionType, 'maintenance_approval'),
        eq(unresolvedActions.status, 'OPEN'),
      ),
    );
}

async function syncDepositCollectionDue(session: AdminSession): Promise<void> {
  const { listOutstandingDeposits } = await import('./depositCollection');
  const today = formatDate(new Date());
  const rows = await listOutstandingDeposits();

  for (const row of rows) {
    if (!sessionCanAccessPg(session, row.pgId)) continue;
    const daysUntilDue = row.depositDueDate ? diffDays(today, row.depositDueDate) : 99;
    const isOverdue = row.depositCollectionStatus === 'overdue';
    await upsertActionItem({
      type: 'deposit_collection_due',
      title: `${row.customerFullName} · Deposit due ${isOverdue ? '(overdue)' : ''}`.trim(),
      pgId: row.pgId,
      residentId: row.customerId,
      amount: row.depositDuePaise,
      dueDate: row.depositDueDate,
      priority: isOverdue ? 'high' : daysUntilDue <= 7 ? 'medium' : 'low',
      sourceKey: `deposit_due:${row.bookingId}`,
      metadata: {
        residentName: row.customerFullName,
        residentPhone: row.customerPhone,
        pgName: formatPgDisplayName(row.pgName),
        roomNumber: row.roomNumber,
        bedCode: row.bedCode,
        bookingId: row.bookingId,
        isOverdue,
      },
    });
  }
}

export async function syncActionItems(session: AdminSession): Promise<void> {
  await repairTerminalCheckoutOperations();
  await resolveStaleBillingActionItems();
  await resolveStaleFinancialAuditActionItems();
  await resolveStaleKycActionItems();
  await resolveStaleVacatingActionItems();
  await resolveFixedStayCheckoutActionItems();
  await resolveStaleRefundAndCheckoutActionItems();
  await resolveMaintenanceActionItems();
  await Promise.all([
    syncRentDue(session),
    syncElectricityDue(session),
    syncKycPending(session),
    syncVacatingAlerts(session),
    syncVacatingDateChangeRequests(session),
    syncCheckoutReviewActionItems(session),
    syncRefundsPending(session),
    syncDepositCollectionDue(session),
    syncPaymentReviews(session),
    syncBookingApprovals(session),
    syncResidentRequestActionItems(),
  ]);
  const openItems = await listOpenActionItems(session);
  await syncAdminNotificationsFromActionItems(openItems);
  await archiveNotificationsWithoutOpenTasks();
  await syncUnresolvedActionsFromDomain(session);
}

/** Unscoped super-admin session for cron jobs that sync all PGs. */
function cronAdminSession(): AdminSession {
  return {
    kind: 'admin',
    sessionId: 'cron',
    adminId: 'cron',
    email: 'cron@system',
    fullName: 'Cron',
    role: 'super_admin',
    pgScope: [],
    mustChangePassword: false,
    rememberMe: false,
    expiresAt: new Date(Date.now() + 86_400_000),
  };
}

export async function syncActionItemsForCron(): Promise<void> {
  await syncActionItems(cronAdminSession());
}

/** Notification layer only — use after partial action_item updates. */
export async function refreshAdminNotificationsFromActionItems(): Promise<void> {
  const openItems = await listOpenActionItems(cronAdminSession());
  await syncAdminNotificationsFromActionItems(openItems);
  await archiveNotificationsWithoutOpenTasks();
}

function mapRow(
  row: typeof actionItems.$inferSelect & {
    pgName: string;
    residentName: string | null;
    roomNumber: string | null;
    bedCode: string | null;
  },
): ActionItemRow {
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    pgId: row.pgId,
    roomId: row.roomId,
    bedId: row.bedId,
    residentId: row.residentId,
    amount: row.amount,
    dueDate: row.dueDate,
    status: row.status,
    priority: row.priority,
    sourceKey: row.sourceKey,
    metadata: (row.metadata ?? {}) as ActionItemMetadata,
    createdAt: row.createdAt,
    pgName: row.pgName,
    residentName: row.residentName,
    roomNumber: row.roomNumber,
    bedCode: row.bedCode,
  };
}

export async function listOpenActionItems(session: AdminSession): Promise<ActionItemRow[]> {
  return listOpenActionItemsFiltered(session);
}

/** Read-only open action items for Owner OS (cron-scoped, no sync side effects). */
export async function listOpenActionItemsForOwnerRead(): Promise<ActionItemRow[]> {
  return listOpenActionItems(cronAdminSession());
}

export async function listOpenActionItemsByType(
  session: AdminSession,
  type: ActionItemRow['type'],
): Promise<ActionItemRow[]> {
  return listOpenActionItemsFiltered(session, type);
}

/** Top N oldest open action items (for overview queue). */
export async function listOldestPendingActionItems(
  session: AdminSession,
  limit = 5,
): Promise<Array<ActionItemRow & { ageDays: number }>> {
  const today = todayString();
  const items = await listOpenActionItemsFiltered(session);
  return items
    .map((item) => ({
      ...item,
      ageDays: Math.max(0, diffDays(formatDate(item.createdAt), today)),
    }))
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
    .slice(0, limit);
}

async function listOpenActionItemsFiltered(
  session: AdminSession,
  type?: ActionItemRow['type'],
): Promise<ActionItemRow[]> {
  const conditions = [inArray(actionItems.status, ['open', 'in_progress'])];
  if (type) conditions.push(eq(actionItems.type, type));

  const dismissalIndex = await loadOperationsQueueDismissalIndex();

  const rows = await db
    .select({
      item: actionItems,
      pgName: pgs.name,
      residentName: customers.fullName,
      roomNumber: rooms.roomNumber,
      bedCode: beds.bedCode,
    })
    .from(actionItems)
    .innerJoin(pgs, eq(pgs.id, actionItems.pgId))
    .leftJoin(customers, eq(customers.id, actionItems.residentId))
    .leftJoin(beds, eq(beds.id, actionItems.bedId))
    .leftJoin(rooms, eq(rooms.id, actionItems.roomId))
    .where(and(...conditions))
    .orderBy(
      sql`CASE ${actionItems.priority} WHEN 'high' THEN 0 WHEN 'medium' THEN 1 ELSE 2 END`,
      desc(actionItems.createdAt),
    );

  return rows
    .filter((r) => sessionCanAccessPg(session, r.item.pgId))
    .filter(
      (r) =>
        !r.item.residentId ||
        !isDismissedFromOperationsQueue(dismissalIndex, {
          customerId: r.item.residentId,
          bookingId: (r.item.metadata as ActionItemMetadata).bookingId ?? undefined,
        }),
    )
    .map((r) =>
      mapRow({
        ...r.item,
        pgName: formatPgDisplayName(r.pgName),
        residentName: r.residentName ?? (r.item.metadata as ActionItemMetadata).residentName ?? null,
        roomNumber: r.roomNumber ?? (r.item.metadata as ActionItemMetadata).roomNumber ?? null,
        bedCode: r.bedCode ?? (r.item.metadata as ActionItemMetadata).bedCode ?? null,
      }),
    );
}

export async function getActionItemDetail(
  session: AdminSession,
  actionItemId: string,
): Promise<ActionItemDetail | null> {
  const [row] = await db
    .select({
      item: actionItems,
      pgName: pgs.name,
      residentName: customers.fullName,
      residentPhone: customers.phone,
      residentEmail: customers.email,
      roomNumber: rooms.roomNumber,
      bedCode: beds.bedCode,
    })
    .from(actionItems)
    .innerJoin(pgs, eq(pgs.id, actionItems.pgId))
    .leftJoin(customers, eq(customers.id, actionItems.residentId))
    .leftJoin(beds, eq(beds.id, actionItems.bedId))
    .leftJoin(rooms, eq(rooms.id, actionItems.roomId))
    .where(eq(actionItems.id, actionItemId))
    .limit(1);

  if (!row || !sessionCanAccessPg(session, row.item.pgId)) return null;

  const meta = (row.item.metadata ?? {}) as ActionItemMetadata;
  const base = mapRow({
    ...row.item,
    pgName: formatPgDisplayName(row.pgName),
    residentName: row.residentName ?? meta.residentName ?? null,
    roomNumber: row.roomNumber ?? meta.roomNumber ?? null,
    bedCode: row.bedCode ?? meta.bedCode ?? null,
  });

  const ledgerEntries: ActionItemDetail['ledgerEntries'] = [];
  const bookingId = meta.bookingId;

  if (bookingId) {
    const rentRows = await db
      .select({
        id: rentInvoices.id,
        billingMonth: rentInvoices.billingMonth,
        rentPaise: rentInvoices.rentPaise,
        status: rentInvoices.status,
        dueDate: rentInvoices.dueDate,
      })
      .from(rentInvoices)
      .where(eq(rentInvoices.bookingId, bookingId))
      .orderBy(desc(rentInvoices.billingMonth))
      .limit(6);

    for (const inv of rentRows) {
      ledgerEntries.push({
        id: inv.id,
        label: `Rent ${inv.billingMonth.slice(0, 7)}`,
        amountPaise: inv.rentPaise,
        date: inv.dueDate ?? inv.billingMonth,
        kind: inv.status,
      });
    }

    const depositRows = await db
      .select({
        id: depositLedger.id,
        amountPaise: depositLedger.amountPaise,
        entryKind: depositLedger.entryKind,
        createdAt: depositLedger.createdAt,
      })
      .from(depositLedger)
      .where(eq(depositLedger.bookingId, bookingId))
      .orderBy(desc(depositLedger.createdAt))
      .limit(6);

    for (const entry of depositRows) {
      ledgerEntries.push({
        id: entry.id,
        label: `Deposit ${entry.entryKind}`,
        amountPaise: entry.amountPaise,
        date: formatDate(entry.createdAt),
        kind: entry.entryKind,
      });
    }
  }

  const phone = row.residentPhone ?? meta.residentPhone ?? null;
  const email = row.residentEmail ?? meta.residentEmail ?? null;

  const availableActions: ActionItemDetail['availableActions'] = [];

  if (phone && ['rent_due', 'electricity_due', 'kyc_pending'].includes(base.type)) {
    availableActions.push({ type: 'send_whatsapp', label: 'Send WhatsApp' });
  }
  if (email) {
    availableActions.push({ type: 'send_email', label: 'Send email' });
  }
  if (
    base.residentId &&
    base.amount &&
    ['rent_due', 'electricity_due'].includes(base.type)
  ) {
    availableActions.push({ type: 'generate_payment_link', label: 'Generate payment link' });
    availableActions.push({ type: 'open_payment_qr', label: 'Open UPI QR' });
  }
  if (base.residentId) {
    availableActions.push({
      type: 'view_ledger',
      label: 'View resident',
      href: `/admin/residents/${base.residentId}`,
    });
  }
  if (base.type === 'payment_received') {
    const reviewHref =
      typeof meta.paymentReviewKey === 'string' && meta.paymentReviewKey.length > 0
        ? paymentApprovalDeepLink(meta.paymentReviewKey)
        : '/admin/operations?filter=waiting_for_approval';
    availableActions.push({
      type: 'view_ledger',
      label: 'Review payment',
      href: reviewHref,
    });
  }
  if (base.type === 'kyc_pending' && meta.submissionId) {
    availableActions.push({
      type: 'view_ledger',
      label: 'Review KYC',
      href: `/admin/residents/kyc/${meta.submissionId}`,
    });
  }
  if (base.type === 'vacating_alert') {
    const settlementId =
      typeof meta.settlementId === 'string' && meta.settlementId.length > 0
        ? meta.settlementId
        : null;
    availableActions.push({
      type: 'view_ledger',
      label: settlementId ? 'Open checkout settlement' : 'Vacating queue',
      href: settlementId
        ? `/admin/checkout-settlements/${settlementId}`
        : '/admin/vacating',
    });
  }
  if (base.type === 'refund_pending' && meta.bookingId) {
    availableActions.push({
      type: 'view_ledger',
      label: 'Process refund',
      href: refundConsoleHref(meta.bookingId),
    });
  }
  if (base.type === 'fixed_stay_checkout_due') {
    const settlementId =
      typeof meta.settlementId === 'string' && meta.settlementId.length > 0
        ? meta.settlementId
        : null;
    availableActions.push({
      type: 'view_ledger',
      label: settlementId ? 'Open checkout settlement' : 'Checkout settlements',
      href: settlementId
        ? `/admin/checkout-settlements/${settlementId}`
        : '/admin/checkout-settlements?tab=awaiting_resident',
    });
  }
  if (
    (base.type === 'deposit_refund_request' ||
      base.type === 'refund_request_submitted' ||
      base.type === 'extension_request') &&
    (meta.requestId || meta.settlementId)
  ) {
    const settlementId =
      typeof meta.settlementId === 'string' && meta.settlementId.length > 0
        ? meta.settlementId
        : null;
    availableActions.push({
      type: 'view_ledger',
      label: settlementId ? 'Review checkout' : 'Review request',
      href: settlementId
        ? `/admin/checkout-settlements/${settlementId}`
        : '/admin/requests',
    });
  }
  if (base.status !== 'resolved') {
    availableActions.push({ type: 'mark_resolved', label: 'Mark resolved' });
  }

  return {
    ...base,
    residentPhone: phone,
    residentEmail: email,
    ledgerEntries,
    availableActions: availableActions.filter((a) => canRunActionItemType(session.role, a.type)),
  };
}

export async function updateActionItemStatus(
  session: AdminSession,
  actionItemId: string,
  status: 'open' | 'in_progress' | 'resolved',
): Promise<{ ok: boolean; message?: string }> {
  const [existing] = await db
    .select({ pgId: actionItems.pgId, sourceKey: actionItems.sourceKey })
    .from(actionItems)
    .where(eq(actionItems.id, actionItemId))
    .limit(1);

  if (!existing || !sessionCanAccessPg(session, existing.pgId)) {
    return { ok: false, message: 'Action item not found.' };
  }

  await db
    .update(actionItems)
    .set({ status, updatedAt: new Date() })
    .where(eq(actionItems.id, actionItemId));

  if (status === 'resolved') {
    await resolveAction({ sourceKey: `unresolved:${existing.sourceKey}` });
  }

  return { ok: true };
}

export async function getPgQrForPurpose(
  pgId: string,
  purpose: 'rent' | 'electricity' | 'deposit' | 'combined',
): Promise<{ qrUrl: string; upiId: string | null } | null> {
  const { getElectricityDailyCategory, getRentDepositBookingCategory } = await import(
    '@/src/services/pgPaymentDefaults'
  );

  if (purpose === 'electricity') {
    const category = await getElectricityDailyCategory(pgId);
    if (!category) return null;
    return { qrUrl: category.qrCodeImageUrl, upiId: category.upiId };
  }

  const category = await getRentDepositBookingCategory(pgId);
  if (!category) return null;
  return { qrUrl: category.qrCodeImageUrl, upiId: category.upiId };
}
