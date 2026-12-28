import Link from 'next/link';
import { PgProductOverviewPage } from '@/src/components/pg-product-admin/pages/PgProductOverviewPage';
import { loadProductOwnerDashboardCounts } from '@/src/services/productOwnerDashboard';
import { isNewProductStagingForRequest } from '@/src/lib/product/stagingProductMode.server';
import { AdminSectionErrorBoundary } from '@/src/components/admin/AdminSectionErrorBoundary';
import { DbStatusBanner } from '@/src/components/admin/DbStatusBanner';
import { BillingCertificationNotice } from '@/src/components/admin/overview/BillingCertificationNotice';
import { OwnerDashboard } from '@/src/components/admin/overview/owner/OwnerDashboard';
import { OwnerDashboardWithTrends } from '@/src/components/admin/overview/owner/OwnerTrendChartsAsync';
import { ModuleBreadcrumbs } from '@/src/components/admin/ModuleBreadcrumbs';
import { moduleHref } from '@/src/lib/admin/navigation';
import { requireAdminSession } from '@/src/lib/auth/guards';
import { profileAdminStep } from '@/src/lib/admin/adminProfile';
import { loadOverviewContext } from '@/src/services/overviewData';
import { buildOwnerDashboard } from '@/src/services/ownerDashboard';
import { isPersonalFinanceOsEnabled } from '@/src/personalFinance';
import { Suspense } from 'react';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

function TrendsFallback({ data }: { data: ReturnType<typeof buildOwnerDashboard> }) {
  return <OwnerDashboard data={data} />;
}

export default async function OverviewPage() {
  const session = await requireAdminSession('/admin/overview');

  if (await isNewProductStagingForRequest()) {
    const counts = await loadProductOwnerDashboardCounts();
    return <PgProductOverviewPage adminName={session.fullName} counts={counts} />;
  }

  const lifeOsEnabled = isPersonalFinanceOsEnabled();

  const overviewResult = await profileAdminStep('overviewPage', () =>
    loadOverviewContext(session, undefined, { syncActions: false, reconcile: false }),
  );

  const billingCert = overviewResult.ok
    ? {
        ok: true as const,
        reconciliation: overviewResult.data.billingCenter.reconciliation,
        error: overviewResult.data.billingCenter.reconciliationError,
      }
    : { ok: false as const, error: overviewResult.error, reconciliation: null };

  if (!overviewResult.ok && !lifeOsEnabled) {
    return (
      <>
        <DbStatusBanner error={overviewResult.error} />
        <BillingCertificationNotice error={overviewResult.error} />
      </>
    );
  }

  const ctx = overviewResult.ok ? overviewResult.data : null;
  const baseData = ctx
    ? {
        ...buildOwnerDashboard(ctx, ctx.executiveMetrics),
        ecosystemHealth: null,
      }
    : null;

  return (
    <>
      <ModuleBreadcrumbs items={[{ label: 'PG Overview' }]} />
      <AdminSectionErrorBoundary title="PG Overview">
        {billingCert.ok && billingCert.reconciliation ? (
          <div className="mt-3">
            <BillingCertificationNotice reconciliation={billingCert.reconciliation} />
          </div>
        ) : billingCert.error ? (
          <div className="mt-3">
            <BillingCertificationNotice error={billingCert.error} />
          </div>
        ) : null}

        {baseData && ctx ? (
          <div className="mt-4 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-white">Awesome PG portfolio</h2>
              <p className="text-sm text-apg-silver">Engine-local PG operations and portfolio health.</p>
            </div>
            <Suspense fallback={<TrendsFallback data={baseData} />}>
              <OwnerDashboardWithTrends
                ctx={ctx}
                executive={ctx.executiveMetrics}
                baseData={baseData}
              />
            </Suspense>
          </div>
        ) : !overviewResult.ok ? (
          <div className="mt-4">
            <DbStatusBanner error={overviewResult.error} />
          </div>
        ) : null}

        <p className="mt-6 text-sm text-apg-silver">
          Action items live in{' '}
          <a href={moduleHref('operations')} className="font-medium text-[#FF5A1F] hover:underline">
            Operations
          </a>
          . Financial detail is in{' '}
          <a href="/admin/billing" className="font-medium text-[#FF5A1F] hover:underline">
            Billing Centre
          </a>
          .
        </p>
      </AdminSectionErrorBoundary>
    </>
  );
}
