import Link from 'next/link';
import {
  modulesForAudience,
  PG_PRODUCT_STATUS_ORDER,
  type PgProductStatus,
} from '@/src/lib/pgProductStatus';

export const metadata = {
  title: 'Awesome PG Software',
  description: 'A clearer PG experience for residents, owners, and property teams.',
};

const statusClass: Record<PgProductStatus, string> = {
  Live: 'bg-emerald-400/15 text-emerald-200 ring-1 ring-emerald-300/30',
  Partial: 'bg-amber-300/15 text-amber-100 ring-1 ring-amber-200/30',
  'In progress': 'bg-sky-300/15 text-sky-100 ring-1 ring-sky-200/30',
  Planned: 'bg-white/10 text-slate-300 ring-1 ring-white/15',
};

export default function SoftwarePage() {
  return (
    <div className="apg-aurora min-h-full">
      <section className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-apg-cyan">Awesome PG OS</p>
        <h1 className="mt-4 max-w-4xl text-4xl font-semibold tracking-tight text-white sm:text-6xl">
          A PG should feel simple for everyone who lives and runs it.
        </h1>
        <p className="mt-5 max-w-2xl text-base leading-7 text-apg-silver sm:text-lg">
          We are building a fresh PG operating system: an easier way to find a bed, manage a property, understand income, and keep every resident informed.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/pgs" className="rounded-xl bg-apg-orange px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-orange-500/20 transition hover:brightness-110">
            Find a PG bed
          </Link>
          <Link href="/login?next=/account/resident" className="rounded-xl border border-white/15 px-5 py-3 text-sm font-semibold text-white transition hover:border-white/35">
            Resident login
          </Link>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 pb-16 sm:px-6 sm:pb-24">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#FF7B4B]">Product map</p>
            <h2 className="mt-2 text-2xl font-semibold text-white">What is ready, and what comes next</h2>
          </div>
          <p className="max-w-md text-sm text-apg-silver">No hidden promises: every part of the product is marked clearly.</p>
        </div>
        <div className="grid gap-5 lg:grid-cols-3">
          {PG_PRODUCT_STATUS_ORDER.map((audience) => (
            <section key={audience} className="rounded-2xl border border-white/10 bg-white/[0.045] p-5 backdrop-blur-sm">
              <p className="text-sm font-semibold text-white">For {audience === 'Customer' ? 'residents' : audience === 'Owner' ? 'PG owners' : 'PG teams'}</p>
              <div className="mt-4 space-y-3">
                {modulesForAudience(audience).map((module) => (
                  <article key={module.name} className="rounded-xl border border-white/10 bg-black/10 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="text-sm font-semibold text-white">{module.name}</h3>
                      <span className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-semibold ${statusClass[module.status]}`}>
                        {module.status}
                      </span>
                    </div>
                    <p className="mt-2 text-sm leading-6 text-apg-silver">{module.summary}</p>
                  </article>
                ))}
              </div>
            </section>
          ))}
        </div>
      </section>
    </div>
  );
}
