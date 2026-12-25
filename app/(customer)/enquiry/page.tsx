import { redirect } from 'next/navigation';

export const metadata = { title: 'Schedule a visit' };
export const dynamic = 'force-dynamic';

export default async function EnquiryPage(props: PageProps<'/enquiry'>) {
  const search = await props.searchParams;
  const pg = typeof search.pg === 'string' ? `?pg=${encodeURIComponent(search.pg)}` : '';
  redirect(`/contact${pg}`);
}
