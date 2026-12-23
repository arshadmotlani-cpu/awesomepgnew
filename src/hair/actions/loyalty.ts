'use server';

import { revalidatePath } from 'next/cache';
import { requireCustomerBusinessAction } from '@/src/hair/lib/auth/customerActionAccess';
import { requirePermission } from '@/src/hair/lib/auth/permissions';
import { getTenantContextForAction } from '@/src/hair/lib/tenant/getTenantContext';
import {
  createBridalProfile,
  sellMembership,
  sellPackage,
  topUpWallet,
} from '@/src/hair/services/loyaltyOps';

export type LoyaltyActionState = { error?: string; success?: string };

function formStr(fd: FormData, key: string) {
  return String(fd.get(key) ?? '').trim();
}

export async function sellMembershipAction(
  _prev: LoyaltyActionState,
  formData: FormData,
): Promise<LoyaltyActionState> {
  try {
    const actor = await requireCustomerBusinessAction('membershipSale');
    const ctx = await getTenantContextForAction();
    await sellMembership(formStr(formData, 'customerId'), formStr(formData, 'planId'), ctx, actor);
    revalidatePath('/loyalty');
    revalidatePath('/customers');
    return { success: 'Membership activated' };
  } catch (e) {
    return { error: e instanceof Error ? e.message : 'Failed' };
  }
}

export async function sellPackageAction(
  _prev: LoyaltyActionState,
  formData: FormData,
): Promise<LoyaltyActionState> {
  try {
    const actor = await requireCustomerBusinessAction('packageSale');
    const ctx = await getTenantContextForAction();
    await sellPackage(formStr(formData, 'customerId'), formStr(formData, 'planId'), ctx, actor);
    revalidatePath('/loyalty');
    return { success: 'Package sold' };
  } catch (e) {
    return { error: e instanceof Error ? e.message : 'Failed' };
  }
}

export async function createBridalAction(
  _prev: LoyaltyActionState,
  formData: FormData,
): Promise<LoyaltyActionState> {
  try {
    const actor = await requireCustomerBusinessAction('bridalProfile');
    const ctx = await getTenantContextForAction();
    const customerId = formStr(formData, 'customerId');
    const brideName = formStr(formData, 'brideName');
    if (!customerId || !brideName.trim()) return { error: 'Choose a customer and enter the bride name' };
    await createBridalProfile(
      {
        customerId,
        brideName,
        weddingDate: formStr(formData, 'weddingDate') || null,
        notes: formStr(formData, 'notes') || null,
      },
      ctx,
      actor,
    );
    revalidatePath('/loyalty');
    return { success: 'Bridal profile created' };
  } catch (e) {
    return { error: e instanceof Error ? e.message : 'Failed' };
  }
}

export async function topUpWalletAction(
  customerId: string,
  amountRupees: number,
): Promise<LoyaltyActionState> {
  try {
    const actor = await requireCustomerBusinessAction('walletTopUp');
    const ctx = await getTenantContextForAction();
    const paise = Math.round(Number(amountRupees) * 100);
    await topUpWallet(customerId, paise, ctx, actor);
    revalidatePath(`/customers/${customerId}`);
    return { success: 'Wallet topped up' };
  } catch (e) {
    return { error: e instanceof Error ? e.message : 'Failed' };
  }
}

export async function markCommissionsPaidAction(staffId: string): Promise<LoyaltyActionState> {
  try {
    await requirePermission('action:staff.commission_pay');
    const { markCommissionsPaid } = await import('@/src/hair/services/loyaltyOps');
    await markCommissionsPaid(staffId, await getTenantContextForAction());
    revalidatePath('/loyalty');
    revalidatePath('/staff');
    return { success: 'Commissions marked paid' };
  } catch (e) {
    return { error: e instanceof Error ? e.message : 'Failed' };
  }
}
