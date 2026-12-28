import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { and, eq } from 'drizzle-orm';
import { publicPgListingWhere } from '@/src/lib/pg/publicListing';
import { pgs } from '@/src/db/schema';
import { isUuid, andPgTenantScope } from '@/src/lib/tenant/organizationScope';

describe('pg tenant scope', () => {
  it('validates organization uuid shape', () => {
    assert.equal(isUuid('not-a-uuid'), false);
    assert.equal(isUuid('550e8400-e29b-41d4-a716-446655440000'), true);
  });

  it('public listing and tenant scope helpers accept organization id', () => {
    const org = '550e8400-e29b-41d4-a716-446655440000';
    assert.ok(publicPgListingWhere(undefined, org));
    assert.ok(publicPgListingWhere());
    assert.ok(andPgTenantScope(eq(pgs.isActive, true), org));
    assert.ok(andPgTenantScope(eq(pgs.isActive, true), null));
  });
});