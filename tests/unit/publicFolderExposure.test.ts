import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';

// Everything under public/ is served to anyone, and middleware does not run for images.
// The preserved copies live in qa-evidence/, which no page or route reads.

const PRESERVED = [
  'qa-evidence/checkout-investigation/investigation.json',
  'qa-evidence/checkout-investigation/repair.json',
  'qa-evidence/checkout-investigation/scrape.json',
  'qa-evidence/prod-checkout-complete-smoke/report.json',
  'qa-evidence/prod-verify-harish-2026-06-23/02-residents-search-harish.png',
  'qa-evidence/prod-verify-harish-2026-06-23/15-resident-account.png',
  'qa-evidence/express-booking-e2e/desktop-02-waqar-active-tenancy.png',
  'qa-evidence/shantinagar-cert-baseline.json',
  'qa-evidence/shantinagar-production-cert-report.json',
  'qa-evidence/shantinagar-production-cert-report-live.json',
];

const RETIRED_PUBLIC = [
  'public/assets/checkout-investigation',
  'public/assets/express-booking-e2e',
  'public/assets/prod-checkout-complete-smoke',
  'public/assets/prod-verify-harish-2026-06-23',
  'public/assets/shantinagar-cert-baseline.json',
  'public/assets/shantinagar-production-cert-report.json',
  'public/assets/shantinagar-production-cert-report-live.json',
];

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

  it('no longer publishes the retired screenshot and snapshot paths', () => {
    assert.deepEqual(
      RETIRED_PUBLIC.filter((path) => existsSync(path)),
      [],
    );
  });

  it('preserves the moved files outside the public folder', () => {
    const missing = PRESERVED.filter((path) => !existsSync(path));
    assert.deepEqual(missing, []);
    const kept = walk('qa-evidence').filter((e) => !e.isDirectory);
    assert.equal(kept.length, 45);
  });

  it('lets only the private evidence reader open qa-evidence', () => {
    const allowed = new Set([
      'src/lib/evidence/residentEvidence.ts',
      'tests/unit/publicFolderExposure.test.ts',
      'tests/unit/stagingEvidenceIsolation.test.ts',
    ]);
    const sources = [...walk('app'), ...walk('src'), ...walk('tests/unit')].filter((e) =>
      /\.(ts|tsx|js|mjs)$/.test(e.path),
    );
    const readers = sources.filter((e) => readFileSync(e.path, 'utf8').includes('qa-evidence'));
    assert.deepEqual(
      readers.map((e) => e.path).filter((path) => !allowed.has(path)),
      [],
    );
    const route = readFileSync('app/api/admin/evidence/[...path]/route.ts', 'utf8');
    assert.match(route, /getAdminSession/);
    assert.match(route, /adminCanReadEvidence/);
    assert.doesNotMatch(route, /public\//);
  });

  it('keeps admin pages behind a signed-in session', () => {
    const middleware = readFileSync('middleware.ts', 'utf8');
    assert.match(middleware, /needsAdminAuth/);
    assert.match(middleware, /\/admin\/login/);
    // Images skip middleware, so resident screenshots must not live under public/.
    assert.match(middleware, /png\|jpg\|jpeg/);
  });

  it('has no script or e2e test that writes evidence into public/assets', () => {
    const sources = [...walk('scripts'), ...walk('tests/e2e')].filter((e) =>
      /\.(ts|mjs|js)$/.test(e.path),
    );
    const offenders = sources.filter((e) => /public\/assets\/[a-z]+-/.test(readFileSync(e.path, 'utf8')));
    assert.deepEqual(
      offenders.map((e) => e.path),
      [],
    );
  });
});
