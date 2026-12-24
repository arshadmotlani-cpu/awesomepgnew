import { notFound, redirect } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { db } from '@/src/db/client';
import { bookings } from '@/src/db/schema';
import {
  getAdminSession,
  getCustomerSession,
  type AdminSession,
  type CustomerSession,
} from './session';
import { adminHasPermission, type AdminPermission } from './roles';
import { getActiveImpersonationContext } from './impersonation';

export async function requireCustomerSession(
  next?: string,
  opts?: { allowPasswordSetup?: boolean },
): Promise<CustomerSession> {
  const session = await getCustomerSession();
  if (!session) {
    const dest = next ? `/login?next=${encodeURIComponent(next)}` : '/login';
    redirect(dest);
  }
  const impersonating = await getActiveImpersonationContext();
  if (session.mustSetPassword && !opts?.allowPasswordSetup && !impersonating) {
    const q = next ? `?next=${encodeURIComponent(next)}` : '';
    redirect(`/account/set-password${q}`);
  }
  return session;
}

type RequireAdminSessionOpts = {
  /** Allow access while `mustChangePassword` is set (change-password page only). */
  allowPasswordChange?: boolean;
};

export async function requireAdminSession(
  next?: string,
  opts?: RequireAdminSessionOpts,
): Promise<AdminSession> {
  const session = await getAdminSession();
  if (!session) {
    const dest = next ? `/admin/login?next=${encodeURIComponent(next)}` : '/admin/login';
    redirect(dest);
  }
  if (session.mustChangePassword && !opts?.allowPasswordChange) {
    const q = next ? `?next=${encodeURIComponent(next)}` : '';
    redirect(`/admin/change-password${q}`);
  }
  return session;
}

export async function requireAdminPermission(
  permission: AdminPermission,
): Promise<AdminSession> {
  const session = await requireAdminSession();
  if (!adminHasPermission(session.role, permission)) {
    throw new Error('You do not have permission to perform this action.');
  }
  return session;
}

/** Page guard: missing permission is a 404, not a server crash. Actions still throw. */
export async function requireAdminPagePermission(
  permission: AdminPermission,
): Promise<AdminSession> {
  const session = await requireAdminSession();
  if (!adminHasPermission(session.role, permission)) {
    notFound();
  }
  return session;
}

/** Super Admin only — resident impersonation and related debug tooling. */
export async function requireSuperAdmin(next?: string): Promise<AdminSession> {
  const session = await requireAdminSession(next);
  if (session.role !== 'super_admin') {
    throw new Error('Only Super Admin can perform this action.');
  }
  return session;
}

/** Ensure the logged-in customer owns the booking. */
export async function requireCustomerOwnsBooking(
  session: CustomerSession,
  bookingId: string,
): Promise<{ bookingId: string; bookingCode: string; customerId: string }> {
  const [row] = await db
    .select({
      bookingId: bookings.id,
      bookingCode: bookings.bookingCode,
      customerId: bookings.customerId,
    })
    .from(bookings)
    .where(eq(bookings.id, bookingId))
    .limit(1);
  if (!row || row.customerId !== session.customerId) {
    throw new Error('Booking not found or access denied.');
  }
  return row;
}

export async function requireCustomerOwnsBookingCode(
  session: CustomerSession,
  bookingCode: string,
): Promise<{ bookingId: string; bookingCode: string; customerId: string }> {
  const [row] = await db
    .select({
      bookingId: bookings.id,
      bookingCode: bookings.bookingCode,
      customerId: bookings.customerId,
    })
    .from(bookings)
    .where(eq(bookings.bookingCode, bookingCode))
    .limit(1);
  if (!row || row.customerId !== session.customerId) {
    throw new Error('Booking not found or access denied.');
  }
  return row;
}
