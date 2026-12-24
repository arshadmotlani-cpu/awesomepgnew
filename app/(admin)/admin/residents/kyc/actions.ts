'use server';

import { revalidatePath } from 'next/cache';
import { requireAdminPermission } from '@/src/lib/auth/guards';
import {
  adminCanReviewKycSubmission,
  getNextPendingKycSubmissionIdForAdmin,
} from '@/src/services/kycAdminAccess';
import { reviewKycSubmission } from '@/src/services/kyc';

export type KycReviewActionState =
  | { status: 'idle' }
  | { status: 'ok'; message: string; nextSubmissionId: string | null }
  | { status: 'error'; message: string };

const KYC_PATHS = ['/admin/residents/kyc', '/admin/kyc'] as const;

function revalidateKyc(submissionId: string) {
  for (const base of KYC_PATHS) {
    revalidatePath(base);
    revalidatePath(`${base}/${submissionId}`);
  }
  revalidatePath('/admin/residents');
}

export async function approveKycAction(
  _prev: KycReviewActionState,
  formData: FormData,
): Promise<KycReviewActionState> {
  const admin = await requireAdminPermission('kyc:write');
  const submissionId = String(formData.get('submissionId') ?? '');
  if (!(await adminCanReviewKycSubmission(admin, submissionId))) {
    return { status: 'error', message: 'Access denied for this PG.' };
  }
  const result = await reviewKycSubmission({
    submissionId,
    adminId: admin.adminId,
    decision: 'approved',
  });
  if (!result.ok) {
    return { status: 'error', message: result.message };
  }
  revalidateKyc(submissionId);
  const nextSubmissionId = await getNextPendingKycSubmissionIdForAdmin(admin, submissionId);
  return {
    status: 'ok',
    message: nextSubmissionId ? 'Approved — opening next review.' : 'Approved — queue complete.',
    nextSubmissionId,
  };
}

export async function rejectKycAction(
  _prev: KycReviewActionState,
  formData: FormData,
): Promise<KycReviewActionState> {
  const admin = await requireAdminPermission('kyc:write');
  const submissionId = String(formData.get('submissionId') ?? '');
  const reason = String(formData.get('reason') ?? '').trim() || 'Documents unclear or invalid';
  if (!(await adminCanReviewKycSubmission(admin, submissionId))) {
    return { status: 'error', message: 'Access denied for this PG.' };
  }
  const result = await reviewKycSubmission({
    submissionId,
    adminId: admin.adminId,
    decision: 'rejected',
    reason,
  });
  if (!result.ok) {
    return { status: 'error', message: result.message };
  }
  revalidateKyc(submissionId);
  const nextSubmissionId = await getNextPendingKycSubmissionIdForAdmin(admin, submissionId);
  return {
    status: 'ok',
    message: nextSubmissionId
      ? 'Correction requested — opening next review.'
      : 'Correction requested — queue complete.',
    nextSubmissionId,
  };
}

export async function skipToNextKycAction(
  _prev: KycReviewActionState,
  formData: FormData,
): Promise<KycReviewActionState> {
  const admin = await requireAdminPermission('kyc:write');
  const submissionId = String(formData.get('submissionId') ?? '');
  const nextSubmissionId = await getNextPendingKycSubmissionIdForAdmin(admin, submissionId);
  if (!nextSubmissionId || nextSubmissionId === submissionId) {
    return { status: 'error', message: 'No other pending submission in queue.' };
  }
  return {
    status: 'ok',
    message: 'Skipped to next.',
    nextSubmissionId,
  };
}
