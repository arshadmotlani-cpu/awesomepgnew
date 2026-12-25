import { WebsitePageRenderer } from '@/src/components/customer/website/WebsitePageRenderer';
import { loadPublicWebsitePage } from '@/src/lib/website/loadPublicPage';

export const metadata = {
  title: 'Services',
  description: 'Daily cleaning, laundry, WiFi, and transparent billing included with an Awesome PG stay.',
};

export const dynamic = 'force-dynamic';

export default async function ServicesPage() {
  const { document, snapshot, pgs, featuredPgs } = await loadPublicWebsitePage('services');
  return (
    <WebsitePageRenderer document={document} snapshot={snapshot} pgs={pgs} featuredPgs={featuredPgs} />
  );
}
