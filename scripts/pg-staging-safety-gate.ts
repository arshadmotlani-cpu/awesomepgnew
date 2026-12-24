/**
 * Fail-closed Awesome PG staging gate.
 * Prints host hashes only — never connection strings.
 */
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { loadAppEnv } from '@/src/lib/db/loadEnv';
import { getDatabaseConnectionInfo } from '@/src/lib/db/env';
import { assertPgStagingDatabaseIsolated } from '@/src/lib/db/pgStagingSafety';
import { loadPgStagingEnv } from './load-pg-staging-env';

if (existsSync('.env.staging.local')) loadPgStagingEnv();
loadAppEnv();

function hashHost(host: string | null | undefined): string {
  if (!host) return 'missing';
  return createHash('sha256').update(host).digest('hex').slice(0, 12);
}

try {
  assertPgStagingDatabaseIsolated();
  const info = getDatabaseConnectionInfo();
  console.log('PG staging safety gate passed');
  console.log(`  database host hash: ${hashHost(info.host)}`);
  console.log(`  production host hash: ${hashHost(process.env.PG_PRODUCTION_DATABASE_HOST)}`);
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`PG staging safety gate failed: ${message}`);
  process.exit(1);
}
