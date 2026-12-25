import { loadPgStagingEnv } from '../scripts/load-pg-staging-env.ts';
loadPgStagingEnv();

async function main() {
  const { db } = await import('../src/db/client.ts');
  const schema = await import('../src/db/schema/index.ts');
  const { inArray } = await import('drizzle-orm');
  const emails = ['resident.a@staging.awesomepg.test', 'resident.b@staging.awesomepg.test'];
  const rows = await db
    .select({
      id: schema.customers.id,
      email: schema.customers.email,
      kycStatus: schema.customers.kycStatus,
    })
    .from(schema.customers)
    .where(inArray(schema.customers.email, emails));
  const subs = await db
    .select({
      customerId: schema.kycSubmissions.customerId,
      status: schema.kycSubmissions.status,
    })
    .from(schema.kycSubmissions);
  console.log(JSON.stringify({ customers: rows, submissions: subs }));
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err instanceof Error ? err.message : 'query failed');
    process.exit(1);
  });
