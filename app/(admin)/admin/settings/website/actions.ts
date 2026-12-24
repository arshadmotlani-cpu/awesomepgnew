'use server';

import { revalidatePath } from 'next/cache';
import { requireSuperAdmin } from '@/src/lib/auth/guards';
import { updateSitePublicContent } from '@/src/services/sitePublicContent';

export async function saveSitePublicContentAction(formData: FormData): Promise<{ ok: boolean; error?: string }> {
  try {
    await requireSuperAdmin();
    await updateSitePublicContent({
      homepageHeading: formData.get('homepageHeading')?.toString() ?? '',
      homepageHeadingAccent: formData.get('homepageHeadingAccent')?.toString() ?? '',
      homepageSubheading: formData.get('homepageSubheading')?.toString() ?? '',
      aboutHeading: formData.get('aboutHeading')?.toString() ?? '',
      aboutBody: formData.get('aboutBody')?.toString() ?? '',
    });
    revalidatePath('/');
    revalidatePath('/about');
    revalidatePath('/admin/settings/website');
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}
