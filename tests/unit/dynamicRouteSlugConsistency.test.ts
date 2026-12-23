/**
 * Next.js refuses to start when two dynamic segments at the same URL position
 * use different names (e.g. `staff/[id]` next to `staff/[employeeId]`), and that
 * takes down every route, not only the clashing ones.
 */
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

function routeFiles(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) routeFiles(path, out);
    else if (/^(page|route)\.(ts|tsx)$/.test(entry.name)) out.push(path);
  }
  return out;
}

test('each dynamic URL position uses a single slug name across the app router', () => {
  const namesByPosition = new Map<string, Set<string>>();

  for (const file of routeFiles('app')) {
    const segments = file
      .split(/[\\/]/)
      .slice(1, -1)
      .filter((segment) => !segment.startsWith('(') && !segment.startsWith('@'));

    segments.forEach((segment, index) => {
      if (!segment.startsWith('[')) return;
      const position = segments
        .slice(0, index)
        .map((parent) => (parent.startsWith('[') ? '[*]' : parent))
        .join('/');
      const names = namesByPosition.get(position) ?? new Set<string>();
      names.add(segment);
      namesByPosition.set(position, names);
    });
  }

  const clashes = [...namesByPosition]
    .filter(([, names]) => names.size > 1)
    .map(([position, names]) => `/${position}: ${[...names].sort().join(' vs ')}`);

  assert.deepEqual(clashes, []);
});
