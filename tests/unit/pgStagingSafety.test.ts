import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { getDatabaseUrl } from '@/src/lib/db/env';
import { assertPgStagingDatabaseIsolated } from '@/src/lib/db/pgStagingSafety';

function withEnv(vars: Record<string, string | undefined>, fn: () => void) {
  const prev: Record<string, string | undefined> = {};
  for (const key of Object.keys(vars)) {
    prev[key] = process.env[key];
    const value = vars[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  try {
    fn();
  } finally {
    for (const key of Object.keys(vars)) {
      const value = prev[key];
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

describe('PG staging database isolation', () => {
  it('refuses the production host', () => {
    withEnv(
      {
        DATABASE_URL: 'postgresql://user:pass@prod-host.example/neondb',
        POSTGRES_URL: undefined,
        POSTGRES_PRISMA_URL: undefined,
        PG_PRODUCTION_DATABASE_HOST: 'prod-host.example',
        PG_STAGING_DATABASE_HOST: 'staging-host.example',
      },
      () => {
        assert.throws(() => assertPgStagingDatabaseIsolated(), /matches production/);
      },
    );
  });

  it('accepts the dedicated staging host', () => {
    withEnv(
      {
        DATABASE_URL: 'postgresql://user:pass@staging-host.example/neondb',
        POSTGRES_URL: undefined,
        POSTGRES_PRISMA_URL: undefined,
        PG_PRODUCTION_DATABASE_HOST: 'prod-host.example',
        PG_STAGING_DATABASE_HOST: 'staging-host.example',
      },
      () => {
        assert.doesNotThrow(() => assertPgStagingDatabaseIsolated());
      },
    );
  });

  it('uses the dedicated staging URL even when DATABASE_URL is a production preview branch', () => {
    withEnv(
      {
        VERCEL_GIT_COMMIT_REF: 'staging',
        DATABASE_URL: 'postgresql://user:pass@ep-prod-preview-branch.example/neondb',
        PG_STAGING_DATABASE_URL: 'postgresql://user:pass@staging-host.example/neondb',
        POSTGRES_URL: undefined,
        POSTGRES_PRISMA_URL: undefined,
        PG_PRODUCTION_DATABASE_HOST: 'prod-host.example',
        PG_STAGING_DATABASE_HOST: 'staging-host.example',
      },
      () => {
        assert.equal(getDatabaseUrl(), 'postgresql://user:pass@staging-host.example/neondb');
        assert.doesNotThrow(() => assertPgStagingDatabaseIsolated());
      },
    );
  });

  it('treats Neon pooler and direct hosts as the same staging database', () => {
    withEnv(
      {
        DATABASE_URL: 'postgresql://user:pass@ep-staging-example.c-18.us-east-1.aws.neon.tech/neondb',
        POSTGRES_URL: undefined,
        POSTGRES_PRISMA_URL: undefined,
        PG_PRODUCTION_DATABASE_HOST: 'ep-prod-example-pooler.c-7.us-east-1.aws.neon.tech',
        PG_STAGING_DATABASE_HOST: 'ep-staging-example-pooler.c-18.us-east-1.aws.neon.tech',
      },
      () => {
        assert.doesNotThrow(() => assertPgStagingDatabaseIsolated());
      },
    );
  });
});
