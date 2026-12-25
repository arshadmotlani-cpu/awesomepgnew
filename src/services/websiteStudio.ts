import 'server-only';

import { asc, eq } from 'drizzle-orm';
import { db } from '@/src/db/client';
import {
  websiteAnnouncements,
  websiteBranding,
  websiteNavItems,
  websiteOfferings,
  websitePageRevisions,
  websitePages,
} from '@/src/db/schema';
import { cacheKeys, cacheTtl } from '@/src/lib/cache/keys';
import { cacheReadThrough } from '@/src/lib/cache/readThrough';
import { revalidatePublishedWebsite } from '@/src/lib/cache/revalidateWebsite';
import { defaultPublishedSnapshot, DEFAULT_PAGE_DOCUMENTS } from '@/src/lib/website/defaults';
import { emptyProductPublishedSnapshot } from '@/src/lib/website/emptyProductDefaults';
import { isNewProductStagingForRequest } from '@/src/lib/product/stagingProductMode.server';
import { pageDocumentHasContent, sanitizeWebsitePageDocument } from '@/src/lib/website/sanitize';
import type {
  PublishedWebsiteSnapshot,
  WebsiteAnnouncement,
  WebsiteBranding,
  WebsiteNavItem,
  WebsiteOffering,
  WebsitePageDocument,
  WebsitePageRecord,
} from '@/src/lib/website/types';
import { isValidNewWebsitePageSlug } from '@/src/lib/website/types';

