import { sql } from 'drizzle-orm';
import { db } from '@/src/db/client';
import { bookings, customers, pgs, rentInvoices } from '@/src/db/schema';

export type ProductOwnerDashboardCounts = {
  properties: number;
  residents: number;
  bookings: number;
  invoices: number;
};

export async function loadProductOwnerDashboardCounts(): Promise<ProductOwnerDashboardCounts> {
  const [[pgsRow], [residentsRow], [bookingsRow], [invoicesRow]] = await Promise.all([
    db.select({ count: sql<number>`count(*)::int` }).from(pgs),
    db.select({ count: sql<number>`count(*)::int` }).from(customers),
    db.select({ count: sql<number>`count(*)::int` }).from(bookings),
    db.select({ count: sql<number>`count(*)::int` }).from(rentInvoices),
  ]);

  return {
    properties: pgsRow?.count ?? 0,
    residents: residentsRow?.count ?? 0,
    bookings: bookingsRow?.count ?? 0,
    invoices: invoicesRow?.count ?? 0,
  };
}