/**
 * Owner decision (23 Dec 2026): a cross-room transfer with unverified meter readings
 * never expires; staff are flagged and resolve or cancel it; rent follows the
 * scheduled date. Writes fixtures, so it only runs against a local test database:
 * ROOM_TRANSFER_DB_TEST=1 DATABASE_URL=postgresql://…@localhost/… npx tsx --test <file>
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { before, describe, test } from 'node:test';
import { and, eq, sql } from 'drizzle-orm';

const url = process.env.DATABASE_URL ?? '';
const enabled =
  process.env.ROOM_TRANSFER_DB_TEST === '1' && /@(localhost|127\.0\.0\.1)[:/]/.test(url);

describe('room transfer safety (database)', { skip: !enabled }, () => {
  type Fixture = Awaited<ReturnType<typeof seedTransfer>>;
  let db: typeof import('@/src/db/client').db;
  let s: typeof import('@/src/db/schema');
  let lifecycle: typeof import('@/src/services/roomTransferLifecycle');
  let staff: typeof import('@/src/services/roomTransferMeterVerification');
  let rent: typeof import('@/src/lib/billing/rentPricingSsot');
  let ist: typeof import('@/src/lib/dates/ist');

  const day = (offset: number) =>
    ist.toIstParts(new Date(Date.now() + offset * 86_400_000)).dateYmd;

  before(async () => {
    ({ db } = await import('@/src/db/client'));
    s = await import('@/src/db/schema');
    lifecycle = await import('@/src/services/roomTransferLifecycle');
    staff = await import('@/src/services/roomTransferMeterVerification');
    rent = await import('@/src/lib/billing/rentPricingSsot');
    ist = await import('@/src/lib/dates/ist');
  });

  async function seedTransfer() {
    const tag = randomUUID().slice(0, 8);
    const [pg] = await db
      .insert(s.pgs)
      .values({
        name: `PG ${tag}`,
        slug: `pg-${tag}`,
        addressLine1: '1 Test Road',
        city: 'Ahmedabad',
        state: 'Gujarat',
        pincode: '380001',
        genderPolicy: 'coed',
      })
      .returning();
    const [floor] = await db.insert(s.floors).values({ pgId: pg.id, floorNumber: 1 }).returning();
    const [roomType] = await db
      .insert(s.roomTypes)
      .values({ name: `Type ${tag}`, defaultCapacity: 1 })
      .returning();
    const bedIn = async (roomNumber: string, monthlyRatePaise: number) => {
      const [room] = await db
        .insert(s.rooms)
        .values({ floorId: floor.id, roomTypeId: roomType.id, roomNumber })
        .returning();
      const [bed] = await db.insert(s.beds).values({ roomId: room.id, bedCode: 'A' }).returning();
      await db
        .insert(s.bedPrices)
        .values({ bedId: bed.id, monthlyRatePaise, effectiveFrom: '2025-01-01' });
      return { room, bed };
    };
    const from = await bedIn(`${tag}-1`, 700_000);
    const to = await bedIn(`${tag}-2`, 900_000);
    const [customer] = await db
      .insert(s.customers)
      .values({
        fullName: `Resident ${tag}`,
        email: `${tag}@example.test`,
        phone: `9${String(Math.floor(Math.random() * 1e9)).padStart(9, '0')}`,
        gender: 'other',
        kycStatus: 'approved',
      })
      .returning();
    const [booking] = await db
      .insert(s.bookings)
      .values({
        bookingCode: `T-${tag}`,
        customerId: customer.id,
        durationMode: 'open_ended',
        status: 'confirmed',
        createdVia: 'admin',
        pricingSnapshot: {
          perBed: [{ bedId: from.bed.id, monthlyRatePaise: 700_000, units: 1, lineTotalPaise: 700_000 }],
          computedAt: new Date().toISOString(),
        } as never,
      })
      .returning();
    await db.insert(s.bedReservations).values({
      bookingId: booking.id,
      bedId: from.bed.id,
      stayRange: sql`daterange(${day(-60)}::date, NULL, '[)')` as never,
      kind: 'primary',
      status: 'active',
    });
    const scheduled = day(-1);
    const lapsed = new Date(Date.now() - 3_600_000);
    const [request] = await db
      .insert(s.roomChangeRequests)
      .values({
        bookingId: booking.id,
        customerId: customer.id,
        fromBedId: from.bed.id,
        toBedId: to.bed.id,
        requestedShiftDate: scheduled,
        expectedTransferDate: scheduled,
        quoteSnapshot: { newMonthlyRentPaise: 950_000, totalDuePaise: 1_000 } as never,
        status: 'submitted',
        workflowState: 'READY_TO_TRANSFER',
        heldAt: new Date(Date.now() - 73 * 3_600_000),
        expiresAt: lapsed,
      })
      .returning();
    await db.insert(s.roomTransferBedHolds).values({
      bedId: to.bed.id,
      roomChangeRequestId: request.id,
      holdFromDate: day(-4),
      transferDate: scheduled,
      expiresAt: lapsed,
      status: 'active',
    });
    await db.insert(s.roomTransferMeterReadings).values({
      roomChangeRequestId: request.id,
      roomId: from.room.id,
      readingKind: 'old_room_closing',
      source: 'resident',
      units: '120',
      photoUrl: 'data:image/jpeg;base64,AAAA',
      readingDate: scheduled,
      recordedById: customer.id,
    });
    return { pg, from, to, customer, booking, request, scheduled };
  }

  async function session(role: 'super_admin' | 'pg_manager' | 'accountant', pgScope: string[]) {
    const id = randomUUID();
    await db.insert(s.adminUsers).values({
      id,
      fullName: role,
      email: `${id}@example.test`,
      passwordHash: 'x',
      role,
    });
    return { kind: 'admin', adminId: id, role, pgScope } as never;
  }

  const requestRow = async (id: string) =>
    (await db.select().from(s.roomChangeRequests).where(eq(s.roomChangeRequests.id, id)))[0];
  const holdRow = async (id: string) =>
    (
      await db
        .select()
        .from(s.roomTransferBedHolds)
        .where(eq(s.roomTransferBedHolds.roomChangeRequestId, id))
    )[0];
  const readings = async (id: string) =>
    db
      .select()
      .from(s.roomTransferMeterReadings)
      .where(eq(s.roomTransferMeterReadings.roomChangeRequestId, id));

  test('past 72 hours unpaid: stays open, stays held, flagged once', async () => {
    const f: Fixture = await seedTransfer();
    for (let i = 0; i < 2; i += 1) {
      assert.deepEqual(await lifecycle.expireRoomChangeRequest(f.request.id), {
        ok: true,
        status: 'unchanged',
      });
    }
    assert.equal((await requestRow(f.request.id)).workflowState, 'READY_TO_TRANSFER');
    assert.equal((await holdRow(f.request.id)).status, 'active');
    const flags = await db
      .select()
      .from(s.auditLog)
      .where(
        and(
          eq(s.auditLog.entityId, f.request.id),
          eq(s.auditLog.action, 'flagged_for_intervention'),
        ),
      );
    assert.equal(flags.length, 1);
    const [action] = await db
      .select()
      .from(s.unresolvedActions)
      .where(eq(s.unresolvedActions.sourceKey, `room_transfer:${f.request.id}`));
    assert.match(action.label ?? '', /^Needs staff action/);
    assert.equal((await readings(f.request.id)).length, 1);
    const listed = await staff.listPendingRoomTransfers(await session('super_admin', []));
    assert.equal(listed.find((t) => t.requestId === f.request.id)?.needsIntervention, true);
  });

  test('rent follows the scheduled date while verification is pending', async () => {
    const f = await seedTransfer();
    const result = await rent.resolveMonthlyRentPaiseForBooking(f.booking.id, f.scheduled);
    assert.deepEqual(result, { rentPaise: 950_000, source: 'room_change_frozen_quote' });
    assert.deepEqual(await lifecycle.tryCompleteRoomChangeRequest(f.request.id), {
      ok: true,
      status: 'awaiting_meter_verification',
    });
  });

  test('cancellation needs the permission, both properties in scope and a reason', async () => {
    const f = await seedTransfer();
    const attempts = [
      { who: await session('accountant', [f.pg.id]), reason: 'no permission' },
      { who: await session('pg_manager', [randomUUID()]), reason: 'other property' },
      { who: await session('pg_manager', [f.pg.id]), reason: '   ' },
    ];
    for (const { who, reason } of attempts) {
      const result = await staff.cancelRoomTransferByStaff(who, { requestId: f.request.id, reason });
      assert.equal(result.ok, false, reason);
    }
    assert.equal((await requestRow(f.request.id)).workflowState, 'READY_TO_TRANSFER');

    const done = await staff.cancelRoomTransferByStaff(await session('pg_manager', [f.pg.id]), {
      requestId: f.request.id,
      reason: 'Resident is not moving',
    });
    assert.deepEqual(done, { ok: true });
    assert.equal((await requestRow(f.request.id)).workflowState, 'CANCELLED');
    assert.equal((await holdRow(f.request.id)).status, 'released');
    const kept = await readings(f.request.id);
    assert.equal(kept.length, 1);
    assert.equal(kept[0].photoUrl, 'data:image/jpeg;base64,AAAA');
  });

  test('late verification moves on the scheduled date and keeps the real timestamp', async () => {
    const f = await seedTransfer();
    const startedAt = Date.now();
    const result = await staff.verifyRoomTransferMeterReadings(await session('super_admin', []), {
      requestId: f.request.id,
      closingUnits: 125,
      openingUnits: 40,
    });
    assert.equal(result.ok, true, result.message);
    assert.equal(result.ok && result.completed, true, result.message);
    assert.equal((await requestRow(f.request.id)).workflowState, 'COMPLETED');

    const [stay] = await db
      .select({ start: sql<string>`lower(${s.bedReservations.stayRange})::text` })
      .from(s.bedReservations)
      .where(
        and(
          eq(s.bedReservations.bookingId, f.booking.id),
          eq(s.bedReservations.bedId, f.to.bed.id),
        ),
      );
    assert.equal(stay.start, f.scheduled);

    const all = await readings(f.request.id);
    const verified = all.filter((r) => r.source === 'staff');
    assert.deepEqual(verified.map((r) => r.readingKind).sort(), [
      'new_room_opening',
      'old_room_closing',
    ]);
    for (const row of verified) {
      assert.equal(row.readingDate, day(0));
      assert.ok(row.createdAt.getTime() >= startedAt - 5_000);
    }
    assert.equal(all.some((r) => r.source === 'resident'), true);
  });
});
