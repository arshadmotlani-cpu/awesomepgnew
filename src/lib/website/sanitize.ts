import {
  DEFAULT_SECTION_STYLE,
  isWebsiteSectionType,
  type WebsitePageDocument,
  type WebsiteSection,
  type WebsiteSectionStyle,
} from './types';

const COLOR_VALUES = new Set(['default', 'accent', 'muted', 'surface']);
const TYPE_SCALE_VALUES = new Set(['sm', 'md', 'lg']);
const SPACING_VALUES = new Set(['compact', 'normal', 'loose']);
const ALIGN_VALUES = new Set(['left', 'center', 'right']);

const HREF_ALLOW = /^(?:\/[a-zA-Z0-9/_?=&.-]*|https?:\/\/[^\s]+|mailto:[^\s]+|tel:[^\s]+)$/;

function asString(value: unknown, max = 2000): string {
  if (typeof value !== 'string') return '';
  return value.replace(/<[^>]*>/g, '').trim().slice(0, max);
}

function asBoolean(value: unknown, fallback = false): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function asHref(value: unknown): string {
  const href = asString(value, 500);
  if (!href) return '';
  return HREF_ALLOW.test(href) ? href : '';
}

function sanitizeStyle(raw: unknown): WebsiteSectionStyle {
  const input = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const color = typeof input.color === 'string' && COLOR_VALUES.has(input.color) ? input.color : DEFAULT_SECTION_STYLE.color;
  const typeScale =
    typeof input.typeScale === 'string' && TYPE_SCALE_VALUES.has(input.typeScale)
      ? input.typeScale
      : DEFAULT_SECTION_STYLE.typeScale;
  const spacing =
    typeof input.spacing === 'string' && SPACING_VALUES.has(input.spacing)
      ? input.spacing
      : DEFAULT_SECTION_STYLE.spacing;
  const align =
    typeof input.align === 'string' && ALIGN_VALUES.has(input.align) ? input.align : DEFAULT_SECTION_STYLE.align;
  return {
    color: color as WebsiteSectionStyle['color'],
    typeScale: typeScale as WebsiteSectionStyle['typeScale'],
    spacing: spacing as WebsiteSectionStyle['spacing'],
    align: align as WebsiteSectionStyle['align'],
  };
}

function sanitizeProps(type: WebsiteSection['type'], raw: unknown): Record<string, unknown> {
  const input = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  switch (type) {
    case 'hero':
      return {
        heading: asString(input.heading, 200),
        headingAccent: asString(input.headingAccent, 200),
        subheading: asString(input.subheading, 600),
        primaryLabel: asString(input.primaryLabel, 80),
        primaryHref: asHref(input.primaryHref) || '/explore',
        secondaryLabel: asString(input.secondaryLabel, 80),
        secondaryHref: asHref(input.secondaryHref) || '/login?next=/account/profile',
      };
    case 'rich_text':
      return {
        heading: asString(input.heading, 200),
        body: asString(input.body, 4000),
      };
    case 'image_gallery': {
      const images = Array.isArray(input.images)
        ? input.images
            .map((item) => asString(item, 500))
            .filter((url) => url.startsWith('https://') || url.startsWith('/'))
            .slice(0, 12)
        : [];
      return {
        heading: asString(input.heading, 200),
        images,
      };
    }
    case 'cta_row':
      return {
        heading: asString(input.heading, 200),
        body: asString(input.body, 600),
        primaryLabel: asString(input.primaryLabel, 80),
        primaryHref: asHref(input.primaryHref) || '/pgs',
        secondaryLabel: asString(input.secondaryLabel, 80),
        secondaryHref: asHref(input.secondaryHref),
      };
    case 'featured_pgs':
      return {
        heading: asString(input.heading, 200),
        body: asString(input.body, 400),
        limit: Math.min(12, Math.max(1, Number(input.limit) || 6)),
      };
    case 'live_availability':
      return {
        heading: asString(input.heading, 200),
      };
    case 'facilities_grid':
    case 'services_grid':
      return {
        heading: asString(input.heading, 200),
        body: asString(input.body, 400),
      };
    case 'contact_map':
      return {
        heading: asString(input.heading, 200),
        body: asString(input.body, 600),
      };
    case 'announcements':
      return {
        heading: asString(input.heading, 200),
      };
    case 'faq_steps': {
      const items = Array.isArray(input.items)
        ? input.items.slice(0, 12).map((item) => {
            const row = item && typeof item === 'object' ? (item as Record<string, unknown>) : {};
            return {
              title: asString(row.title, 120),
              body: asString(row.body, 600),
            };
          })
        : [];
      return {
        heading: asString(input.heading, 200),
        items,
      };
    }
    default:
      return {};
  }
}

export function sanitizeWebsitePageDocument(raw: unknown): WebsitePageDocument {
  const input = raw && typeof raw === 'object' ? (raw as { sections?: unknown }) : {};
  const sections = Array.isArray(input.sections) ? input.sections : [];
  const cleaned: WebsiteSection[] = [];
  for (const item of sections.slice(0, 40)) {
    if (!item || typeof item !== 'object') continue;
    const row = item as Record<string, unknown>;
    if (!isWebsiteSectionType(row.type)) continue;
    const id = asString(row.id, 80) || `section-${cleaned.length + 1}`;
    cleaned.push({
      id,
      type: row.type,
      visible: asBoolean(row.visible, true),
      props: sanitizeProps(row.type, row.props),
      style: sanitizeStyle(row.style),
    });
  }
  return { sections: cleaned };
}

export function pageDocumentHasContent(document: WebsitePageDocument | null | undefined): boolean {
  return Boolean(document?.sections?.length);
}

export function websitePageDocumentsEqual(a: WebsitePageDocument, b: WebsitePageDocument): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}
