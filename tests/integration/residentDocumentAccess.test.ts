/**
 * Document routes must check the signed-in person and the property on the server.
 * ADMIN_AUTH_DB_TEST=1 DATABASE_URL=postgresql://…@localhost/… npx tsx --test <file>
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { before, describe, test } from 'node:test';
import { sql } from 'drizzle-orm';

const url = process.env.DATABASE_URL ?? '';
const enabled =
  process.env.ADMIN_AUTH_DB_TEST === '1' && /@(localhost|127\.0\.0\.1)[:/]/.test(url);

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

describe('resident document access', { skip: !enabled }, () => {
  let db: typeof import('@/src/db/client').db;
  let s: typeof import('@/src/db/schema');
  let kycRoute: typeof import('@/app/api/kyc/documents/[submissionId]/[kind]/route');
  let evidenceRoute: typeof import('@/app/api/admin/evidence/[...path]/route');
  let proofRoute: typeof import('@/app/api/admin/payment-proof/[kind]/[id]/route');
  let customerProofRoute: typeof import('@/app/api/payment-proof/rent/[id]/route');

  let adminToken: string | null = null;
  let customerToken: string | null = null;
  const tokens: Record<string, string> = {};
  let kycA = '';
  let kycB = '';
  let invoiceA = '';
  let shantinagarId = '';

  before(async () => {
    const nextHeaders = require('next/headers');
    nextHeaders.cookies = async () => ({
      get: (name: string) => {
        if (name === 'apg_admin_session' && adminToken) return { name, value: adminToken };
        if (name === 'apg_customer_session' && customerToken) return { name, value: customerToken };
        return undefined;
      },
      set: () => {},
      delete: () => {},
    });
    nextHeaders.headers = async () => new Headers({ host: 'localhost' });

    ({ db } = await import('@/src/db/client'));
    s = await import('@/src/db/schema');
    const { sha256 } = await import('@/src/lib/auth/crypto');
    kycRoute = await import('@/app/api/kyc/documents/[submissionId]/[kind]/route');
    evidenceRoute = await import('@/app/api/admin/evidence/[...path]/route');
    proofRoute = await import('@/app/api/admin/payment-proof/[kind]/[id]/route');
    customerProofRoute = await import('@/app/api/payment-proof/rent/[id]/route');

    async function property(name: string, slug: string) {
      const [pg] = await db
        .insert(s.pgs)
        .values({
          name,
          slug,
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
        .values({ name: `${slug}-type`, defaultCapacity: 1 })
        .returning();
      const [room] = await db
        .insert(s.rooms)
        .values({ floorId: floor.id, roomTypeId: roomType.id, roomNumber: '101' })
        .returning();
      const [bed] = await db.insert(s.beds).values({ roomId: room.id, bedCode: 'A' }).returning();
      return { pg, bed };
    }

    async function resident(tag: string, phone: string, bedId: string, pgId: string) {
      const [customer] = await db
        .insert(s.customers)
        .values({
          fullName: `Resident ${tag}`,
          email: `${tag}-${randomUUID().slice(0, 8)}@example.test`,
          phone,
          gender: 'female',
        })
        .returning();
      const [booking] = await db
        .insert(s.bookings)
        .values({
          bookingCode: `DOC-${tag}-${randomUUID().slice(0, 6)}`,
          customerId: customer.id,
          durationMode: 'monthly',
          status: 'confirmed',
        })
        .returning();
      await db.insert(s.bedReservations).values({
        bookingId: booking.id,
        bedId,
        stayRange: sql`'[2026-01-01,2027-01-01)'::daterange`,
        kind: 'primary',
        status: 'active',
      });
      const submissionId = randomUUID();
      const dir = path.join(process.cwd(), 'data', 'kyc', customer.id, submissionId);
      await mkdir(dir, { recursive: true });
      for (const kind of ['aadhaar_front', 'aadhaar_back', 'selfie']) {
        await writeFile(path.join(dir, `${kind}.png`), PNG);
      }
      const rel = (kind: string) => path.posix.join(customer.id, submissionId, `${kind}.png`);
      await db.insert(s.kycSubmissions).values({
        id: submissionId,
        customerId: customer.id,
        bookingId: booking.id,
        aadhaarFrontPath: rel('aadhaar_front'),
        aadhaarFrontMime: 'image/png',
        aadhaarBackPath: rel('aadhaar_back'),
        aadhaarBackMime: 'image/png',
        selfiePath: rel('selfie'),
        selfieMime: 'image/png',
      });
      const [invoice] = await db
        .insert(s.rentInvoices)
        .values({
          invoiceNumber: `DOC-${tag}-${randomUUID().slice(0, 6)}`,
          bookingId: booking.id,
          customerId: customer.id,
          bedId,
          pgId,
          billingMonth: '2026-12-01',
          rentPaise: 700000,
          lateFeeBasePaise: 700000,
          paymentProofUrl: `data:image/png;base64,${PNG.toString('base64')}`,
        })
        .returning();
      const token = randomUUID();
      await db.insert(s.authSessions).values({
        kind: 'customer',
        subjectId: customer.id,
        tokenHash: sha256(token),
        expiresAt: new Date(Date.now() + 86_400_000),
      });
      return { submissionId, invoiceId: invoice.id, token };
    }

    async function admin(
      role: 'super_admin' | 'pg_manager' | 'accountant' | 'viewer',
      scope: string[],
      tag: string,
    ) {
      const [row] = await db
        .insert(s.adminUsers)
        .values({
          fullName: role,
          email: `${role}-${tag}-${randomUUID().slice(0, 6)}@example.test`,
          passwordHash: 'unused',
          role,
          pgScope: scope,
        })
        .returning();
      const token = randomUUID();
      await db.insert(s.authSessions).values({
        kind: 'admin',
        subjectId: row.id,
        tokenHash: sha256(token),
        expiresAt: new Date(Date.now() + 86_400_000),
      });
      return token;
    }

    const shantinagar = await property('Shantinagar test', 'shantinagar-awesome-pg');
    const other = await property('Other PG', `other-pg-${randomUUID().slice(0, 6)}`);
    shantinagarId = shantinagar.pg.id;
    const residentA = await resident('a', '9811100001', shantinagar.bed.id, shantinagar.pg.id);
    const residentB = await resident('b', '9811100002', other.bed.id, other.pg.id);
    kycA = residentA.submissionId;
    kycB = residentB.submissionId;
    invoiceA = residentA.invoiceId;
    tokens.residentA = residentA.token;
    tokens.residentB = residentB.token;
    tokens.managerA = await admin('pg_manager', [shantinagar.pg.id], 'a');
    tokens.managerB = await admin('pg_manager', [other.pg.id], 'b');
    tokens.accountantA = await admin('accountant', [shantinagar.pg.id], 'a');
    tokens.viewerA = await admin('viewer', [shantinagar.pg.id], 'a');
    tokens.superAdmin = await admin('super_admin', [], 's');
  });

  function asAdmin(token: string | null) {
    adminToken = token;
    customerToken = null;
  }
  function asResident(token: string | null) {
    customerToken = token;
    adminToken = null;
  }

  async function kyc(submissionId: string, kind = 'selfie') {
    return kycRoute.GET(new Request('http://localhost/api/kyc/documents'), {
      params: Promise.resolve({ submissionId, kind }),
    });
  }
  async function evidence(segments: string[], download = false) {
    const suffix = download ? '?download=1' : '';
    return evidenceRoute.GET(new Request(`http://localhost/api/admin/evidence/${segments.join('/')}${suffix}`), {
      params: Promise.resolve({ path: segments }),
    });
  }
  async function proof(id: string) {
    return proofRoute.GET(new Request('http://localhost/api/admin/payment-proof/rent'), {
      params: Promise.resolve({ kind: 'rent', id }),
    });
  }

  test('anonymous callers cannot open KYC, proofs or evidence', async () => {
    asAdmin(null);
    assert.equal((await kyc(kycA)).status, 401);
    assert.equal((await proof(invoiceA)).status, 401);
    assert.equal((await evidence(['shantinagar-cert-baseline.json'])).status, 401);
  });

  test('malformed KYC ids are rejected before lookup and do not leak database errors', async () => {
    asAdmin(null);
    const malformed = await kyc('1');
    assert.equal(malformed.status, 400);
    const body = await malformed.text();
    assert.match(body, /Invalid document request/);
    assert.doesNotMatch(body, /uuid|postgres|drizzle|syntax/i);

    asAdmin(tokens.superAdmin);
    assert.equal((await kyc('not-a-uuid')).status, 400);
    assert.equal((await kyc(kycA, 'passport')).status, 400);

    const missing = await kyc('00000000-0000-4000-8000-000000000099');
    assert.equal(missing.status, 404);
    asAdmin(tokens.managerB);
    const denied = await kyc(kycA);
    assert.equal(denied.status, 404);
    assert.equal(await missing.text(), await denied.text());
  });

  test('a resident can open only their own KYC and rent proof', async () => {
    asResident(tokens.residentA);
    assert.equal((await kyc(kycA)).status, 200);
    assert.equal((await kyc(kycB)).status, 404);
    const own = await customerProofRoute.GET(new Request('http://localhost/proof'), {
      params: Promise.resolve({ id: invoiceA }),
    });
    assert.equal(own.status, 200);
    asResident(tokens.residentB);
    const other = await customerProofRoute.GET(new Request('http://localhost/proof'), {
      params: Promise.resolve({ id: invoiceA }),
    });
    assert.equal(other.status, 404);
    assert.equal((await evidence(['shantinagar-cert-baseline.json'])).status, 401);
  });

  test('a manager can open KYC and proofs for an assigned property only', async () => {
    asAdmin(tokens.managerA);
    assert.equal((await kyc(kycA, 'selfie')).status, 200);
    assert.equal((await kyc(kycA, 'aadhaar_front')).status, 200);
    assert.equal((await kyc(kycB, 'selfie')).status, 404);
    assert.equal((await proof(invoiceA)).status, 200);

    asAdmin(tokens.managerB);
    assert.equal((await kyc(kycA, 'selfie')).status, 404);
    assert.equal((await kyc(kycB, 'selfie')).status, 200);
    assert.equal((await proof(invoiceA)).status, 404);
  });

  test('accountant and viewer cannot open KYC documents', async () => {
    asAdmin(tokens.accountantA);
    assert.equal((await kyc(kycA)).status, 404);
    asAdmin(tokens.viewerA);
    assert.equal((await kyc(kycA)).status, 404);
  });

  test('Super Admin can open KYC for either property', async () => {
    asAdmin(tokens.superAdmin);
    assert.equal((await kyc(kycA)).status, 200);
    assert.equal((await kyc(kycB)).status, 200);
  });

  test('evidence follows property scope and rejects manipulated paths', async () => {
    asAdmin(tokens.superAdmin);
    if (process.env.VERCEL_ENV === 'production') {
      const opened = await evidence(['shantinagar-cert-baseline.json']);
      assert.equal(opened.status, 200);
      assert.equal(opened.headers.get('cache-control'), 'private, no-store');
      const downloaded = await evidence(['shantinagar-cert-baseline.json'], true);
      assert.match(downloaded.headers.get('content-disposition') ?? '', /attachment/);
      assert.equal((await evidence(['prod-verify-harish-2026-06-23', '02-residents-search-harish.png'])).status, 200);

      asAdmin(tokens.managerA);
      assert.equal((await evidence(['shantinagar-cert-baseline.json'])).status, 200);
      assert.equal((await evidence(['prod-verify-harish-2026-06-23', '02-residents-search-harish.png'])).status, 404);

      asAdmin(tokens.managerB);
      assert.equal((await evidence(['shantinagar-cert-baseline.json'])).status, 404);
      assert.equal((await evidence(['checkout-investigation', 'investigation.json'])).status, 404);
    } else {
      assert.equal((await evidence(['shantinagar-cert-baseline.json'])).status, 404);
      assert.equal((await evidence(['prod-verify-harish-2026-06-23', '02-residents-search-harish.png'])).status, 404);
      const opened = await evidence(['synthetic-report.json']);
      assert.equal(opened.status, 200);
      assert.equal(opened.headers.get('cache-control'), 'private, no-store');
      const downloaded = await evidence(['synthetic-report.json'], true);
      assert.match(downloaded.headers.get('content-disposition') ?? '', /attachment/);

      asAdmin(tokens.managerA);
      assert.equal((await evidence(['synthetic-report.json'])).status, 404);
      assert.equal((await evidence(['shantinagar-cert-baseline.json'])).status, 404);

      asAdmin(tokens.managerB);
      assert.equal((await evidence(['synthetic-report.json'])).status, 404);
      assert.equal((await evidence(['checkout-investigation', 'investigation.json'])).status, 404);
    }

    asAdmin(tokens.accountantA);
    assert.equal((await evidence(['shantinagar-cert-baseline.json'])).status, 404);
    assert.equal((await evidence(['synthetic-report.json'])).status, 404);

    asAdmin(tokens.superAdmin);
    assert.equal((await evidence(['..', 'package.json'])).status, 404);
    assert.equal((await evidence(['prod-verify-harish-2026-06-23', '..', 'shantinagar-cert-baseline.json'])).status, 404);
    assert.equal((await evidence(['..', 'synthetic-report.json'])).status, 404);
    assert.equal(shantinagarId.length > 0, true);
  });
});
