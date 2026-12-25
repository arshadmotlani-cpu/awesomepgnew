import {
  DEFAULT_SECTION_STYLE,
  type PublishedWebsiteSnapshot,
  type WebsiteBranding,
  type WebsiteNavItem,
  type WebsitePageDocument,
  type WebsiteSection,
} from './types';

function section(
  id: string,
  type: WebsiteSection['type'],
  props: Record<string, unknown>,
): WebsiteSection {
  return {
    id,
    type,
    visible: true,
    props,
    style: { ...DEFAULT_SECTION_STYLE, align: 'center', typeScale: 'lg' },
  };
}

export const EMPTY_PRODUCT_BRANDING: WebsiteBranding = {
  logoUrl: null,
  primaryColor: '#2563EB',
  accentColor: '#0EA5E9',
  surfaceColor: '#F8FAFC',
  textColor: '#0F172A',
  fontHeading: 'system',
  fontBody: 'system',
  siteWhatsapp: null,
  sitePhone: null,
  siteEmail: null,
};

export const EMPTY_PRODUCT_HOME_DOCUMENT: WebsitePageDocument = {
  sections: [
    section('home-hero', 'hero', {
      heading: 'Your PG business,',
      headingAccent: 'starting fresh.',
      subheading:
        'This is a clean workspace. Add properties and publish your site when you are ready — nothing is pre-filled.',
      primaryLabel: 'Explore',
      primaryHref: '/explore',
      secondaryLabel: 'Contact',
      secondaryHref: '/contact',
    }),
    section('home-intro', 'rich_text', {
      heading: 'Nothing listed yet',
      body: 'Properties, beds, and residents will appear here only after you choose to add them.',
    }),
  ],
};

export const EMPTY_PRODUCT_PAGE_DOCUMENTS: Record<
  string,
  { title: string; document: WebsitePageDocument; sortOrder: number; navVisible: boolean }
> = {
  home: {
    title: 'Home',
    document: EMPTY_PRODUCT_HOME_DOCUMENT,
    sortOrder: 10,
    navVisible: true,
  },
};

export const EMPTY_PRODUCT_VISITOR_NAV: Omit<WebsiteNavItem, 'id'>[] = [
  {
    audience: 'visitor',
    label: 'Home',
    href: '/',
    sortOrder: 0,
    enabled: true,
  },
];

export function emptyProductPublishedSnapshot(): PublishedWebsiteSnapshot {
  const pages: PublishedWebsiteSnapshot['pages'] = {};
  for (const [slug, page] of Object.entries(EMPTY_PRODUCT_PAGE_DOCUMENTS)) {
    pages[slug] = {
      title: page.title,
      navVisible: page.navVisible,
      document: page.document,
    };
  }
  return {
    branding: EMPTY_PRODUCT_BRANDING,
    pages,
    nav: EMPTY_PRODUCT_VISITOR_NAV.map((item, index) => ({
      ...item,
      id: `empty-nav-${index}`,
    })),
    offerings: [],
    announcements: [],
  };
}