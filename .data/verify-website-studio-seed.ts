import { loadPgStagingEnv } from '../scripts/load-pg-staging-env';
import { assertPgStagingDatabaseIsolated } from '../src/lib/db/pgStagingSafety';

async function main() {
  loadPgStagingEnv();
  process.env.PG_STAGING_SEED = process.env.PG_STAGING_SEED || '1';
  assertPgStagingDatabaseIsolated();
  const { db } = await import('../src/db/client');
  const { sql } = await import('drizzle-orm');
  const pages = await db.execute(sql`select slug from website_pages order by slug`);
  const offerings = await db.execute(sql`select count(*)::int as n from website_offerings`);
  const nav = await db.execute(sql`select count(*)::int as n from website_nav_items`);
  const branding = await db.execute(sql`select id from website_branding`);
  console.log(
    JSON.stringify({
      pages: pages.rows ?? pages,
      offerings: offerings.rows ?? offerings,
      nav: nav.rows ?? nav,
      branding: branding.rows ?? branding,
    }),
  );
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
