/**
 * Signing in must not by itself authorize money, discount, pricing or repair actions.
 * Calls the real Awesome PG server actions with a real session per role — the same
 * path a direct POST takes. Writes fixtures, so it only runs against a local database:
 * ADMIN_AUTH_DB_TEST=1 DATABASE_URL=postgresql://…@localhost/… npx tsx --test <file>
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { before, describe, test } from 'node:test';
import { eq } from 'drizzle-orm';

const url = process.env.DATABASE_URL ?? '';
const enabled =
  process.env.ADMIN_AUTH_DB_TEST === '1' && /@(localhost|127\.0\.0\.1)[:/]/.test(url);

const ROLES = ['super_admin', 'pg_manager', 'accountant', 'receptionist', 'viewer'] as const;
type Role = (typeof ROLES)[number];
const NOT_SUPER = ROLES.filter((r) => r !== 'super_admin');
const SUPER_ONLY = /Only Super Admin/;

describe('admin action authorization (database)', { skip: !enabled }, () => {
  let db: typeof import('@/src/db/client').db;
  let s: typeof import('@/src/db/schema');
  let promo: typeof import('@/app/(admin)/admin/revenue/promo-actions');
  let referral: typeof import('@/app/(admin)/admin/revenue/referral-withdrawal-actions');
  let reset: typeof import('@/app/(admin)/admin/settings/financial-reset-actions');
  let cleanup: typeof import('@/app/(admin)/admin/settings/cleanup-actions');
  let repair: typeof import('@/app/(admin)/admin/settings/system-repair-actions');
  let diagnostics: typeof import('@/app/(admin)/admin/settings/occupancy-diagnostics-actions');
  let authFix: typeof import('@/app/(admin)/admin/system/auth-integrity/actions');
  let bedFix: typeof import('@/app/(admin)/admin/system/bed-audit/actions');
  let billingFix: typeof import('@/app/(admin)/admin/system/billing-integrity/actions');
  let recalc: typeof import('@/app/(admin)/admin/system/recalculate-financial/actions');
  let pricing: typeof import('@/app/(admin)/admin/pricing/actions');
  let execution: typeof import('@/src/services/actionExecution');

  let token: string | null = null;
  const sessions = {} as Record<Role, string>;
  let pgId = '';
  let bedId = '';
  let residentId = '';

  before(async () => {
    // Stand in for the request the framework would provide.
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- ESM namespaces cannot be stubbed
    const nextHeaders = require('next/headers');
    nextHeaders.cookies = async () => ({
      get: (name: string) =>
        name === 'apg_admin_session' && token ? { name, value: token } : undefined,
      set: () => {},
      delete: () => {},
    });
    nextHeaders.headers = async () => new Headers({ host: 'localhost' });
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('next/cache').revalidatePath = () => {};

    ({ db } = await import('@/src/db/client'));
    s = await import('@/src/db/schema');
    const { sha256 } = await import('@/src/lib/auth/crypto');
    promo = await import('@/app/(admin)/admin/revenue/promo-actions');
    referral = await import('@/app/(admin)/admin/revenue/referral-withdrawal-actions');
    reset = await import('@/app/(admin)/admin/settings/financial-reset-actions');
    cleanup = await import('@/app/(admin)/admin/settings/cleanup-actions');
    repair = await import('@/app/(admin)/admin/settings/system-repair-actions');
    diagnostics = await import('@/app/(admin)/admin/settings/occupancy-diagnostics-actions');
    authFix = await import('@/app/(admin)/admin/system/auth-integrity/actions');
    bedFix = await import('@/app/(admin)/admin/system/bed-audit/actions');
    billingFix = await import('@/app/(admin)/admin/system/billing-integrity/actions');
    recalc = await import('@/app/(admin)/admin/system/recalculate-financial/actions');
    pricing = await import('@/app/(admin)/admin/pricing/actions');
    execution = await import('@/src/services/actionExecution');

    const tag = randomUUID().slice(0, 8);
    const [pg] = await db
      .insert(s.pgs)
      .values({
        name: `Auth PG ${tag}`,
        slug: `auth-pg-${tag}`,
        addressLine1: '1 Test Road',
        city: 'Ahmedabad',
        state: 'Gujarat',
        pincode: '380001',
        genderPolicy: 'coed',
      })
      .returning();
    pgId = pg.id;
    const [floor] = await db.insert(s.floors).values({ pgId, floorNumber: 1 }).returning();
    const [roomType] = await db
      .insert(s.roomTypes)
      .values({ name: `Auth type ${tag}`, defaultCapacity: 1 })
      .returning();
    const [room] = await db
      .insert(s.rooms)
      .values({ floorId: floor.id, roomTypeId: roomType.id, roomNumber: `${tag}-1` })
      .returning();
    const [bed] = await db.insert(s.beds).values({ roomId: room.id, bedCode: 'A' }).returning();
    bedId = bed.id;
    await db
      .insert(s.bedPrices)
      .values({ bedId, monthlyRatePaise: 700_000, effectiveFrom: '2025-01-01' });
    const [resident] = await db
      .insert(s.customers)
      .values({
        fullName: `Resident ${tag}`,
        email: `${tag}@example.test`,
        phone: `9${String(Date.now()).slice(-9)}`,
        gender: 'female',
      })
      .returning();
    residentId = resident.id;

    for (const role of ROLES) {
      const [admin] = await db
        .insert(s.adminUsers)
        .values({
          fullName: role,
          email: `${role}-${tag}@example.test`,
          passwordHash: 'unused',
          role,
          pgScope: role === 'super_admin' ? [] : [pgId],
        })
        .returning();
      sessions[role] = randomUUID();
      await db.insert(s.authSessions).values({
        kind: 'admin',
        subjectId: admin.id,
        tokenHash: sha256(sessions[role]),
        expiresAt: new Date(Date.now() + 7 * 86_400_000),
      });
    }
  });

  const as = (role: Role | null) => {
    token = role ? sessions[role] : null;
  };

  async function withdrawal(): Promise<string> {
    const [row] = await db
      .insert(s.referralWithdrawalRequests)
      .values({ customerId: residentId, amountPaise: 10_000 })
      .returning();
    return row.id;
  }

  const withdrawalStatus = async (id: string) =>
    (
      await db
        .select({ status: s.referralWithdrawalRequests.status })
        .from(s.referralWithdrawalRequests)
        .where(eq(s.referralWithdrawalRequests.id, id))
    )[0]?.status;

  test('only the Super Admin can move referral money', async () => {
    const id = await withdrawal();
    for (const role of NOT_SUPER) {
      as(role);
      await assert.rejects(referral.approveReferralWithdrawalAction(id), SUPER_ONLY, role);
      await assert.rejects(referral.rejectReferralWithdrawalAction(id, 'no'), SUPER_ONLY, role);
      await assert.rejects(referral.markReferralWithdrawalPaidAction(id), SUPER_ONLY, role);
    }
    as(null);
    await assert.rejects(referral.approveReferralWithdrawalAction(id), /NEXT_REDIRECT/);
    assert.equal(await withdrawalStatus(id), 'pending');

    as('super_admin');
    await referral.approveReferralWithdrawalAction(id);
    assert.equal(await withdrawalStatus(id), 'approved');
  });

  test('only the Super Admin can create or change coupons', async () => {
    const code = `T${randomUUID().slice(0, 8)}`.toUpperCase();
    const form = () => {
      const fd = new FormData();
      fd.set('code', code);
      fd.set('type', 'percentage');
      fd.set('percent', '100');
      return fd;
    };
    const stored = () => db.select().from(s.promoCoupons).where(eq(s.promoCoupons.code, code));

    for (const role of NOT_SUPER) {
      as(role);
      await assert.rejects(promo.createPromoCouponAction(form()), SUPER_ONLY, role);
      await assert.rejects(promo.deletePromoCouponAction(randomUUID()), SUPER_ONLY, role);
      await assert.rejects(promo.togglePromoCouponAction(randomUUID(), true), SUPER_ONLY, role);
    }
    assert.equal((await stored()).length, 0);

    as('super_admin');
    assert.equal((await promo.createPromoCouponAction(form())).ok, true);
    assert.equal((await stored()).length, 1);
  });

  test('only the Super Admin can run resets, cleanups and repairs', async () => {
    for (const role of NOT_SUPER) {
      as(role);
      for (const run of [
        () => reset.previewFinancialResetAction(),
        () => reset.runFinancialResetAction(),
        () => reset.fixHarishDepositAction(),
      ]) {
        const result = await run();
        assert.equal(result.status, 'error', role);
        assert.match(result.status === 'error' ? result.message : '', SUPER_ONLY, role);
      }
      const idle = { status: 'idle' } as const;
      for (const run of [
        () => cleanup.cleanupOperatorTestDataAction(idle, new FormData()),
        () => repair.executeDepositRepairAction(false),
        () => repair.executeOccupancyRepairAction(false),
        () => repair.executeCheckoutRepairAction(false),
        () => repair.executeDashboardRepairAction(false),
        () => repair.executeBookingStayDateRepairAction(false),
        () => diagnostics.executeOccupancyDiagnosticsAction(idle, new FormData()),
        () => diagnostics.rebuildOccupancyAction(idle, new FormData()),
        () => authFix.repairAuthIssueAction(new FormData()),
        () => bedFix.repairBedIssueAction(new FormData()),
        () => billingFix.repairBillingIssueAction(new FormData()),
        () => billingFix.repairAllBillingIssuesAction(),
        () => recalc.runFinancialRecalcAction(idle, new FormData()),
      ] as Array<() => Promise<unknown>>) {
        await assert.rejects(run(), SUPER_ONLY, `${role}: ${run.toString()}`);
      }
    }
  });

  test('rent pricing needs pricing rights, not just access to the PG', async () => {
    const change = () =>
      pricing.applyPgPricingAdjustmentAction({
        pgId,
        tiers: ['monthly'],
        mode: 'fixed',
        value: 100,
      });
    const rates = async () =>
      (await db.select().from(s.bedPrices).where(eq(s.bedPrices.bedId, bedId)))
        .map((p) => p.monthlyRatePaise)
        .sort();

    for (const role of ['accountant', 'receptionist', 'viewer'] as const) {
      as(role);
      const result = await change();
      assert.equal(result.ok, false, role);
      assert.match(result.ok ? '' : result.error, /do not have permission/, role);
    }
    assert.deepEqual(await rates(), [700_000]);

    as('pg_manager');
    const allowed = await change();
    assert.equal(allowed.ok, true, allowed.ok ? '' : allowed.error);
  });

  test('payment links and reminders from the Action Center need their rights', async () => {
    const detail = { metadata: {}, residentEmail: null } as never;
    const denied = async (role: Role, actionType: string) => {
      const result = await execution.executeActionItemAction({ actionType, detail, role });
      return !result.ok && /do not have permission/.test(result.message);
    };

    for (const actionType of ['generate_payment_link', 'open_payment_qr']) {
      assert.equal(await denied('viewer', actionType), true);
      assert.equal(await denied('pg_manager', actionType), true);
      assert.equal(await denied('receptionist', actionType), false);
    }
    for (const actionType of ['send_email', 'send_whatsapp']) {
      assert.equal(await denied('viewer', actionType), true);
      assert.equal(await denied('receptionist', actionType), true);
      assert.equal(await denied('pg_manager', actionType), false);
    }
  });
});
