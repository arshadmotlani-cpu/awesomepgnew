import { NextResponse } from 'next/server';
import { createAdminSession, createCustomerSession } from '@/src/lib/auth/session';
import { safeAdminNext, safeNext } from '@/src/lib/auth/safeNext';
import {
  assertPgStagingDemoDatabaseReady,
  findPgStagingDemoAdmin,
  findPgStagingDemoCustomer,
  isPgStagingDemoAccessEnabled,
  resolvePgStagingDemoRole,
  type PgStagingDemoRoleId,
} from '@/src/lib/auth/pgStagingDemoAccess';

function requestHostname(request: Request): string | null {
  return (
    request.headers.get('x-forwarded-host')?.split(',')[0]?.trim() ??
    request.headers.get('host')?.split(':')[0]?.trim() ??
    null
  );
}

export async function POST(request: Request) {
  const hostname = requestHostname(request);
  if (!isPgStagingDemoAccessEnabled(hostname)) {
    return NextResponse.json({ ok: false, message: 'Not available.' }, { status: 404 });
  }

  try {
    assertPgStagingDemoDatabaseReady();
  } catch {
    return NextResponse.json({ ok: false, message: 'Staging database check failed.' }, { status: 503 });
  }

  let body: { role?: PgStagingDemoRoleId; next?: string };
  try {
    body = (await request.json()) as { role?: PgStagingDemoRoleId; next?: string };
  } catch {
    return NextResponse.json({ ok: false, message: 'Invalid JSON body.' }, { status: 400 });
  }

  const role = resolvePgStagingDemoRole(body.role as PgStagingDemoRoleId);
  if (!role) {
    return NextResponse.json({ ok: false, message: 'Unknown demo role.' }, { status: 400 });
  }

  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? null;
  const userAgent = request.headers.get('user-agent');

  if (role.surface === 'admin') {
    const admin = await findPgStagingDemoAdmin(role);
    if (!admin) {
      return NextResponse.json(
        { ok: false, message: 'Staging demo admin is not seeded yet.' },
        { status: 404 },
      );
    }
    await createAdminSession({ adminId: admin.id, rememberMe: true, ip, userAgent });
  } else {
    const customer = await findPgStagingDemoCustomer(role);
    if (!customer) {
      return NextResponse.json(
        { ok: false, message: 'Staging demo resident is not seeded yet.' },
        { status: 404 },
      );
    }
    await createCustomerSession({
      customerId: customer.id,
      rememberMe: true,
      ip,
      userAgent,
    });
  }

  const redirectTo =
    role.surface === 'admin' ? safeAdminNext(body.next) : safeNext(body.next);

  return NextResponse.json({
    ok: true,
    role: role.id,
    surface: role.surface,
    redirectTo,
  });
}