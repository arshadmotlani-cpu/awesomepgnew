import { desc, eq, isNull, sql } from 'drizzle-orm';
import { db } from '@/src/db/client';
import {
  bedReservations,
  beds,
  bookings,
  checkoutSettlements,
  electricityBills,
  electricityInvoices,
  financialInvoices,
  floors,
  paymentLinks,
  pgPaymentRecords,
  pgs,
  playstationMemberships,
  rentInvoices,
  residentRequests,
  rooms,
  stayExtensions,
  vacatingDateChangeRequests,
  vacatingRequests,
} from '@/src/db/schema';
import { adminCanAccessPg } from '@/src/lib/auth/roles';
import type { AdminSession } from '@/src/lib/auth/session';

export class AdminPgAccessError extends Error {
  constructor(message = 'Access denied for this PG.') {
    super(message);
    this.name = 'AdminPgAccessError';
  }
}

export function assertAdminCanAccessPg(session: AdminSession, pgId: string): void {
  if (!adminCanAccessPg({ role: session.role, pgScope: session.pgScope }, pgId)) {
    throw new AdminPgAccessError();
  }
}

/** Super Admin sees every PG. Other roles see only `pgScope`. */
export function adminScopedPgIds(
  session: Pick<AdminSession, 'role' | 'pgScope'>,
): string[] | undefined {
  if (session.role === 'super_admin') return undefined;
  return session.pgScope ?? [];
}

export function filterRowsByAdminPgScope<T extends { pgId: string }>(
  session: Pick<AdminSession, 'role' | 'pgScope'>,
  rows: T[],
): T[] {
  if (session.role === 'super_admin') return rows;
  return rows.filter((row) =>
    adminCanAccessPg({ role: session.role, pgScope: session.pgScope }, row.pgId),
  );
}

const PG_SCOPE_UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function scopedPgUuidArraySql(pgIds: string[]) {
  if (pgIds.length === 0 || pgIds.some((id) => !PG_SCOPE_UUID_RE.test(id))) {
    return null;
  }
  return sql.raw(`'{${pgIds.join(',')}}'::uuid[]`);
}

/** Super Admin is unrestricted. Other roles must match `pgScope`. */
export function adminPgIdInScopeSql(
  pgIdColumn: unknown,
  session?: Pick<AdminSession, 'role' | 'pgScope'>,
) {
  if (!session || session.role === 'super_admin') return sql`true`;
  const pgIdArray = scopedPgUuidArraySql(session.pgScope ?? []);
  if (!pgIdArray) return sql`false`;
  return sql`${pgIdColumn} = ANY(${pgIdArray})`;
}

/** Restrict a bookings-joined query to the signed-in admin's PGs. */
export function adminBookingInScopeSql(
  session?: Pick<AdminSession, 'role' | 'pgScope'>,
) {
  if (!session || session.role === 'super_admin') return sql`true`;
  const pgIdArray = scopedPgUuidArraySql(session.pgScope ?? []);
  if (!pgIdArray) return sql`false`;
  return sql`EXISTS (
    SELECT 1
    FROM bed_reservations br
    INNER JOIN beds b ON b.id = br.bed_id
    INNER JOIN rooms r ON r.id = b.room_id
    INNER JOIN floors f ON f.id = r.floor_id
    WHERE br.booking_id = ${bookings.id}
      AND f.pg_id = ANY(${pgIdArray})
  )`;
}

