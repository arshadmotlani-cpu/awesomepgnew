import { WebsitePageRenderer } from '@/src/components/customer/website/WebsitePageRenderer';
import { loadPublicWebsitePage } from '@/src/lib/website/loadPublicPage';
import { WEBSITE_PAGE_SLUGS } from '@/src/lib/website/types';
import { notFound } from 'next/navigation';

export const dynamic = 'force-dynamic';

type Props = PageProps<'/content/[slug]'>;

export async function generateMetadata(props: Props) {
  const { slug } = await props.params;
  if ((WEBSITE_PAGE_SLUGS as readonly string[]).includes(slug)) {
    return { title: 'Not found' };
  }
  const { title } = await loadPublicWebsitePage(slug);
  return { title: `${title} · Awesome PG` };
}

export default async function CmsContentPage(props: Props) {
  const { slug } = await props.params;
  if ((WEBSITE_PAGE_SLUGS as readonly string[]).includes(slug)) notFound();
  const { document, snapshot, pgs, featuredPgs } = await loadPublicWebsitePage(slug);
  return (
    <WebsitePageRenderer document={document} snapshot={snapshot} pgs={pgs} featuredPgs={featuredPgs} />
  );
}