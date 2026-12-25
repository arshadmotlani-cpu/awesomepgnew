import { WebsitePageRenderer } from '@/src/components/customer/website/WebsitePageRenderer';
import { requireAdminSession } from '@/src/lib/auth/guards';
import { toPgCardData } from '@/src/lib/website/pgCards';
import { listPublicPgs } from '@/src/services/publicPgReadCache';
import { getDraftWebsitePage, getPublishedWebsiteSnapshot } from '@/src/services/websiteStudio';
import { notFound } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function WebsiteStudioPreviewPage(props: PageProps<'/admin/website/preview'>) {
  const session = await requireAdminSession('/admin/website/preview');
  if (session.role !== 'super_admin') notFound();
  const search = await props.searchParams;
  const slug = typeof search.page === 'string' ? search.page : 'home';
  const device = typeof search.device === 'string' ? search.device : 'desktop';
  const [draft, snapshot, pgsResult] = await Promise.all([
    getDraftWebsitePage(slug),
    getPublishedWebsiteSnapshot(),
    listPublicPgs(),
  ]);
  const pgs = pgsResult.ok ? pgsResult.data : [];
  const width = device === 'mobile' ? 390 : device === 'tablet' ? 768 : 1120;

  return (
    <div className="bg-[#0B0F14] p-4">
      <p className="mb-3 text-xs text-apg-silver">Draft preview · {draft.title} · not visible to the public until Publish</p>
      <div className="mx-auto overflow-hidden rounded-2xl border border-white/10 bg-apg-charcoal" style={{ width, maxWidth: '100%' }}>
        <WebsitePageRenderer
          document={draft.document}
          snapshot={{
            ...snapshot,
            branding: draft.branding,
            offerings: draft.offerings,
            announcements: draft.announcements,
          }}
          pgs={pgs}
          featuredPgs={pgs.map(toPgCardData)}
        />
      </div>
    </div>
  );
}
