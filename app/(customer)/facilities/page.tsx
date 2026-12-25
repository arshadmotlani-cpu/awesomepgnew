import { WebsitePageRenderer } from '@/src/components/customer/website/WebsitePageRenderer';
import { loadPublicWebsitePage } from '@/src/lib/website/loadPublicPage';

export const metadata = {
  title: 'Facilities',
  description: 'Gaming zones, chill rooms, cleaning, laundry, and the amenities Awesome PG actually provides.',
};

export const dynamic = 'force-dynamic';

export default async function FacilitiesPage() {
  const { document, snapshot, pgs, featuredPgs } = await loadPublicWebsitePage('facilities');
  return (
    <WebsitePageRenderer document={document} snapshot={snapshot} pgs={pgs} featuredPgs={featuredPgs} />
  );
}
