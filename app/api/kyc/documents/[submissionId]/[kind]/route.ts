import { eq } from 'drizzle-orm';
import { db } from '@/src/db/client';
import { kycSubmissions } from '@/src/db/schema';
import { getAdminSession, getCustomerSession } from '@/src/lib/auth/session';
import { isKycDocumentKind, isKycSubmissionId } from '@/src/lib/kyc/documentUrls';
import { adminCanReviewKycSubmission } from '@/src/services/kycAdminAccess';
import { resolveKycDocumentResponse } from '@/src/lib/kyc/storage';

const KIND_TO_FIELD = {
  aadhaar_front: 'aadhaarFrontPath',
  aadhaar_back: 'aadhaarBackPath',
  selfie: 'selfiePath',
} as const;

const KIND_TO_MIME = {
  aadhaar_front: 'aadhaarFrontMime',
  aadhaar_back: 'aadhaarBackMime',
  selfie: 'selfieMime',
} as const;

function jsonError(error: string, status: number) {
  return Response.json({ error }, { status });
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ submissionId: string; kind: string }> },
) {
  const { submissionId: submissionIdRaw, kind: kindRaw } = await context.params;
  const submissionId = submissionIdRaw?.trim() ?? '';
  if (!isKycDocumentKind(kindRaw) || !isKycSubmissionId(submissionId)) {
    return jsonError('Invalid document request.', 400);
  }

  try {
    const customerSession = await getCustomerSession();
    const adminSession = await getAdminSession();
    if (!customerSession && !adminSession) {
      return jsonError('Sign in required.', 401);
    }

    const [sub] = await db
      .select()
      .from(kycSubmissions)
      .where(eq(kycSubmissions.id, submissionId))
      .limit(1);
    if (!sub) {
      return jsonError('Not found.', 404);
    }

    const isOwner = customerSession?.customerId === sub.customerId;
    const adminAllowed = Boolean(
      adminSession && (await adminCanReviewKycSubmission(adminSession, sub.id)),
    );
    if (!isOwner && !adminAllowed) {
      return jsonError('Not found.', 404);
    }

    const storedPath = sub[KIND_TO_FIELD[kindRaw]];
    const mimeHint = sub[KIND_TO_MIME[kindRaw]];

    try {
      return await resolveKycDocumentResponse(storedPath, mimeHint);
    } catch {
      return jsonError('File missing.', 404);
    }
  } catch {
    return jsonError('Unable to load document.', 500);
  }
}
