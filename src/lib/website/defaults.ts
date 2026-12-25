import { PG_AMENITY_DEFINITIONS } from '@/src/lib/pgAmenities';
import {
  DEFAULT_SECTION_STYLE,
  type PublishedWebsiteSnapshot,
  type WebsiteBranding,
  type WebsiteNavItem,
  type WebsiteOffering,
  type WebsitePageDocument,
  type WebsiteSection,
} from './types';

function section(
  id: string,
  type: WebsiteSection['type'],
  props: Record<string, unknown>,
  style?: Partial<WebsiteSection['style']>,
): WebsiteSection {
  return {
    id,
    type,
    visible: true,
    props,
    style: { ...DEFAULT_SECTION_STYLE, ...style },
  };
}

export const DEFAULT_WEBSITE_BRANDING: WebsiteBranding = {
  logoUrl: null,
  primaryColor: '#FF5A1F',
  accentColor: '#22D3EE',
  surfaceColor: '#070A0F',
  textColor: '#FFFFFF',
  fontHeading: 'system',
  fontBody: 'system',
  siteWhatsapp: null,
  sitePhone: null,
  siteEmail: null,
};

export const DEFAULT_HOME_DOCUMENT: WebsitePageDocument = {
  sections: [
    section(
      'home-hero',
      'hero',
      {
        heading: 'Not just a room.',
        headingAccent: "A universe you'll never want to leave.",
        subheading:
          'Premium paying-guest living with gaming zones, chill rooms, daily cleaning, free laundry, and honest amenities. Book your exact bed in minutes.',
        primaryLabel: 'Explore PGs & pick your bed',
        primaryHref: '/explore',
        secondaryLabel: 'Resident Login',
        secondaryHref: '/login?next=/account/profile',
      },
      { align: 'center', typeScale: 'lg' },
    ),
    section('home-availability', 'live_availability', {}),
    section(
      'home-services',
      'services_grid',
      {
        heading: 'Everything you need, included upfront',
        body: 'Why residents choose Awesome PG',
      },
      { spacing: 'loose' },
    ),
    section(
      'home-facilities',
      'facilities_grid',
      {
        heading: 'Facilities that make people talk about this place',
        body: 'Quality living, entertainment, and community are the standard. We are honest about what is live today versus coming soon.',
      },
    ),
    section(
      'home-pgs',
      'featured_pgs',
      {
        heading: 'Pick a PG, then your exact bed',
        body: 'Live availability — no guessing which rooms are actually open.',
        limit: 3,
      },
    ),
    section(
      'home-steps',
      'faq_steps',
      {
        heading: 'From browse to belonging',
        items: [
          { title: 'Discover', body: 'Browse PGs, amenities, and live bed availability.' },
          { title: 'Pick your bed', body: 'Choose the exact room and bed — not just a vague promise.' },
          { title: 'Move in', body: 'Pay securely, complete KYC, and unlock your resident dashboard.' },
          { title: 'Live awesome', body: 'Rent, AC electricity, and community — all in one place.' },
        ],
      },
      { align: 'center' },
    ),
    section(
      'home-cta',
      'cta_row',
      {
        heading: "Ready to live somewhere you'll recommend forever?",
        body: 'Search PGs, see real availability, and reserve the bed that fits your life.',
        primaryLabel: 'Start browsing',
        primaryHref: '/pgs',
      },
      { align: 'center', typeScale: 'lg' },
    ),
  ],
};

export const DEFAULT_EXPLORE_DOCUMENT: WebsitePageDocument = {
  sections: [
    section(
      'explore-hero',
      'hero',
      {
        heading: 'Find your next home base',
        headingAccent: 'Live bed availability, real photos.',
        subheading: 'Browse published PGs, compare rooms, and reserve the exact bed you want.',
        primaryLabel: 'Browse all PGs',
        primaryHref: '/pgs',
        secondaryLabel: 'Schedule a visit',
        secondaryHref: '/contact',
      },
      { align: 'center' },
    ),
    section('explore-pgs', 'featured_pgs', { heading: 'Published properties', limit: 12 }),
  ],
};

export const DEFAULT_FACILITIES_DOCUMENT: WebsitePageDocument = {
  sections: [
    section(
      'facilities-hero',
      'hero',
      {
        heading: 'Facilities',
        headingAccent: 'The Awesome life',
        subheading: 'Gaming, chill rooms, cleaning, laundry, and the amenities we actually provide.',
        primaryLabel: 'Explore PGs',
        primaryHref: '/explore',
        secondaryLabel: 'Contact us',
        secondaryHref: '/contact',
      },
      { align: 'center' },
    ),
    section('facilities-grid', 'facilities_grid', { heading: 'What you can use today' }),
  ],
};

