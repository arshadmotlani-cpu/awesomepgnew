'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import '@/src/styles/product-customer.css';

const TABS = [
  { href: '/', label: 'Home', exact: true },
  { href: '/explore', label: 'Explore', disabled: true },
  { href: '/contact', label: 'Contact', disabled: true },
  { href: '/admin/login', label: 'Owner' },
] as const;

export function ProductCustomerShell({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? '/';

  return (
    <div className="product-customer-shell flex min-h-[100dvh] flex-col">
      <header className="sticky top-0 z-10 border-b border-[var(--pc-border)] bg-[var(--pc-surface)]/95 backdrop-blur">
        <div className="mx-auto flex max-w-lg items-center justify-between px-4 py-3 md:max-w-3xl">
          <Link href="/" className="text-base font-semibold tracking-tight">
            Your PG
          </Link>
          <nav className="hidden gap-4 text-sm font-medium sm:flex">
            <Link href="/" className="text-[var(--pc-muted)] hover:text-[var(--pc-text)]">
              Home
            </Link>
            <Link href="/admin/login" className="text-[var(--pc-accent)]">
              Owner sign-in
            </Link>
          </nav>
        </div>
      </header>

      <main className="product-customer-main mx-auto w-full max-w-lg md:max-w-3xl">{children}</main>

      <footer className="hidden border-t border-[var(--pc-border)] bg-[var(--pc-surface)] px-4 py-6 text-center text-xs text-[var(--pc-muted)] sm:block">
        Empty product preview on staging — properties are not listed until you add them.
      </footer>

      <nav
        className="fixed bottom-0 left-0 right-0 z-20 border-t border-[var(--pc-border)] bg-[var(--pc-surface)] pb-[env(safe-area-inset-bottom)] sm:hidden"
        aria-label="Primary"
      >
        <ul className="flex justify-around">
          {TABS.map((tab) => {
            const active =
              'exact' in tab && tab.exact
                ? pathname === tab.href
                : pathname === tab.href || pathname.startsWith(`${tab.href}/`);
            if ('disabled' in tab && tab.disabled) {
              return (
                <li key={tab.label} className="flex-1">
                  <span className="flex flex-col items-center px-2 py-3 text-xs text-[var(--pc-muted)] opacity-50">
                    {tab.label}
                  </span>
                </li>
              );
            }
            return (
              <li key={tab.href} className="flex-1">
                <Link
                  href={tab.href}
                  className={`flex flex-col items-center px-2 py-3 text-xs font-medium ${
                    active ? 'text-[var(--pc-accent)]' : 'text-[var(--pc-muted)]'
                  }`}
                >
                  {tab.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}