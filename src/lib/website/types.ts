export const WEBSITE_SECTION_TYPES = [
  'hero',
  'rich_text',
  'image_gallery',
  'cta_row',
  'featured_pgs',
  'live_availability',
  'facilities_grid',
  'services_grid',
  'contact_map',
  'announcements',
  'faq_steps',
] as const;

export type WebsiteSectionType = (typeof WEBSITE_SECTION_TYPES)[number];

export const WEBSITE_PAGE_SLUGS = [
  'home',
  'explore',
  'facilities',
  'services',
  'about',
  'contact',
] as const;

export type WebsitePageSlug = (typeof WEBSITE_PAGE_SLUGS)[number];

export type WebsiteSectionStyle = {
  color: 'default' | 'accent' | 'muted' | 'surface';
  typeScale: 'sm' | 'md' | 'lg';
  spacing: 'compact' | 'normal' | 'loose';
  align: 'left' | 'center' | 'right';
};

export type WebsiteSection = {
  id: string;
  type: WebsiteSectionType;
  visible: boolean;
  props: Record<string, unknown>;
  style: WebsiteSectionStyle;
};

export type WebsitePageDocument = {
  sections: WebsiteSection[];
};

export type WebsiteBranding = {
  logoUrl: string | null;
  primaryColor: string;
  accentColor: string;
  surfaceColor: string;
  textColor: string;
  fontHeading: string;
  fontBody: string;
  siteWhatsapp: string | null;
  sitePhone: string | null;
  siteEmail: string | null;
};

export type WebsiteNavAudience = 'visitor' | 'resident';

export type WebsiteNavItem = {
  id: string;
  audience: WebsiteNavAudience;
  label: string;
  href: string;
  sortOrder: number;
  enabled: boolean;
};

export type WebsiteOfferingCategory = 'facility' | 'service' | 'custom';

export type WebsiteOffering = {
  id: string;
  category: WebsiteOfferingCategory;
  title: string;
  body: string;
  imageUrl: string | null;
  amenityKey: string | null;
  emoji: string | null;
  comingSoon: boolean;
  enabled: boolean;
  sortOrder: number;
  pgId: string | null;
};

export type WebsiteAnnouncementAudience = 'visitor' | 'resident' | 'all';

export type WebsiteAnnouncement = {
  id: string;
  audience: WebsiteAnnouncementAudience;
  title: string;
  body: string;
  enabled: boolean;
  startsAt: string | null;
  endsAt: string | null;
};

export type WebsitePageRecord = {
  id: string;
  slug: string;
  title: string;
  navVisible: boolean;
  sortOrder: number;
  draft: WebsitePageDocument;
  published: WebsitePageDocument;
  publishedAt: string | null;
};

/** URL path segment for CMS-only pages (not wired to a static marketing route). */
export function publicPathForWebsiteSlug(slug: string): string {
  if (slug === 'home') return '/';
  if ((WEBSITE_PAGE_SLUGS as readonly string[]).includes(slug)) return `/${slug}`;
  return `/content/${slug}`;
}

const RESERVED_CONTENT_SLUGS = new Set([
  'account',
  'admin',
  'api',
  'booking',
  'brand',
  'content',
  'dev',
  'login',
  'pay',
  'pgs',
  'profile',
  'resident',
  'reserve',
  'software',
]);

export function isValidNewWebsitePageSlug(slug: string): boolean {
  const normalized = slug.trim().toLowerCase();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(normalized)) return false;
  if (normalized.length < 2 || normalized.length > 48) return false;
  if (RESERVED_CONTENT_SLUGS.has(normalized)) return false;
  return true;
}

export type PublishedWebsiteSnapshot = {
  branding: WebsiteBranding;
  pages: Record<string, { title: string; navVisible: boolean; document: WebsitePageDocument }>;
  nav: WebsiteNavItem[];
  offerings: WebsiteOffering[];
  announcements: WebsiteAnnouncement[];
};

export const DEFAULT_SECTION_STYLE: WebsiteSectionStyle = {
  color: 'default',
  typeScale: 'md',
  spacing: 'normal',
  align: 'left',
};

export function isWebsiteSectionType(value: unknown): value is WebsiteSectionType {
  return typeof value === 'string' && (WEBSITE_SECTION_TYPES as readonly string[]).includes(value);
}

export function isWebsitePageSlug(value: unknown): value is WebsitePageSlug {
  return typeof value === 'string' && (WEBSITE_PAGE_SLUGS as readonly string[]).includes(value);
}