function toIso(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function brandingFromRow(row: typeof websiteBranding.$inferSelect): WebsiteBranding {
  return {
    logoUrl: row.logoUrl,
    primaryColor: row.primaryColor,
    accentColor: row.accentColor,
    surfaceColor: row.surfaceColor,
    textColor: row.textColor,
    fontHeading: row.fontHeading,
    fontBody: row.fontBody,
    siteWhatsapp: row.siteWhatsapp,
    sitePhone: row.sitePhone,
    siteEmail: row.siteEmail,
  };
}

function offeringFromRow(row: typeof websiteOfferings.$inferSelect): WebsiteOffering {
  return {
    id: row.id,
    category: row.category === 'service' || row.category === 'custom' ? row.category : 'facility',
    title: row.title,
    body: row.body,
    imageUrl: row.imageUrl,
    amenityKey: row.amenityKey,
    emoji: row.emoji,
    comingSoon: row.comingSoon,
    enabled: row.enabled,
    sortOrder: row.sortOrder,
    pgId: row.pgId,
  };
}

function announcementFromRow(row: typeof websiteAnnouncements.$inferSelect): WebsiteAnnouncement {
  return {
    id: row.id,
    audience: row.audience === 'visitor' || row.audience === 'resident' ? row.audience : 'all',
    title: row.title,
    body: row.body,
    enabled: row.enabled,
    startsAt: toIso(row.startsAt),
    endsAt: toIso(row.endsAt),
  };
}

function navFromRow(row: typeof websiteNavItems.$inferSelect): WebsiteNavItem {
  return {
    id: row.id,
    audience: row.audience === 'resident' ? 'resident' : 'visitor',
    label: row.label,
    href: row.href,
    sortOrder: row.sortOrder,
    enabled: row.enabled,
  };
}

function defaultSortOrderForSlug(slug: string): number {
  const known: Record<string, number> = {
    home: 10,
    explore: 20,
    facilities: 30,
    services: 40,
    about: 50,
    contact: 60,
  };
  return known[slug] ?? 100;
}

function announcementIsLive(item: WebsiteAnnouncement, now = new Date()): boolean {
  if (!item.enabled) return false;
  if (item.startsAt && new Date(item.startsAt) > now) return false;
  if (item.endsAt && new Date(item.endsAt) < now) return false;
  return true;
}

async function websiteSnapshotFallback(): Promise<PublishedWebsiteSnapshot> {
  if (await isNewProductStagingForRequest()) {
    return emptyProductPublishedSnapshot();
  }
  return defaultPublishedSnapshot();
}

async function readSnapshotFromDb(): Promise<PublishedWebsiteSnapshot> {
  const fallback = await websiteSnapshotFallback();
  const [brandingRow] = await db.select().from(websiteBranding).where(eq(websiteBranding.id, 'default')).limit(1);
  const pages = await db
    .select({
      id: websitePages.id,
      slug: websitePages.slug,
      title: websitePages.title,
      navVisible: websitePages.navVisible,
      publishedJson: websitePageRevisions.publishedJson,
    })
    .from(websitePages)
    .leftJoin(websitePageRevisions, eq(websitePageRevisions.pageId, websitePages.id));
  const navRows = await db.select().from(websiteNavItems).orderBy(asc(websiteNavItems.sortOrder));
  const offeringRows = await db.select().from(websiteOfferings).orderBy(asc(websiteOfferings.sortOrder));
  const announcementRows = await db.select().from(websiteAnnouncements);

  const snapshotPages: PublishedWebsiteSnapshot['pages'] = { ...fallback.pages };
  for (const page of pages) {
    const published = sanitizeWebsitePageDocument(page.publishedJson);
    const defaults =
      fallback.pages[page.slug] ?? DEFAULT_PAGE_DOCUMENTS[page.slug];
    snapshotPages[page.slug] = {
      title: page.title || defaults?.title || page.slug,
      navVisible: page.navVisible,
      document: pageDocumentHasContent(published)
        ? published
        : defaults?.document ?? fallback.pages[page.slug]?.document ?? { sections: [] },
    };
  }

  return {
    branding: brandingRow ? brandingFromRow(brandingRow) : fallback.branding,
    pages: snapshotPages,
    nav: navRows.length ? navRows.map(navFromRow) : fallback.nav,
    offerings: offeringRows.length ? offeringRows.map(offeringFromRow) : fallback.offerings,
    announcements: announcementRows.map(announcementFromRow).filter((item) => announcementIsLive(item)),
  };
}

async function publishedWebsiteSnapshotFallback(): Promise<PublishedWebsiteSnapshot> {
  if (await isNewProductStagingForRequest()) {
    return emptyProductPublishedSnapshot();
  }
  return defaultPublishedSnapshot();
}

export async function getPublishedWebsiteSnapshot(): Promise<PublishedWebsiteSnapshot> {
  try {
    return await cacheReadThrough({
      key: cacheKeys.publicWebsiteSnapshot(),
      ttlSeconds: cacheTtl.publicWebsite,
      namespace: 'public.website',
      fetch: () => readSnapshotFromDb(),
    });
  } catch {
    return await publishedWebsiteSnapshotFallback();
  }
}

export async function getPublishedWebsitePage(slug: string): Promise<{
  title: string;
  navVisible: boolean;
  document: WebsitePageDocument;
  snapshot: PublishedWebsiteSnapshot;
}> {
  const snapshot = await getPublishedWebsiteSnapshot();
  const fallback = await publishedWebsiteSnapshotFallback();
  const page = snapshot.pages[slug] ?? fallback.pages[slug];
  const navVisible = page?.navVisible ?? true;
  return {
    title: page?.title ?? slug,
    navVisible,
    document: page?.document ?? { sections: [] },
    snapshot,
  };
}

export async function getWebsiteStudioState(): Promise<{
  branding: WebsiteBranding;
  pages: WebsitePageRecord[];
  nav: WebsiteNavItem[];
  offerings: WebsiteOffering[];
  announcements: WebsiteAnnouncement[];
}> {
  const fallback = await websiteSnapshotFallback();
  try {
    const [brandingRow] = await db.select().from(websiteBranding).where(eq(websiteBranding.id, 'default')).limit(1);
    const pageRows = await db
      .select({
        id: websitePages.id,
        slug: websitePages.slug,
        title: websitePages.title,
        navVisible: websitePages.navVisible,
        sortOrder: websitePages.sortOrder,
        draftJson: websitePageRevisions.draftJson,
        publishedJson: websitePageRevisions.publishedJson,
        publishedAt: websitePageRevisions.publishedAt,
      })
      .from(websitePages)
      .leftJoin(websitePageRevisions, eq(websitePageRevisions.pageId, websitePages.id))
      .orderBy(asc(websitePages.sortOrder), asc(websitePages.slug));
    const navRows = await db.select().from(websiteNavItems).orderBy(asc(websiteNavItems.sortOrder));
    const offeringRows = await db.select().from(websiteOfferings).orderBy(asc(websiteOfferings.sortOrder));
    const announcementRows = await db.select().from(websiteAnnouncements).orderBy(asc(websiteAnnouncements.updatedAt));

    const defaultPageSource =
      pageRows.length > 0
        ? null
        : await isNewProductStagingForRequest()
          ? Object.entries(
              (await websiteSnapshotFallback()).pages,
            ).map(([slug, page]) => ({
              id: slug,
              slug,
              title: page.title,
              navVisible: page.navVisible,
              sortOrder: defaultSortOrderForSlug(slug),
              draftJson: page.document,
              publishedJson: page.document,
              publishedAt: null,
            }))
          : Object.keys(DEFAULT_PAGE_DOCUMENTS).map((slug) => ({
              id: slug,
              slug,
              title: DEFAULT_PAGE_DOCUMENTS[slug].title,
              navVisible: true,
              sortOrder: defaultSortOrderForSlug(slug),
              draftJson: DEFAULT_PAGE_DOCUMENTS[slug].document,
              publishedJson: DEFAULT_PAGE_DOCUMENTS[slug].document,
              publishedAt: null,
            }));

    const pages: WebsitePageRecord[] = (pageRows.length ? pageRows : defaultPageSource ?? []).map((row) => {
      const defaults =
        fallback.pages[row.slug]?.document ??
        DEFAULT_PAGE_DOCUMENTS[row.slug]?.document ??
        { sections: [] };
      const draft = sanitizeWebsitePageDocument(row.draftJson);
      const published = sanitizeWebsitePageDocument(row.publishedJson);
      const sortOrder =
        'sortOrder' in row && typeof row.sortOrder === 'number' ? row.sortOrder : defaultSortOrderForSlug(row.slug);
      return {
        id: row.id,
        slug: row.slug,
        title: row.title,
        navVisible: row.navVisible,
        sortOrder,
        draft: pageDocumentHasContent(draft) ? draft : defaults,
        published: pageDocumentHasContent(published) ? published : defaults,
        publishedAt: toIso(row.publishedAt),
      };
    });

    return {
      branding: brandingRow ? brandingFromRow(brandingRow) : fallback.branding,
      pages,
      nav: navRows.length ? navRows.map(navFromRow) : fallback.nav,
      offerings: offeringRows.length ? offeringRows.map(offeringFromRow) : fallback.offerings,
      announcements: announcementRows.map(announcementFromRow),
    };
  } catch {
    return {
      branding: fallback.branding,
      pages: Object.entries(fallback.pages).map(([slug, page]) => ({
        id: slug,
        slug,
        title: page.title,
        navVisible: page.navVisible,
        sortOrder: defaultSortOrderForSlug(slug),
        draft: page.document,
        published: page.document,
        publishedAt: null,
      })),
      nav: fallback.nav,
      offerings: fallback.offerings,
      announcements: [],
    };
  }
}

export async function saveWebsitePageDraft(input: {
  slug: string;
  document: unknown;
  adminId: string;
}): Promise<void> {
  const document = sanitizeWebsitePageDocument(input.document);
  const [page] = await db.select().from(websitePages).where(eq(websitePages.slug, input.slug)).limit(1);
  if (!page) throw new Error('Unknown website page.');
  await db
    .insert(websitePageRevisions)
    .values({
      pageId: page.id,
      draftJson: document,
      publishedJson: document,
      updatedBy: input.adminId,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: websitePageRevisions.pageId,
      set: {
        draftJson: document,
        updatedBy: input.adminId,
        updatedAt: new Date(),
      },
    });
}

export async function publishWebsitePage(input: { slug: string; adminId: string }): Promise<void> {
  const [page] = await db.select().from(websitePages).where(eq(websitePages.slug, input.slug)).limit(1);
  if (!page) throw new Error('Unknown website page.');
  const [revision] = await db
    .select()
    .from(websitePageRevisions)
    .where(eq(websitePageRevisions.pageId, page.id))
    .limit(1);
  if (!revision) throw new Error('Save a draft before publishing.');
  const published = sanitizeWebsitePageDocument(revision.draftJson);
  await db
    .update(websitePageRevisions)
    .set({
      publishedJson: published,
      publishedAt: new Date(),
      updatedBy: input.adminId,
      updatedAt: new Date(),
    })
    .where(eq(websitePageRevisions.pageId, page.id));
  await invalidateWebsiteCaches();
}

export async function saveWebsiteBranding(input: WebsiteBranding): Promise<void> {
  const values = {
    logoUrl: input.logoUrl?.trim() || null,
    primaryColor: input.primaryColor.trim() || '#FF5A1F',
    accentColor: input.accentColor.trim() || '#22D3EE',
    surfaceColor: input.surfaceColor.trim() || '#070A0F',
    textColor: input.textColor.trim() || '#FFFFFF',
    fontHeading: input.fontHeading.trim() || 'system',
    fontBody: input.fontBody.trim() || 'system',
    siteWhatsapp: input.siteWhatsapp?.trim() || null,
    sitePhone: input.sitePhone?.trim() || null,
    siteEmail: input.siteEmail?.trim() || null,
    updatedAt: new Date(),
  };
  await db
    .insert(websiteBranding)
    .values({ id: 'default', ...values })
    .onConflictDoUpdate({ target: websiteBranding.id, set: values });
  await invalidateWebsiteCaches();
}

export async function saveWebsiteNavItems(items: WebsiteNavItem[]): Promise<void> {
  for (const item of items) {
    if (!item.id) continue;
    await db
      .update(websiteNavItems)
      .set({
        label: item.label.trim() || item.label,
        href: item.href.trim() || item.href,
        sortOrder: item.sortOrder,
        enabled: item.enabled,
        updatedAt: new Date(),
      })
      .where(eq(websiteNavItems.id, item.id));
  }
  await invalidateWebsiteCaches();
}

export async function upsertWebsiteOffering(
  input: Omit<WebsiteOffering, 'id'> & { id?: string },
  opts: { allowedPgIds?: string[] | null },
): Promise<void> {
  if (input.pgId && opts.allowedPgIds && !opts.allowedPgIds.includes(input.pgId)) {
    throw new Error('You cannot edit offerings for that PG.');
  }
  const values = {
    category: input.category,
    title: input.title.trim(),
    body: input.body.trim(),
    imageUrl: input.imageUrl?.trim() || null,
    amenityKey: input.amenityKey?.trim() || null,
    emoji: input.emoji?.trim() || null,
    comingSoon: input.comingSoon,
    enabled: input.enabled,
    sortOrder: input.sortOrder,
    pgId: input.pgId,
    updatedAt: new Date(),
  };
  if (!values.title) throw new Error('Offering title is required.');
  if (input.id && !input.id.startsWith('amenity-') && !input.id.startsWith('lifestyle-')) {
    await db.update(websiteOfferings).set(values).where(eq(websiteOfferings.id, input.id));
  } else {
    await db.insert(websiteOfferings).values(values);
  }
  await invalidateWebsiteCaches();
}

export async function upsertWebsiteAnnouncement(
  input: Omit<WebsiteAnnouncement, 'id'> & { id?: string },
): Promise<void> {
  const values = {
    audience: input.audience,
    title: input.title.trim(),
    body: input.body.trim(),
    enabled: input.enabled,
    startsAt: input.startsAt ? new Date(input.startsAt) : null,
    endsAt: input.endsAt ? new Date(input.endsAt) : null,
    updatedAt: new Date(),
  };
  if (!values.title) throw new Error('Announcement title is required.');
  if (input.id) {
    await db.update(websiteAnnouncements).set(values).where(eq(websiteAnnouncements.id, input.id));
  } else {
    await db.insert(websiteAnnouncements).values(values);
  }
  await invalidateWebsiteCaches();
}

export async function getDraftWebsitePage(slug: string): Promise<{
  title: string;
  document: WebsitePageDocument;
  branding: WebsiteBranding;
  offerings: WebsiteOffering[];
  announcements: WebsiteAnnouncement[];
}> {
  const state = await getWebsiteStudioState();
  const page = state.pages.find((item) => item.slug === slug);
  return {
    title: page?.title ?? slug,
    document: page?.draft ?? DEFAULT_PAGE_DOCUMENTS[slug]?.document ?? { sections: [] },
    branding: state.branding,
    offerings: state.offerings.filter((item) => item.enabled),
    announcements: state.announcements,
  };
}

export async function invalidateWebsiteCaches(): Promise<void> {
  await revalidatePublishedWebsite();
}

export async function updateWebsitePageMeta(input: {
  slug: string;
  title?: string;
  navVisible?: boolean;
  sortOrder?: number;
}): Promise<void> {
  const [page] = await db.select().from(websitePages).where(eq(websitePages.slug, input.slug)).limit(1);
  if (!page) throw new Error('Unknown website page.');
  const title = input.title?.trim();
  await db
    .update(websitePages)
    .set({
      title: title && title.length > 0 ? title : page.title,
      navVisible: typeof input.navVisible === 'boolean' ? input.navVisible : page.navVisible,
      sortOrder: typeof input.sortOrder === 'number' ? input.sortOrder : page.sortOrder,
      updatedAt: new Date(),
    })
    .where(eq(websitePages.id, page.id));
  await invalidateWebsiteCaches();
}

export async function createWebsitePage(input: {
  slug: string;
  title: string;
  templateSlug?: string;
  adminId: string;
}): Promise<{ slug: string }> {
  const slug = input.slug.trim().toLowerCase();
  if (!isValidNewWebsitePageSlug(slug)) {
    throw new Error('Slug must use lowercase letters, numbers, and hyphens only.');
  }
  const existing = await db.select({ id: websitePages.id }).from(websitePages).where(eq(websitePages.slug, slug)).limit(1);
  if (existing.length) throw new Error('That page slug already exists.');
  const templateKey = input.templateSlug ?? 'about';
  const template =
    DEFAULT_PAGE_DOCUMENTS[templateKey] ??
    DEFAULT_PAGE_DOCUMENTS.about ??
    Object.values(DEFAULT_PAGE_DOCUMENTS)[0];
  const document = sanitizeWebsitePageDocument(template?.document ?? { sections: [] });
  const [created] = await db
    .insert(websitePages)
    .values({
      slug,
      title: input.title.trim() || template?.title || slug,
      navVisible: true,
      sortOrder: defaultSortOrderForSlug(slug),
    })
    .returning({ id: websitePages.id });
  if (!created) throw new Error('Could not create page.');
  await db.insert(websitePageRevisions).values({
    pageId: created.id,
    draftJson: document,
    publishedJson: document,
    updatedBy: input.adminId,
  });
  await invalidateWebsiteCaches();
  return { slug };
}


