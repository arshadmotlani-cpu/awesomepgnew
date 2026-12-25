import { loadPgStagingEnv } from '../scripts/load-pg-staging-env.ts';

loadPgStagingEnv();
process.env.PG_STAGING_SEED = '1';

async function main() {
  const { assertPgStagingDatabaseIsolated } = await import('../src/lib/db/pgStagingSafety.ts');
  assertPgStagingDatabaseIsolated();
  const { db } = await import('../src/db/client.ts');
  const schema = await import('../src/db/schema/index.ts');
  const { eq } = await import('drizzle-orm');
  const [row] = await db
    .update(schema.customers)
    .set({ kycStatus: 'pending', updatedAt: new Date() })
    .where(eq(schema.customers.email, 'resident.b@staging.awesomepg.test'))
    .returning({
      email: schema.customers.email,
      kycStatus: schema.customers.kycStatus,
    });
  console.log(JSON.stringify(row ?? null));
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err instanceof Error ? err.message : 'update failed');
    process.exit(1);
  });
