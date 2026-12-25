import Link from 'next/link';
import type { ProductOwnerDashboardCounts } from '@/src/services/productOwnerDashboard';
import type { ProductSetupProgress } from '@/src/services/productOwnerSetup';

type Props = {
  counts: ProductOwnerDashboardCounts;
  setup: ProductSetupProgress;
};

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl border border-[var(--po-border)] bg-[var(--po-surface)] p-4 shadow-sm">
      <p className="text-sm text-[var(--po-muted)]">{label}</p>
      <p className="mt-1 text-3xl font-semibold tabular-nums">{value}</p>
    </div>
  );
}

export function ProductOwnerHome({ counts, setup }: Props) {
  const empty =
    counts.properties === 0 &&
    counts.residents === 0 &&
    counts.bookings === 0 &&
    counts.invoices === 0;

  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-[var(--po-border)] bg-[var(--po-surface)] p-6 shadow-sm">
        <h2 className="text-xl font-semibold">Welcome</h2>
        <p className="mt-2 text-sm leading-relaxed text-[var(--po-muted)]">
          Setup progress: {setup.completedSteps}/{setup.totalSteps} steps.{' '}
          {empty
            ? 'Add contact details, a property, or facilities when you are ready.'
            : 'Counts below reflect only data you have added — no demo fixtures.'}
        </p>
        <ul className="mt-4 space-y-1 text-sm text-[var(--po-muted)]">
          <li>{setup.hasBrandingContact ? '✓' : '○'} Branding & contact</li>
          <li>{setup.hasProperty ? '✓' : '○'} At least one property</li>
          <li>{setup.hasFacilityOrService ? '✓' : '○'} Facility or service</li>
        </ul>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <Link
            href="/admin/website"
            className="inline-flex items-center justify-center rounded-xl bg-[var(--po-accent)] px-5 py-3 text-sm font-semibold text-white"
          >
            Design your website
          </Link>
          <Link
            href="/admin/setup"
            className="inline-flex items-center justify-center rounded-xl border border-[var(--po-border)] bg-white px-5 py-3 text-sm font-semibold"
          >
            Business setup
          </Link>
        </div>
      </section>

      <section>
        <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-[var(--po-muted)]">
          Overview
        </h3>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatCard label="Properties" value={counts.properties} />
          <StatCard label="Residents" value={counts.residents} />
          <StatCard label="Bookings" value={counts.bookings} />
          <StatCard label="Invoices" value={counts.invoices} />
        </div>
      </section>
    </div>
  );
}