import { WebsitePageRenderer } from '@/src/components/customer/website/WebsitePageRenderer';
import { ProductCustomerChrome } from '@/src/components/product-customer/ProductCustomerChrome';
import { ProductCustomerAbout } from '@/src/components/product-customer/pages/ProductCustomerAbout';
import { loadPublicWebsitePage } from '@/src/lib/website/loadPublicPage';
import { loadProductCustomerContext } from '@/src/services/productCustomerContext';
import { isNewProductStagingForRequest } from '@/src/lib/product/stagingProductMode.server';

export const metadata = {
  title: 'About',
};

export const dynamic = 'force-dynamic';

export default async function AboutPage() {
  if (await isNewProductStagingForRequest()) {
    const ctx = await loadProductCustomerContext();
    return (
      <ProductCustomerChrome>
        <ProductCustomerAbout branding={ctx.branding} />
      </ProductCustomerChrome>
    );
  }

  const { document, snapshot, pgs, featuredPgs } = await loadPublicWebsitePage('about');
  return (
    <WebsitePageRenderer document={document} snapshot={snapshot} pgs={pgs} featuredPgs={featuredPgs} />
  );
}