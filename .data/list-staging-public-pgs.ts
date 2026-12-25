import { loadPgStagingEnv } from '../scripts/load-pg-staging-env';
import { assertPgStagingDatabaseIsolated } from '../src/lib/db/pgStagingSafety';

async function main() {
  loadPgStagingEnv();
  process.env.PG_STAGING_SEED = process.env.PG_STAGING_SEED || '1';
  assertPgStagingDatabaseIsolated();
  const { db } = await import('../src/db/client');
  const { pgs } = await import('../src/db/schema');
  const rows = await db
    .select({
      id: pgs.id,
      slug: pgs.slug,
      name: pgs.name,
      isActive: pgs.isActive,
      archivedAt: pgs.archivedAt,
    })
    .from(pgs);
  for (const row of rows) {
    console.log(
      JSON.stringify({
        id: row.id,
        slug: row.slug,
        name: row.name,
        isActive: row.isActive,
        archived: Boolean(row.archivedAt),
      }),
    );
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
