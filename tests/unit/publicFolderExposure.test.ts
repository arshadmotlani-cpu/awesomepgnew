import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';

// Everything under public/ is served to anyone, and middleware does not run for images.

function walk(dir: string): { path: string; isDirectory: boolean }[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory()
      ? [{ path, isDirectory: true }, ...walk(path)]
      : [{ path, isDirectory: false }];
  });
}

describe('public folder exposure', () => {
  it('keeps screenshots and data snapshots out of public/assets', () => {
    const folders = walk('public/assets').filter((e) => e.isDirectory);
    assert.deepEqual(folders.map((e) => e.path), []);
  });

  it('has no JSON data files anywhere under public/', () => {
    const json = walk('public').filter((e) => e.path.endsWith('.json'));
    assert.deepEqual(json.map((e) => e.path), []);
  });

  it('has no script or e2e test that writes evidence into public/assets', () => {
    const sources = [...walk('scripts'), ...walk('tests/e2e')].filter((e) =>
      /\.(ts|mjs|js)$/.test(e.path),
    );
    const offenders = sources.filter((e) => /public\/assets\/[a-z]+-/.test(readFileSync(e.path, 'utf8')));
    assert.deepEqual(offenders.map((e) => e.path), []);
  });
});
