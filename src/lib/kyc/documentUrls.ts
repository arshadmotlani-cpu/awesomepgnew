export type KycDocumentKind = 'aadhaar_front' | 'aadhaar_back' | 'selfie';

const KYC_SUBMISSION_ID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const KYC_DOCUMENT_LABELS: Record<KycDocumentKind, string> = {
  aadhaar_front: 'Aadhaar front',
  aadhaar_back: 'Aadhaar back',
  selfie: 'Selfie',
};

export function isKycDocumentKind(value: string): value is KycDocumentKind {
  return value === 'aadhaar_front' || value === 'aadhaar_back' || value === 'selfie';
}

/** Reject malformed ids before they reach Postgres uuid comparison. */
export function isKycSubmissionId(value: string): boolean {
  return KYC_SUBMISSION_ID_RE.test(value.trim());
}

export function kycDocumentUrl(submissionId: string, kind: KycDocumentKind): string {
  return `/api/kyc/documents/${submissionId}/${kind}`;
}

export function kycHasAadhaarImages(submission: {
  aadhaarFrontPath?: string | null;
  aadhaarBackPath?: string | null;
}): boolean {
  return Boolean(submission.aadhaarFrontPath?.trim() && submission.aadhaarBackPath?.trim());
}

export function adminAadhaarPdfUrl(kycId: string): string {
  return `/api/admin/kyc/${kycId}/aadhaar-pdf`;
}

export const ADMIN_AADHAAR_PDF_BULK_URL = '/api/admin/kyc/aadhaar-pdf-bulk';
