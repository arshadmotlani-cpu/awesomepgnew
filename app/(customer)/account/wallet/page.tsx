import { ResidentAccountPage } from '@/src/components/customer/account/ResidentAccountPage';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Wallet' };

export default async function ResidentWalletPage() {
  return <ResidentAccountPage next="/account/wallet" title="Wallet" staySub="wallet" />;
}