export async function resolvePgIdForBooking(bookingId: string): Promise<string | null> {
  const [row] = await db
    .select({ pgId: floors.pgId })
    .from(bedReservations)
    .innerJoin(beds, eq(beds.id, bedReservations.bedId))
    .innerJoin(rooms, eq(rooms.id, beds.roomId))
    .innerJoin(floors, eq(floors.id, rooms.floorId))
    .where(eq(bedReservations.bookingId, bookingId))
    .limit(1);
  return row?.pgId ?? null;
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function assertAdminBookingAccess(
  session: AdminSession,
  bookingId: string,
): Promise<{ pgId: string; customerId: string }> {
  if (!UUID_RE.test(bookingId.trim())) {
    throw new AdminPgAccessError('Booking not found.');
  }
  const [booking] = await db
    .select({ customerId: bookings.customerId })
    .from(bookings)
    .where(eq(bookings.id, bookingId))
    .limit(1);
  if (!booking) throw new AdminPgAccessError('Booking not found.');
  const pgId = await resolvePgIdForBooking(bookingId);
  if (!pgId) throw new AdminPgAccessError('Could not resolve PG for booking.');
  assertAdminCanAccessPg(session, pgId);
  return { pgId, customerId: booking.customerId };
}

export async function assertAdminBookingCodeAccess(
  session: AdminSession,
  bookingCode: string,
): Promise<{ bookingId: string; pgId: string }> {
  const [booking] = await db
    .select({ id: bookings.id })
    .from(bookings)
    .where(eq(bookings.bookingCode, bookingCode))
    .limit(1);
  if (!booking) throw new AdminPgAccessError('Booking not found.');
  const { pgId } = await assertAdminBookingAccess(session, booking.id);
  return { bookingId: booking.id, pgId };
}

export async function assertAdminResidentRequestAccess(
  session: AdminSession,
  requestId: string,
): Promise<{ pgId: string; bookingId: string }> {
  const [row] = await db
    .select({ pgId: residentRequests.pgId, bookingId: residentRequests.bookingId })
    .from(residentRequests)
    .where(eq(residentRequests.id, requestId))
    .limit(1);
  if (!row) throw new AdminPgAccessError('Request not found.');
  assertAdminCanAccessPg(session, row.pgId);
  return { pgId: row.pgId, bookingId: row.bookingId };
}

export async function assertAdminVacatingRequestAccess(
  session: AdminSession,
  requestId: string,
): Promise<{ pgId: string; bookingId: string }> {
  const [row] = await db
    .select({ bookingId: vacatingRequests.bookingId })
    .from(vacatingRequests)
    .where(eq(vacatingRequests.id, requestId))
    .limit(1);
  if (!row) throw new AdminPgAccessError('Vacating request not found.');
  const { pgId } = await assertAdminBookingAccess(session, row.bookingId);
  return { pgId, bookingId: row.bookingId };
}

export async function assertAdminFinancialInvoiceAccess(
  session: AdminSession,
  invoiceId: string,
): Promise<{ pgId: string }> {
  const [row] = await db
    .select({ pgId: financialInvoices.pgId })
    .from(financialInvoices)
    .where(eq(financialInvoices.id, invoiceId))
    .limit(1);
  if (!row) throw new AdminPgAccessError('Invoice not found.');
  assertAdminCanAccessPg(session, row.pgId);
  return { pgId: row.pgId };
}

export async function assertAdminRentInvoiceAccess(
  session: AdminSession,
  invoiceId: string,
): Promise<{ pgId: string }> {
  const [row] = await db
    .select({ pgId: rentInvoices.pgId })
    .from(rentInvoices)
    .where(eq(rentInvoices.id, invoiceId))
    .limit(1);
  if (!row) throw new AdminPgAccessError('Invoice not found.');
  assertAdminCanAccessPg(session, row.pgId);
  return { pgId: row.pgId };
}

export async function assertAdminCustomerBookingAccess(
  session: AdminSession,
  customerId: string,
  bookingId?: string | null,
): Promise<{ pgId: string; bookingId: string }> {
  if (bookingId) {
    const [row] = await db
      .select({ customerId: bookings.customerId })
      .from(bookings)
      .where(eq(bookings.id, bookingId))
      .limit(1);
    if (!row || row.customerId !== customerId) {
      throw new AdminPgAccessError('Booking does not belong to resident.');
    }
    const { pgId } = await assertAdminBookingAccess(session, bookingId);
    return { pgId, bookingId };
  }

  const [row] = await db
    .select({ bookingId: bookings.id })
    .from(bookings)
    .where(eq(bookings.customerId, customerId))
    .orderBy(desc(bookings.createdAt))
    .limit(1);
  if (!row) throw new AdminPgAccessError('No booking found for resident.');
  const { pgId } = await assertAdminBookingAccess(session, row.bookingId);
  return { pgId, bookingId: row.bookingId };
}

// ── Checks on the record being acted on ──────────────────────────────────────
// Never trust a pgId sent by the browser: derive it from the record itself.
// Super Admin is unrestricted and skips the lookup.

async function assertScopedRecord(
  session: AdminSession,
  id: string,
  label: string,
  load: () => Promise<{ pgId: string | null }[]>,
): Promise<void> {
  if (session.role === 'super_admin') return;
  if (!UUID_RE.test(id)) throw new AdminPgAccessError(`${label} not found.`);
  const [row] = await load();
  if (!row?.pgId) throw new AdminPgAccessError(`${label} not found.`);
  assertAdminCanAccessPg(session, row.pgId);
}

export async function assertAdminBookingScope(
  session: AdminSession,
  bookingId: string,
): Promise<void> {
  if (session.role === 'super_admin') return;
  await assertAdminBookingAccess(session, bookingId);
}

/** The resident (and booking, when given) must belong to one of the admin's PGs. */
export async function assertAdminResidentScope(
  session: AdminSession,
  customerId: string,
  bookingId?: string | null,
): Promise<void> {
  if (session.role === 'super_admin') return;
  if (!UUID_RE.test(customerId)) throw new AdminPgAccessError('Resident not found.');
  await assertAdminCustomerBookingAccess(session, customerId, bookingId);
}

export function assertAdminRoomScope(session: AdminSession, roomId: string): Promise<void> {
  return assertScopedRecord(session, roomId, 'Room', () =>
    db
      .select({ pgId: floors.pgId })
      .from(rooms)
      .innerJoin(floors, eq(floors.id, rooms.floorId))
      .where(eq(rooms.id, roomId))
      .limit(1),
  );
}

export async function assertAdminCheckoutSettlementScope(
  session: AdminSession,
  settlementId: string,
): Promise<void> {
  if (session.role === 'super_admin') return;
  if (!UUID_RE.test(settlementId)) throw new AdminPgAccessError('Settlement not found.');
  const [row] = await db
    .select({ bookingId: checkoutSettlements.bookingId })
    .from(checkoutSettlements)
    .where(eq(checkoutSettlements.id, settlementId))
    .limit(1);
  if (!row) throw new AdminPgAccessError('Settlement not found.');
  await assertAdminBookingAccess(session, row.bookingId);
}

export function assertAdminElectricityBillScope(
  session: AdminSession,
  billId: string,
): Promise<void> {
  return assertScopedRecord(session, billId, 'Electricity bill', () =>
    db
      .select({ pgId: electricityBills.pgId })
      .from(electricityBills)
      .where(eq(electricityBills.id, billId))
      .limit(1),
  );
}

export function assertAdminElectricityInvoiceScope(
  session: AdminSession,
  invoiceId: string,
): Promise<void> {
  return assertScopedRecord(session, invoiceId, 'Invoice', () =>
    db
      .select({ pgId: electricityBills.pgId })
      .from(electricityInvoices)
      .innerJoin(electricityBills, eq(electricityBills.id, electricityInvoices.electricityBillId))
      .where(eq(electricityInvoices.id, invoiceId))
      .limit(1),
  );
}

export function assertAdminRentInvoiceScope(
  session: AdminSession,
  invoiceId: string,
): Promise<void> {
  return assertScopedRecord(session, invoiceId, 'Invoice', () =>
    db
      .select({ pgId: rentInvoices.pgId })
      .from(rentInvoices)
      .where(eq(rentInvoices.id, invoiceId))
      .limit(1),
  );
}

export function assertAdminPaymentRecordScope(
  session: AdminSession,
  recordId: string,
): Promise<void> {
  return assertScopedRecord(session, recordId, 'Payment', () =>
    db
      .select({ pgId: pgPaymentRecords.pgId })
      .from(pgPaymentRecords)
      .where(eq(pgPaymentRecords.id, recordId))
      .limit(1),
  );
}

export function assertAdminPaymentLinkScope(
  session: AdminSession,
  linkId: string,
): Promise<void> {
  return assertScopedRecord(session, linkId, 'Payment link', () =>
    db
      .select({ pgId: paymentLinks.pgId })
      .from(paymentLinks)
      .where(eq(paymentLinks.id, linkId))
      .limit(1),
  );
}

export async function assertAdminStayExtensionScope(
  session: AdminSession,
  extensionId: string,
): Promise<void> {
  if (session.role === 'super_admin') return;
  if (!UUID_RE.test(extensionId)) throw new AdminPgAccessError('Extension not found.');
  const [row] = await db
    .select({ bookingId: stayExtensions.bookingId })
    .from(stayExtensions)
    .where(eq(stayExtensions.id, extensionId))
    .limit(1);
  if (!row) throw new AdminPgAccessError('Extension not found.');
  await assertAdminBookingAccess(session, row.bookingId);
}

export function assertAdminPlaystationMembershipScope(
  session: AdminSession,
  membershipId: string,
): Promise<void> {
  return assertScopedRecord(session, membershipId, 'Membership', () =>
    db
      .select({ pgId: playstationMemberships.pgId })
      .from(playstationMemberships)
      .where(eq(playstationMemberships.id, membershipId))
      .limit(1),
  );
}

export async function assertAdminVacatingDateChangeScope(
  session: AdminSession,
  changeRequestId: string,
): Promise<void> {
  if (session.role === 'super_admin') return;
  if (!UUID_RE.test(changeRequestId)) throw new AdminPgAccessError('Request not found.');
  const [row] = await db
    .select({ bookingId: vacatingDateChangeRequests.bookingId })
    .from(vacatingDateChangeRequests)
    .where(eq(vacatingDateChangeRequests.id, changeRequestId))
    .limit(1);
  if (!row) throw new AdminPgAccessError('Request not found.');
  await assertAdminBookingAccess(session, row.bookingId);
}

/** Runs that touch every property need access to every property. */
export async function assertAdminAllPgsScope(session: AdminSession): Promise<void> {
  if (session.role === 'super_admin') return;
  const active = await db.select({ id: pgs.id }).from(pgs).where(isNull(pgs.archivedAt));
  if (!active.every((pg) => adminCanAccessPg(session, pg.id))) {
    throw new AdminPgAccessError(
      'This runs across all PGs. Ask an admin with access to every PG.',
    );
  }
}
