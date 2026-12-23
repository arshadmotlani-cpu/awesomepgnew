/**
 * Knowing someone's email or phone must never be enough to read, change or sign in
 * to their account. Calls the real auth route handlers. Writes fixtures, so it only
 * runs against a local database:
 * AUTH_ROUTES_DB_TEST=1 DATABASE_URL=postgresql://…@localhost/… npx tsx --test <file>
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { before, beforeEach, describe, test } from 'node:test';
import { eq } from 'drizzle-orm';

const url = process.env.DATABASE_URL ?? '';
const enabled =
  process.env.AUTH_ROUTES_DB_TEST === '1' && /@(localhost|127\.0\.0\.1)[:/]/.test(url);

type Handler = (request: Request) => Promise<Response>;

describe('customer account takeover (database)', { skip: !enabled }, () => {
  let db: typeof import('@/src/db/client').db;
  let s: typeof import('@/src/db/schema');
  let crypto: typeof import('@/src/lib/auth/crypto');
  let signup: typeof import('@/src/lib/auth/signupSession');
  let recovery: typeof import('@/src/lib/auth/recoverySession');
  let reset: Handler;
  let resetProfile: Handler;
  let setPassword: Handler;
  let verify: Handler;
  let status: Handler;

  /** One browser's cookies. */
  const jar = new Map<string, string>();

  before(async () => {
    // Stand in for the request the framework would provide.
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- ESM namespaces cannot be stubbed
    const nextHeaders = require('next/headers');
    nextHeaders.cookies = async () => ({
      get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)! } : undefined),
      set: (name: string, value: string) => void jar.set(name, value),
      delete: (name: string) => void jar.delete(name),
    });
    nextHeaders.headers = async () => new Headers({ host: 'localhost' });

    ({ db } = await import('@/src/db/client'));
    s = await import('@/src/db/schema');
    crypto = await import('@/src/lib/auth/crypto');
    signup = await import('@/src/lib/auth/signupSession');
    recovery = await import('@/src/lib/auth/recoverySession');
    reset = (await import('@/app/api/auth/customer/forgot-password/route')).POST;
    resetProfile = (await import('@/app/api/auth/customer/forgot-password/profile/route')).POST;
    setPassword = (await import('@/app/api/auth/customer/set-password/route')).POST;
    verify = (await import('@/app/api/auth/customer/email/verify/route')).POST;
    status = (await import('@/app/api/auth/customer/signup/status/route')).GET;
  });

  beforeEach(() => jar.clear());

  const address = () => `${randomUUID().slice(0, 12)}@example.test`;
  const phoneNumber = () => `9${String(Math.floor(Math.random() * 1e9)).padStart(9, '0')}`;
  const PASSWORD = 'Str0ng-Passw0rd!';

  const post = async (handler: Handler, body: Record<string, unknown>) => {
    const res = await handler(
      new Request('http://localhost/api', { method: 'POST', body: JSON.stringify(body) }),
    );
    return { status: res.status, body: (await res.json()) as Record<string, unknown> };
  };

  async function resident(opts: { password?: string } = {}) {
    const [row] = await db
      .insert(s.customers)
      .values({
        fullName: 'Existing Resident',
        email: address(),
        phone: `+91${phoneNumber()}`,
        gender: 'other',
        passwordHash: opts.password ? crypto.hashPassword(opts.password) : null,
        mustSetPassword: !opts.password,
      })
      .returning();
    return row;
  }

  const stored = async (id: string) =>
    (await db.select().from(s.customers).where(eq(s.customers.id, id)))[0]!;

  const signedIn = () => jar.has('apg_customer_session');

  async function emailCode(email: string): Promise<string> {
    await db.insert(s.emailOtpChallenges).values({
      email,
      codeHash: crypto.sha256('482913'),
      expiresAt: new Date(Date.now() + 600_000),
    });
    return '482913';
  }

  test('a code for your own email cannot reset someone else’s password', async () => {
    const victim = await resident({ password: 'Victim-Passw0rd!' });
    const attackerEmail = address();
    // The attacker legitimately proves their own email.
    const own = await signup.markSignupOtpVerified(attackerEmail);
    await signup.issueSignupSessionCookie(own.id, own.expiresAt);
    await recovery.issueRecoveryCookie(attackerEmail);
    // A pending verified signup for the victim exists too.
    await signup.markSignupOtpVerified(victim.email);

    const result = await post(reset, {
      email: victim.email,
      password: PASSWORD,
      confirmPassword: PASSWORD,
    });

    assert.equal(result.status, 401);
    assert.equal((await stored(victim.id)).passwordHash, victim.passwordHash);
    assert.equal(signedIn(), false);
  });

  test('an email alone cannot set the first password on a resident account', async () => {
    const victim = await resident();
    for (const handler of [setPassword, reset]) {
      const result = await post(handler, {
        email: victim.email,
        password: PASSWORD,
        confirmPassword: PASSWORD,
      });
      assert.equal(result.status, 401);
    }
    assert.equal((await stored(victim.id)).passwordHash, null);
    assert.equal(signedIn(), false);
  });

  test('a stranger cannot pick up or finish another person’s pending signup', async () => {
    const email = address();
    const pending = await signup.markSignupOtpVerified(email);
    await signup.submitSignupProfile({
      sessionId: pending.id,
      fullName: 'Real Person',
      phone: phoneNumber(),
    });

    const resume = await post(verify, { email });
    assert.equal(resume.status, 400);
    assert.doesNotMatch(JSON.stringify(resume.body), /Real Person/);

    const profile = await post(verify, { email, fullName: 'Attacker', phone: phoneNumber() });
    assert.equal(profile.body.needsNewCode, true);

    const recoveryProfile = await post(resetProfile, {
      email,
      fullName: 'Attacker',
      phone: phoneNumber(),
    });
    assert.equal(recoveryProfile.status, 401);

    const finish = await post(setPassword, {
      email,
      password: PASSWORD,
      confirmPassword: PASSWORD,
    });
    assert.equal(finish.status, 401);

    const peek = await status(new Request(`http://localhost/api?email=${encodeURIComponent(email)}`));
    assert.doesNotMatch(await peek.text(), /Real Person/);

    assert.equal(jar.has('apg_signup_session'), false);
    assert.equal(signedIn(), false);
    assert.equal(
      (await db.select().from(s.customers).where(eq(s.customers.email, email))).length,
      0,
    );
  });

  test('knowing a phone number cannot archive the account that uses it', async () => {
    const noPassword = await resident();
    const withPassword = await resident({ password: 'Victim-Passw0rd!' });
    const [booked] = await db
      .insert(s.customers)
      .values({
        fullName: 'Booked Tenant',
        email: address(),
        phone: `+91${phoneNumber()}`,
        gender: 'other',
      })
      .returning();
    await db.insert(s.bookings).values({
      bookingCode: `T-${randomUUID().slice(0, 8)}`,
      customerId: booked.id,
      durationMode: 'open_ended',
      status: 'confirmed',
      createdVia: 'admin',
      pricingSnapshot: {} as never,
    });

    // Without a code, not even an abandoned duplicate is touched.
    const unproven = await post(verify, {
      email: address(),
      fullName: 'Someone',
      phone: noPassword.phone.slice(3),
    });
    assert.equal(unproven.body.needsNewCode, true);
    assert.equal((await stored(noPassword.id)).archivedAt, null);

    // With a code for their own email, accounts that are in use stay as they are.
    for (const victim of [booked, withPassword]) {
      jar.clear();
      const email = address();
      const result = await post(verify, {
        email,
        fullName: 'Someone',
        phone: victim.phone.slice(3),
        code: await emailCode(email),
      });
      assert.equal(result.status, 409);
      const after = await stored(victim.id);
      assert.equal(after.archivedAt, null);
      assert.equal(after.email, victim.email);
      assert.equal(after.phone, victim.phone);
    }
  });

  test('signing up with a code still works, including after /login drops the cookie', async () => {
    const email = address();
    const phone = phoneNumber();
    const first = await post(verify, { email, code: await emailCode(email) });
    assert.equal(first.body.needsProfile, true);

    jar.delete('apg_signup_session'); // what visiting /login does
    const profile = await post(verify, { email, fullName: 'New Resident', phone });
    assert.equal(profile.body.needsPassword, true);

    const done = await post(setPassword, {
      email,
      password: PASSWORD,
      confirmPassword: PASSWORD,
    });
    assert.equal(done.status, 200);
    assert.equal(signedIn(), true);
    assert.equal(jar.has('apg_account_recovery'), false);
  });

  test('a resident who verifies a code can still reset their password', async () => {
    const owner = await resident({ password: 'Old-Passw0rd!' });
    await recovery.issueRecoveryCookie(owner.email);

    const result = await post(reset, {
      email: owner.email,
      password: PASSWORD,
      confirmPassword: PASSWORD,
    });

    assert.equal(result.status, 200);
    assert.equal(
      crypto.verifyPassword(PASSWORD, (await stored(owner.id)).passwordHash!),
      true,
    );
  });
});
