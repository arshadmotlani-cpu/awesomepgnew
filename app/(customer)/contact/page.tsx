import Link from 'next/link';
import { ApgCard } from '@/src/components/customer/design-system/ApgCard';
import { EnquiryForm } from '@/src/components/customer/EnquiryForm';
import { WebsitePageRenderer } from '@/src/components/customer/website/WebsitePageRenderer';
import { loadPublicWebsitePage } from '@/src/lib/website/loadPublicPage';

export const metadata = { title: 'Contact' };
export const dynamic = 'force-dynamic';

export default async function ContactPage(props: PageProps<'/contact'>) {
  const search = await props.searchParams;
  const initialPg = typeof search.pg === 'string' ? search.pg : undefined;
  const { document, snapshot, pgs, featuredPgs } = await loadPublicWebsitePage('contact');
  const enquiryPgs = pgs.map((pg) => ({
    name: pg.name,
    contactPhone: pg.contactPhone,
    contactWhatsapp: pg.contactWhatsapp,
  }));

  return (
    <div>
      <WebsitePageRenderer document={document} snapshot={snapshot} pgs={pgs} featuredPgs={featuredPgs} />
      <div className="mx-auto w-full max-w-lg px-4 pb-16 sm:px-6">
        <ApgCard tier="card" className="space-y-4 p-6">
          {enquiryPgs.length > 0 ? (
            <EnquiryForm pgs={enquiryPgs} initialPg={initialPg} />
          ) : (
            <p className="text-sm text-apg-silver">No published PGs are available to enquire about right now.</p>
          )}
          <Link href="/pgs" className="block text-center text-sm text-apg-cyan hover:text-apg-orange">
            Or browse PGs online →
          </Link>
        </ApgCard>
      </div>
    </div>
  );
}
