'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { checkLoginRateLimit } from '@/src/hair/lib/auth/loginRateLimit';
import { requirePlatformAdminPage } from '@/src/platform/lib/auth/guards';
import { getPlatformSession } from '@/src/platform/lib/auth/session';
import {
  acceptInvitation,
  clearOrganizationCustomAnnualPrice,
  createMemberInvitation,
  createOrganizationLocation,
  createOrganizationWithOwnerInvite,
  revokeInvitation,
  resendInvitation,
  setOrganizationCustomAnnualPrice,
  setPlatformAdminMembership,
  setPlatformUserStatus,
  updateMemberAccess,
  updateOrganizationBasics,
  updateOrganizationLocation,
  updateOrganizationStatus,
  updateSubscription,
  upsertPlatformPlan,
} from '@/src/platform/services/admin';
import { asPlatformSubscriptionStatus } from '@/src/platform/lib/subscriptionTrial';

function boolFromFormData(value: FormDataEntryValue | null): boolean {
  return value === 'on' || value === 'true' || value === '1';
}

function collectLocationIds(formData: FormData): string[] {
  return formData
    .getAll('locationIds')
    .map((value) => String(value).trim())
    .filter(Boolean);
}

export async function createOrganizationAction(formData: FormData): Promise<void> {
  const session = await requirePlatformAdminPage();
  const { organizationId } = await createOrganizationWithOwnerInvite({
    organizationName: String(formData.get('organizationName') ?? ''),
    businessEmail: String(formData.get('businessEmail') ?? ''),
    firstOwnerName: String(formData.get('firstOwnerName') ?? ''),
    firstOwnerEmail: String(formData.get('firstOwnerEmail') ?? ''),
    firstOwnerPhone: String(formData.get('firstOwnerPhone') ?? ''),
    defaultTimezone: String(formData.get('defaultTimezone') ?? ''),
    gstin: String(formData.get('gstin') ?? ''),
    primaryLocationName: String(formData.get('primaryLocationName') ?? ''),
    primaryLocationAddress: String(formData.get('primaryLocationAddress') ?? ''),
    planId: String(formData.get('planId') ?? ''),
    subscriptionStatus: asPlatformSubscriptionStatus(
      String(formData.get('subscriptionStatus') ?? 'trial'),
    ),
    trialEndsAt: String(formData.get('trialEndsAt') ?? ''),
    invoicePrefix: String(formData.get('invoicePrefix') ?? ''),
    actorUserId: session.userId,
  });

  revalidatePath('/platform/admin');
  revalidatePath('/platform/admin/organizations');
  redirect(`/platform/admin/onboarding?success=1&orgId=${organizationId}`);
}

export async function savePlanAction(formData: FormData): Promise<void> {
  await requirePlatformAdminPage();
  await upsertPlatformPlan({
    id: String(formData.get('id') ?? '').trim() || undefined,
    slug: String(formData.get('slug') ?? ''),
    name: String(formData.get('name') ?? ''),
    limitsJson: String(formData.get('limitsJson') ?? ''),
  });
  revalidatePath('/platform/admin/plans');
  redirect('/platform/admin/plans');
}

export async function updateOrganizationAction(formData: FormData): Promise<void> {
  await requirePlatformAdminPage();
  const organizationId = String(formData.get('organizationId') ?? '');
  await updateOrganizationBasics({
    organizationId,
    name: String(formData.get('name') ?? ''),
    slug: String(formData.get('slug') ?? ''),
    defaultTimezone: String(formData.get('defaultTimezone') ?? ''),
    gstin: String(formData.get('gstin') ?? ''),
  });
  revalidatePath(`/platform/admin/organizations/${organizationId}`);
  revalidatePath('/platform/admin/organizations');
}

export async function updateOrganizationStatusAction(formData: FormData): Promise<void> {
  await requirePlatformAdminPage();
  const organizationId = String(formData.get('organizationId') ?? '');
  const status = String(formData.get('status') ?? 'active') as 'active' | 'trial' | 'suspended';
  await updateOrganizationStatus(organizationId, status);
  revalidatePath('/platform/admin');
  revalidatePath('/platform/admin/organizations');
  revalidatePath(`/platform/admin/organizations/${organizationId}`);
}

export async function createLocationAction(formData: FormData): Promise<void> {
  await requirePlatformAdminPage();
  const organizationId = String(formData.get('organizationId') ?? '');
  await createOrganizationLocation({
    organizationId,
    name: String(formData.get('name') ?? ''),
    address: String(formData.get('address') ?? ''),
    isPrimary: boolFromFormData(formData.get('isPrimary')),
  });
  revalidatePath(`/platform/admin/organizations/${organizationId}`);
  revalidatePath(`/platform/admin/organizations/${organizationId}/locations`);
}

export async function updateLocationAction(formData: FormData): Promise<void> {
  await requirePlatformAdminPage();
  const organizationId = String(formData.get('organizationId') ?? '');
  await updateOrganizationLocation({
    locationId: String(formData.get('locationId') ?? ''),
    name: String(formData.get('name') ?? ''),
    address: String(formData.get('address') ?? ''),
    status: String(formData.get('status') ?? 'active') as 'active' | 'inactive',
  });
  revalidatePath(`/platform/admin/organizations/${organizationId}`);
  revalidatePath(`/platform/admin/organizations/${organizationId}/locations`);
}

