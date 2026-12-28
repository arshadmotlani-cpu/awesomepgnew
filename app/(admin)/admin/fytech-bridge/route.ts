import { redirect } from 'next/navigation';
import type { NextRequest } from 'next/server';
import { consumeFytechPgBridgeToken } from '@/src/services/fytechPlatformBridge';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get('token')?.trim();
  if (!token) {
    redirect('/admin/login?error=fytech_bridge_missing');
  }
  const result = await consumeFytechPgBridgeToken(token);
  if (!result) {
    redirect('/admin/login?error=fytech_bridge_invalid');
  }
  redirect('/admin/overview');
}