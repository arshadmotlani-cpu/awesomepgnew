import { WebsitePageRenderer } from '@/src/components/customer/website/WebsitePageRenderer';
import { loadPublicWebsitePage } from '@/src/lib/website/loadPublicPage';

export const metadata = {
  title: 'About · Trust & safety',
};

export const dynamic = 'force-dynamic';

export default async function AboutPage() {
  const { document, snapshot, pgs, featuredPgs } = await loadPublicWebsitePage('about');
  return (
    <WebsitePageRenderer document={document} snapshot={snapshot} pgs={pgs} featuredPgs={featuredPgs} />
  );
}
