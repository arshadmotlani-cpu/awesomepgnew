'use server';

import { revalidatePath } from 'next/cache';
import { requireAdminSession } from '@/src/lib/auth/guards';
import { cancelRoomTransferByStaff } from '@/src/services/roomTransferMeterVerification';

export async function cancelRoomChangeRequestAction(input: {
  requestId: string;
  reason: string;
}): Promise<{ ok: true } | { ok: false; message: string }> {
  const session = await requireAdminSession('/admin/room-transfers');
  const result = await cancelRoomTransferByStaff(session, {
    requestId: String(input.requestId ?? ''),
    reason: String(input.reason ?? ''),
  });
  if (result.ok) {
    revalidatePath('/admin/requests');
    revalidatePath('/admin/room-transfers');
  }
  return result;
}
