'use client';

import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { redirectAfterAuth, safeAdminNext, safeNext } from '@/src/lib/auth/safeNext';
import type { PgStagingDemoRoleId, PgStagingDemoSurface } from '@/src/lib/auth/pgStagingDemoAccess';

type RoleOption = {
  id: PgStagingDemoRoleId;
  label: string;
};

type StagingDemoAccessPanelProps = {
  surface: PgStagingDemoSurface;
  roles: RoleOption[];
  theme?: 'light' | 'dark';
  /** Staging admin login: role picker is the main card, not below the password form. */
  primary?: boolean;
};

export function StagingDemoAccessPanel({
  surface,
  roles,
  theme = 'light',
  primary = false,
}: StagingDemoAccessPanelProps) {
  const searchParams = useSearchParams();
  const next =
    surface === 'admin'
      ? safeAdminNext(searchParams.get('next'))
      : safeNext(searchParams.get('next'));

  const [pendingRole, setPendingRole] = useState<PgStagingDemoRoleId | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isDark = theme === 'dark';

  async function onRole(roleId: PgStagingDemoRoleId) {
    setPendingRole(roleId);
    setError(null);
    try {
      const res = await fetch('/api/auth/staging/demo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ role: roleId, next }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        message?: string;
        redirectTo?: string;
      };
      if (!res.ok || !data.ok) {
        setError(data.message ?? 'Demo sign-in failed.');
        return;
      }
      redirectAfterAuth(data.redirectTo ?? next);
    } finally {
      setPendingRole(null);
    }
  }

  const sectionClass = primary
    ? isDark
      ? 'rounded-2xl border border-white/10 bg-white/5 p-6 sm:p-8'
      : 'rounded-2xl border border-slate-200/80 bg-white p-6 shadow-[0_24px_80px_rgba(15,23,42,0.08)] sm:p-8'
    : isDark
      ? 'mt-6 rounded-xl border border-white/10 bg-white/5 p-4'
      : 'mt-6 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4';

  return (
    <section className={sectionClass} aria-label="Staging demo access">
      <h2
        className={`font-semibold tracking-tight ${primary ? 'text-xl' : 'text-sm'} ${isDark ? 'text-white' : 'text-slate-900'}`}
      >
        {primary ? 'Choose a staging role' : 'Staging demo access'}
      </h2>
      <p className={`mt-1 leading-relaxed ${primary ? 'text-sm' : 'text-xs'} ${isDark ? 'text-apg-silver' : 'text-slate-600'}`}>
        {primary
          ? 'Select a demo account to open the Admin Panel. No email or password on staging.'
          : 'One-click sign-in for seeded staging accounts. Available only on'}{' '}
        {!primary ? (
          <>
            <span className="font-medium">staging.awesomepg.in</span> — not production.
          </>
        ) : null}
      </p>
      <ul className="mt-3 flex flex-col gap-2">
        {roles.map((role) => (
          <li key={role.id}>
            <button
              type="button"
              disabled={pendingRole !== null}
              onClick={() => onRole(role.id)}
              className={
                isDark
                  ? 'min-h-10 w-full rounded-lg border border-white/15 bg-apg-charcoal/80 px-3 py-2 text-left text-sm font-medium text-white hover:border-apg-orange/60 hover:bg-white/10 disabled:opacity-60'
                  : 'min-h-10 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-left text-sm font-medium text-slate-900 hover:border-[var(--apg-os-primary,#2563EB)] hover:bg-slate-50 disabled:opacity-60'
              }
            >
              {pendingRole === role.id ? 'Signing in…' : role.label}
            </button>
          </li>
        ))}
      </ul>
      {error ? (
        <p
          className={
            isDark
              ? 'mt-3 rounded-md bg-rose-950/50 px-3 py-2 text-sm text-rose-200'
              : 'mt-3 rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700'
          }
        >
          {error}
        </p>
      ) : null}
    </section>
  );
}