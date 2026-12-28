import { and, eq, isNull } from 'drizzle-orm';
import { db } from '@/src/db/client';
import { pgs, type PgAmenities } from '@/src/db/schema';
import { slugify } from '@/src/lib/slug';
import { adminCanAccessPg } from '@/src/lib/auth/roles';
import type { AdminSession } from '@/src/lib/auth/session';
import { assertPgRowInTenant, resolveTenantOrganizationId } from '@/src/lib/tenant/organizationScope';

import type { MonthlyDepositPolicy, PgPublicListingStatus } from '@/src/db/schema/enums';

export type PgFormInput = {
  name: string;
  slug?: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  pincode: string;
  genderPolicy: 'male' | 'female' | 'coed';
  monthlyDepositPolicy?: MonthlyDepositPolicy;
  description?: string;
  contactPhone?: string;
  contactWhatsapp?: string;
  contactEmail?: string;
  geoLat?: string;
  geoLng?: string;
  amenities: PgAmenities;
  images: string[];
  videos: string[];
  isActive: boolean;
  publicListingStatus?: PgPublicListingStatus;
};

function parseOptionalCoord(value: string | undefined): string | null {
  const trimmed = value?.trim() ?? '';
  if (!trimmed) return null;
  if (!/^-?\d+(\.\d+)?$/.test(trimmed)) {
    throw new Error('Map coordinates must be numbers.');
  }
  return trimmed;
}

function assertPgAccess(session: AdminSession, pgId: string) {
  if (!adminCanAccessPg({ role: session.role, pgScope: session.pgScope }, pgId)) {
    throw new Error('You do not have access to this PG.');
  }
}

export async function getPgForAdmin(id: string, session: AdminSession) {
  assertPgAccess(session, id);
  const tenantOrganizationId = await resolveTenantOrganizationId();
  await assertPgRowInTenant(id, tenantOrganizationId);
  const [row] = await db.select().from(pgs).where(and(eq(pgs.id, id), isNull(pgs.archivedAt))).limit(1);
  return row ?? null;
}

export async function createPg(session: AdminSession, input: PgFormInput) {
  const slug = input.slug?.trim() || slugify(input.name);
  if (!slug) throw new Error('A valid slug is required.');
  const tenantOrganizationId = await resolveTenantOrganizationId();

  const [row] = await db
    .insert(pgs)
    .values({
      organizationId: tenantOrganizationId,
      name: input.name.trim(),
      slug,
      addressLine1: input.addressLine1.trim(),
      addressLine2: input.addressLine2?.trim() || null,
      city: input.city.trim(),
      state: input.state.trim(),
      pincode: input.pincode.trim(),
      genderPolicy: input.genderPolicy,
      description: input.description?.trim() || null,
      contactPhone: input.contactPhone?.trim() || null,
      contactWhatsapp: input.contactWhatsapp?.trim() || null,
      contactEmail: input.contactEmail?.trim() || null,
      geoLat: parseOptionalCoord(input.geoLat),
      geoLng: parseOptionalCoord(input.geoLng),
      amenities: input.amenities,
      images: input.images.filter(Boolean),
      videos: input.videos.filter(Boolean),
      isActive: input.isActive,
      publicListingStatus: input.publicListingStatus ?? 'published',
      monthlyDepositPolicy: input.monthlyDepositPolicy ?? 'one_month',
    })
    .returning({ id: pgs.id });

  return row.id;
}

export async function updatePg(session: AdminSession, id: string, input: PgFormInput) {
  assertPgAccess(session, id);
  const slug = input.slug?.trim() || slugify(input.name);

  await db
    .update(pgs)
    .set({
      name: input.name.trim(),
      slug,
      addressLine1: input.addressLine1.trim(),
      addressLine2: input.addressLine2?.trim() || null,
      city: input.city.trim(),
      state: input.state.trim(),
      pincode: input.pincode.trim(),
      genderPolicy: input.genderPolicy,
      description: input.description?.trim() || null,
      contactPhone: input.contactPhone?.trim() || null,
      contactWhatsapp: input.contactWhatsapp?.trim() || null,
      contactEmail: input.contactEmail?.trim() || null,
      geoLat: parseOptionalCoord(input.geoLat),
      geoLng: parseOptionalCoord(input.geoLng),
      amenities: input.amenities,
      images: input.images.filter(Boolean),
      videos: input.videos.filter(Boolean),
      isActive: input.isActive,
      monthlyDepositPolicy: input.monthlyDepositPolicy ?? 'one_month',
      updatedAt: new Date(),
    })
    .where(eq(pgs.id, id));
}

export async function archivePg(session: AdminSession, id: string) {
  assertPgAccess(session, id);
  await db
    .update(pgs)
    .set({
      isActive: false,
      archivedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(pgs.id, id));
}
