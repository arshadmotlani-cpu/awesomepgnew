import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { pgMapUrl, pgWhatsAppUrl } from '@/src/lib/siteContact';

const root = process.cwd();

function src(rel: string): string {
  return readFileSync(join(root, rel), 'utf8');
}

test('unpublished PGs stay off public slug, room, and availability reads', () => {
  const customer = src('src/db/queries/customer.ts');
  assert.match(customer, /export function getPgBySlug[\s\S]*eq\(pgs\.isActive, true\)/);
  assert.match(customer, /export function listRoomsForPg[\s\S]*eq\(pgs\.isActive, true\)/);
  assert.match(customer, /export function getRoomDetail[\s\S]*eq\(pgs\.isActive, true\)/);
  const availability = src('src/services/availability.ts');
  assert.match(availability, /eq\(pgs\.id, input\.pgId\).*eq\(pgs\.isActive, true\)/);
});

test('listing save busts the public browse cache', () => {
  const actions = src('app/(admin)/admin/pgs/actions.ts');
  assert.match(actions, /revalidatePublicPgBrowseCache/);
  const detail = src('app/(customer)/pgs/[pgSlug]/page.tsx');
  assert.match(detail, /PgPublicContact/);
  assert.match(detail, /pg\.description/);
  assert.match(detail, /pg\.contactWhatsapp/);
});

test('PG WhatsApp prefers the listing number and map uses coordinates when present', () => {
  const wa = pgWhatsAppUrl({ contactWhatsapp: '9876543210', contactPhone: '9123456780' }, 'Hi');
  assert.match(wa, /wa\.me\/919876543210/);
  const map = pgMapUrl({ geoLat: '23.022500', geoLng: '72.571400', city: 'Ahmedabad' });
  assert.match(map, /23\.022500/);
  assert.match(map, /72\.571400/);
});

test('enquiry form uses WhatsApp and website copy is Super Admin only', () => {
  const enquiry = src('app/(customer)/enquiry/page.tsx');
  assert.match(enquiry, /\/contact/);
  const contact = src('app/(customer)/contact/page.tsx');
  assert.match(contact, /EnquiryForm/);
  assert.doesNotMatch(contact, /coming soon/);
  const website = src('app/(admin)/admin/settings/website/page.tsx');
  assert.match(website, /super_admin/);
  const header = src('src/components/customer/SiteHeader.tsx');
  assert.match(header, /getPublishedWebsiteSnapshot/);
  const defaults = src('src/lib/website/defaults.ts');
  assert.match(defaults, /\/about/);
});
