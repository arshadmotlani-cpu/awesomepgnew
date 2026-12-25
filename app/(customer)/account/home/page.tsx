import { ResidentAccountPage } from '@/src/components/customer/account/ResidentAccountPage';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Home' };

export default async function ResidentHomePage() {
  return <ResidentAccountPage next="/account/home" title="Home" staySub="overview" />;
}
