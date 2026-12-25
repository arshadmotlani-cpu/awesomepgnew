import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  demoRolesForSurface,
  isPgStagingDemoAccessEnabled,
  resolvePgStagingDemoEmail,
  resolvePgStagingDemoRole,
} from '@/src/lib/auth/pgStagingDemoAccess';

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

describe('PG staging demo access', () => {
  it('is enabled on the dedicated staging hostname even when Vercel env is production', () => {
    withEnv(
      {
        VERCEL_ENV: 'production',
        VERCEL_GIT_COMMIT_REF: 'staging',
      },
      () => {
        assert.equal(isPgStagingDemoAccessEnabled('staging.awesomepg.in'), true);
      },
    );
  });

  it('is disabled on production Vercel env for non-staging hostnames', () => {
    withEnv(
      {
        VERCEL_ENV: 'production',
        VERCEL_GIT_COMMIT_REF: 'staging',
      },
      () => {
        assert.equal(isPgStagingDemoAccessEnabled('localhost'), false);
      },
    );
  });

  it('is disabled on production hostnames', () => {
    withEnv(
      {
        VERCEL_ENV: 'preview',
        VERCEL_GIT_COMMIT_REF: 'staging',
      },
      () => {
        assert.equal(isPgStagingDemoAccessEnabled('www.awesomepg.in'), false);
        assert.equal(isPgStagingDemoAccessEnabled('awesomepg.in'), false);
      },
    );
  });

  it('is enabled on the dedicated staging branch deploy', () => {
    withEnv(
      {
        VERCEL_ENV: 'preview',
        VERCEL_GIT_COMMIT_REF: 'staging',
        NODE_ENV: 'production',
      },
      () => {
        assert.equal(isPgStagingDemoAccessEnabled('staging.awesomepg.in'), true);
      },
    );
  });

  it('is disabled on main branch random preview URLs', () => {
    withEnv(
      {
        VERCEL_ENV: 'preview',
        VERCEL_GIT_COMMIT_REF: 'main',
      },
      () => {
        assert.equal(
          isPgStagingDemoAccessEnabled('awesomepg-git-main.vercel.app'),
          false,
        );
      },
    );
  });

  it('resolves default demo emails per role', () => {
    withEnv(
      {
        STAGING_OWNER_EMAIL: undefined,
        STAGING_RESIDENT_EMAIL: undefined,
      },
      () => {
        const owner = resolvePgStagingDemoRole('super_admin');
        assert.ok(owner);
        assert.equal(
          resolvePgStagingDemoEmail(owner),
          'owner@staging.awesomepg.test',
        );
        const resident = resolvePgStagingDemoRole('resident_a');
        assert.ok(resident);
        assert.equal(
          resolvePgStagingDemoEmail(resident),
          'resident.a@staging.awesomepg.test',
        );
      },
    );
  });

  it('limits demo roles to owner on new product staging', () => {
    const adminRoles = demoRolesForSurface('admin', {
      hostname: 'staging.awesomepg.in',
      newProduct: true,
    });
    assert.equal(adminRoles.length, 1);
    assert.equal(adminRoles[0]?.id, 'super_admin');
    assert.equal(
      demoRolesForSurface('customer', { hostname: 'staging.awesomepg.in', newProduct: true })
        .length,
      0,
    );
  });
});