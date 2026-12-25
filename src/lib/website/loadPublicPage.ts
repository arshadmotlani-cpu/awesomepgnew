import { notFound } from 'next/navigation';
import { listPublicPgs } from '@/src/services/publicPgReadCache';
import { getPublishedWebsitePage } from '@/src/services/websiteStudio';
import { toPgCardData } from '@/src/lib/website/pgCards';
import type { CustomerPgListRow } from '@/src/db/queries/customer';
import { isNewProductStagingForRequest } from '@/src/lib/product/stagingProductMode.server';

export async function loadPublicWebsitePage(slug: string) {
  const newProduct = await isNewProductStagingForRequest();
  const page = await getPublishedWebsitePage(slug);
  if (!page.navVisible) notFound();
  if (newProduct) {
    return {
      ...page,
      pgs: [] as CustomerPgListRow[],
      featuredPgs: [],
    };
  }
  const pgsResult = await listPublicPgs();
  const pgs: CustomerPgListRow[] = pgsResult.ok ? pgsResult.data : [];
  return {
    ...page,
    pgs,
    featuredPgs: pgs.map(toPgCardData),
  };
}
