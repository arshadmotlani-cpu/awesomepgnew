import { DEFAULT_SECTION_STYLE, type WebsiteSection, type WebsiteSectionType } from './types';

export const WEBSITE_SECTION_CATALOG: Array<{ type: WebsiteSectionType; label: string; description: string }> = [
  { type: 'hero', label: 'Hero', description: 'Headline, subheading, and buttons' },
  { type: 'rich_text', label: 'Rich text', description: 'Heading and body copy' },
  { type: 'image_gallery', label: 'Image gallery', description: 'Approved image URLs only' },
  { type: 'cta_row', label: 'Buttons', description: 'Call to action row' },
  { type: 'featured_pgs', label: 'Featured PGs', description: 'Live published properties' },
  { type: 'live_availability', label: 'Live availability', description: 'Current bed counts' },
  { type: 'facilities_grid', label: 'Facilities grid', description: 'Configured facility offerings' },
  { type: 'services_grid', label: 'Services grid', description: 'Configured service offerings' },
  { type: 'contact_map', label: 'Contact / map', description: 'Live PG WhatsApp and property links' },
  { type: 'announcements', label: 'Announcements', description: 'Scheduled public updates' },
  { type: 'faq_steps', label: 'FAQ / steps', description: 'Cards for questions or journey steps' },
];

export function newWebsiteSection(type: WebsiteSectionType): WebsiteSection {
  const id = `${type}-${Math.random().toString(36).slice(2, 8)}`;
  const props: Record<string, unknown> =
    type === 'hero'
      ? { heading: 'New heading', headingAccent: '', subheading: '', primaryLabel: 'Explore', primaryHref: '/explore', secondaryLabel: '', secondaryHref: '' }
      : type === 'rich_text'
        ? { heading: 'Heading', body: 'Write the section copy.' }
        : type === 'cta_row'
          ? { heading: 'Ready to visit?', body: '', primaryLabel: 'Browse PGs', primaryHref: '/pgs', secondaryLabel: '', secondaryHref: '' }
          : type === 'featured_pgs'
            ? { heading: 'Published PGs', body: '', limit: 6 }
            : type === 'faq_steps'
              ? { heading: 'Steps', items: [{ title: 'Step', body: 'Details' }] }
              : type === 'image_gallery'
                ? { heading: 'Gallery', images: [] }
                : { heading: WEBSITE_SECTION_CATALOG.find((item) => item.type === type)?.label ?? type };
  return { id, type, visible: true, props, style: { ...DEFAULT_SECTION_STYLE } };
}
