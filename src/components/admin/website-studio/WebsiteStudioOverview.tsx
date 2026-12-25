'use client';

import type { WebsitePageRecord } from '@/src/lib/website/types';
import { publicPathForWebsiteSlug } from '@/src/lib/website/types';
import { websitePageDocumentsEqual } from '@/src/lib/website/sanitize';

type Props = {
  pages: WebsitePageRecord[];
  canPublish: boolean;
  selectedSlug: string;
  onSelectSlug: (slug: string) => void;
};

export function WebsiteStudioOverview({ pages, canPublish, selectedSlug, onSelectSlug }: Props) {
  const sorted = [...pages].sort(
    (a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.slug.localeCompare(b.slug),
  );

  return (
    <section className="rounded-xl border border-white/10 bg-[#1A1F27] p-3">
      <p className="text-xs font-semibold uppercase tracking-wider text-apg-orange">Website overview</p>
      <p className="mt-1 text-xs text-apg-silver">
        {canPublish ? 'Super Admin can draft, preview, and publish all pages.' : 'PG Manager can edit offerings only.'}
      </p>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-xs">
          <thead className="text-apg-silver">
            <tr>
              <th className="pb-2 pr-2 font-medium">Page</th>
              <th className="pb-2 pr-2 font-medium">Public path</th>
              <th className="pb-2 pr-2 font-medium">Status</th>
              <th className="pb-2 pr-2 font-medium">Nav</th>
              <th className="pb-2 font-medium">Last published</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((page) => {
              const dirty = !websitePageDocumentsEqual(page.draft, page.published);
              const status = dirty ? 'Draft changes' : page.publishedAt ? 'Live' : 'Default / unpublished';
              return (
                <tr
                  key={page.slug}
                  className={`border-t border-white/5 ${selectedSlug === page.slug ? 'bg-white/5' : ''}`}
                >
                  <td className="py-2 pr-2">
                    <button
                      type="button"
                      className="font-medium text-white hover:text-apg-orange"
                      onClick={() => onSelectSlug(page.slug)}
                    >
                      {page.title}
                    </button>
                    <span className="ml-1 text-apg-silver">({page.slug})</span>
                  </td>
                  <td className="py-2 pr-2 text-apg-silver">{publicPathForWebsiteSlug(page.slug)}</td>
                  <td className="py-2 pr-2 text-apg-silver">{status}</td>
                  <td className="py-2 pr-2 text-apg-silver">{page.navVisible ? 'Visible' : 'Hidden'}</td>
                  <td className="py-2 text-apg-silver">
                    {page.publishedAt ? new Date(page.publishedAt).toLocaleString() : '—'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}