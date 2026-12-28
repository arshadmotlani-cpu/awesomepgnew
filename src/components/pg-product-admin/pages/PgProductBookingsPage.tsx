import Link from 'next/link';
import { PgAdminPageHeader } from '@/src/components/pg-product-admin/PgAdminPageHeader';
import { PgAdminEmptyModule } from '@/src/components/pg-product-admin/PgAdminEmptyModule';
import type { BookingListRow } from '@/src/db/queries/admin';
import { formatDate, formatDateTime, paiseToInr } from '@/src/lib/format';
import { isBookingStatus, labelBookingStatus } from '@/src/lib/booking/bookingStatus';
import { adminStayTypeLabel } from '@/src/lib/stayType';

type Props = {
  bookings: BookingListRow[];
  error?: string;
};

export function PgProductBookingsPage({ bookings, error }: Props) {
  return (
    <>
      <PgAdminPageHeader
        title="Bookings"
        description="Enquiries, reservations, check-in and check-out. Customer bookings flow here from the website when enabled."
        actions={
          <Link href="/admin/bookings/new" className="pga-btn-primary">
            Assign tenant
          </Link>
        }
      />

      {error ? (
        <p className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">{error}</p>
      ) : null}

      {bookings.length === 0 ? (
        <PgAdminEmptyModule
          title="No bookings yet"
          description="Bookings from your customer website and manual assignments will appear here. Staging does not include sample bookings."
          actionLabel="Create booking"
          actionHref="/admin/bookings/new"
        />
      ) : (
        <div className="pga-card overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-[var(--pga-border)] text-xs uppercase text-[var(--pga-muted)]">
              <tr>
                <th className="px-4 py-3 font-medium">Code</th>
                <th className="px-4 py-3 font-medium">Customer</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Stay</th>
                <th className="px-4 py-3 font-medium text-right">Total</th>
                <th className="px-4 py-3 font-medium">Created</th>
              </tr>
            </thead>
            <tbody>
              {bookings.map((b) => (
                <tr key={b.id} className="border-b border-[var(--pga-border)] last:border-0">
                  <td className="px-4 py-3">
                    <Link href={`/admin/bookings/${b.id}`} className="font-medium text-[var(--pga-accent)]">
                      {b.bookingCode}
                    </Link>
                  </td>
                  <td className="px-4 py-3">{b.customerName}</td>
                  <td className="px-4 py-3">
                    {isBookingStatus(b.status) ? labelBookingStatus(b.status) : b.status}
                  </td>
                  <td className="px-4 py-3 text-[var(--pga-muted)]">
                    {adminStayTypeLabel({ durationMode: b.durationMode })}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">{paiseToInr(b.totalPaise)}</td>
                  <td className="px-4 py-3 text-[var(--pga-muted)]">{formatDateTime(b.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}