import { ResidentAccountPage } from '@/src/components/customer/account/ResidentAccountPage';
import { parseResidentPaymentsSub } from '@/src/lib/accountNavigation';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Bills' };

export default async function ResidentBillsPage(props: PageProps<'/account/bills'>) {
  const search = await props.searchParams;
  const paymentsSub = parseResidentPaymentsSub(typeof search.pay === 'string' ? search.pay : undefined);
  return (
    <ResidentAccountPage next="/account/bills" title="Bills" staySub="payments" paymentsSub={paymentsSub} />
  );
}
