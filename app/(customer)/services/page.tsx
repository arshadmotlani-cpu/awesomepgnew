import { WebsitePageRenderer } from '@/src/components/customer/website/WebsitePageRenderer';
import { ProductCustomerChrome } from '@/src/components/product-customer/ProductCustomerChrome';
import { ProductCustomerOfferingsPage } from '@/src/components/product-customer/pages/ProductCustomerOfferingsPage';
import { loadPublicWebsitePage } from '@/src/lib/website/loadPublicPage';
import { loadProductCustomerContext } from '@/src/services/productCustomerContext';
import { isNewProductStagingForRequest } from '@/src/lib/product/stagingProductMode.server';

export const metadata = {
  title: 'Services',
};

export const dynamic = 'force-dynamic';

export default async function ServicesPage() {
  if (await isNewProductStagingForRequest()) {
    const ctx = await loadProductCustomerContext();
    return (
      <ProductCustomerChrome>
        <ProductCustomerOfferingsPage
          title="Services"
          intro="Included services and perks from the owner."
          items={ctx.services}
        />
      </ProductCustomerChrome>
    );
  }

  const { document, snapshot, pgs, featuredPgs } = await loadPublicWebsitePage('services');
  return (
    <WebsitePageRenderer document={document} snapshot={snapshot} pgs={pgs} featuredPgs={featuredPgs} />
  );
}