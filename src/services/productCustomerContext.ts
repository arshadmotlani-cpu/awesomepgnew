import 'server-only';

import { and, asc, isNull } from 'drizzle-orm';
import { db } from '@/src/db/client';
import { pgs } from '@/src/db/schema';
import { publicPgListingWhere } from '@/src/lib/pg/publicListing';
import { resolveTenantOrganizationId } from '@/src/lib/tenant/organizationScope';
import { getPublishedWebsiteSnapshot } from '@/src/services/websiteStudio';
import type { WebsiteBranding, WebsiteOffering } from '@/src/lib/website/types';

export type ProductExploreProperty = {
  id: string;
  slug: string;
  name: string;
  city: string;
  state: string;
  description: string | null;
  imageUrl: string | null;
  genderPolicy: string;
};

export type ProductCustomerContext = {
  branding: WebsiteBranding;
  offerings: WebsiteOffering[];
  facilities: WebsiteOffering[];
  services: WebsiteOffering[];
  properties: ProductExploreProperty[];
};

export async function loadProductCustomerContext(): Promise<ProductCustomerContext> {
  const tenantOrganizationId = await resolveTenantOrganizationId();
  const snapshot = await getPublishedWebsiteSnapshot();
  const propertyRows = await db
    .select({
      id: pgs.id,
      slug: pgs.slug,
      name: pgs.name,
      city: pgs.city,
      state: pgs.state,
      description: pgs.description,
      images: pgs.images,
      genderPolicy: pgs.genderPolicy,
    })
    .from(pgs)
    .where(and(publicPgListingWhere(undefined, tenantOrganizationId), isNull(pgs.archivedAt)))
    .orderBy(asc(pgs.displayOrder), asc(pgs.name));

  const properties: ProductExploreProperty[] = propertyRows.map((row) => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    city: row.city,
    state: row.state,
    description: row.description,
    imageUrl: Array.isArray(row.images) && row.images[0] ? String(row.images[0]) : null,
    genderPolicy: row.genderPolicy,
  }));

  const offerings = snapshot.offerings.filter((o) => o.enabled);
  return {
    branding: snapshot.branding,
    offerings,
    facilities: offerings.filter((o) => o.category === 'facility' || o.category === 'custom'),
    services: offerings.filter((o) => o.category === 'service'),
    properties,
  };
}