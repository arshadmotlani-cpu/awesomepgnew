import { redirect } from 'next/navigation';
import { requireCustomerSession } from '@/src/lib/auth/guards';
import {
  customerHasResidentPortalAccess,
  getOpenReserveBookingCode,
} from '@/src/lib/residents/residentPortalAccess';

export default async function ResidentWalletLayout({ children }: { children: React.ReactNode }) {
  const session = await requireCustomerSession('/account/wallet');
  const hasAccess = await customerHasResidentPortalAccess(session.customerId);
  if (hasAccess) return children;
  const openReserveCode = await getOpenReserveBookingCode(session.customerId);
  if (openReserveCode) redirect(`/booking/${encodeURIComponent(openReserveCode)}`);
  redirect('/account/bookings');
}
