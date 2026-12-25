import { WebsitePageRenderer } from '@/src/components/customer/website/WebsitePageRenderer';
import { ProductCustomerPage } from '@/src/components/product-customer/ProductCustomerPage';
import { requireAdminSession } from '@/src/lib/auth/guards';
import { isNewProductStagingForRequest } from '@/src/lib/product/stagingProductMode.server';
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
  const newProduct = await isNewProductStagingForRequest();
  const [draft, snapshot, pgsResult] = await Promise.all([
    getDraftWebsitePage(slug),
    getPublishedWebsiteSnapshot(),
    newProduct ? Promise.resolve({ ok: true as const, data: [] }) : listPublicPgs(),
  ]);
  const pgs = pgsResult.ok ? pgsResult.data : [];
  const width = device === 'mobile' ? 390 : device === 'tablet' ? 768 : 1120;

  return (
    <div className={newProduct ? 'bg-slate-100 p-4' : 'bg-[#0B0F14] p-4'}>
      <p className={newProduct ? 'mb-3 text-xs text-slate-600' : 'mb-3 text-xs text-apg-silver'}>
        Draft preview · {draft.title} · not visible to the public until Publish
      </p>
      <div
        className={
          newProduct
            ? 'mx-auto overflow-hidden rounded-2xl border border-slate-200 bg-white'
            : 'mx-auto overflow-hidden rounded-2xl border border-white/10 bg-apg-charcoal'
        }
        style={{ width, maxWidth: '100%' }}
      >
        {newProduct ? (
          <ProductCustomerPage document={draft.document} branding={draft.branding} />
        ) : (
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
        )}
      </div>
    </div>
  );
}
