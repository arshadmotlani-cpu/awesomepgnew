import { WebsitePageRenderer } from '@/src/components/customer/website/WebsitePageRenderer';
import { ProductCustomerChrome } from '@/src/components/product-customer/ProductCustomerChrome';
import { ProductCustomerExplore } from '@/src/components/product-customer/pages/ProductCustomerExplore';
import { loadPublicWebsitePage } from '@/src/lib/website/loadPublicPage';
import { loadProductCustomerContext } from '@/src/services/productCustomerContext';
import { isNewProductStagingForRequest } from '@/src/lib/product/stagingProductMode.server';

export const metadata = {
  title: 'Explore',
  description: 'Discover paying-guest properties.',
};

export const dynamic = 'force-dynamic';

export default async function ExplorePage() {
  if (await isNewProductStagingForRequest()) {
    const ctx = await loadProductCustomerContext();
    return (
      <ProductCustomerChrome>
        <ProductCustomerExplore properties={ctx.properties} />
      </ProductCustomerChrome>
    );
  }

  const { document, snapshot, pgs, featuredPgs } = await loadPublicWebsitePage('explore');
  return (
    <WebsitePageRenderer document={document} snapshot={snapshot} pgs={pgs} featuredPgs={featuredPgs} />
  );
}