import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import {
  buildDefaultLayoutEntries,
  sidebarItemsForRole,
} from '@/src/lib/admin/sidebarModules';

const items = buildDefaultLayoutEntries().map((entry) => ({ key: entry.moduleKey }));
const keysFor = (role: string) => sidebarItemsForRole(items, role).map((item) => item.key);

test('super admin is offered the product status page', () => {
  assert.ok(keysFor('super_admin').includes('developmentStatus'));
});

test('other admin roles are not offered a page that would reject them', () => {
  for (const role of ['pg_manager', 'accountant', 'receptionist']) {
    const keys = keysFor(role);
    assert.ok(!keys.includes('developmentStatus'), role);
    assert.equal(keys.length, items.length - 1, role);
  }
});

test('admin layout filters the sidebar by role and the page stays super admin only', () => {
  const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8');
  assert.match(read('app/(admin)/layout.tsx'), /sidebarItemsForRole\(sidebarLayout\.items, session\.role\)/);
  assert.match(read('app/(admin)/admin/development-status/page.tsx'), /await requireSuperAdmin\(/);
});
