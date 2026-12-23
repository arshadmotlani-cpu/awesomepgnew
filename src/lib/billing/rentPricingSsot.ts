/**
 * Rent pricing SSOT: bed_prices / negotiated room config → billing profile → invoice.
 * Booking pricing snapshots are historical — never preferred over current catalog.
 */
import { and, eq, inArray, ne, sql } from 'drizzle-orm';
import { db } from '@/src/db/client';
import {
  bedReservations,
  beds,
  bookings,
  customers,
  floors,
  rentInvoices,
  residentBillingProfiles,
  roomChangeRequests,
  rooms,
} from '@/src/db/schema';
import type { PricingSnapshot } from '@/src/db/schema/bookings';
import {
  getRoomBillingConfig,
  getRoomBillingConfigForBed,
  resolvePrivateRoomRentPaise,
} from '@/src/lib/billing/roomBilling';
import {
  isActiveResidentFilter,
  isProductionBookingFilter,
  isProductionCustomerFilter,
} from '@/src/lib/billing/productionDataFilter';
import { firstOfMonth } from '@/src/services/billing';
import { loadBedPrice } from '@/src/services/pricing';
import { getRoomConfigurationEffectiveOn } from '@/src/services/roomConfigurationSchedule';
import { getBillingProfileForBooking } from '@/src/services/residentBillingProfiles';

export type RentPricingSource =
  | 'bed_price'
  | 'room_configuration_schedule'
  | 'private_room_config'
  | 'billing_profile'
  | 'room_change_frozen_quote'
  | 'pricing_snapshot'
  | 'none';

function hasPostgresCode(error: unknown, code: string): boolean {
  let current: unknown = error;
  for (let depth = 0; depth < 6 && current; depth += 1) {
    if (
      typeof current === 'object' &&
      current !== null &&
      'code' in current &&
      (current as { code?: string }).code === code
    ) {
      return true;
    }
    current =
      typeof current === 'object' && current !== null
        ? (current as { cause?: unknown }).cause
        : null;
  }
  return false;
}

function monthlyRentFromSnapshot(snapshot: PricingSnapshot | null): number {
  if (!snapshot || !Array.isArray(snapshot.perBed)) return 0;
  return snapshot.perBed.reduce((acc, bed) => acc + (bed.monthlyRatePaise ?? 0), 0);
}

async function activeBedIdForBooking(bookingId: string): Promise<string | null> {
  const [row] = await db
    .select({ bedId: beds.id })
    .from(bedReservations)
    .innerJoin(beds, eq(beds.id, bedReservations.bedId))
    .where(
      and(
        eq(bedReservations.bookingId, bookingId),
        eq(bedReservations.kind, 'primary'),
        eq(bedReservations.status, 'active'),
      ),
    )
    .orderBy(
      sql`(CURRENT_DATE <@ ${bedReservations.stayRange}) DESC`,
      sql`lower(${bedReservations.stayRange}) DESC`,
    )
    .limit(1);
  return row?.bedId ?? null;
}

async function roomIdForBed(bedId: string): Promise<string | null> {
  const [row] = await db
    .select({ roomId: beds.roomId })
    .from(beds)
    .where(eq(beds.id, bedId))
    .limit(1);
  return row?.roomId ?? null;
}

