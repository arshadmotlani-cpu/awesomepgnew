import Link from 'next/link';
import { Suspense } from 'react';
import { AdminLoginShell } from '@/src/components/brand/apg-os/AdminLoginShell';
import { AdminLoginForm } from '@/src/components/auth/AdminLoginForm';
import { StagingDemoAccessPanel } from '@/src/components/auth/StagingDemoAccessPanel';
import { getAdminRecoveryConfig } from '@/src/lib/auth/adminPasswordReset';
import { safeAdminNext } from '@/src/lib/auth/safeNext';
import {
  demoRolesForSurface,
  pgStagingDemoAccessEnabledForRequest,
} from '@/src/lib/auth/pgStagingDemoAccess';

export const metadata = {
  title: 'Sign in',
};

export const dynamic = 'force-dynamic';

type SearchParams = { reset?: string; manual?: string; next?: string };

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const recovery = getAdminRecoveryConfig();
  const sp = await searchParams;
  const stagingDemoEnabled = await pgStagingDemoAccessEnabledForRequest();
  const demoRoles = demoRolesForSurface('admin').map((role) => ({
    id: role.id,
    label: role.label,
  }));
  const manualStaffLogin = sp.manual === '1';
  const next = safeAdminNext(sp.next);
  const manualHref = `/admin/login?manual=1${next !== '/admin' ? `&next=${encodeURIComponent(next)}` : ''}`;

  return (
    <AdminLoginShell>
      <Suspense fallback={<p className="text-sm text-zinc-500">Loading…</p>}>
        <div className="mx-auto w-full max-w-md">
          {stagingDemoEnabled && !manualStaffLogin ? (
            <>
              <StagingDemoAccessPanel
                surface="admin"
                roles={demoRoles}
                theme="light"
                primary
              />
              <p className="mt-4 text-center text-sm text-slate-600">
                <Link href={manualHref} className="font-medium text-[var(--apg-os-primary,#2563EB)] hover:underline">
                  Sign in with staff email and password
                </Link>
              </p>
            </>
          ) : (
            <AdminLoginForm
              recoveryConfigured={recovery.configured}
              maskedRecoveryEmail={recovery.maskedRecoveryEmail}
              passwordResetSuccess={sp.reset === '1'}
            />
          )}
          {stagingDemoEnabled && manualStaffLogin ? (
            <p className="mt-4 text-center text-sm text-slate-600">
              <Link
                href={`/admin/login${next !== '/admin' ? `?next=${encodeURIComponent(next)}` : ''}`}
                className="font-medium text-[var(--apg-os-primary,#2563EB)] hover:underline"
              >
                Back to staging demo roles
              </Link>
            </p>
          ) : null}
        </div>
      </Suspense>
    </AdminLoginShell>
  );
}
