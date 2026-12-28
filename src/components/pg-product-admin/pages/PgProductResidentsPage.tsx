import Link from 'next/link';
import { PgAdminPageHeader } from '@/src/components/pg-product-admin/PgAdminPageHeader';
import { PgAdminEmptyModule } from '@/src/components/pg-product-admin/PgAdminEmptyModule';
import type { ResidentListRow } from '@/src/services/residentAdmin';
import { formatDate } from '@/src/lib/format';

type Props = {
  residents: ResidentListRow[];
};

export function PgProductResidentsPage({ residents }: Props) {
  return (
    <>
      <PgAdminPageHeader
        title="Residents"
        description="Profiles, KYC, agreements, and stay history. Verified tenants appear here after approval."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href="/admin/residents/kyc" className="pga-btn-secondary">
              KYC review
            </Link>
            <Link href="/admin/beds" className="pga-btn-primary">
              Bed assignment
            </Link>
          </div>
        }
      />

      {residents.length === 0 ? (
        <PgAdminEmptyModule
          title="No residents yet"
          description="Residents appear after bookings are confirmed and KYC or payment is approved. No sample data is added on staging."
          actionLabel="View bookings"
          actionHref="/admin/bookings"
        />
      ) : (
        <div className="pga-card overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-[var(--pga-border)] text-xs uppercase text-[var(--pga-muted)]">
              <tr>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">PG</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Move-in</th>
              </tr>
            </thead>
            <tbody>
              {residents.map((r) => (
                <tr key={r.id} className="border-b border-[var(--pga-border)] last:border-0">
                  <td className="px-4 py-3">
                    <Link
                      href={`/admin/residents/${r.id}`}
                      className="font-medium text-[var(--pga-accent)] hover:underline"
                    >
                      {r.fullName}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-[var(--pga-muted)]">{r.pgName ?? '—'}</td>
                  <td className="px-4 py-3">{r.tenancyStatus}</td>
                  <td className="px-4 py-3 text-[var(--pga-muted)]">
                    {r.moveInDate ? formatDate(r.moveInDate) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}