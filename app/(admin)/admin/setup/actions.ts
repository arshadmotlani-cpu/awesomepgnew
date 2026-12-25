'use server';

import { revalidatePath } from 'next/cache';
import { requireSuperAdmin } from '@/src/lib/auth/guards';
import { saveWebsiteBranding } from '@/src/services/websiteStudio';
import { upsertWebsiteOffering } from '@/src/services/websiteStudio';
import { createOwnerProperty } from '@/src/services/productOwnerSetup';
import { setOwnerPropertyPublicListingStatus } from '@/src/services/productOwnerListing';
import type { PgPublicListingStatus } from '@/src/db/schema/enums';
import type { WebsiteBranding, WebsiteOffering } from '@/src/lib/website/types';

function revalidateProductSurfaces() {
  revalidatePath('/admin/setup');
  revalidatePath('/admin');
  revalidatePath('/');
  revalidatePath('/explore');
  revalidatePath('/facilities');
  revalidatePath('/services');
  revalidatePath('/contact');
}

export async function saveProductBrandingAction(
  branding: WebsiteBranding,
): Promise<{ ok: boolean; error?: string }> {
  try {
    await requireSuperAdmin('/admin/setup');
    await saveWebsiteBranding(branding);
    revalidateProductSurfaces();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function saveProductOfferingAction(
  input: Omit<WebsiteOffering, 'id'> & { id?: string },
): Promise<{ ok: boolean; error?: string }> {
  try {
    const session = await requireSuperAdmin('/admin/setup');
    await upsertWebsiteOffering(input, {
      allowedPgIds: session.role === 'super_admin' ? null : session.pgScope,
    });
    revalidateProductSurfaces();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function setProductPropertyListingStatusAction(input: {
  pgId: string;
  status: PgPublicListingStatus;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const session = await requireSuperAdmin('/admin/setup');
    await setOwnerPropertyPublicListingStatus(session, input);
    revalidateProductSurfaces();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function createProductPropertyAction(input: {
  name: string;
  city: string;
  state: string;
  pincode: string;
  addressLine1: string;
  genderPolicy: 'male' | 'female' | 'coed';
  description?: string;
}): Promise<{ ok: boolean; error?: string; slug?: string }> {
  try {
    const session = await requireSuperAdmin('/admin/setup');
    const result = await createOwnerProperty(session, input);
    revalidateProductSurfaces();
    return { ok: true, slug: result.slug };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}