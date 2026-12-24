import { pgTable, text, timestamp } from 'drizzle-orm/pg-core';

export const sitePublicContent = pgTable('site_public_content', {
  id: text('id').primaryKey().default('default'),
  homepageHeading: text('homepage_heading').notNull(),
  homepageHeadingAccent: text('homepage_heading_accent').notNull(),
  homepageSubheading: text('homepage_subheading').notNull(),
  aboutHeading: text('about_heading').notNull(),
  aboutBody: text('about_body').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export type SitePublicContent = typeof sitePublicContent.$inferSelect;
