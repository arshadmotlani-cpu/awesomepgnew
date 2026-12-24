import Link from 'next/link';
import { ApgCard } from '@/src/components/customer/design-system/ApgCard';
import { EnquiryForm } from '@/src/components/customer/EnquiryForm';
import { listPublicPgs } from '@/src/services/publicPgReadCache';

export const metadata = { title: 'Schedule a visit' };
export const dynamic = 'force-dynamic';

export default async function EnquiryPage(props: PageProps<'/enquiry'>) {
  const search = await props.searchParams;
  const initialPg = typeof search.pg === 'string' ? search.pg : undefined;
  const pgsResult = await listPublicPgs();
  const pgs = (pgsResult.ok ? pgsResult.data : []).map((pg) => ({
    name: pg.name,
    contactPhone: pg.contactPhone,
    contactWhatsapp: pg.contactWhatsapp,
  }));

  return (
    <div className="apg-aurora mx-auto w-full max-w-lg px-4 py-12 sm:px-6">
      <h1 className="text-2xl font-semibold text-white">Schedule a visit</h1>
      <p className="mt-2 text-sm text-apg-silver">
        No login required. Tell us which PG you&apos;re interested in and we&apos;ll arrange a
        walkthrough.
      </p>
      <ApgCard tier="card" className="mt-8 space-y-4 p-6">
        {pgs.length > 0 ? (
          <EnquiryForm pgs={pgs} initialPg={initialPg} />
        ) : (
          <p className="text-sm text-apg-silver">No published PGs are available to enquire about right now.</p>
        )}
        <Link href="/pgs" className="block text-center text-sm text-apg-cyan hover:text-apg-orange">
          Or browse PGs online →
        </Link>
      </ApgCard>
    </div>
  );
}
