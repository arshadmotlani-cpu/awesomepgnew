import Link from 'next/link';
import { PgAdminPageHeader } from '@/src/components/pg-product-admin/PgAdminPageHeader';
import { PgAdminStatGrid } from '@/src/components/pg-product-admin/PgAdminStatGrid';
import { PgAdminEmptyModule } from '@/src/components/pg-product-admin/PgAdminEmptyModule';
import type { ProductOwnerDashboardCounts } from '@/src/services/productOwnerDashboard';

type Props = {
  adminName: string;
  counts: ProductOwnerDashboardCounts;
};

export function PgProductOverviewPage({ adminName, counts }: Props) {
  const emptyBusiness = counts.properties === 0;

  return (
    <>
      <PgAdminPageHeader
        title="Overview"
        description={`Welcome back, ${adminName}. Occupancy, collections, and billing summaries update as you add properties and residents.`}
        actions={
          <Link href="/admin/pgs/new" className="pga-btn-primary">
            Add PG property
          </Link>
        }
      />

      <PgAdminStatGrid
        stats={[
          { label: 'Properties', value: counts.properties },
          { label: 'Residents', value: counts.residents },
          { label: 'Bookings', value: counts.bookings },
          { label: 'Rent invoices', value: counts.invoices },
        ]}
      />

      {emptyBusiness ? (
        <div className="mt-8">
          <PgAdminEmptyModule
            title="Start your PG business"
            description="Create a property, add rooms and beds, then publish the listing when you are ready for customers to explore it on your website."
            actionLabel="Create first property"
            actionHref="/admin/pgs/new"
          />
        </div>
      ) : (
        <div className="mt-8 grid gap-3 sm:grid-cols-3">
          <Link href="/admin/operations" className="pga-card block px-4 py-4 hover:border-blue-200">
            <p className="font-semibold">Operations queue</p>
            <p className="mt-1 text-sm text-[var(--pga-muted)]">KYC, move-outs, and daily admin work</p>
          </Link>
          <Link href="/admin/billing" className="pga-card block px-4 py-4 hover:border-blue-200">
            <p className="font-semibold">Billing centre</p>
            <p className="mt-1 text-sm text-[var(--pga-muted)]">Rent, electricity, and collections</p>
          </Link>
          <Link href="/admin/website" className="pga-card block px-4 py-4 hover:border-blue-200">
            <p className="font-semibold">Website</p>
            <p className="mt-1 text-sm text-[var(--pga-muted)]">Branding and customer-facing content</p>
          </Link>
        </div>
      )}
    </>
  );
}