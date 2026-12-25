/**
 * Empty-product staging seed — owner account + minimal website CMS only.
 * Refuses production. Does not create properties, residents, or billing fixtures.
 *
 *   npm run pg:staging:safety-gate
 *   npx tsx scripts/seed-pg-staging-empty.ts
 */
import { randomBytes, randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { loadPgStagingEnv } from './load-pg-staging-env';
import { assertPgStagingDatabaseIsolated } from '@/src/lib/db/pgStagingSafety';
import { hashPassword } from '@/src/lib/auth/crypto';
import {
  EMPTY_PRODUCT_BRANDING,
  EMPTY_PRODUCT_PAGE_DOCUMENTS,
  EMPTY_PRODUCT_VISITOR_NAV,
} from '@/src/lib/website/emptyProductDefaults';

loadPgStagingEnv();
process.env.PG_STAGING_SEED = '1';

function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is required for staging seed`);
  return value;
}

function stagingPassword(): string {
  const value = process.env.STAGING_OWNER_PASSWORD?.trim();
  if (value) return value;
  return randomBytes(32).toString('hex');
}

async function main() {
  assertPgStagingDatabaseIsolated();

  const { db, closeDb } = await import('@/src/db/client');
  const schema = await import('@/src/db/schema');

  const ownerEmail = required('STAGING_OWNER_EMAIL').toLowerCase();
  const ownerPassword = stagingPassword();

  const [existingOwner] = await db
    .select({ id: schema.adminUsers.id })
    .from(schema.adminUsers)
    .where(eq(schema.adminUsers.email, ownerEmail))
    .limit(1);

  let ownerId = existingOwner?.id;
  if (!ownerId) {
    ownerId = randomUUID();
    await db.insert(schema.adminUsers).values({
      id: ownerId,
      fullName: 'Staging Owner',
      email: ownerEmail,
      passwordHash: hashPassword(ownerPassword),
      role: 'super_admin',
      isActive: true,
      mustChangePassword: false,
    });
  } else {
    await db
      .update(schema.adminUsers)
      .set({
        passwordHash: hashPassword(ownerPassword),
        role: 'super_admin',
        isActive: true,
        mustChangePassword: false,
      })
      .where(eq(schema.adminUsers.id, ownerId));
  }

  await db.delete(schema.websiteAnnouncements);
  await db.delete(schema.websiteOfferings);
  await db.delete(schema.websiteNavItems);
  await db.delete(schema.websitePageRevisions);
  await db.delete(schema.websitePages);
  await db.delete(schema.websiteBranding);

  await db.insert(schema.websiteBranding).values({
    id: 'default',
    logoUrl: EMPTY_PRODUCT_BRANDING.logoUrl,
    primaryColor: EMPTY_PRODUCT_BRANDING.primaryColor,
    accentColor: EMPTY_PRODUCT_BRANDING.accentColor,
    surfaceColor: EMPTY_PRODUCT_BRANDING.surfaceColor,
    textColor: EMPTY_PRODUCT_BRANDING.textColor,
    fontHeading: EMPTY_PRODUCT_BRANDING.fontHeading,
    fontBody: EMPTY_PRODUCT_BRANDING.fontBody,
    siteWhatsapp: EMPTY_PRODUCT_BRANDING.siteWhatsapp,
    sitePhone: EMPTY_PRODUCT_BRANDING.sitePhone,
    siteEmail: EMPTY_PRODUCT_BRANDING.siteEmail,
  });

  for (const nav of EMPTY_PRODUCT_VISITOR_NAV) {
    await db.insert(schema.websiteNavItems).values({
      id: randomUUID(),
      audience: nav.audience,
      label: nav.label,
      href: nav.href,
      sortOrder: nav.sortOrder,
      enabled: nav.enabled,
    });
  }

  for (const [slug, page] of Object.entries(EMPTY_PRODUCT_PAGE_DOCUMENTS)) {
    const pageId = randomUUID();
    await db.insert(schema.websitePages).values({
      id: pageId,
      slug,
      title: page.title,
      navVisible: page.navVisible,
      sortOrder: page.sortOrder,
    });
    const doc = page.document;
    await db.insert(schema.websitePageRevisions).values({
      pageId,
      draftJson: doc,
      publishedJson: doc,
      updatedBy: ownerId,
      publishedAt: new Date(),
    });
  }

  console.log('Empty-product staging seed complete');
  console.log('  owner:', ownerEmail);
  console.log('  website: home page only (empty-product defaults)');
  await closeDb();
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});