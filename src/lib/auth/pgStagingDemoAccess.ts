import { headers } from 'next/headers';
import { eq } from 'drizzle-orm';
import { db } from '@/src/db/client';
import { adminUsers, customers } from '@/src/db/schema';
import {
  getAppDeployment,
  isAwesomePgProductionHost,
  isAwesomePgStagingHost,
} from '@/src/lib/url';
import { isNewProductStagingHost } from '@/src/lib/product/stagingProductMode';
import {
  assertPgStagingDatabaseIsolated,
  isPgStagingDeployment,
} from '@/src/lib/db/pgStagingSafety';

export type PgStagingDemoRoleId =
  | 'super_admin'
  | 'pg_manager'
  | 'receptionist'
  | 'resident_a'
  | 'resident_b';

export type PgStagingDemoSurface = 'admin' | 'customer';

type DemoRoleSpec = {
  id: PgStagingDemoRoleId;
  label: string;
  surface: PgStagingDemoSurface;
  emailEnv: string;
  defaultEmail: string;
  expectedAdminRole?: 'super_admin' | 'pg_manager' | 'receptionist';
};

export const PG_STAGING_DEMO_ROLES: readonly DemoRoleSpec[] = [
  {
    id: 'super_admin',
    label: 'Owner / Super Admin',
    surface: 'admin',
    emailEnv: 'STAGING_OWNER_EMAIL',
    defaultEmail: 'owner@staging.awesomepg.test',
    expectedAdminRole: 'super_admin',
  },
  {
    id: 'pg_manager',
    label: 'PG Manager',
    surface: 'admin',
    emailEnv: 'STAGING_MANAGER_EMAIL',
    defaultEmail: 'manager.a@staging.awesomepg.test',
    expectedAdminRole: 'pg_manager',
  },
  {
    id: 'receptionist',
    label: 'Receptionist / Staff',
    surface: 'admin',
    emailEnv: 'STAGING_STAFF_EMAIL',
    defaultEmail: 'staff.a@staging.awesomepg.test',
    expectedAdminRole: 'receptionist',
  },
  {
    id: 'resident_a',
    label: 'Resident A',
    surface: 'customer',
    emailEnv: 'STAGING_RESIDENT_EMAIL',
    defaultEmail: 'resident.a@staging.awesomepg.test',
  },
  {
    id: 'resident_b',
    label: 'Resident B',
    surface: 'customer',
    emailEnv: 'STAGING_RESIDENT_B_EMAIL',
    defaultEmail: 'resident.b@staging.awesomepg.test',
  },
] as const;

function readEmailFromEnv(envKey: string, fallback: string): string {
  const value = process.env[envKey]?.trim();
  return (value || fallback).toLowerCase();
}

export function resolvePgStagingDemoRole(id: PgStagingDemoRoleId): DemoRoleSpec | null {
  return PG_STAGING_DEMO_ROLES.find((role) => role.id === id) ?? null;
}

export function resolvePgStagingDemoEmail(role: DemoRoleSpec): string {
  return readEmailFromEnv(role.emailEnv, role.defaultEmail);
}

/** Staging-only: never production PG hosts; dedicated staging hostname is always allowed. */
export function isPgStagingDemoAccessEnabled(hostname?: string | null): boolean {
  const host = hostname?.trim().toLowerCase() ?? '';
  if (host && isAwesomePgProductionHost(host)) return false;

  if (host && isAwesomePgStagingHost(host)) return true;

  if (getAppDeployment() === 'production') return false;

  if (process.env.VERCEL_GIT_COMMIT_REF?.trim() === 'main') return false;

  if (isPgStagingDeployment()) return true;

  if (process.env.NODE_ENV === 'development' && process.env.PG_STAGING_SEED === '1') {
    return true;
  }

  return false;
}

export async function pgStagingDemoAccessEnabledForRequest(): Promise<boolean> {
  const h = await headers();
  const hostname =
    h.get('x-forwarded-host')?.split(',')[0]?.trim() ??
    h.get('host')?.split(':')[0]?.trim() ??
    null;
  return isPgStagingDemoAccessEnabled(hostname);
}

export function demoRolesForSurface(
  surface: PgStagingDemoSurface,
  options?: { hostname?: string | null; newProduct?: boolean },
): DemoRoleSpec[] {
  const hostname = options?.hostname ?? null;
  const newProduct =
    options?.newProduct ?? (hostname ? isNewProductStagingHost(hostname) : false);
  const roles = PG_STAGING_DEMO_ROLES.filter((role) => role.surface === surface);
  if (newProduct) {
    return roles.filter((role) => role.id === 'super_admin');
  }
  return roles;
}

/** Fail closed if the runtime database is not isolated staging. */
export function assertPgStagingDemoDatabaseReady(): void {
  assertPgStagingDatabaseIsolated();
}

export async function findPgStagingDemoAdmin(role: DemoRoleSpec) {
  const email = resolvePgStagingDemoEmail(role);
  const expectedRole = role.expectedAdminRole;
  if (!expectedRole) return null;

  const [admin] = await db
    .select()
    .from(adminUsers)
    .where(eq(adminUsers.email, email))
    .limit(1);

  if (!admin || !admin.isActive || admin.role !== expectedRole) return null;
  return admin;
}

export async function findPgStagingDemoCustomer(role: DemoRoleSpec) {
  const email = resolvePgStagingDemoEmail(role);
  const [customer] = await db
    .select()
    .from(customers)
    .where(eq(customers.email, email))
    .limit(1);

  if (!customer || customer.archivedAt) return null;
  return customer;
}