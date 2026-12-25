import { WebsitePageRenderer } from '@/src/components/customer/website/WebsitePageRenderer';
import { loadPublicWebsitePage } from '@/src/lib/website/loadPublicPage';

export const metadata = {
  title: 'Explore PGs',
  description: 'Discover published Awesome PG properties with live bed availability.',
};

export const dynamic = 'force-dynamic';

export default async function ExplorePage() {
  const { document, snapshot, pgs, featuredPgs } = await loadPublicWebsitePage('explore');
  return (
    <WebsitePageRenderer document={document} snapshot={snapshot} pgs={pgs} featuredPgs={featuredPgs} />
  );
}
