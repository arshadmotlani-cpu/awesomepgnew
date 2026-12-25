import { WebsitePageRenderer } from '@/src/components/customer/website/WebsitePageRenderer';
import { ProductCustomerChrome } from '@/src/components/product-customer/ProductCustomerChrome';
import { ProductCustomerOfferingsPage } from '@/src/components/product-customer/pages/ProductCustomerOfferingsPage';
import { loadPublicWebsitePage } from '@/src/lib/website/loadPublicPage';
import { loadProductCustomerContext } from '@/src/services/productCustomerContext';
import { isNewProductStagingForRequest } from '@/src/lib/product/stagingProductMode.server';

export const metadata = {
  title: 'Facilities',
};

export const dynamic = 'force-dynamic';

export default async function FacilitiesPage() {
  if (await isNewProductStagingForRequest()) {
    const ctx = await loadProductCustomerContext();
    return (
      <ProductCustomerChrome>
        <ProductCustomerOfferingsPage
          title="Facilities"
          intro="Spaces and amenities configured by the owner."
          items={ctx.facilities}
        />
      </ProductCustomerChrome>
    );
  }

  const { document, snapshot, pgs, featuredPgs } = await loadPublicWebsitePage('facilities');
  return (
    <WebsitePageRenderer document={document} snapshot={snapshot} pgs={pgs} featuredPgs={featuredPgs} />
  );
}