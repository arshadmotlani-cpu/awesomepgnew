import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isKycDocumentKind, isKycSubmissionId } from '@/src/lib/kyc/documentUrls';

describe('KYC document request parameters', () => {
  it('accepts UUID submission ids and known document kinds', () => {
    assert.equal(isKycSubmissionId('00000000-0000-4000-8000-000000000001'), true);
    assert.equal(isKycSubmissionId(' 00000000-0000-4000-8000-000000000001 '), true);
    assert.equal(isKycDocumentKind('selfie'), true);
    assert.equal(isKycDocumentKind('aadhaar_front'), true);
    assert.equal(isKycDocumentKind('aadhaar_back'), true);
  });

  it('rejects malformed submission ids and unknown kinds before any lookup', () => {
    assert.equal(isKycSubmissionId('1'), false);
    assert.equal(isKycSubmissionId('not-a-uuid'), false);
    assert.equal(isKycSubmissionId(''), false);
    assert.equal(isKycSubmissionId('../etc/passwd'), false);
    assert.equal(isKycDocumentKind('passport'), false);
    assert.equal(isKycDocumentKind(''), false);
  });
});
