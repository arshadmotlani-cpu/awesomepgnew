import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { defaultPublishedSnapshot, DEFAULT_HOME_DOCUMENT } from '@/src/lib/website/defaults';
import { sanitizeWebsitePageDocument } from '@/src/lib/website/sanitize';

const root = process.cwd();

function src(rel: string): string {
  return readFileSync(join(root, rel), 'utf8');
}

test('sanitize rejects unknown section types and strips HTML', () => {
  const document = sanitizeWebsitePageDocument({
    sections: [
      { id: 'bad', type: 'custom_html', props: { html: '<script>alert(1)</script>' } },
      {
        id: 'hero',
        type: 'hero',
        visible: true,
        props: { heading: '<b>Safe</b>', primaryHref: 'javascript:alert(1)' },
      },
    ],
  });
  assert.equal(document.sections.length, 1);
  assert.equal(document.sections[0]?.type, 'hero');
  assert.equal(document.sections[0]?.props.heading, 'Safe');
  assert.equal(document.sections[0]?.props.primaryHref, '/explore');
});

test('default snapshot seeds home, about, and offerings from current public copy', () => {
  const snapshot = defaultPublishedSnapshot();
  assert.equal(snapshot.pages.home?.document.sections[0]?.type, 'hero');
  assert.match(String(snapshot.pages.home?.document.sections[0]?.props.heading), /Not just a room/);
  assert.ok(snapshot.offerings.some((item) => item.title === 'Gaming zones'));
  assert.ok(snapshot.nav.some((item) => item.href === '/services'));
  assert.equal(DEFAULT_HOME_DOCUMENT.sections.some((section) => section.type === 'featured_pgs'), true);
});

test('website studio migration is additive and journaled after 0158', () => {
  const sql = src('src/db/migrations/0159_website_studio.sql');
  assert.match(sql, /CREATE TABLE IF NOT EXISTS website_branding/);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS website_pages/);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS website_page_revisions/);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS website_nav_items/);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS website_offerings/);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS website_announcements/);
  assert.doesNotMatch(sql, /DROP TABLE pgs/);
  assert.doesNotMatch(sql, /DROP TABLE bookings/);
  const journal = src('src/db/migrations/meta/_journal.json');
  assert.match(journal, /0159_website_studio/);
});

test('website pages sort order migration is additive and journaled after 0159', () => {
  const sql = src('src/db/migrations/0160_website_pages_sort_order.sql');
  assert.match(sql, /sort_order/);
  assert.doesNotMatch(sql, /DROP TABLE website_pages/);
  const journal = src('src/db/migrations/meta/_journal.json');
  assert.match(journal, /0160_website_pages_sort_order/);
});

test('hidden public pages are blocked at the loader', () => {
  assert.match(src('src/lib/website/loadPublicPage.ts'), /notFound/);
  assert.match(src('src/lib/website/loadPublicPage.ts'), /navVisible/);
});

test('new CMS page slugs are validated and served under /content', () => {
  const { isValidNewWebsitePageSlug, publicPathForWebsiteSlug } =
    require('@/src/lib/website/types') as typeof import('@/src/lib/website/types');
  assert.equal(isValidNewWebsitePageSlug('summer-promo'), true);
  assert.equal(isValidNewWebsitePageSlug('admin'), false);
  assert.equal(publicPathForWebsiteSlug('summer-promo'), '/content/summer-promo');
  assert.match(src('app/(customer)/content/[slug]/page.tsx'), /loadPublicWebsitePage/);
});

test('published reader falls back without exposing draft APIs to the public site', () => {
  const reader = src('src/services/websiteStudio.ts');
  assert.match(reader, /getPublishedWebsiteSnapshot/);
  assert.match(reader, /publishedJson/);
  const home = src('app/page.tsx');
  assert.match(home, /loadPublicWebsitePage/);
  assert.match(src('src/lib/website/loadPublicPage.ts'), /getPublishedWebsitePage/);
  const preview = src('app/(admin)/admin/website/preview/page.tsx');
  assert.match(preview, /requireAdminSession|requireSuperAdmin/);
});
