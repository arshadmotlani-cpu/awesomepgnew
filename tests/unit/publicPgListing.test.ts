import assert from 'node:assert/strict';
import test from 'node:test';
import { isPgPublicListingStatus, PG_PUBLIC_LISTING_STATUSES } from '@/src/lib/pg/publicListing';

test('public listing status enum values', () => {
  assert.deepEqual(PG_PUBLIC_LISTING_STATUSES, ['draft', 'published', 'unpublished']);
  assert.equal(isPgPublicListingStatus('published'), true);
  assert.equal(isPgPublicListingStatus('draft'), true);
  assert.equal(isPgPublicListingStatus('active'), false);
});

test('empty product published snapshot has no offerings', () => {
  const { emptyProductPublishedSnapshot } = require('@/src/lib/website/emptyProductDefaults') as typeof import('@/src/lib/website/emptyProductDefaults');
  const snap = emptyProductPublishedSnapshot();
  assert.equal(snap.offerings.length, 0);
});

test('0161 public listing migration is journaled', () => {
  const { readFileSync } = require('node:fs');
  const { join } = require('node:path');
  const journal = readFileSync(join(process.cwd(), 'src/db/migrations/meta/_journal.json'), 'utf8');
  assert.match(journal, /0161_pg_public_listing_status/);
});