/** Resolve monthly rent from the canonical pricing chain for a billing month. */
export async function resolveMonthlyRentPaiseForBooking(
  bookingId: string,
  billingMonth: string,
): Promise<{ rentPaise: number; source: RentPricingSource }> {
  const month = firstOfMonth(billingMonth);
  let pendingTransfer:
    | {
        expectedTransferDate: string | null;
        quoteSnapshot: unknown;
      }
    | undefined;
  try {
    [pendingTransfer] = await db
      .select({
        expectedTransferDate: roomChangeRequests.expectedTransferDate,
        quoteSnapshot: roomChangeRequests.quoteSnapshot,
      })
      .from(roomChangeRequests)
      .where(
        and(
          eq(roomChangeRequests.bookingId, bookingId),
          sql`${roomChangeRequests.workflowState} IN ('TARGET_HELD', 'PAYMENT_PENDING', 'READY_TO_TRANSFER', 'TRANSFERRING')`,
          // An accepted move stays open until completed or cancelled, so rent keeps
          // following the scheduled date while staff verification is pending.
          sql`(
            ${roomChangeRequests.workflowState} IN ('READY_TO_TRANSFER', 'TRANSFERRING')
            OR ${roomChangeRequests.expiresAt} > now()
            OR (
              ${roomChangeRequests.settledAt} IS NOT NULL
              AND ${roomChangeRequests.settledAt} <= ${roomChangeRequests.expiresAt}
            )
          )`,
        ),
      )
      .limit(1);
  } catch (error) {
    // Rolling deploy compatibility: the pre-deploy production certification
    // runs new code immediately before migration 0149 is applied.
    if (!hasPostgresCode(error, '42703')) throw error;
  }
  const transferQuote = pendingTransfer?.quoteSnapshot as {
    newMonthlyRentPaise?: number;
  } | null;
  if (
    pendingTransfer?.expectedTransferDate &&
    firstOfMonth(pendingTransfer.expectedTransferDate) <= month &&
    (transferQuote?.newMonthlyRentPaise ?? 0) > 0
  ) {
    return {
      rentPaise: transferQuote!.newMonthlyRentPaise!,
      source: 'room_change_frozen_quote',
    };
  }
  const bedId = await activeBedIdForBooking(bookingId);

  const [booking] = await db
    .select({ pricingSnapshot: bookings.pricingSnapshot })
    .from(bookings)
    .where(eq(bookings.id, bookingId))
    .limit(1);
  const snapshotRent = monthlyRentFromSnapshot(
    (booking?.pricingSnapshot as PricingSnapshot | null) ?? null,
  );

  const profile = await getBillingProfileForBooking(bookingId);
  const profileRent = profile?.rentAmountPaise ?? 0;

  if (bedId) {
    const roomConfig = await getRoomBillingConfigForBed(bedId);
    if (roomConfig?.billingMode === 'private_room') {
      const fullConfig = await getRoomBillingConfig(roomConfig.roomId);
      if (fullConfig) {
        const configRent = fullConfig.privateRoomMonthlyRentPaise ?? 0;
        if (configRent > 0) {
          return { rentPaise: configRent, source: 'private_room_config' };
        }
        const negotiated = resolvePrivateRoomRentPaise(
          fullConfig,
          profileRent,
          snapshotRent,
        );
        if (negotiated > 0) {
          return { rentPaise: negotiated, source: 'private_room_config' };
        }
      }
    }

    const roomId = await roomIdForBed(bedId);
    if (roomId) {
      const config = await getRoomConfigurationEffectiveOn(roomId, month);
      if (config.fromSchedule && config.pricing.monthlyRatePaise > 0) {
        return {
          rentPaise: config.pricing.monthlyRatePaise,
          source: 'room_configuration_schedule',
        };
      }
    }

    const bedPrice = await loadBedPrice(bedId, month);
    if (bedPrice && bedPrice.monthlyRatePaise > 0) {
      return { rentPaise: bedPrice.monthlyRatePaise, source: 'bed_price' };
    }
  }

  if (profileRent > 0) {
    return { rentPaise: profileRent, source: 'billing_profile' };
  }

  if (snapshotRent > 0) {
    return { rentPaise: snapshotRent, source: 'pricing_snapshot' };
  }

  return { rentPaise: 0, source: 'none' };
}

function isCanonicalSource(source: RentPricingSource): boolean {
  return (
    source === 'bed_price' ||
    source === 'room_configuration_schedule' ||
    source === 'private_room_config' ||
    source === 'room_change_frozen_quote'
  );
}

