import { createHmac, timingSafeEqual } from 'node:crypto';

export type PgBridgeTokenPayload = {
  organizationId: string;
  platformUserId: string;
  email: string;
  name: string;
  exp: number;
};

function base64UrlEncode(input: string): string {
  return Buffer.from(input, 'utf8').toString('base64url');
}

function base64UrlDecode(input: string): string {
  return Buffer.from(input, 'base64url').toString('utf8');
}

function signBody(body: string, secret: string): string {
  return createHmac('sha256', secret).update(body).digest('base64url');
}

export function verifyPgBridgeToken(token: string, secret: string): PgBridgeTokenPayload | null {
  if (!secret.trim()) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts as [string, string];
  const expected = signBody(body, secret);
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  } catch {
    return null;
  }
  try {
    const parsed = JSON.parse(base64UrlDecode(body)) as PgBridgeTokenPayload;
    if (!parsed.organizationId || !parsed.platformUserId || !parsed.email || !parsed.exp) return null;
    if (Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function pgBridgeSecretFromEnv(env: Record<string, string | undefined> = process.env): string {
  return env.FYTECH_PG_BRIDGE_SECRET?.trim() ?? env.AUTH_SECRET?.trim() ?? '';
}