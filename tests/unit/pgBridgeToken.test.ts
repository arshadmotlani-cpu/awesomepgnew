import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { describe, it } from 'node:test';
import { verifyPgBridgeToken } from '@/src/lib/fytech/pgBridgeToken';

function mintTestToken(secret: string): string {
  const body = Buffer.from(
    JSON.stringify({
      organizationId: '550e8400-e29b-41d4-a716-446655440000',
      platformUserId: '660e8400-e29b-41d4-a716-446655440001',
      email: 'owner@example.com',
      name: 'Owner',
      exp: Date.now() + 60_000,
    }),
    'utf8',
  ).toString('base64url');
  const sig = createHmac('sha256', secret).update(body).digest('base64url');
  return `${body}.${sig}`;
}

describe('pg bridge token', () => {
  it('verifies a valid token', () => {
    const secret = 'test-bridge-secret';
    const token = mintTestToken(secret);
    const payload = verifyPgBridgeToken(token, secret);
    assert.ok(payload);
    assert.equal(payload!.email, 'owner@example.com');
  });

  it('rejects tampered tokens', () => {
    const secret = 'test-bridge-secret';
    const token = mintTestToken(secret);
    assert.equal(verifyPgBridgeToken(`${token}x`, secret), null);
    assert.equal(verifyPgBridgeToken(token, 'wrong'), null);
  });
});