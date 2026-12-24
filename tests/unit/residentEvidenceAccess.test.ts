import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  EVIDENCE_FILES,
  readEvidenceBytes,
  resolveEvidenceFile,
} from '@/src/lib/evidence/residentEvidence';

describe('resident evidence paths', () => {
  it('allowlists every preserved file and rejects traversal', () => {
    const previous = process.env.VERCEL_ENV;
    process.env.VERCEL_ENV = 'production';
    try {
      assert.equal(EVIDENCE_FILES.length, 45);
      for (const file of EVIDENCE_FILES) {
        const resolved = resolveEvidenceFile(file.relativePath.split('/'));
        assert.equal(resolved?.relativePath, file.relativePath);
        assert.ok(readEvidenceBytes(file));
      }
      assert.equal(resolveEvidenceFile(['..', 'public', 'assets', 'cockroach-happy.png']), null);
      assert.equal(resolveEvidenceFile(['prod-verify-harish-2026-06-23', '..', 'secret.png']), null);
      assert.equal(resolveEvidenceFile(['not-a-real-file.png']), null);
      assert.equal(resolveEvidenceFile(['checkout-investigation/investigation.json']), null);
    } finally {
      if (previous === undefined) delete process.env.VERCEL_ENV;
      else process.env.VERCEL_ENV = previous;
    }
  });
});
