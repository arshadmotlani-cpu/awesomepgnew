'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const ITEMS = [
  { href: '/account/home', label: 'Home' },
  { href: '/explore', label: 'Explore' },
  { href: '/account/bills', label: 'Bills' },
  { href: '/account/wallet', label: 'Wallet' },
  { href: '/account/profile', label: 'Profile' },
] as const;

export function ResidentBottomNav() {
  const pathname = usePathname();
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-apg-charcoal/95 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur-xl md:hidden"
      aria-label="Resident"
    >
      <ul className="mx-auto flex max-w-lg items-stretch justify-between gap-1">
        {ITEMS.map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <li key={item.href} className="flex-1">
              <Link
                href={item.href}
                className={`flex min-h-[44px] items-center justify-center rounded-xl px-1 text-xs font-semibold ${
                  active ? 'bg-apg-orange text-white' : 'text-apg-silver hover:bg-white/5 hover:text-white'
                }`}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
