import assert from 'node:assert/strict';
import test from 'node:test';
import { pgProductNavForRole } from '@/src/lib/pg-product-admin/pgProductNav';

test('product admin nav includes core BM modules for all roles', () => {
  const manager = pgProductNavForRole('pg_manager');
  const keys = manager.map((i) => i.key);
  assert.ok(keys.includes('overview'));
  assert.ok(keys.includes('pgs'));
  assert.ok(keys.includes('billing'));
  assert.ok(!keys.includes('website'));
  assert.ok(!keys.includes('panel'));
});

test('super admin sees website and staff modules', () => {
  const admin = pgProductNavForRole('super_admin');
  const keys = admin.map((i) => i.key);
  assert.ok(keys.includes('website'));
  assert.ok(keys.includes('panel'));
});