import { NextResponse } from 'next/server';
import { proofUrlToImageResponse } from '@/src/lib/payments/proofResponse';
import { getAdminSession } from '@/src/lib/auth/session';
import { getRoomTransferReadingImage } from '@/src/services/roomTransferMeterVerification';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ ok: false, message: 'Admin sign-in required.' }, { status: 401 });
  }

  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response('Not found', { status: 404 });
  const row = await getRoomTransferReadingImage(session, id);
  if (!row?.photoUrl?.trim()) return new Response('Not found', { status: 404 });

  return proofUrlToImageResponse(row.photoUrl);
}
