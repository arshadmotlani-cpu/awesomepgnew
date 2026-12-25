import { notFound } from 'next/navigation';
import { PageHeader } from '@/src/components/admin/PageHeader';
import { WebsiteStudioEditor } from '@/src/components/admin/website-studio/WebsiteStudioEditor';
import { requireAdminSession } from '@/src/lib/auth/guards';
import { isNewProductStagingForRequest } from '@/src/lib/product/stagingProductMode.server';
import { toPgCardData } from '@/src/lib/website/pgCards';
import { listPublicPgs } from '@/src/services/publicPgReadCache';
import { getWebsiteStudioState } from '@/src/services/websiteStudio';

export const dynamic = 'force-dynamic';

export default async function WebsiteStudioPage() {
  const session = await requireAdminSession('/admin/website');
  const newProduct = await isNewProductStagingForRequest();

  if (newProduct && session.role !== 'super_admin') {
    notFound();
  }

  if (!newProduct && session.role !== 'super_admin' && session.role !== 'pg_manager') {
    notFound();
  }

  const [state, pgsResult] = await Promise.all([getWebsiteStudioState(), listPublicPgs()]);
  const pgs = pgsResult.ok ? pgsResult.data : [];
  const offerings =
    session.role === 'super_admin'
      ? state.offerings
      : state.offerings.filter((item) => item.pgId && session.pgScope.includes(item.pgId));

  return (
    <>
      <PageHeader
        title={newProduct ? 'Site' : 'Website Studio'}
        description={
          newProduct
            ? 'Draft, preview, and publish the customer website. Properties are listed on Explore only after you publish them in Setup.'
            : 'Draft, preview, and publish the customer website. Property names, WhatsApp, maps, and amenities stay on each PG listing.'
        }
      />
      <WebsiteStudioEditor
        canPublish={session.role === 'super_admin'}
        branding={state.branding}
        pages={state.pages}
        nav={state.nav}
        offerings={offerings}
        announcements={state.announcements}
        pgs={pgs}
        featuredPgs={pgs.map(toPgCardData)}
      />
    </>
  );
}