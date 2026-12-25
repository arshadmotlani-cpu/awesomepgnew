import { createHash } from 'node:crypto';
import { loadPgStagingEnv } from '../scripts/load-pg-staging-env';
import { assertPgStagingDatabaseIsolated } from '../src/lib/db/pgStagingSafety';
import { getDatabaseConnectionInfo } from '../src/lib/db/env';

async function main() {
  loadPgStagingEnv();
  process.env.PG_STAGING_SEED = process.env.PG_STAGING_SEED || '1';
  assertPgStagingDatabaseIsolated();

  const host = getDatabaseConnectionInfo().host;
  const hash = host ? createHash('sha256').update(host).digest('hex').slice(0, 12) : 'missing';
  console.log(`staging migrate host hash: ${hash}`);

  await import('../src/db/migrate.ts');
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
