import { headers } from 'next/headers';
import { isAwesomePgStagingHost } from '@/src/lib/url';

/** Local dev: set APG_NEW_PRODUCT_STAGING=1 in gitignored env to mirror staging product on localhost. */
export function isNewProductStagingHost(hostname: string | null | undefined): boolean {
  const host = hostname?.trim().toLowerCase().split(':')[0] ?? '';
  if (host && isAwesomePgStagingHost(host)) return true;
  if (
    (host === 'localhost' || host === '127.0.0.1') &&
    process.env.APG_NEW_PRODUCT_STAGING === '1'
  ) {
    return true;
  }
  return false;
}

export function requestHostnameFromHeaders(headerList: Headers): string | null {
  const raw =
    headerList.get('x-forwarded-host')?.split(',')[0]?.trim() ??
    headerList.get('host')?.split(':')[0]?.trim();
  return raw ?? null;
}

export function isNewProductStagingFromHeaders(headerList: Headers): boolean {
  if (headerList.get('x-apg-new-product') === '1') {
    return true;
  }
  return isNewProductStagingHost(requestHostnameFromHeaders(headerList));
}

export async function isNewProductStagingForRequest(): Promise<boolean> {
  const h = await headers();
  return isNewProductStagingFromHeaders(h);
}

const ADMIN_AUTH_EXEMPT = new Set([
  '/admin/login',
  '/admin/forgot-password',
  '/admin/reset-password',
]);

const ADMIN_ALLOWLIST_PREFIXES = [
  '/admin/website',
  '/admin/setup',
  '/admin/account',
];

export function isAdminRouteAllowedInNewProduct(pathname: string): boolean {
  if (pathname === '/admin' || pathname === '/admin/') return true;
  if (ADMIN_AUTH_EXEMPT.has(pathname)) return true;
  return ADMIN_ALLOWLIST_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

const CUSTOMER_BLOCKED_PREFIXES = [
  '/explore',
  '/pgs',
  '/booking',
  '/account',
  '/resident',
  '/login',
  '/enquiry',
  '/software',
  '/services',
  '/facilities',
  '/about',
  '/contact',
  '/content',
];

export function isCustomerRouteBlockedInNewProduct(pathname: string): boolean {
  if (pathname === '/') return false;
  return CUSTOMER_BLOCKED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}