/** Write profile rent from bed_prices / room config (never from stale snapshot). */
export async function syncBillingProfileRentFromSsot(
  bookingId: string,
  billingMonth: string,
): Promise<{ rentPaise: number; source: RentPricingSource; updated: boolean }> {
  const resolved = await resolveMonthlyRentPaiseForBooking(bookingId, billingMonth);
  if (!isCanonicalSource(resolved.source) || resolved.rentPaise <= 0) {
    return { ...resolved, updated: false };
  }

  const profile = await getBillingProfileForBooking(bookingId);
  if (!profile) {
    return { ...resolved, updated: false };
  }

  if (profile.rentAmountPaise === resolved.rentPaise) {
    return { ...resolved, updated: false };
  }

  await db
    .update(residentBillingProfiles)
    .set({ rentAmountPaise: resolved.rentPaise, updatedAt: new Date() })
    .where(eq(residentBillingProfiles.bookingId, bookingId));

  return { ...resolved, updated: true };
}

export type StaleBillingProfileRow = {
  bookingId: string;
  customerName: string;
  roomNumber: string;
  profileRentPaise: number;
  expectedRentPaise: number;
  expectedSource: RentPricingSource;
};

/** One resident whose profile rent diverges from bed_prices / room config. */
export async function findStaleBillingProfile(
  bookingId: string,
  billingMonth: string,
  meta?: { customerName: string; roomNumber: string },
): Promise<StaleBillingProfileRow | null> {
  const resolved = await resolveMonthlyRentPaiseForBooking(bookingId, billingMonth);
  if (!isCanonicalSource(resolved.source) || resolved.rentPaise <= 0) {
    return null;
  }

  const profile = await getBillingProfileForBooking(bookingId);
  if (!profile || profile.rentAmountPaise === resolved.rentPaise) {
    return null;
  }

  let customerName = meta?.customerName ?? '';
  let roomNumber = meta?.roomNumber ?? '';
  if (!customerName || !roomNumber) {
    const [row] = await db
      .select({
        customerName: customers.fullName,
        roomNumber: rooms.roomNumber,
      })
      .from(bookings)
      .innerJoin(customers, eq(customers.id, bookings.customerId))
      .innerJoin(bedReservations, eq(bedReservations.bookingId, bookings.id))
      .innerJoin(beds, eq(beds.id, bedReservations.bedId))
      .innerJoin(rooms, eq(rooms.id, beds.roomId))
      .where(
        and(
          eq(bookings.id, bookingId),
          eq(bedReservations.kind, 'primary'),
          eq(bedReservations.status, 'active'),
        ),
      )
      .limit(1);
    customerName = row?.customerName ?? customerName;
    roomNumber = row?.roomNumber ?? roomNumber;
  }

  return {
    bookingId,
    customerName,
    roomNumber,
    profileRentPaise: profile.rentAmountPaise,
    expectedRentPaise: resolved.rentPaise,
    expectedSource: resolved.source,
  };
}

/** All active residents in a PG with stale billing profile rent. */
export async function listStaleBillingProfilesForPg(
  pgId: string,
  billingMonth: string,
): Promise<StaleBillingProfileRow[]> {
  const rows = await db
    .select({
      bookingId: bookings.id,
      customerName: customers.fullName,
      roomNumber: rooms.roomNumber,
    })
    .from(bookings)
    .innerJoin(customers, eq(customers.id, bookings.customerId))
    .innerJoin(bedReservations, eq(bedReservations.bookingId, bookings.id))
    .innerJoin(beds, eq(beds.id, bedReservations.bedId))
    .innerJoin(rooms, eq(rooms.id, beds.roomId))
    .innerJoin(floors, eq(floors.id, rooms.floorId))
    .where(
      and(
        eq(floors.pgId, pgId),
        eq(bookings.status, 'confirmed'),
        eq(bedReservations.status, 'active'),
        eq(bedReservations.kind, 'primary'),
        isProductionBookingFilter(),
        isProductionCustomerFilter(),
        isActiveResidentFilter(),
        inArray(bookings.durationMode, ['monthly', 'open_ended']),
      ),
    );

  const stale: StaleBillingProfileRow[] = [];
  for (const row of rows) {
    const hit = await findStaleBillingProfile(row.bookingId, billingMonth, {
      customerName: row.customerName,
      roomNumber: row.roomNumber,
    });
    if (hit) stale.push(hit);
  }
  return stale;
}

