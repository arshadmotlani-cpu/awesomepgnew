import Link from 'next/link';
import { PgProductBookingsPage } from '@/src/components/pg-product-admin/pages/PgProductBookingsPage';
import { isNewProductStagingForRequest } from '@/src/lib/product/stagingProductMode.server';
import { Badge, toneForStatus } from '@/src/components/admin/Badge';
import { DbStatusBanner } from '@/src/components/admin/DbStatusBanner';
import { EmptyState } from '@/src/components/admin/EmptyState';
import { IconClipboard } from '@/src/components/admin/icons';
import { PageHeader } from '@/src/components/admin/PageHeader';
import { TBody, TD, TH, THead, TR, Table } from '@/src/components/admin/Table';
import { listBookings } from '@/src/db/queries/admin';
import { adminStayTypeLabel } from '@/src/lib/stayType';
import { formatDate, formatDateTime, paiseToInr } from '@/src/lib/format';
import { isBookingStatus, labelBookingStatus } from '@/src/lib/booking/bookingStatus';

export const dynamic = 'force-dynamic';

export default async function BookingsPage() {
  const res = await listBookings();

  if (await isNewProductStagingForRequest()) {
    return (
      <PgProductBookingsPage bookings={res.ok ? res.data : []} error={res.ok ? undefined : res.error} />
    );
  }

  return (
    <>
      <PageHeader
        title="Bookings"
        description="Customer bookings — each one bundles one or more bed reservations protected by the per-bed overlap constraint."
        actions={
          <Link
            href="/admin/bookings/new"
            className="rounded-lg bg-[#FF5A1F] px-4 py-2 text-sm font-semibold text-white hover:brightness-110"
          >
            Assign tenant
          </Link>
        }
      />

      {!res.ok ? (
        <DbStatusBanner error={res.error} />
      ) : res.data.length === 0 ? (
        <EmptyState
          icon={<IconClipboard />}
          title="No bookings yet"
          description="Customers can book at /pgs. Each row links into the booking detail with cancel + record-offline-payment controls."
        />
      ) : (
        <Table>
          <THead>
            <TR>
              <TH>Code</TH>
              <TH>Customer</TH>
              <TH>Status</TH>
              <TH>Duration</TH>
              <TH>Checkout</TH>
              <TH className="text-right">Total</TH>
              <TH>Created</TH>
            </TR>
          </THead>
          <TBody>
            {res.data.map((b) => (
              <TR key={b.id}>
                <TD className="font-medium">
                  <Link
                    href={`/admin/bookings/${b.id}`}
                    className="text-indigo-600 hover:text-indigo-700 hover:underline"
                  >
                    {b.bookingCode}
                  </Link>
                </TD>
                <TD>{b.customerName}</TD>
                <TD>
                  <Badge tone={toneForStatus(b.status)}>
                    {isBookingStatus(b.status) ? labelBookingStatus(b.status) : b.status}
                  </Badge>
                </TD>
                <TD>{adminStayTypeLabel({ durationMode: b.durationMode })}</TD>
                <TD>{formatDate(b.expectedCheckoutDate)}</TD>
                <TD className="text-right tabular-nums">{paiseToInr(b.totalPaise)}</TD>
                <TD>{formatDateTime(b.createdAt)}</TD>
              </TR>
            ))}
          </TBody>
        </Table>
      )}
    </>
  );
}
