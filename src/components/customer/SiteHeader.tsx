import Link from 'next/link';
import { getCustomerSession } from '@/src/lib/auth/session';
import { LogoutButton } from '@/src/components/auth/LogoutButton';
import { AwesomePgLogo } from '@/src/components/brand/AwesomePgLogo';
import { customerHasResidentPortalAccess } from '@/src/lib/residents/residentPortalAccess';
import { getPublishedWebsiteSnapshot } from '@/src/services/websiteStudio';

export async function SiteHeader({ theme = 'dark' }: { theme?: 'dark' | 'light' }) {
  const [session, snapshot] = await Promise.all([getCustomerSession(), getPublishedWebsiteSnapshot()]);
  const resident = session ? await customerHasResidentPortalAccess(session.customerId) : false;
  const light = theme === 'light';
  const items = snapshot.nav
    .filter((item) => item.enabled && item.audience === (resident ? 'resident' : 'visitor'))
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const linkClass = light
    ? 'rounded-lg px-3 py-2 transition-colors hover:bg-slate-100 hover:text-slate-900'
    : 'rounded-lg px-3 py-2 transition-colors hover:bg-white/5 hover:text-white';

  return (
    <header
      className={
        light
          ? 'sticky top-0 z-30 border-b border-slate-200/90 bg-white/90 backdrop-blur-xl shadow-sm shadow-slate-200/40'
          : 'sticky top-0 z-30 border-b border-white/5 bg-apg-charcoal/85 backdrop-blur-xl'
      }
    >
      <div className="mx-auto flex min-h-16 w-full max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-2 sm:gap-4 sm:px-6">
        <Link
          href={resident ? '/account/home' : '/'}
          className={
            light
              ? 'flex items-center gap-2.5 text-sm font-semibold tracking-tight text-slate-900'
              : 'flex items-center gap-2.5 text-sm font-semibold tracking-tight text-white'
          }
        >
          <AwesomePgLogo size={32} priority className="shadow-md shadow-orange-500/25" />
          <span className="hidden sm:inline">Awesome PG</span>
        </Link>
        <nav
          className={
            light
              ? 'flex flex-wrap items-center justify-end gap-0.5 text-sm font-medium text-slate-600'
              : 'flex flex-wrap items-center justify-end gap-0.5 text-sm font-medium text-apg-silver'
          }
        >
          {items.map((item) => (
            <Link
              key={item.id}
              href={item.href}
              className={`${linkClass} ${resident ? 'hidden md:inline' : ''}`}
            >
              {item.label}
            </Link>
          ))}
          {session ? (
            <>
              {!resident ? (
                <Link href="/account/bookings" className={`${linkClass} hidden sm:inline`}>
                  Bookings
                </Link>
              ) : null}
              <LogoutButton scope="customer" label="Sign out" tone={light ? 'light' : 'dark'} />
            </>
          ) : (
            <Link
              href="/login?next=/pgs"
              className="rounded-lg bg-apg-orange px-4 py-2 text-white shadow-md shadow-orange-500/25 hover:brightness-110"
            >
              Login
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
