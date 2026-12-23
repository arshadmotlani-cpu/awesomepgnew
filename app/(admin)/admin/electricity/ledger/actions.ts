'use server';

import { revalidatePath } from 'next/cache';
import { requireAdminPermission } from '@/src/lib/auth/guards';
import {
  AdminPgAccessError,
  assertAdminBookingScope,
  assertAdminRoomScope,
} from '@/src/lib/auth/pgAccess';
import { recordHistoricalElectricityContribution } from '@/src/services/electricityRoomContributions';
import { recordManualElectricityCredit } from '@/src/services/roomElectricityLedger';

async function refusedScope(
  admin: Awaited<ReturnType<typeof requireAdminPermission>>,
  roomId: string,
  bookingId: string,
): Promise<string | null> {
  try {
    await assertAdminRoomScope(admin, roomId);
    await assertAdminBookingScope(admin, bookingId);
    return null;
  } catch (err) {
    if (err instanceof AdminPgAccessError) return err.message;
    throw err;
  }
}

export async function recordHistoricalElectricityContributionAction(input: {
  roomId: string;
  billingMonth: string;
  residentKey: string;
  amountInr: number;
  reason?: string;
  contributionDate?: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const admin = await requireAdminPermission('electricity:write');

  const [customerId, bookingId] = input.residentKey.split('|');
  if (!input.roomId || !input.billingMonth || !customerId || !bookingId) {
    return { ok: false, error: 'Room, month, resident, and booking are required.' };
  }
  if (!Number.isFinite(input.amountInr) || input.amountInr <= 0) {
    return { ok: false, error: 'Amount must be greater than zero.' };
  }
  const denied = await refusedScope(admin, input.roomId, bookingId);
  if (denied) return { ok: false, error: denied };

  await recordHistoricalElectricityContribution({
    roomId: input.roomId,
    billingMonth: input.billingMonth,
    customerId,
    bookingId,
    amountPaise: Math.round(input.amountInr * 100),
    reason: input.reason?.trim() || 'Historical offline payment before Awesome PG',
    contributionDate: input.contributionDate,
    createdByAdminId: admin.adminId,
  });

  revalidatePath('/admin/electricity/ledger');
  revalidatePath('/admin/electricity/bills');
  revalidatePath('/admin/billing');

  return { ok: true };
}

export async function recordManualElectricityCreditAction(input: {
  roomId: string;
  billingMonth: string;
  residentKey: string;
  amountInr: number;
  source: 'manual' | 'cash' | 'upi';
  note?: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const admin = await requireAdminPermission('electricity:write');

  const [customerId, bookingId] = input.residentKey.split('|');
  if (!input.roomId || !input.billingMonth || !customerId || !bookingId) {
    return { ok: false, error: 'Room, month, resident, and booking are required.' };
  }
  if (!Number.isFinite(input.amountInr) || input.amountInr <= 0) {
    return { ok: false, error: 'Amount must be greater than zero.' };
  }
  const denied = await refusedScope(admin, input.roomId, bookingId);
  if (denied) return { ok: false, error: denied };

  await recordManualElectricityCredit({
    roomId: input.roomId,
    billingMonth: input.billingMonth,
    customerId,
    bookingId,
    amountPaise: Math.round(input.amountInr * 100),
    source: input.source,
    note: input.note || null,
  });

  revalidatePath('/admin/electricity/ledger');
  revalidatePath('/admin/electricity/bills');
  revalidatePath('/admin/billing');

  return { ok: true };
}
