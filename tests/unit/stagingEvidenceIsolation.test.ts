import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  evidenceAllowlist,
  resolveEvidenceFile,
  usesProductionEvidencePack,
} from '@/src/lib/evidence/residentEvidence';

describe('staging evidence isolation', () => {
  it('does not serve production screenshots when VERCEL_ENV is not production', () => {
    const previous = process.env.VERCEL_ENV;
    process.env.VERCEL_ENV = 'preview';
    try {
      assert.equal(usesProductionEvidencePack(), false);
      assert.equal(resolveEvidenceFile(['prod-verify-harish-2026-06-23', '15-resident-account.png']), null);
      assert.ok(resolveEvidenceFile(['synthetic-meter.png']));
      assert.equal(
        evidenceAllowlist().some((file) => file.relativePath.includes('harish') || file.relativePath.includes('waqar')),
        false,
      );
    } finally {
      if (previous === undefined) delete process.env.VERCEL_ENV;
      else process.env.VERCEL_ENV = previous;
    }
  });
});
