import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

const root = process.cwd();

function src(rel: string): string {
  return readFileSync(join(root, rel), 'utf8');
}

test('new-product staging uses full Website Studio for super admin', () => {
  const page = src('app/(admin)/admin/website/page.tsx');
  assert.match(page, /WebsiteStudioEditor/);
  assert.doesNotMatch(page, /ProductOwnerSiteEditor/);
});

test('new-product admin layout uses business management shell', () => {
  const layout = src('app/(admin)/layout.tsx');
  assert.match(layout, /PgProductAdminShell/);
  assert.doesNotMatch(layout, /ProductOwnerLayout/);
});

test('owner properties start as public listing draft', () => {
  const setup = src('src/services/productOwnerSetup.ts');
  assert.match(setup, /publicListingStatus: 'draft'/);
  const listing = src('src/lib/pg/publicListing.ts');
  assert.match(listing, /publicListingStatus, 'published'/);
});

test('visitor IA pages read published website content and live PG listings', () => {
  for (const file of [
    'app/page.tsx',
    'app/(customer)/explore/page.tsx',
    'app/(customer)/facilities/page.tsx',
    'app/(customer)/services/page.tsx',
    'app/(customer)/about/page.tsx',
    'app/(customer)/contact/page.tsx',
  ]) {
    const page = src(file);
    assert.match(page, /loadPublicWebsitePage|getPublishedWebsitePage/);
  }
  const renderer = src('src/components/customer/website/WebsitePageRenderer.tsx');
  assert.match(renderer, /featuredPgs/);
  assert.match(renderer, /offeringsForPublicGrid/);
  const offeringsGrid = src('src/lib/website/offeringsForPublicGrid.ts');
  assert.match(offeringsGrid, /item.enabled && \(item.category === category \|\| item.category === 'custom'\)/);
  const studio = src('src/services/websiteStudio.ts');
  assert.match(studio, /websiteSnapshotFallback/);
  assert.doesNotMatch(studio, /liveAmenityKeys.has/);
  const header = src('src/components/customer/SiteHeader.tsx');
  assert.match(header, /min-h-16/);
  assert.doesNotMatch(header, /flex h-16 w-full max-w-6xl/);
});

test('PG host no longer 404s the public /services page', () => {
  const middleware = src('middleware.ts');
  assert.doesNotMatch(middleware, /'\/services'/);
  assert.match(middleware, /'\/products'/);
});

test('resident chrome wraps existing stay engines and keeps payment URLs', () => {
  assert.match(src('app/(customer)/account/home/page.tsx'), /staySub="overview"/);
  assert.match(src('app/(customer)/account/bills/page.tsx'), /staySub="payments"/);
  assert.match(src('app/(customer)/account/wallet/page.tsx'), /staySub="wallet"/);
  assert.match(src('src/components/customer/account/ResidentAccountPage.tsx'), /ResidentStaySection/);
  assert.match(src('app/(customer)/account/resident/page.tsx'), /redirect\('\/account\/home'\)/);
  assert.match(src('src/lib/accountNavigation.ts'), /ACCOUNT_RESIDENT_HREF = residentStayHref\('payments'\)/);
  const wallet = src('src/components/customer/account/resident/ResidentWalletView.tsx');
  assert.doesNotMatch(wallet, /top-up|top up|add money/i);
});

test('website studio is admin-only and publishes separately from draft save', () => {
  const actions = src('app/(admin)/admin/website/actions.ts');
  assert.match(actions, /requireSuperAdmin/);
  assert.match(actions, /publishWebsitePageAction/);
  assert.match(actions, /saveWebsiteDraftAction/);
  const studio = src('src/components/admin/website-studio/WebsiteStudioEditor.tsx');
  assert.match(studio, /@dnd-kit/);
  assert.match(studio, /Save draft/);
  assert.match(studio, /Publish/);
  assert.match(src('src/components/admin/website-studio/WebsiteStudioOverview.tsx'), /Website overview/);
  assert.match(src('src/components/admin/website-studio/WebsiteStudioCanvas.tsx'), /WebsitePageRenderer/);
  assert.match(studio, /updateWebsitePageMetaAction/);
  assert.match(studio, /createWebsitePageAction/);
  const preview = src('app/(admin)/admin/website/preview/page.tsx');
  assert.match(preview, /getDraftWebsitePage/);
});
