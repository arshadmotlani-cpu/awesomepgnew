'use client';

import type { CSSProperties, ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { WebsiteBranding } from '@/src/lib/website/types';
import '@/src/styles/product-customer.css';

const NAV = [
  { href: '/', label: 'Home', exact: true },
  { href: '/explore', label: 'Explore' },
  { href: '/facilities', label: 'Facilities' },
  { href: '/services', label: 'Services' },
  { href: '/contact', label: 'Contact' },
] as const;

type Props = {
  children: ReactNode;
  branding: WebsiteBranding;
};

function navActive(pathname: string, href: string, exact?: boolean): boolean {
  if (exact) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function ProductCustomerShell({ children, branding }: Props) {
  const pathname = usePathname() ?? '/';
  const style = {
    '--pc-accent': branding.primaryColor,
    '--pc-accent-soft': `${branding.primaryColor}22`,
    '--pc-bg': branding.surfaceColor,
    '--pc-text': branding.textColor,
    '--pc-surface': '#ffffff',
  } as CSSProperties;

  return (
    <div className="product-customer-shell flex min-h-[100dvh] flex-col" style={style}>
      <header className="sticky top-0 z-10 border-b border-[var(--pc-border)] bg-[var(--pc-surface)]/95 backdrop-blur">
        <div className="mx-auto flex max-w-lg items-center justify-between gap-3 px-4 py-3 md:max-w-4xl">
          <Link href="/" className="text-base font-semibold tracking-tight">
            {branding.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={branding.logoUrl} alt="" className="h-8 w-auto" />
            ) : (
              'Your PG'
            )}
          </Link>
          <nav className="hidden items-center gap-1 text-sm font-medium md:flex">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-lg px-3 py-1.5 ${
                  navActive(pathname, item.href, 'exact' in item ? item.exact : false)
                    ? 'bg-[var(--pc-accent-soft)] text-[var(--pc-accent)]'
                    : 'text-[var(--pc-muted)] hover:text-[var(--pc-text)]'
                }`}
              >
                {item.label}
              </Link>
            ))}
            <Link href="/admin/login" className="ml-2 rounded-lg px-3 py-1.5 text-[var(--pc-accent)]">
              Owner
            </Link>
          </nav>
        </div>
      </header>

      <main className="product-customer-main mx-auto w-full max-w-lg md:max-w-4xl">{children}</main>

      <footer className="hidden border-t border-[var(--pc-border)] bg-[var(--pc-surface)] px-4 py-8 text-center text-xs text-[var(--pc-muted)] md:block">
        <Link href="/about" className="hover:text-[var(--pc-text)]">
          About
        </Link>
        <span className="mx-2">·</span>
        <Link href="/contact" className="hover:text-[var(--pc-text)]">
          Contact
        </Link>
      </footer>

      <nav
        className="fixed bottom-0 left-0 right-0 z-20 border-t border-[var(--pc-border)] bg-[var(--pc-surface)] pb-[env(safe-area-inset-bottom)] md:hidden"
        aria-label="Primary"
      >
        <ul className="flex justify-around">
          {NAV.map((item) => {
            const active = navActive(pathname, item.href, 'exact' in item ? item.exact : false);
            return (
              <li key={item.href} className="min-w-0 flex-1">
                <Link
                  href={item.href}
                  className={`flex flex-col items-center px-1 py-2.5 text-[10px] font-medium leading-tight ${
                    active ? 'text-[var(--pc-accent)]' : 'text-[var(--pc-muted)]'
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