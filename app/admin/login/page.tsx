import { Suspense } from 'react';
import { AdminLoginShell } from '@/src/components/brand/apg-os/AdminLoginShell';
import { AdminLoginForm } from '@/src/components/auth/AdminLoginForm';
import { StagingDemoAccessPanel } from '@/src/components/auth/StagingDemoAccessPanel';
import { getAdminRecoveryConfig } from '@/src/lib/auth/adminPasswordReset';
import {
  demoRolesForSurface,
  pgStagingDemoAccessEnabledForRequest,
} from '@/src/lib/auth/pgStagingDemoAccess';

export const metadata = {
  title: 'Sign in',
};

type SearchParams = { reset?: string };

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

  return (
    <AdminLoginShell>
      <Suspense fallback={<p className="text-sm text-zinc-500">Loading…</p>}>
        <AdminLoginForm
          recoveryConfigured={recovery.configured}
          maskedRecoveryEmail={recovery.maskedRecoveryEmail}
          passwordResetSuccess={sp.reset === '1'}
        />
        {stagingDemoEnabled ? (
          <StagingDemoAccessPanel surface="admin" roles={demoRoles} theme="light" />
        ) : null}
      </Suspense>
    </AdminLoginShell>
  );
}
