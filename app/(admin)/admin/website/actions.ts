'use server';

import { revalidatePath } from 'next/cache';
import { requireAdminSession, requireSuperAdmin } from '@/src/lib/auth/guards';
import { adminCanAccessPg } from '@/src/lib/auth/roles';
import { uploadPublicFile } from '@/src/lib/storage/blob';
import type { WebsiteAnnouncement, WebsiteBranding, WebsiteNavItem, WebsiteOffering } from '@/src/lib/website/types';
import {
  createWebsitePage,
  publishWebsitePage,
  saveWebsiteBranding,
  saveWebsiteNavItems,
  saveWebsitePageDraft,
  updateWebsitePageMeta,
  upsertWebsiteAnnouncement,
  upsertWebsiteOffering,
} from '@/src/services/websiteStudio';

function revalidateStudio() {
  revalidatePath('/admin/website');
  revalidatePath('/admin/website/preview');
  revalidatePath('/admin/settings/website');
}

export async function saveWebsiteDraftAction(input: {
  slug: string;
  document: unknown;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const session = await requireSuperAdmin('/admin/website');
    await saveWebsitePageDraft({ slug: input.slug, document: input.document, adminId: session.adminId });
    revalidateStudio();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function publishWebsitePageAction(slug: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const session = await requireSuperAdmin('/admin/website');
    await publishWebsitePage({ slug, adminId: session.adminId });
    revalidateStudio();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function saveWebsiteBrandingAction(input: WebsiteBranding): Promise<{ ok: boolean; error?: string }> {
  try {
    await requireSuperAdmin('/admin/website');
    await saveWebsiteBranding(input);
    revalidateStudio();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function saveWebsiteNavAction(items: WebsiteNavItem[]): Promise<{ ok: boolean; error?: string }> {
  try {
    await requireSuperAdmin('/admin/website');
    await saveWebsiteNavItems(items);
    revalidateStudio();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function saveWebsiteOfferingAction(
  input: Omit<WebsiteOffering, 'id'> & { id?: string },
): Promise<{ ok: boolean; error?: string }> {
  try {
    const session = await requireAdminSession('/admin/website');
    if (session.role !== 'super_admin' && session.role !== 'pg_manager') {
      throw new Error('You do not have permission to edit website offerings.');
    }
    if (input.pgId && !adminCanAccessPg(session, input.pgId)) {
      throw new Error('You cannot edit offerings for that PG.');
    }
    if (session.role === 'pg_manager' && !input.pgId) {
      throw new Error('PG managers can only edit offerings scoped to an assigned PG.');
    }
    await upsertWebsiteOffering(input, {
      allowedPgIds: session.role === 'super_admin' ? null : session.pgScope,
    });
    revalidateStudio();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function saveWebsiteAnnouncementAction(
  input: Omit<WebsiteAnnouncement, 'id'> & { id?: string },
): Promise<{ ok: boolean; error?: string }> {
  try {
    await requireSuperAdmin('/admin/website');
    await upsertWebsiteAnnouncement(input);
    revalidateStudio();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function updateWebsitePageMetaAction(input: {
  slug: string;
  title?: string;
  navVisible?: boolean;
  sortOrder?: number;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    await requireSuperAdmin('/admin/website');
    await updateWebsitePageMeta(input);
    revalidateStudio();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function createWebsitePageAction(input: {
  slug: string;
  title: string;
  templateSlug?: string;
}): Promise<{ ok: boolean; slug?: string; error?: string }> {
  try {
    const session = await requireSuperAdmin('/admin/website');
    const created = await createWebsitePage({ ...input, adminId: session.adminId });
    revalidateStudio();
    return { ok: true, slug: created.slug };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function uploadWebsiteImageAction(formData: FormData): Promise<{ ok: boolean; url?: string; error?: string }> {
  try {
    await requireSuperAdmin('/admin/website');
    const file = formData.get('file');
    if (!(file instanceof File) || file.size === 0) throw new Error('Choose an image to upload.');
    const url = await uploadPublicFile(file, 'website/images');
    return { ok: true, url };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}
