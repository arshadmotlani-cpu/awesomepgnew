import type { AdminRole } from '@/src/lib/auth/roles';

export type PgProductNavItem = {
  key: string;
  label: string;
  href: string;
  section?: 'primary' | 'finance' | 'settings';
  superAdminOnly?: boolean;
};

export const PG_PRODUCT_NAV: PgProductNavItem[] = [
  { key: 'overview', label: 'Overview', href: '/admin/overview', section: 'primary' },
  { key: 'pgs', label: 'PG management', href: '/admin/pgs', section: 'primary' },
  { key: 'residents', label: 'Residents', href: '/admin/residents', section: 'primary' },
  { key: 'bookings', label: 'Bookings', href: '/admin/bookings', section: 'primary' },
  { key: 'billing', label: 'Billing', href: '/admin/billing', section: 'primary' },
  { key: 'revenue', label: 'Finance', href: '/admin/revenue', section: 'finance' },
  { key: 'collections', label: 'Collections', href: '/admin/collections', section: 'finance' },
  { key: 'deposits', label: 'Deposits', href: '/admin/deposits', section: 'finance' },
  { key: 'refunds', label: 'Refunds', href: '/admin/refunds', section: 'finance' },
  { key: 'policies', label: 'Rules & policies', href: '/admin/settings/policies', section: 'settings' },
  { key: 'pricing', label: 'Pricing', href: '/admin/pricing', section: 'settings' },
  { key: 'panel', label: 'Staff & permissions', href: '/admin/panel', section: 'settings', superAdminOnly: true },
  { key: 'website', label: 'Website', href: '/admin/website', section: 'settings', superAdminOnly: true },
  { key: 'settings', label: 'Settings', href: '/admin/settings', section: 'settings' },
];

export function pgProductNavForRole(role: AdminRole): PgProductNavItem[] {
  return PG_PRODUCT_NAV.filter((item) => !item.superAdminOnly || role === 'super_admin');
}