/** Sync every active resident billing profile in a PG from bed_prices / room config. */
export async function syncAllBillingProfilesForPg(
  pgId: string,
  billingMonth: string,
): Promise<{ synced: number; skipped: number }> {
  const rows = await db
    .select({ bookingId: bookings.id })
    .from(bookings)
    .innerJoin(customers, eq(customers.id, bookings.customerId))
    .innerJoin(bedReservations, eq(bedReservations.bookingId, bookings.id))
    .innerJoin(beds, eq(beds.id, bedReservations.bedId))
    .innerJoin(rooms, eq(rooms.id, beds.roomId))
    .innerJoin(floors, eq(floors.id, rooms.floorId))
    .where(
      and(
        eq(floors.pgId, pgId),
        eq(bookings.status, 'confirmed'),
        eq(bedReservations.status, 'active'),
        eq(bedReservations.kind, 'primary'),
        isProductionBookingFilter(),
        isProductionCustomerFilter(),
        isActiveResidentFilter(),
        inArray(bookings.durationMode, ['monthly', 'open_ended']),
      ),
    );

  let synced = 0;
  let skipped = 0;
  const seen = new Set<string>();
  for (const row of rows) {
    if (seen.has(row.bookingId)) continue;
    seen.add(row.bookingId);
    const result = await syncBillingProfileRentFromSsot(row.bookingId, billingMonth);
    if (result.updated) synced += 1;
    else skipped += 1;
  }
  return { synced, skipped };
}

/** Align pending/overdue rent invoices with bed_prices / room config for a billing month. */
export async function syncPendingRentInvoicesFromSsot(
  bookingId: string,
  billingMonth: string,
): Promise<{
  updated: number;
  changes: Array<{ invoiceId: string; fromPaise: number; toPaise: number }>;
}> {
  const month = firstOfMonth(billingMonth);
  const resolved = await resolveMonthlyRentPaiseForBooking(bookingId, month);
  if (!isCanonicalSource(resolved.source) || resolved.rentPaise <= 0) {
    return { updated: 0, changes: [] };
  }

  await syncBillingProfileRentFromSsot(bookingId, month);

  const activeBedId = await activeBedIdForBooking(bookingId);

  const pending = await db
    .select({
      id: rentInvoices.id,
      rentPaise: rentInvoices.rentPaise,
      bedId: rentInvoices.bedId,
      status: rentInvoices.status,
    })
    .from(rentInvoices)
    .where(
      and(
        eq(rentInvoices.bookingId, bookingId),
        eq(rentInvoices.billingMonth, month),
        eq(rentInvoices.isAdhoc, false),
        ne(rentInvoices.status, 'cancelled'),
        inArray(rentInvoices.status, ['pending', 'overdue']),
      ),
    );

  const changes: Array<{ invoiceId: string; fromPaise: number; toPaise: number }> = [];
  const now = new Date();

  for (const inv of pending) {
    const amountMismatch = inv.rentPaise !== resolved.rentPaise;
    const bedMismatch = activeBedId != null && inv.bedId !== activeBedId;
    if (!amountMismatch && !bedMismatch) continue;
    await db
      .update(rentInvoices)
      .set({
        rentPaise: resolved.rentPaise,
        lateFeeBasePaise: resolved.rentPaise,
        ...(activeBedId ? { bedId: activeBedId } : {}),
        updatedAt: now,
      })
      .where(eq(rentInvoices.id, inv.id));
    const { syncRentInvoiceToUnified } = await import('@/src/services/unifiedInvoices');
    await syncRentInvoiceToUnified(inv.id);
    changes.push({ invoiceId: inv.id, fromPaise: inv.rentPaise, toPaise: resolved.rentPaise });
  }

  return { updated: changes.length, changes };
}
