import 'server-only';

import { eq } from 'drizzle-orm';
import { db } from '@/src/db/client';
import { adminUsers } from '@/src/db/schema';
import { createAdminSession } from '@/src/lib/auth/session';
import { randomToken } from '@/src/lib/auth/crypto';
import { hashPassword } from '@/src/lib/auth/password';
import { pgBridgeSecretFromEnv, verifyPgBridgeToken } from '@/src/lib/fytech/pgBridgeToken';
import { APG_TENANT_ORGANIZATION_COOKIE } from '@/src/lib/tenant/organizationScope';
import { cookies } from 'next/headers';

/** Staging / integration: establish PG admin session from FYTECH platform bridge token. */
export async function consumeFytechPgBridgeToken(token: string): Promise<{ organizationId: string } | null> {
  const secret = pgBridgeSecretFromEnv();
  const payload = verifyPgBridgeToken(token, secret);
  if (!payload) return null;

  const email = payload.email.trim().toLowerCase();
  let [admin] = await db.select().from(adminUsers).where(eq(adminUsers.email, email)).limit(1);
  if (!admin) {
    const passwordHash = await hashPassword(randomToken());
    [admin] = await db
      .insert(adminUsers)
      .values({
        fullName: payload.name.trim() || email,
        email,
        role: 'super_admin',
        pgScope: [],
        passwordHash,
        mustChangePassword: false,
        isActive: true,
      })
      .returning()
      .then((rows) => rows[0]);
  }

  if (!admin || !admin.isActive) return null;

  await createAdminSession({ adminId: admin.id });

  const jar = await cookies();
  jar.set(APG_TENANT_ORGANIZATION_COOKIE, payload.organizationId, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  });

  return { organizationId: payload.organizationId };
}