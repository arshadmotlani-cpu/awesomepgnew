import { SiteFooter } from '@/src/components/customer/SiteFooter';
import { SiteHeader } from '@/src/components/customer/SiteHeader';
import { WhatsAppSupportButton } from '@/src/components/customer/WhatsAppSupportButton';
import { WebsitePageRenderer } from '@/src/components/customer/website/WebsitePageRenderer';
import { ResidentBottomNav } from '@/src/components/customer/ResidentBottomNav';
import { ProductCustomerPage } from '@/src/components/product-customer/ProductCustomerPage';
import { ProductCustomerShell } from '@/src/components/product-customer/ProductCustomerShell';
import { WorldShell } from '@/src/components/world';
import { loadPublicWebsitePage } from '@/src/lib/website/loadPublicPage';
import { getCustomerSession } from '@/src/lib/auth/session';
import { customerHasResidentPortalAccess } from '@/src/lib/residents/residentPortalAccess';
import { isNewProductStagingForRequest } from '@/src/lib/product/stagingProductMode.server';

export const metadata = {
  title: 'Awesome PG · Premium living beyond ordinary PGs',
  description:
    'Book your exact bed at premium PGs with gaming zones, chill rooms, daily cleaning, free laundry, high-speed WiFi, and honest amenities. Awesome PG — live awesome.',
};

export const dynamic = 'force-dynamic';

export default async function Home() {
  const newProduct = await isNewProductStagingForRequest();
  const { document, snapshot, pgs, featuredPgs } = await loadPublicWebsitePage('home');

  if (newProduct) {
    return (
      <ProductCustomerShell>
        <ProductCustomerPage document={document} branding={snapshot.branding} />
      </ProductCustomerShell>
    );
  }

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