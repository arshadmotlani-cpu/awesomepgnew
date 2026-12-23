import Link from 'next/link';
import { ModuleBreadcrumbs } from '@/src/components/admin/ModuleBreadcrumbs';
import { PageHeader } from '@/src/components/admin/PageHeader';
import { requireSuperAdmin } from '@/src/lib/auth/guards';
import {
  modulesForAudience,
  PG_PRODUCT_STATUS_ORDER,
  type PgProductStatus,
} from '@/src/lib/pgProductStatus';

export const dynamic = 'force-dynamic';

const statusClass: Record<PgProductStatus, string> = {
  Live: 'border-emerald-400/25 bg-emerald-400/10 text-emerald-200',
  Partial: 'border-amber-300/25 bg-amber-300/10 text-amber-100',
  'In progress': 'border-sky-300/25 bg-sky-300/10 text-sky-100',
  Planned: 'border-white/15 bg-white/5 text-apg-silver',
};

export default async function DevelopmentStatusPage() {
  await requireSuperAdmin('/admin/development-status');

  return (
    <>
      <ModuleBreadcrumbs items={[{ label: 'Admin panel', href: '/admin/panel' }, { label: 'Product status' }]} />
      <PageHeader
        title="Fresh PG software roadmap"
        description="A clear view of the new product only. Legacy screens are not a promise of the future experience."
        actions={
          <Link
            href="/software"
            className="rounded-lg border border-white/15 px-3 py-2 text-sm font-medium text-white transition hover:border-[#FF5A1F] hover:text-[#FF7B4B]"
          >
            View public product page
          </Link>
        }
      />

      <div className="mt-6 grid gap-4 md:grid-cols-3">
        {PG_PRODUCT_STATUS_ORDER.map((audience) => {
          const modules = modulesForAudience(audience);
          return (
            <section key={audience} className="rounded-2xl border border-white/10 bg-white/[0.035] p-5">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#FF7B4B]">{audience}</p>
              <h2 className="mt-2 text-lg font-semibold text-white">
                {audience === 'Customer' ? 'Resident experience' : audience === 'Owner' ? 'Property owner experience' : 'Operations experience'}
              </h2>
              <div className="mt-5 space-y-3">
                {modules.map((module) => (
                  <article key={module.name} className="rounded-xl border border-white/10 bg-black/10 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="text-sm font-semibold text-white">{module.name}</h3>
                      <span className={`shrink-0 rounded-full border px-2 py-1 text-[11px] font-medium ${statusClass[module.status]}`}>
                        {module.status}
                      </span>
                    </div>
                    <p className="mt-2 text-sm leading-6 text-apg-silver">{module.summary}</p>
                    <p className="mt-3 text-xs leading-5 text-[#FFB095]">Next: {module.next}</p>
                  </article>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}
