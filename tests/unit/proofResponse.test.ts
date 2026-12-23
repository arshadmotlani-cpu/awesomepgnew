import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  adminPaymentProofViewUrl,
  customerPaymentProofViewUrl,
  isDataProofUrl,
  proofUrlToImageResponse,
} from '../../src/lib/payments/proofResponse';

describe('proofResponse', () => {
  it('builds admin view URLs by kind and id', () => {
    assert.equal(
      adminPaymentProofViewUrl('playstation', 'abc-123'),
      '/api/admin/payment-proof/playstation/abc-123',
    );
  });

  it('detects data URLs', () => {
    assert.equal(isDataProofUrl('data:image/jpeg;base64,abc'), true);
    assert.equal(isDataProofUrl('https://cdn.example.com/proof.jpg'), false);
  });

  it('streams base64 data URLs as image responses', async () => {
    const payload = Buffer.from('fake-jpeg').toString('base64');
    const url = `data:image/jpeg;base64,${payload}`;
    const res = await proofUrlToImageResponse(url);

    assert.equal(res.status, 200);
    assert.equal(res.headers.get('Content-Type'), 'image/jpeg');
    const body = Buffer.from(await res.arrayBuffer());
    assert.equal(body.toString(), 'fake-jpeg');
  });

  it('refuses data URLs that could run script on the admin origin', async () => {
    for (const url of [
      'data:text/html,<script>alert(1)</script>',
      'data:image/svg+xml,<svg onload="alert(1)"/>',
      'data:application/xhtml+xml;base64,PHg+',
      'data:TEXT/HTML;base64,PHNjcmlwdD4=',
    ]) {
      const res = await proofUrlToImageResponse(url);
      assert.equal(res.status, 415, url);
    }
  });

  it('serves proofs so they can never be sniffed or scripted', async () => {
    const res = await proofUrlToImageResponse('data:image/png;base64,aGk=');
    assert.equal(res.headers.get('X-Content-Type-Options'), 'nosniff');
    assert.equal(res.headers.get('Content-Security-Policy'), 'sandbox');

    const pdf = await proofUrlToImageResponse('data:application/pdf;base64,aGk=');
    assert.match(pdf.headers.get('Content-Disposition') ?? '', /^attachment/);
  });

  it('builds customer view URLs including deposit links', () => {
    assert.equal(
      customerPaymentProofViewUrl('deposit_link', 'link-1'),
      '/api/payment-proof/deposit-link/link-1',
    );
  });

  it('redirects https URLs', async () => {
    const res = await proofUrlToImageResponse('https://cdn.example.com/proof.jpg');
    assert.equal(res.status, 302);
    assert.equal(res.headers.get('Location'), 'https://cdn.example.com/proof.jpg');
  });
});
