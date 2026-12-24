import { eq } from 'drizzle-orm';
import { db } from '@/src/db/client';
import { sitePublicContent, type SitePublicContent } from '@/src/db/schema';

export const DEFAULT_SITE_PUBLIC_CONTENT: Omit<SitePublicContent, 'updatedAt'> = {
  id: 'default',
  homepageHeading: 'Not just a room.',
  homepageHeadingAccent: "A universe you'll never want to leave.",
  homepageSubheading:
    'Premium paying-guest living with gaming zones, chill rooms, daily cleaning, free laundry, and honest amenities. Book your exact bed in minutes.',
  aboutHeading: 'Trust & verification',
  aboutBody:
    'Awesome PG is built for transparent, bed-first living — real photos, real availability, and honest pricing from browse to checkout.',
};

export async function getSitePublicContent(): Promise<Omit<SitePublicContent, 'updatedAt'>> {
  try {
    const [row] = await db.select().from(sitePublicContent).where(eq(sitePublicContent.id, 'default')).limit(1);
    if (!row) return DEFAULT_SITE_PUBLIC_CONTENT;
    return {
      id: row.id,
      homepageHeading: row.homepageHeading,
      homepageHeadingAccent: row.homepageHeadingAccent,
      homepageSubheading: row.homepageSubheading,
      aboutHeading: row.aboutHeading,
      aboutBody: row.aboutBody,
    };
  } catch {
    return DEFAULT_SITE_PUBLIC_CONTENT;
  }
}

export async function updateSitePublicContent(input: {
  homepageHeading: string;
  homepageHeadingAccent: string;
  homepageSubheading: string;
  aboutHeading: string;
  aboutBody: string;
}): Promise<void> {
  const values = {
    homepageHeading: input.homepageHeading.trim() || DEFAULT_SITE_PUBLIC_CONTENT.homepageHeading,
    homepageHeadingAccent: input.homepageHeadingAccent.trim() || DEFAULT_SITE_PUBLIC_CONTENT.homepageHeadingAccent,
    homepageSubheading: input.homepageSubheading.trim() || DEFAULT_SITE_PUBLIC_CONTENT.homepageSubheading,
    aboutHeading: input.aboutHeading.trim() || DEFAULT_SITE_PUBLIC_CONTENT.aboutHeading,
    aboutBody: input.aboutBody.trim() || DEFAULT_SITE_PUBLIC_CONTENT.aboutBody,
    updatedAt: new Date(),
  };
  await db
    .insert(sitePublicContent)
    .values({ id: 'default', ...values })
    .onConflictDoUpdate({
      target: sitePublicContent.id,
      set: values,
    });
}