export const DEFAULT_SERVICES_DOCUMENT: WebsitePageDocument = {
  sections: [
    section(
      'services-hero',
      'hero',
      {
        heading: 'Services',
        headingAccent: 'Included with your stay',
        subheading: 'Daily cleaning, laundry, WiFi, and transparent billing — listed here, not buried in fine print.',
        primaryLabel: 'Browse PGs',
        primaryHref: '/pgs',
        secondaryLabel: 'Resident login',
        secondaryHref: '/login?next=/account/home',
      },
      { align: 'center' },
    ),
    section('services-grid', 'services_grid', { heading: 'How we take care of the stay' }),
  ],
};

export const DEFAULT_ABOUT_DOCUMENT: WebsitePageDocument = {
  sections: [
    section(
      'about-copy',
      'rich_text',
      {
        heading: 'Trust & verification',
        body: 'Awesome PG is built for transparent, bed-first living — real photos, real availability, and honest pricing from browse to checkout.',
      },
    ),
    section(
      'about-cards',
      'faq_steps',
      {
        heading: 'Trust and verification',
        items: [
          { title: 'Verified residents', body: 'KYC before check-in. Identity reviewed by our team — not automated guesswork.' },
          { title: 'Transparent billing', body: 'Rent, AC electricity, and deposit balances visible in your resident wallet.' },
          { title: 'Safety & security', body: 'CCTV, access control, and on-site support at every property.' },
          { title: 'Real reviews', body: 'Resident feedback drives improvements. No fake stock testimonials.' },
        ],
      },
    ),
    section(
      'about-cta',
      'cta_row',
      {
        heading: 'See the properties',
        body: 'Browse live availability or schedule a visit.',
        primaryLabel: 'Browse PGs',
        primaryHref: '/pgs',
        secondaryLabel: 'Schedule a visit',
        secondaryHref: '/contact',
      },
    ),
  ],
};

export const DEFAULT_CONTACT_DOCUMENT: WebsitePageDocument = {
  sections: [
    section(
      'contact-copy',
      'rich_text',
      {
        heading: 'Contact',
        body: 'No login required. Tell us which PG you are interested in and we will arrange a walkthrough.',
      },
    ),
    section('contact-map', 'contact_map', { heading: 'Reach a property' }),
    section('contact-announcements', 'announcements', { heading: 'Latest updates' }),
  ],
};

export const DEFAULT_PAGE_DOCUMENTS: Record<string, { title: string; document: WebsitePageDocument }> = {
  home: { title: 'Home', document: DEFAULT_HOME_DOCUMENT },
  explore: { title: 'Explore', document: DEFAULT_EXPLORE_DOCUMENT },
  facilities: { title: 'Facilities', document: DEFAULT_FACILITIES_DOCUMENT },
  services: { title: 'Services', document: DEFAULT_SERVICES_DOCUMENT },
  about: { title: 'About', document: DEFAULT_ABOUT_DOCUMENT },
  contact: { title: 'Contact', document: DEFAULT_CONTACT_DOCUMENT },
};

export const DEFAULT_VISITOR_NAV: WebsiteNavItem[] = [
  { id: 'visitor-home', audience: 'visitor', label: 'Home', href: '/', sortOrder: 10, enabled: true },
  { id: 'visitor-explore', audience: 'visitor', label: 'Explore', href: '/explore', sortOrder: 20, enabled: true },
  { id: 'visitor-facilities', audience: 'visitor', label: 'Facilities', href: '/facilities', sortOrder: 30, enabled: true },
  { id: 'visitor-services', audience: 'visitor', label: 'Services', href: '/services', sortOrder: 40, enabled: true },
  { id: 'visitor-about', audience: 'visitor', label: 'About', href: '/about', sortOrder: 50, enabled: true },
  { id: 'visitor-contact', audience: 'visitor', label: 'Contact', href: '/contact', sortOrder: 60, enabled: true },
];

export const DEFAULT_RESIDENT_NAV: WebsiteNavItem[] = [
  { id: 'resident-home', audience: 'resident', label: 'Home', href: '/account/home', sortOrder: 10, enabled: true },
  { id: 'resident-explore', audience: 'resident', label: 'Explore', href: '/explore', sortOrder: 20, enabled: true },
  { id: 'resident-bills', audience: 'resident', label: 'Bills', href: '/account/bills', sortOrder: 30, enabled: true },
  { id: 'resident-wallet', audience: 'resident', label: 'Wallet', href: '/account/wallet', sortOrder: 40, enabled: true },
  { id: 'resident-profile', audience: 'resident', label: 'Profile', href: '/account/profile', sortOrder: 50, enabled: true },
];

