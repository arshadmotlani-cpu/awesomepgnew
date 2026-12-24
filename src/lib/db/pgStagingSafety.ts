import { getDatabaseConnectionInfo } from '@/src/lib/db/env';

function hostnameFromUrl(raw: string | undefined): string | null {
  const value = raw?.trim();
  if (!value) return null;
  try {
    return new URL(value.replace(/^postgres:/, 'postgresql:')).hostname || null;
  } catch {
    return null;
  }
}

/** Neon pooler and direct hosts are the same database endpoint. */
export function normalizeDatabaseHost(host: string | null | undefined): string | null {
  const value = host?.trim().toLowerCase();
  if (!value) return null;
  return value.replace('-pooler.', '.');
}

function hostsMatch(left: string | null | undefined, right: string | null | undefined): boolean {
  const a = normalizeDatabaseHost(left);
  const b = normalizeDatabaseHost(right);
  return Boolean(a && b && a === b);
}

export function isPgStagingDeployment(): boolean {
  return (
    process.env.VERCEL_GIT_COMMIT_REF?.trim() === 'staging' ||
    process.env.PG_STAGING_SEED === '1'
  );
}

export function productionDatabaseHost(): string | null {
  return process.env.PG_PRODUCTION_DATABASE_HOST?.trim() || null;
}

export function stagingDatabaseHost(): string | null {
  return (
    process.env.PG_STAGING_DATABASE_HOST?.trim() ||
    hostnameFromUrl(process.env.PG_STAGING_DATABASE_URL) ||
    hostnameFromUrl(process.env.DATABASE_URL)
  );
}

/** Fail closed when staging would talk to the production PG database. */
export function assertPgStagingDatabaseIsolated(): void {
  const info = getDatabaseConnectionInfo();
  const productionHost = productionDatabaseHost();
  const expectedStagingHost = process.env.PG_STAGING_DATABASE_HOST?.trim() || null;

  if (info.isLocalhost) {
    throw new Error('Refusing PG staging work against localhost.');
  }
  if (!productionHost) {
    throw new Error('PG_PRODUCTION_DATABASE_HOST is required for the staging safety gate.');
  }
  if (hostsMatch(info.host, productionHost)) {
    throw new Error('Refusing PG staging work: DATABASE_URL host matches production.');
  }
  if (expectedStagingHost && !hostsMatch(info.host, expectedStagingHost)) {
    throw new Error('Refusing PG staging work: DATABASE_URL host is not the staging database.');
  }
}
