import { notFound } from 'next/navigation';
import { listPublicPgs } from '@/src/services/publicPgReadCache';
import { getPublishedWebsitePage } from '@/src/services/websiteStudio';
import { toPgCardData } from '@/src/lib/website/pgCards';
import type { CustomerPgListRow } from '@/src/db/queries/customer';

export async function loadPublicWebsitePage(slug: string) {
  const [page, pgsResult] = await Promise.all([getPublishedWebsitePage(slug), listPublicPgs()]);
  if (!page.navVisible) notFound();
  const pgs: CustomerPgListRow[] = pgsResult.ok ? pgsResult.data : [];
  return {
    ...page,
    pgs,
    featuredPgs: pgs.map(toPgCardData),
  };
}