const LIFESTYLE_OFFERINGS: Array<Omit<WebsiteOffering, 'id'>> = [
  {
    category: 'facility',
    title: 'Gaming zones',
    body: 'Console lounges and late-night tournaments — play without leaving home.',
    imageUrl: null,
    amenityKey: 'gaming',
    emoji: '🎮',
    comingSoon: false,
    enabled: true,
    sortOrder: 10,
    pgId: null,
  },
  {
    category: 'facility',
    title: 'Arcade & chill rooms',
    body: 'Dedicated spaces to unwind, stream, and hang out with your PG family — air cooler included in the chill room.',
    imageUrl: null,
    amenityKey: 'chillRoom',
    emoji: '🕹️',
    comingSoon: false,
    enabled: true,
    sortOrder: 20,
    pgId: null,
  },
  {
    category: 'facility',
    title: 'Gym & wellness',
    body: 'Fitness facilities rolling out across properties — strength, cardio, recovery.',
    imageUrl: null,
    amenityKey: 'gym',
    emoji: '💪',
    comingSoon: true,
    enabled: true,
    sortOrder: 30,
    pgId: null,
  },
  {
    category: 'facility',
    title: 'Farmhouse retreats',
    body: 'Exclusive getaways for Awesome PG residents — recharge outside the city.',
    imageUrl: null,
    amenityKey: 'farmhouse',
    emoji: '🏡',
    comingSoon: true,
    enabled: true,
    sortOrder: 40,
    pgId: null,
  },
  {
    category: 'service',
    title: 'Two & four wheelers',
    body: 'We help residents buy quality second-hand 2-wheelers and 4-wheelers. Contact support to explore options.',
    imageUrl: null,
    amenityKey: 'vehicleResale',
    emoji: '🛵',
    comingSoon: false,
    enabled: true,
    sortOrder: 50,
    pgId: null,
  },
  {
    category: 'service',
    title: 'Stay cool 24/7',
    body: 'AC rooms · split billing only for usage',
    imageUrl: null,
    amenityKey: 'ac',
    emoji: null,
    comingSoon: false,
    enabled: true,
    sortOrder: 60,
    pgId: null,
  },
  {
    category: 'service',
    title: 'Unlimited high-speed WiFi',
    body: 'Work, stream, game — no caps',
    imageUrl: null,
    amenityKey: 'wifi',
    emoji: null,
    comingSoon: false,
    enabled: true,
    sortOrder: 70,
    pgId: null,
  },
  {
    category: 'service',
    title: 'Daily cleaning & laundry',
    body: 'Fresh sheets weekly · free laundry',
    imageUrl: null,
    amenityKey: 'laundry',
    emoji: null,
    comingSoon: false,
    enabled: true,
    sortOrder: 80,
    pgId: null,
  },
  {
    category: 'service',
    title: 'Transparent bills',
    body: 'Rent · AC power · deposit — no surprises',
    imageUrl: null,
    amenityKey: null,
    emoji: null,
    comingSoon: false,
    enabled: true,
    sortOrder: 90,
    pgId: null,
  },
];

export function defaultOfferings(): WebsiteOffering[] {
  const amenities = PG_AMENITY_DEFINITIONS.filter((item) => !item.deprecated).map((item, index) => ({
    id: `amenity-${item.key}`,
    category: 'facility' as const,
    title: item.label,
    body: item.comingSoon ? `${item.label} is rolling out across properties.` : item.label,
    imageUrl: null,
    amenityKey: item.key,
    emoji: null,
    comingSoon: Boolean(item.comingSoon),
    enabled: true,
    sortOrder: 100 + index,
    pgId: null,
  }));
  const lifestyle = LIFESTYLE_OFFERINGS.map((item, index) => ({
    ...item,
    id: `lifestyle-${index + 1}`,
  }));
  const seen = new Set<string>();
  const merged: WebsiteOffering[] = [];
  for (const item of [...lifestyle, ...amenities]) {
    const key = item.amenityKey ? `${item.category}:${item.amenityKey}` : item.title;
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(item);
  }
  return merged;
}

export function defaultPublishedSnapshot(): PublishedWebsiteSnapshot {
  const pages: PublishedWebsiteSnapshot['pages'] = {};
  for (const [slug, page] of Object.entries(DEFAULT_PAGE_DOCUMENTS)) {
    pages[slug] = { title: page.title, navVisible: true, document: page.document };
  }
  return {
    branding: DEFAULT_WEBSITE_BRANDING,
    pages,
    nav: [...DEFAULT_VISITOR_NAV, ...DEFAULT_RESIDENT_NAV],
    offerings: defaultOfferings(),
    announcements: [],
  };
}
