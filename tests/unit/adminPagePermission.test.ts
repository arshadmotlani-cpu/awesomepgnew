import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';

describe('admin page permission guard', () => {
  it('returns notFound for page denials and keeps action checks throwing', () => {
    const guards = readFileSync(join(process.cwd(), 'src/lib/auth/guards.ts'), 'utf8');
    assert.match(guards, /export async function requireAdminPagePermission/);
    assert.match(guards, /notFound\(\)/);
    assert.match(guards, /throw new Error\('You do not have permission to perform this action.'\)/);
    const dashboard = readFileSync(
      join(process.cwd(), 'app/(admin)/admin/electricity/dashboard/page.tsx'),
      'utf8',
    );
    assert.match(dashboard, /requireAdminPagePermission\('electricity:write'\)/);
  });
});
