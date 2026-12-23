'use server';

import { revalidatePath } from 'next/cache';
import { requireAdminSession } from '@/src/lib/auth/guards';
import { uploadPaymentScreenshot } from '@/src/lib/payments/screenshotUpload';
import {
  canVerifyRoomTransfers,
  verifyRoomTransferMeterReadings,
} from '@/src/services/roomTransferMeterVerification';

export type VerifyRoomTransferState = { ok: boolean; message: string } | null;

export async function verifyRoomTransferAction(
  formData: FormData,
): Promise<{ ok: boolean; message: string }> {
  const session = await requireAdminSession('/admin/room-transfers');
  if (!canVerifyRoomTransfers(session)) {
    return { ok: false, message: 'You do not have permission to verify room transfers.' };
  }

  const units = (key: string) => {
    const raw = formData.get(key)?.toString().trim();
    return raw ? Number(raw) : Number.NaN;
  };
  const upload = async (key: string): Promise<string | null> => {
    const file = formData.get(key);
    if (!(file instanceof File) || file.size === 0) return null;
    return uploadPaymentScreenshot(file);
  };

  try {
    const result = await verifyRoomTransferMeterReadings(session, {
      requestId: formData.get('requestId')?.toString() ?? '',
      closingUnits: units('closingUnits'),
      openingUnits: units('openingUnits'),
      closingPhotoUrl: await upload('closingPhoto'),
      openingPhotoUrl: await upload('openingPhoto'),
    });
    if (result.ok) revalidatePath('/admin/room-transfers');
    return { ok: result.ok, message: result.message };
  } catch (err) {
    console.error('[room-transfer] staff verification failed', err);
    return { ok: false, message: 'Could not save the readings. Please try again.' };
  }
}
