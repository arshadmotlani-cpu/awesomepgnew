import Link from 'next/link';
import type { PgListRow } from '@/src/db/queries/admin';
import { PgAdminPageHeader } from '@/src/components/pg-product-admin/PgAdminPageHeader';
import { PgAdminEmptyModule } from '@/src/components/pg-product-admin/PgAdminEmptyModule';
import { titleCase } from '@/src/lib/format';

type Props = {
  rows: PgListRow[];
  canWrite: boolean;
  error?: string;
};

function listingLabel(status: PgListRow['publicListingStatus']): string {
  if (status === 'published') return 'Published on website';
  if (status === 'unpublished') return 'Unpublished';
  return 'Draft (hidden)';
}

export function PgProductPgsPage({ rows, canWrite, error }: Props) {
  return (
    <>
      <PgAdminPageHeader
        title="PG management"
        description="Properties, rooms, beds, pricing, photos, and public listing status."
        actions={
          canWrite ? (
            <Link href="/admin/pgs/new" className="pga-btn-primary">
              Add property
            </Link>
          ) : null
        }
      />

      {error ? (
        <p className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">{error}</p>
      ) : null}

      {rows.length === 0 ? (
        <PgAdminEmptyModule
          title="No properties yet"
          description="Create your first PG to manage rooms, residents, and billing. Listings stay hidden until you publish them for the customer website."
          actionLabel="Add property"
          actionHref="/admin/pgs/new"
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map((row) => (
            <article key={row.id} className="pga-card p-5">
              <div className="flex items-start justify-between gap-2">
                <h2 className="text-base font-semibold">{row.name}</h2>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${
                    row.publicListingStatus === 'published'
                      ? 'bg-emerald-100 text-emerald-800'
                      : row.publicListingStatus === 'draft'
                        ? 'bg-slate-100 text-slate-700'
                        : 'bg-amber-100 text-amber-900'
                  }`}
                >
                  {listingLabel(row.publicListingStatus)}
                </span>
              </div>
              <p className="mt-2 text-sm text-[var(--pga-muted)]">
                {row.city}, {row.state} · {titleCase(row.genderPolicy)}
              </p>
              <p className="mt-2 text-xs text-[var(--pga-muted)]">
                {row.floorCount} floors · {row.roomCount} rooms · {row.bedCount} beds
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link href={`/admin/pgs/${row.id}/map`} className="pga-btn-secondary text-xs">
                  Rooms & beds
                </Link>
                <Link href={`/admin/pgs/${row.id}/listing`} className="pga-btn-secondary text-xs">
                  Listing & publish
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}