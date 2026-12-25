import 'server-only';

import { asc, count, eq, isNull } from 'drizzle-orm';
import { db } from '@/src/db/client';
import { pgs, websiteOfferings } from '@/src/db/schema';
import type { PgPublicListingStatus } from '@/src/db/schema/enums';
import type { WebsiteBranding } from '@/src/lib/website/types';
import { createPg, type PgFormInput } from '@/src/services/pgAdmin';
import type { AdminSession } from '@/src/lib/auth/session';
import { getPublishedWebsiteSnapshot } from '@/src/services/websiteStudio';

export type ProductSetupProgress = {
  hasBrandingContact: boolean;
  hasProperty: boolean;
  hasFacilityOrService: boolean;
  completedSteps: number;
  totalSteps: number;
};

export type OwnerPropertySummary = {
  id: string;
  name: string;
  slug: string;
  city: string;
  isActive: boolean;
  publicListingStatus: PgPublicListingStatus;
};

export function computeSetupProgress(input: {
  branding: WebsiteBranding;
  propertyCount: number;
  offeringCount: number;
}): ProductSetupProgress {
  const hasBrandingContact = Boolean(
    input.branding.sitePhone?.trim() ||
      input.branding.siteEmail?.trim() ||
      input.branding.siteWhatsapp?.trim(),
  );
  const hasProperty = input.propertyCount > 0;
  const hasFacilityOrService = input.offeringCount > 0;
  const flags = [hasBrandingContact, hasProperty, hasFacilityOrService];
  return {
    hasBrandingContact,
    hasProperty,
    hasFacilityOrService,
    completedSteps: flags.filter(Boolean).length,
    totalSteps: flags.length,
  };
}

export async function loadOwnerSetupState(session: AdminSession): Promise<{
  progress: ProductSetupProgress;
  properties: OwnerPropertySummary[];
  branding: WebsiteBranding;
}> {
  const snapshot = await getPublishedWebsiteSnapshot();
  const propertyRows = await db
    .select({
      id: pgs.id,
      name: pgs.name,
      slug: pgs.slug,
      city: pgs.city,
      isActive: pgs.isActive,
      publicListingStatus: pgs.publicListingStatus,
    })
    .from(pgs)
    .where(isNull(pgs.archivedAt))
    .orderBy(asc(pgs.name));

  const [offeringCountRow] = await db.select({ n: count() }).from(websiteOfferings);
  const offeringCount = Number(offeringCountRow?.n ?? 0);
  return {
    branding: snapshot.branding,
    properties: propertyRows,
    progress: computeSetupProgress({
      branding: snapshot.branding,
      propertyCount: propertyRows.length,
      offeringCount,
    }),
  };
}

export async function createOwnerProperty(
  session: AdminSession,
  input: {
    name: string;
    city: string;
    state: string;
    pincode: string;
    addressLine1: string;
    genderPolicy: 'male' | 'female' | 'coed';
    description?: string;
  },
): Promise<{ id: string; slug: string }> {
  const form: PgFormInput = {
    name: input.name,
    city: input.city,
    state: input.state,
    pincode: input.pincode,
    addressLine1: input.addressLine1,
    genderPolicy: input.genderPolicy,
    description: input.description,
    amenities: {},
    images: [],
    videos: [],
    isActive: true,
    publicListingStatus: 'draft',
  };
  const id = await createPg(session, form);
  const [row] = await db
    .select({ slug: pgs.slug })
    .from(pgs)
    .where(eq(pgs.id, id))
    .limit(1);
  await db.update(pgs).set({ ownerId: session.adminId }).where(eq(pgs.id, id));
  return { id, slug: row?.slug ?? '' };
}