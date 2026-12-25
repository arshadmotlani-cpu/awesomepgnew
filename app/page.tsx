import { SiteFooter } from '@/src/components/customer/SiteFooter';
import { SiteHeader } from '@/src/components/customer/SiteHeader';
import { WhatsAppSupportButton } from '@/src/components/customer/WhatsAppSupportButton';
import { WebsitePageRenderer } from '@/src/components/customer/website/WebsitePageRenderer';
import { ResidentBottomNav } from '@/src/components/customer/ResidentBottomNav';
import { ProductCustomerChrome } from '@/src/components/product-customer/ProductCustomerChrome';
import { ProductCustomerHome } from '@/src/components/product-customer/pages/ProductCustomerHome';
import { WorldShell } from '@/src/components/world';
import { loadPublicWebsitePage } from '@/src/lib/website/loadPublicPage';
import { loadProductCustomerContext } from '@/src/services/productCustomerContext';
import { getCustomerSession } from '@/src/lib/auth/session';
import { customerHasResidentPortalAccess } from '@/src/lib/residents/residentPortalAccess';
import { isNewProductStagingForRequest } from '@/src/lib/product/stagingProductMode.server';

export const metadata = {
  title: 'Your PG · Premium living',
  description: 'Discover paying-guest homes with a modern, mobile-first experience.',
};

export const dynamic = 'force-dynamic';

export default async function Home() {
  const newProduct = await isNewProductStagingForRequest();
  if (newProduct) {
    const ctx = await loadProductCustomerContext();
    return (
      <ProductCustomerChrome>
        <ProductCustomerHome ctx={ctx} />
      </ProductCustomerChrome>
    );
  }

  const { document, snapshot, pgs, featuredPgs } = await loadPublicWebsitePage('home');
  const session = await getCustomerSession();
  const resident = session ? await customerHasResidentPortalAccess(session.customerId) : false;

  return (
    <div className={`apg-customer-shell flex min-h-screen flex-col bg-apg-charcoal ${resident ? 'pb-24 md:pb-0' : ''}`}>
      <SiteHeader />
      <main className="flex-1">
        <WorldShell>
          <WebsitePageRenderer
            document={document}
            snapshot={snapshot}
            pgs={pgs}
            featuredPgs={featuredPgs}
            audience={resident ? 'resident' : 'visitor'}
          />
        </WorldShell>
      </main>
      <SiteFooter />
      <WhatsAppSupportButton />
      {resident ? <ResidentBottomNav /> : null}
    </div>
  );
}