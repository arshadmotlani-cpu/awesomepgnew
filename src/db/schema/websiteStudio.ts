import { sql } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { adminUsers } from './adminUsers';
import { pgs } from './pgs';
import type { WebsitePageDocument } from '@/src/lib/website/types';

export const websiteBranding = pgTable('website_branding', {
  id: text('id').primaryKey().default('default'),
  logoUrl: text('logo_url'),
  primaryColor: text('primary_color').notNull(),
  accentColor: text('accent_color').notNull(),
  surfaceColor: text('surface_color').notNull(),
  textColor: text('text_color').notNull(),
  fontHeading: text('font_heading').notNull(),
  fontBody: text('font_body').notNull(),
  siteWhatsapp: text('site_whatsapp'),
  sitePhone: text('site_phone'),
  siteEmail: text('site_email'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const websitePages = pgTable(
  'website_pages',
  {
    id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
    slug: text('slug').notNull().unique(),
    title: text('title').notNull(),
    navVisible: boolean('nav_visible').notNull().default(true),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('website_pages_slug_unique').on(t.slug)],
);

export const websitePageRevisions = pgTable(
  'website_page_revisions',
  {
    id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
    pageId: uuid('page_id')
      .notNull()
      .unique()
      .references(() => websitePages.id, { onDelete: 'cascade' }),
    draftJson: jsonb('draft_json').$type<WebsitePageDocument>().notNull(),
    publishedJson: jsonb('published_json').$type<WebsitePageDocument>().notNull(),
    updatedBy: uuid('updated_by').references(() => adminUsers.id, { onDelete: 'set null' }),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('website_page_revisions_page_unique').on(t.pageId)],
);

export const websiteNavItems = pgTable(
  'website_nav_items',
  {
    id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
    audience: text('audience').notNull(),
    label: text('label').notNull(),
    href: text('href').notNull(),
    sortOrder: integer('sort_order').notNull().default(0),
    enabled: boolean('enabled').notNull().default(true),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('website_nav_items_audience_sort_idx').on(t.audience, t.sortOrder)],
);

export const websiteOfferings = pgTable(
  'website_offerings',
  {
    id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
    category: text('category').notNull(),
    title: text('title').notNull(),
    body: text('body').notNull(),
    imageUrl: text('image_url'),
    amenityKey: text('amenity_key'),
    emoji: text('emoji'),
    comingSoon: boolean('coming_soon').notNull().default(false),
    enabled: boolean('enabled').notNull().default(true),
    sortOrder: integer('sort_order').notNull().default(0),
    pgId: uuid('pg_id').references(() => pgs.id, { onDelete: 'cascade' }),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('website_offerings_category_sort_idx').on(t.category, t.sortOrder)],
);

export const websiteAnnouncements = pgTable(
  'website_announcements',
  {
    id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
    audience: text('audience').notNull().default('all'),
    title: text('title').notNull(),
    body: text('body').notNull(),
    enabled: boolean('enabled').notNull().default(true),
    startsAt: timestamp('starts_at', { withTimezone: true }),
    endsAt: timestamp('ends_at', { withTimezone: true }),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('website_announcements_audience_idx').on(t.audience, t.enabled)],
);

export type WebsiteBrandingRow = typeof websiteBranding.$inferSelect;
export type WebsitePageRow = typeof websitePages.$inferSelect;
export type WebsitePageRevisionRow = typeof websitePageRevisions.$inferSelect;
export type WebsiteNavItemRow = typeof websiteNavItems.$inferSelect;
export type WebsiteOfferingRow = typeof websiteOfferings.$inferSelect;
export type WebsiteAnnouncementRow = typeof websiteAnnouncements.$inferSelect;
