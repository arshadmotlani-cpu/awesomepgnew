'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import type { PgProductNavItem } from '@/src/lib/pg-product-admin/pgProductNav';
import '@/src/styles/pg-product-admin.css';

type Props = {
  adminName: string;
  navItems: PgProductNavItem[];
  children: ReactNode;
};

function navActive(pathname: string, href: string): boolean {
  if (href === '/admin/overview') {
    return pathname === '/admin/overview' || pathname === '/admin' || pathname === '/admin/';
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

function NavLink({
  item,
  pathname,
  onNavigate,
}: {
  item: PgProductNavItem;
  pathname: string;
  onNavigate?: () => void;
}) {
  const active = navActive(pathname, item.href);
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      className={`block rounded-lg px-3 py-2 text-sm font-medium ${
        active
          ? 'bg-[var(--pga-accent-soft)] text-[var(--pga-accent)]'
          : 'text-[var(--pga-muted)] hover:bg-slate-50 hover:text-[var(--pga-text)]'
      }`}
    >
      {item.label}
    </Link>
  );
}

export function PgProductAdminShell({ adminName, navItems, children }: Props) {
  const pathname = usePathname() ?? '/admin';
  const [mobileOpen, setMobileOpen] = useState(false);

  const primary = navItems.filter((i) => i.section === 'primary' || !i.section);
  const finance = navItems.filter((i) => i.section === 'finance');
  const settings = navItems.filter((i) => i.section === 'settings');

  const sidebar = (
    <nav className="flex flex-col gap-6 p-4" aria-label="Business modules">
      <div>
        <p className="px-3 text-xs font-semibold uppercase tracking-wide text-[var(--pga-muted)]">Operations</p>
        <ul className="mt-2 space-y-0.5">
          {primary.map((item) => (
            <li key={item.key}>
              <NavLink item={item} pathname={pathname} onNavigate={() => setMobileOpen(false)} />
            </li>
          ))}
        </ul>
      </div>
      {finance.length > 0 ? (
        <div>
          <p className="px-3 text-xs font-semibold uppercase tracking-wide text-[var(--pga-muted)]">Finance</p>
          <ul className="mt-2 space-y-0.5">
            {finance.map((item) => (
              <li key={item.key}>
                <NavLink item={item} pathname={pathname} onNavigate={() => setMobileOpen(false)} />
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {settings.length > 0 ? (
        <div>
          <p className="px-3 text-xs font-semibold uppercase tracking-wide text-[var(--pga-muted)]">Configuration</p>
          <ul className="mt-2 space-y-0.5">
            {settings.map((item) => (
              <li key={item.key}>
                <NavLink item={item} pathname={pathname} onNavigate={() => setMobileOpen(false)} />
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <div className="mt-auto border-t border-[var(--pga-border)] pt-4">
        <Link
          href="/admin/account"
          className="block rounded-lg px-3 py-2 text-sm font-medium text-[var(--pga-muted)] hover:bg-slate-50"
          onClick={() => setMobileOpen(false)}
        >
          Account
        </Link>
      </div>
    </nav>
  );

  return (
    <div className="pg-product-admin-shell flex min-h-[100dvh] flex-col lg:flex-row">
      <header className="flex items-center justify-between gap-3 border-b border-[var(--pga-border)] bg-[var(--pga-surface)] px-4 py-3 lg:hidden">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-[var(--pga-muted)]">PG software</p>
          <p className="text-sm font-semibold truncate max-w-[12rem]">{adminName}</p>
        </div>
        <button
          type="button"
          className="rounded-lg border border-[var(--pga-border)] px-3 py-2 text-sm font-medium"
          onClick={() => setMobileOpen((o) => !o)}
          aria-expanded={mobileOpen}
        >
          Menu
        </button>
      </header>

      {mobileOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-black/30"
            aria-label="Close menu"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="pg-product-admin-sidebar absolute left-0 top-0 h-full w-[min(100%,18rem)] overflow-y-auto shadow-xl">
            {sidebar}
          </aside>
        </div>
      ) : null}

      <aside className="pg-product-admin-sidebar hidden w-60 shrink-0 lg:block">
        <div className="border-b border-[var(--pga-border)] px-4 py-4">
          <p className="text-xs font-medium uppercase tracking-wide text-[var(--pga-muted)]">Awesome PG</p>
          <p className="mt-1 text-sm font-semibold truncate" title={adminName}>
            {adminName}
          </p>
        </div>
        {sidebar}
      </aside>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="hidden border-b border-[var(--pga-border)] bg-[var(--pga-surface)] px-6 py-4 lg:block">
          <p className="text-sm text-[var(--pga-muted)]">Business management</p>
        </header>
        <main className="pg-product-admin-main px-4 py-6 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}