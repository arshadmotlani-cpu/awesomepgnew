import { SiteFooter } from '@/src/components/customer/SiteFooter';
import { SiteHeader } from '@/src/components/customer/SiteHeader';
import { WhatsAppSupportButton } from '@/src/components/customer/WhatsAppSupportButton';
import { ResidentBottomNav } from '@/src/components/customer/ResidentBottomNav';
import { CustomerSessionRefresh } from '@/src/components/auth/CustomerSessionRefresh';
import { ImpersonationBanner } from '@/src/components/auth/ImpersonationBanner';
import { ImpersonationDebugPanel } from '@/src/components/auth/ImpersonationDebugPanel';
import { PostLoginGlobalErrorObserver } from '@/src/components/customer/account/PostLoginGlobalErrorObserver';
import { WorldShell } from '@/src/components/world';
import { getActiveImpersonationContext } from '@/src/lib/auth/impersonation';
import { getCustomerSession } from '@/src/lib/auth/session';
import { customerHasResidentPortalAccess } from '@/src/lib/residents/residentPortalAccess';
import { isNewProductStagingForRequest } from '@/src/lib/product/stagingProductMode.server';

export default async function CustomerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (await isNewProductStagingForRequest()) {
    return children;
  }

  const [impersonation, customerSession] = await Promise.all([
    getActiveImpersonationContext(),
    getCustomerSession(),
  ]);
  const resident = customerSession
    ? await customerHasResidentPortalAccess(customerSession.customerId)
    : false;

  return (
    <div className={`apg-customer-shell flex min-h-screen flex-col bg-apg-charcoal ${resident ? 'pb-24 md:pb-0' : ''}`}>
      {impersonation ? <ImpersonationBanner context={impersonation} /> : null}
      <SiteHeader />
      <CustomerSessionRefresh />
      <PostLoginGlobalErrorObserver />
      <main className="flex-1">
        <WorldShell>{children}</WorldShell>
      </main>
      <SiteFooter />
      <WhatsAppSupportButton />
      {resident ? <ResidentBottomNav /> : null}
      {impersonation ? (
        <ImpersonationDebugPanel
          context={impersonation}
          customerSessionId={customerSession?.sessionId ?? null}
          sessionExpiresAt={customerSession?.expiresAt.toISOString() ?? null}
        />
      ) : null}
    </div>
  );
}
