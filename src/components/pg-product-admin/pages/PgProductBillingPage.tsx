import Link from 'next/link';
import { PgAdminPageHeader } from '@/src/components/pg-product-admin/PgAdminPageHeader';
import { PgAdminStatGrid } from '@/src/components/pg-product-admin/PgAdminStatGrid';

type Props = {
  openRentCount: number;
  invoiceCount: number;
};

export function PgProductBillingPage({ openRentCount, invoiceCount }: Props) {
  return (
    <>
      <PgAdminPageHeader
        title="Billing"
        description="Rent invoices, electricity bills, billing cycles, payments, and outstanding balances."
        actions={
          <Link href="/admin/operations" className="pga-btn-secondary">
            Operations queue
          </Link>
        }
      />

      <PgAdminStatGrid
        stats={[
          { label: 'Open rent invoices', value: openRentCount, hint: 'Across all properties' },
          { label: 'Rent invoice records', value: invoiceCount },
        ]}
      />

      <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Link href="/admin/invoices" className="pga-card block px-4 py-4 hover:border-blue-200">
          <p className="font-semibold">Invoices</p>
          <p className="mt-1 text-sm text-[var(--pga-muted)]">Rent, deposit, electricity, and penalties</p>
        </Link>
        <Link href="/admin/electricity" className="pga-card block px-4 py-4 hover:border-blue-200">
          <p className="font-semibold">Electricity</p>
          <p className="mt-1 text-sm text-[var(--pga-muted)]">Meters, readings, and electricity bills</p>
        </Link>
        <Link href="/admin/collections" className="pga-card block px-4 py-4 hover:border-blue-200">
          <p className="font-semibold">Collections</p>
          <p className="mt-1 text-sm text-[var(--pga-muted)]">Receivables and payment follow-up</p>
        </Link>
      </div>

      <p className="mt-6 text-sm text-[var(--pga-muted)]">
        <Link href="/admin/billing?full=1" className="font-medium text-[var(--pga-accent)] hover:underline">
          Open advanced billing centre
        </Link>{' '}
        for generation jobs, diagnostics, and full rent or electricity workflows.
      </p>
    </>
  );
}