/**
 * Removes legacy synthetic business data from isolated PG staging.
 * Preserves schema, owner admin row, and auth infrastructure.
 *
 *   PG_STAGING_WIPE=1 npm run pg:staging:safety-gate
 *   PG_STAGING_WIPE=1 npx tsx scripts/wipe-pg-staging-business-data.ts
 *   npx tsx scripts/seed-pg-staging-empty.ts
 */
import { sql } from 'drizzle-orm';
import { loadPgStagingEnv } from './load-pg-staging-env';
import { assertPgStagingDatabaseIsolated } from '@/src/lib/db/pgStagingSafety';

loadPgStagingEnv();

async function main() {
  if (process.env.PG_STAGING_WIPE !== '1') {
    throw new Error('Set PG_STAGING_WIPE=1 to confirm staging business data wipe.');
  }
  assertPgStagingDatabaseIsolated();

  const { db, closeDb } = await import('@/src/db/client');

  await db.execute(sql`
    TRUNCATE TABLE
      website_announcements,
      website_offerings,
      website_nav_items,
      website_page_revisions,
      website_pages,
      website_branding
    RESTART IDENTITY
  `);

  await db.execute(sql`TRUNCATE TABLE customers RESTART IDENTITY CASCADE`);
  await db.execute(sql`TRUNCATE TABLE pgs RESTART IDENTITY CASCADE`);

  const ownerEmail = (process.env.STAGING_OWNER_EMAIL?.trim() || 'owner@staging.awesomepg.test').toLowerCase();
  const schema = await import('@/src/db/schema');
  const { ne } = await import('drizzle-orm');
  await db.delete(schema.adminUsers).where(ne(schema.adminUsers.email, ownerEmail));

  console.log('Staging business data wiped (properties, residents, website CMS rows).');
  console.log('Run: npx tsx scripts/seed-pg-staging-empty.ts');
  await closeDb();
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});