'use server';

import { revalidatePath } from 'next/cache';
import { requireSuperAdmin } from '@/src/lib/auth/guards';
import type { PgPublicListingStatus } from '@/src/db/schema/enums';
import { setOwnerPropertyPublicListingStatus } from '@/src/services/productOwnerListing';

export async function setPgPublicListingStatusAction(input: {
  pgId: string;
  status: PgPublicListingStatus;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const session = await requireSuperAdmin('/admin/pgs');
    await setOwnerPropertyPublicListingStatus(session, input);
    revalidatePath(`/admin/pgs/${input.pgId}/listing`);
    revalidatePath('/admin/pgs');
    revalidatePath('/explore');
    revalidatePath('/');
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}