import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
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
});
