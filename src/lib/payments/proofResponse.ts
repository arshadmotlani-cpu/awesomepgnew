import { getPrivate, isPrivateBlobUrl } from '@/src/lib/storage/blob';

/** Build admin URL that streams payment proof images (Blob, data URLs, or legacy HTTPS). */
export function adminPaymentProofViewUrl(
  kind: 'playstation' | 'rent' | 'electricity' | 'extension' | 'qr' | 'deposit_link',
  id: string,
): string {
  return `/api/admin/payment-proof/${kind}/${id}`;
}

export function customerPaymentProofViewUrl(
  kind: 'playstation' | 'booking' | 'rent' | 'electricity' | 'extension' | 'deposit_link',
  id: string,
): string {
  const segment = kind === 'deposit_link' ? 'deposit-link' : kind;
  return `/api/payment-proof/${segment}/${id}`;
}

/**
 * Proofs are uploaded by residents and opened by admins on our own origin, so only
 * types that cannot run script are served. The stored type is never trusted.
 */
const VIEWABLE_PROOF_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/heic',
  'image/heif',
  'image/avif',
]);
/** Safe to hand over as a file, never to render in the page. */
const DOWNLOAD_ONLY_PROOF_TYPES = new Set(['application/pdf', 'application/octet-stream']);

function proofHeaders(rawType: string): Record<string, string> | null {
  const type = rawType.split(';')[0]!.trim().toLowerCase();
  const viewable = VIEWABLE_PROOF_TYPES.has(type);
  if (!viewable && !DOWNLOAD_ONLY_PROOF_TYPES.has(type)) return null;
  return {
    'Content-Type': type,
    'Cache-Control': 'private, max-age=3600',
    'Content-Disposition': viewable
      ? 'inline; filename="payment-proof.jpg"'
      : 'attachment; filename="payment-proof"',
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': 'sandbox',
  };
}

const unsupportedProof = () => new Response('Unsupported proof file type', { status: 415 });

/** Parse data URIs, stream private Blob URLs, or redirect public HTTPS URLs. */
export async function proofUrlToImageResponse(url: string): Promise<Response> {
  const trimmed = url.trim();
  if (!trimmed) {
    return new Response('Empty proof URL', { status: 404 });
  }

  if (trimmed.startsWith('data:')) {
    const comma = trimmed.indexOf(',');
    if (comma === -1) {
      return new Response('Malformed data URL', { status: 400 });
    }
    const header = trimmed.slice(0, comma);
    const payload = trimmed.slice(comma + 1);
    const mimeMatch = /^data:([^;,]+)/.exec(header);
    const contentType = mimeMatch?.[1] ?? 'image/jpeg';
    const isBase64 = header.includes(';base64');
    const bytes = isBase64
      ? Buffer.from(payload, 'base64')
      : Buffer.from(decodeURIComponent(payload), 'utf8');

    if (bytes.length === 0) {
      return new Response('Empty image data', { status: 404 });
    }

    const headers = proofHeaders(contentType);
    if (!headers) return unsupportedProof();
    return new Response(bytes, { status: 200, headers });
  }

  if (isPrivateBlobUrl(trimmed)) {
    try {
      const { stream, contentType } = await getPrivate(trimmed);
      const headers = proofHeaders(contentType);
      if (!headers) return unsupportedProof();
      return new Response(stream, { status: 200, headers });
    } catch {
      return new Response('Payment proof not found', { status: 404 });
    }
  }

  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return Response.redirect(trimmed, 302);
  }

  return new Response('Unsupported proof URL', { status: 400 });
}

export function isDataProofUrl(url: string): boolean {
  return url.trim().startsWith('data:');
}
