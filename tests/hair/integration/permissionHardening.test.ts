/**
 * Calls the real server actions with real sessions, one per role — the same path a
 * direct POST takes. Writes fixtures, so it only runs against a local test database
 * (HAIR_INTEGRATION_TEST=1). Deliberately does not load .env files.
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { before, describe, test } from 'node:test';
import { and, eq, sql } from 'drizzle-orm';

const enabled =
  process.env.HAIR_INTEGRATION_TEST === '1' &&
  /@(localhost|127\.0\.0\.1)[:/]/.test(process.env.HAIR_DATABASE_URL ?? '');

type Role = 'owner' | 'manager' | 'biller' | 'staff';

describe('permission hardening (database)', { skip: !enabled }, () => {
  let hairDb: typeof import('@/src/hair/db/client').hairDb;
  let hair: typeof import('@/src/hair/db/schema');
  let wf: typeof import('@/src/workforce/db/schema');
  let loyalty: typeof import('@/src/hair/actions/loyalty');
  let attendance: typeof import('@/src/workforce/actions/attendance');
  let sha256: typeof import('@/src/hair/lib/auth/crypto').sha256;
  let token: string | null = null;
  const people = {} as Record<Role | 'noRights', { id: string; token: string }>;

  async function person(jobRole: Role, grantedKeys?: string[]) {
    const tag = randomUUID().slice(0, 8);
    const [employee] = await hairDb
      .insert(wf.wfEmployees)
      .values({
        fullName: `${jobRole} ${tag}`,
        email: `${tag}@example.test`,
        canLogin: true,
        status: 'active',
        salaryPaise: 2_500_000,
      })
      .returning();
    const [membership] = await hairDb
      .insert(wf.wfEngineMemberships)
      .values({ employeeId: employee.id, engineId: 'fyh_salon', jobRole, isActive: true })
      .returning();
    if (grantedKeys) {
      await hairDb.insert(wf.wfPermissionGrants).values({
        membershipId: membership.id,
        permissions: grantedKeys as never,
        usesRoleTemplate: false,
      });
    }
    const sessionToken = randomUUID();
    await hairDb.insert(wf.wfAuthSessions).values({
      employeeId: employee.id,
      tokenHash: sha256(sessionToken),
      expiresAt: new Date(Date.now() + 3_600_000),
      activeEngineId: 'fyh_salon',
    });
    return { id: employee.id, token: sessionToken };
  }

  before(async () => {
    // Stand in for the request the framework would provide.
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- ESM namespaces cannot be stubbed
    const nextHeaders = require('next/headers');
    nextHeaders.cookies = async () => ({
      get: (name: string) => (name === 'fyh_session' && token ? { name, value: token } : undefined),
      set: () => {},
      delete: () => {},
    });
    nextHeaders.headers = async () => new Headers({ host: 'fyhair.localhost' });
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('next/cache').revalidatePath = () => {};

    ({ hairDb } = await import('@/src/hair/db/client'));
    hair = await import('@/src/hair/db/schema');
    wf = await import('@/src/workforce/db/schema');
    ({ sha256 } = await import('@/src/hair/lib/auth/crypto'));
    loyalty = await import('@/src/hair/actions/loyalty');
    attendance = await import('@/src/workforce/actions/attendance');

    for (const role of ['owner', 'manager', 'biller', 'staff'] as const) {
      people[role] = await person(role);
    }
    // A biller whose every right the Owner has unchecked.
    people.noRights = await person('biller', []);
  });

  const as = (who: keyof typeof people | null) => {
    token = who ? people[who].token : null;
  };

  async function customer(organizationId?: string) {
    const [row] = await hairDb
      .insert(hair.fyhCustomers)
      .values({
        fullName: 'Test Client',
        phone: `9${String(Math.floor(Math.random() * 1e9)).padStart(9, '0')}`,
        ...(organizationId ? { organizationId } : {}),
      })
      .returning();
    return row;
  }

  const reload = async (id: string) =>
    (await hairDb.select().from(hair.fyhCustomers).where(eq(hair.fyhCustomers.id, id)))[0];
  const auditFor = async (customerId: string) =>
    hairDb
      .select()
      .from(wf.wfAuditLog)
      .where(sql`${wf.wfAuditLog.diff}->>'customerId' = ${customerId}`);

  async function attemptAll(customerId: string) {
    const form = new FormData();
    form.set('customerId', customerId);
    form.set('planId', randomUUID());
    form.set('brideName', 'Bride');
    return [
      await loyalty.topUpWalletAction(customerId, 500),
      await loyalty.sellMembershipAction({}, form),
      await loyalty.sellPackageAction({}, form),
      await loyalty.createBridalAction({}, form),
    ];
  }

  test('signed out, staff and rights-removed accounts cannot run any money action', async () => {
    const client = await customer();
    for (const who of [null, 'staff', 'noRights'] as const) {
      as(who);
      for (const result of await attemptAll(client.id)) {
        // Signed out is redirected to sign-in; signed in is refused by name.
        assert.match(
          result.error ?? `allowed: ${result.success}`,
          who ? /Missing permission/ : /Authentication required/,
          `${who}`,
        );
      }
    }
    assert.equal((await reload(client.id)).walletBalancePaise, client.walletBalancePaise);
    assert.equal((await auditFor(client.id)).length, 0);
  });

  test('billing roles can top up, and the action is audited to them', async () => {
    for (const who of ['owner', 'manager', 'biller'] as const) {
      const client = await customer();
      as(who);
      assert.deepEqual(await loyalty.topUpWalletAction(client.id, 500), { success: 'Wallet topped up' });
      assert.equal((await reload(client.id)).walletBalancePaise, 50_000);
      const [entry, ...rest] = await auditFor(client.id);
      assert.equal(rest.length, 0);
      assert.equal(entry.action, 'finance.wallet_top_up');
      assert.equal(entry.actorEmployeeId, people[who].id);
    }
  });

  test('bad amounts and another organization’s customer are refused', async () => {
    as('owner');
    const mine = await customer();
    for (const amount of [0, -5, Number.NaN, Number.POSITIVE_INFINITY]) {
      assert.ok((await loyalty.topUpWalletAction(mine.id, amount)).error, String(amount));
    }
    const foreign = await customer(randomUUID());
    for (const result of await attemptAll(foreign.id)) assert.ok(result.error);
    assert.equal((await reload(foreign.id)).walletBalancePaise, 0);
    assert.equal((await auditFor(foreign.id)).length, 0);
    assert.equal((await reload(mine.id)).walletBalancePaise, 0);
  });

  const staffForm = (employeeId: string) => {
    const form = new FormData();
    form.set('employeeId', employeeId);
    return form;
  };
  const recordsOf = (employeeId: string) =>
    hairDb
      .select()
      .from(wf.wfAttendance)
      .where(and(eq(wf.wfAttendance.employeeId, employeeId)));

  test('manager marks the team once, but not themselves, and cannot correct', async () => {
    const target = await person('staff');
    as('staff');
    const denied = await attendance.markStaffPresentByOwnerAction(staffForm(target.id));
    assert.match(denied.error ?? '', /Missing permission/);
    assert.equal((await recordsOf(target.id)).length, 0);

    as('manager');
    const self = await attendance.markStaffPresentByOwnerAction(staffForm(people.manager.id));
    assert.match(self.error ?? '', /your own attendance/i);
    const first = await attendance.markStaffPresentByOwnerAction(staffForm(target.id));
    assert.equal(first.error, undefined);
    const again = await attendance.markStaffPresentByOwnerAction(staffForm(target.id));
    assert.match(again.error ?? '', /already recorded/i);

    const correction = staffForm(target.id);
    correction.set('workDate', (await recordsOf(target.id))[0].workDate);
    correction.set('status', 'absent');
    correction.set('reason', 'test');
    const refused = await attendance.correctAttendanceAction({}, correction);
    assert.match(refused.error ?? '', /Missing permission: attendance\.correct/);

    as('owner');
    assert.equal((await attendance.correctAttendanceAction({}, correction)).error, undefined);
  });

  test('own attendance data carries no pay figures', async () => {
    as('staff');
    const data = await attendance.loadOwnAttendancePageData();
    assert.equal(JSON.stringify(data.month ?? {}).includes('2500000'), false);
  });
});
