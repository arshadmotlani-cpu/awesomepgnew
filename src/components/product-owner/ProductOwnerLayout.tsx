'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import '@/src/styles/product-owner.css';

type Props = {
  adminName: string;
  children: ReactNode;
};

const NAV = [
  { href: '/admin', label: 'Home', exact: true },
  { href: '/admin/website', label: 'Site' },
  { href: '/admin/setup', label: 'Setup' },
  { href: '/admin/account', label: 'Account' },
] as const;

function navActive(pathname: string, href: string, exact?: boolean): boolean {
  if (exact) return pathname === href || pathname === `${href}/`;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function ProductOwnerLayout({ adminName, children }: Props) {
  const pathname = usePathname() ?? '/admin';

  return (
    <div className="product-owner-shell flex min-h-[100dvh] flex-col">
      <header className="sticky top-0 z-10 border-b border-[var(--po-border)] bg-[var(--po-surface)] px-4 py-3">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-[var(--po-muted)]">Owner</p>
            <h1 className="text-lg font-semibold">Your workspace</h1>
          </div>
          <p className="truncate text-sm text-[var(--po-muted)]">{adminName}</p>
        </div>
      </header>

      <div className="product-owner-main flex-1">{children}</div>

      <nav
        className="fixed bottom-0 left-0 right-0 z-20 border-t border-[var(--po-border)] bg-[var(--po-surface)] pb-[env(safe-area-inset-bottom)] md:static md:border-t-0 md:bg-transparent"
        aria-label="Owner navigation"
      >
        <ul className="mx-auto flex max-w-3xl justify-around md:justify-start md:gap-2 md:px-4 md:py-3">
          {NAV.map((item) => {
            const active = navActive(pathname, item.href, 'exact' in item ? item.exact : false);
            return (
              <li key={item.href} className="flex-1 md:flex-none">
                <Link
                  href={item.href}
                  className={`flex flex-col items-center gap-0.5 px-2 py-3 text-xs font-medium md:flex-row md:rounded-lg md:px-4 md:py-2 md:text-sm ${
                    active
                      ? 'text-[var(--po-accent)]'
                      : 'text-[var(--po-muted)] hover:text-[var(--po-text)]'
                  }`}
                >
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}