export async function inviteMemberAction(formData: FormData): Promise<void> {
  const session = await requirePlatformAdminPage();
  const organizationId = String(formData.get('organizationId') ?? '');
  await createMemberInvitation({
    organizationId,
    email: String(formData.get('email') ?? ''),
    accessRole: String(formData.get('accessRole') ?? 'staff') as
      | 'owner'
      | 'co_owner'
      | 'manager'
      | 'biller'
      | 'staff',
    locationIds: collectLocationIds(formData),
    invitedByUserId: session.userId,
  });
  revalidatePath(`/platform/admin/organizations/${organizationId}`);
  revalidatePath(`/platform/admin/organizations/${organizationId}/members`);
}

export async function updateMemberAction(formData: FormData): Promise<void> {
  await requirePlatformAdminPage();
  const organizationId = String(formData.get('organizationId') ?? '');
  await updateMemberAccess({
    membershipId: String(formData.get('membershipId') ?? ''),
    accessRole: String(formData.get('accessRole') ?? 'staff') as
      | 'owner'
      | 'co_owner'
      | 'manager'
      | 'biller'
      | 'staff',
    locationIds: collectLocationIds(formData),
    isActive: boolFromFormData(formData.get('isActive')),
  });
  revalidatePath(`/platform/admin/organizations/${organizationId}`);
  revalidatePath(`/platform/admin/organizations/${organizationId}/members`);
}

export async function updateSubscriptionAction(formData: FormData): Promise<void> {
  const session = await requirePlatformAdminPage();
  const organizationId = String(formData.get('organizationId') ?? '');
  await updateSubscription({
    organizationId,
    planId: String(formData.get('planId') ?? ''),
    status: asPlatformSubscriptionStatus(String(formData.get('status') ?? 'trial')),
    currentPeriodEnd: String(formData.get('currentPeriodEnd') ?? ''),
    actorUserId: session.userId,
  });
  revalidatePath('/platform/admin');
  revalidatePath('/platform/admin/subscriptions');
  revalidatePath(`/platform/admin/organizations/${organizationId}`);
}

export async function setCustomAnnualPriceAction(formData: FormData): Promise<void> {
  const session = await requirePlatformAdminPage();
  const organizationId = String(formData.get('organizationId') ?? '');
  const raw = String(formData.get('yearlyRupees') ?? '').replace(/,/g, '').trim();
  const yearlyRupees = Number(raw);
  if (!Number.isFinite(yearlyRupees) || yearlyRupees < 1) {
    throw new Error('Enter a valid yearly price in rupees (e.g. 5000).');
  }
  await setOrganizationCustomAnnualPrice({
    organizationId,
    yearlyRupees,
    actorUserId: session.userId,
  });
  revalidatePath('/platform/admin');
  revalidatePath('/platform/admin/subscriptions');
  revalidatePath(`/platform/admin/organizations/${organizationId}`);
}

export async function clearCustomAnnualPriceAction(formData: FormData): Promise<void> {
  const session = await requirePlatformAdminPage();
  const organizationId = String(formData.get('organizationId') ?? '');
  await clearOrganizationCustomAnnualPrice({
    organizationId,
    actorUserId: session.userId,
  });
  revalidatePath('/platform/admin');
  revalidatePath('/platform/admin/subscriptions');
  revalidatePath(`/platform/admin/organizations/${organizationId}`);
}

export async function updatePlatformUserAction(formData: FormData): Promise<void> {
  await requirePlatformAdminPage();
  const userId = String(formData.get('userId') ?? '');
  await setPlatformUserStatus(
    userId,
    String(formData.get('status') ?? 'active') as 'active' | 'suspended' | 'invited',
  );
  await setPlatformAdminMembership(userId, boolFromFormData(formData.get('isPlatformAdmin')));
  revalidatePath('/platform/admin/users');
}

export async function revokeInvitationAction(formData: FormData): Promise<void> {
  const session = await requirePlatformAdminPage();
  const invitationId = String(formData.get('invitationId') ?? '');
  const organizationId = String(formData.get('organizationId') ?? '');
  await revokeInvitation(invitationId, session.userId);
  revalidatePath(`/platform/admin/organizations/${organizationId}`);
  revalidatePath(`/platform/admin/organizations/${organizationId}/members`);
}

export async function resendInvitationAction(formData: FormData): Promise<void> {
  const session = await requirePlatformAdminPage();
  const invitationId = String(formData.get('invitationId') ?? '');
  const organizationId = String(formData.get('organizationId') ?? '');
  await resendInvitation(invitationId, session.userId);
  revalidatePath(`/platform/admin/organizations/${organizationId}`);
  revalidatePath(`/platform/admin/organizations/${organizationId}/members`);
}

export type AcceptInviteState = { error?: string };

export async function acceptInviteAction(
  _prev: AcceptInviteState,
  formData: FormData,
): Promise<AcceptInviteState> {
  // The form checks an existing account's password, so limit guesses like a login.
  const ip = (await headers()).get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
  if (!checkLoginRateLimit(`invite:${ip}`).allowed) {
    return { error: 'Too many attempts. Try again later.' };
  }
  try {
    const session = await getPlatformSession();
    await acceptInvitation({
      token: String(formData.get('token') ?? ''),
      fullName: String(formData.get('fullName') ?? ''),
      mobile: String(formData.get('mobile') ?? ''),
      password: String(formData.get('password') ?? ''),
      signedInUserId: session?.userId ?? null,
    });
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'Could not accept invitation' };
  }
  redirect('/platform/auth/login');
}
