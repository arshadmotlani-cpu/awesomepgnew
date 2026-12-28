import { cookies } from 'next/headers';
import { and, eq, type SQL } from 'drizzle-orm';
import { pgs } from '@/src/db/schema';

export const APG_TENANT_ORGANIZATION_COOKIE = 'apg_tenant_organization_id';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isUuid(value: string | null | undefined): value is string {
  return Boolean(value && UUID_RE.test(value));
}

/** Resolved tenant org for this request — env default, bridge cookie, or null (legacy single-tenant). */
export async function resolveTenantOrganizationId(): Promise<string | null> {
  const fromEnv = process.env.APG_PLATFORM_ORGANIZATION_ID?.trim();
  if (isUuid(fromEnv)) return fromEnv;
  try {
    const jar = await cookies();
    const fromCookie = jar.get(APG_TENANT_ORGANIZATION_COOKIE)?.value?.trim();
    if (isUuid(fromCookie)) return fromCookie;
  } catch {
    // RSC without cookies — fall through
  }
  return null;
}

export function pgBelongsToTenantSql(organizationId: string | null): SQL | undefined {
  if (!organizationId) return undefined;
  return eq(pgs.organizationId, organizationId);
}

export function andPgTenantScope(where: SQL | undefined, organizationId: string | null): SQL | undefined {
  const tenant = pgBelongsToTenantSql(organizationId);
  if (!tenant) return where;
  return where ? and(where, tenant) : tenant;
}

export async function assertPgRowInTenant(pgId: string, organizationId: string | null): Promise<void> {
  if (!organizationId) return;
  const { db } = await import('@/src/db/client');
  const [row] = await db
    .select({ organizationId: pgs.organizationId })
    .from(pgs)
    .where(eq(pgs.id, pgId))
    .limit(1);
  if (!row || row.organizationId !== organizationId) {
    throw new Error('This PG belongs to another organization.');
  }
}