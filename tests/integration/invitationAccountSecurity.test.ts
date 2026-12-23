/**
 * An invitation must never replace an existing account's password or move a salon
 * employee between organizations. Writes fixtures, so it only runs against local
 * test databases: INVITE_DB_TEST=1 HAIR_INTEGRATION_TEST=1 with localhost
 * PLATFORM_DATABASE_URL and HAIR_DATABASE_URL.
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { before, describe, test } from 'node:test';
import { eq } from 'drizzle-orm';
import { hashPassword, verifyPassword } from '@/src/lib/auth/crypto';

const local = (url = '') => /@(localhost|127\.0\.0\.1)[:/]/.test(url);
const enabled =
  process.env.INVITE_DB_TEST === '1' &&
  local(process.env.PLATFORM_DATABASE_URL) &&
  local(process.env.HAIR_DATABASE_URL);

describe('invitation account security (database)', { skip: !enabled }, () => {
  let admin: typeof import('@/src/platform/services/admin');
  let p: typeof import('@/src/platform/db/schema');
  let client: typeof import('@/src/platform/db/client');
  let hairDb: typeof import('@/src/hair/db/client').hairDb;
  let wf: typeof import('@/src/workforce/db/schema');

  before(async () => {
    admin = await import('@/src/platform/services/admin');
    p = await import('@/src/platform/db/schema');
    client = await import('@/src/platform/db/client');
    ({ hairDb } = await import('@/src/hair/db/client'));
    wf = await import('@/src/workforce/db/schema');
  });

  async function platform<T>(run: (db: ReturnType<typeof client.createPlatformClient>['db']) => Promise<T>) {
    const { db, close } = client.createPlatformClient({ max: 1 });
    try {
      return await run(db);
    } finally {
      await close();
    }
  }

  async function organization() {
    const id = randomUUID();
    await platform((db) =>
      db.insert(p.platformOrganizations).values({ id, slug: `org-${id}`, name: `Org ${id.slice(0, 8)}` }),
    );
    return id;
  }

  async function invite(organizationId: string, email: string) {
    const inviter = randomUUID();
    await platform((db) =>
      db.insert(p.platformUsers).values({ id: inviter, email: `${inviter}@example.test` }),
    );
    const { token } = await admin.createMemberInvitation({
      organizationId,
      email,
      accessRole: 'staff',
      locationIds: [],
      invitedByUserId: inviter,
    });
    return token;
  }

  async function account(email: string, password: string | null, status: 'active' | 'invited' | 'suspended' = 'active') {
    const id = randomUUID();
    await platform((db) =>
      db.insert(p.platformUsers).values({
        id,
        email,
        status,
        passwordHash: password ? hashPassword(password) : null,
      }),
    );
    return id;
  }

  const userByEmail = (email: string) =>
    platform(async (db) => (await db.select().from(p.platformUsers).where(eq(p.platformUsers.email, email)))[0]);
  const membershipsOf = (userId: string) =>
    platform((db) => db.select().from(p.platformMemberships).where(eq(p.platformMemberships.userId, userId)));
  const employeesOf = (userId: string) =>
    hairDb.select().from(wf.wfEmployees).where(eq(wf.wfEmployees.userId, userId));
  const email = () => `${randomUUID()}@example.test`;
  const accept = (token: string, password: string, signedInUserId: string | null = null) =>
    admin.acceptInvitation({ token, fullName: 'Invited Person', password, signedInUserId });

  test('a new person sets their first password', async () => {
    const address = email();
    const { userId } = await accept(await invite(await organization(), address), 'new-password-1');
    assert.equal(verifyPassword('new-password-1', (await userByEmail(address)).passwordHash!), true);
    assert.equal((await employeesOf(userId)).length, 1);
  });

  test('a newly provisioned owner can still accept their own invitation', async () => {
    const address = email();
    const userId = await account(address, null, 'invited');
    const org = await organization();
    await platform((db) =>
      db.insert(p.platformMemberships).values({ userId, organizationId: org, role: 'owner', accessRole: 'owner' }),
    );
    await hairDb.insert(wf.wfEmployees).values({ organizationId: org, userId, fullName: 'Owner', email: address });
    await accept(await invite(org, address), 'owner-first-password');
    const user = await userByEmail(address);
    assert.equal(user.status, 'active');
    assert.equal(verifyPassword('owner-first-password', user.passwordHash!), true);
    assert.equal((await employeesOf(userId))[0].passwordHash, user.passwordHash);
  });

  test('a guessed password cannot take over or replace an existing account', async () => {
    const address = email();
    const userId = await account(address, 'the-real-password');
    const token = await invite(await organization(), address);
    await assert.rejects(accept(token, 'attacker-password'), /current password/);
    await assert.rejects(accept(token, 'attacker-password', randomUUID()), /current password/);
    assert.equal(verifyPassword('the-real-password', (await userByEmail(address)).passwordHash!), true);
    assert.equal((await membershipsOf(userId)).length, 0);
  });

  test('the account holder links with their password or session, unchanged', async () => {
    for (const bySession of [false, true]) {
      const address = email();
      const userId = await account(address, 'keep-this-password');
      const before = (await userByEmail(address)).passwordHash;
      const token = await invite(await organization(), address);
      await accept(token, bySession ? 'ignored-value' : 'keep-this-password', bySession ? userId : null);
      assert.equal((await userByEmail(address)).passwordHash, before);
      assert.equal((await membershipsOf(userId)).length, 1);
      assert.equal((await employeesOf(userId))[0].passwordHash, before);
    }
  });

  test('a suspended account stays suspended', async () => {
    const address = email();
    await account(address, 'suspended-password', 'suspended');
    const token = await invite(await organization(), address);
    await assert.rejects(accept(token, 'suspended-password'), /suspended/);
    assert.equal((await userByEmail(address)).status, 'suspended');
  });

  test('another organization cannot claim a pending account', async () => {
    const address = email();
    const userId = await account(address, null, 'invited');
    const first = await organization();
    await platform((db) =>
      db.insert(p.platformMemberships).values({ userId, organizationId: first, role: 'owner', accessRole: 'owner' }),
    );
    const token = await invite(await organization(), address);
    await assert.rejects(accept(token, 'attacker-password'), /another organization/);
    assert.equal((await userByEmail(address)).passwordHash, null);
  });

  test('an employee record is not moved between salons', async () => {
    const address = email();
    const userId = await account(address, 'my-own-password');
    const first = await organization();
    await hairDb.insert(wf.wfEmployees).values({ organizationId: first, userId, fullName: 'Original', email: address });
    const token = await invite(await organization(), address);
    await assert.rejects(accept(token, 'my-own-password'), /another salon/);
    const [employee] = await employeesOf(userId);
    assert.equal(employee.organizationId, first);
    assert.equal(employee.fullName, 'Original');
  });
});
