import { PostLoginRouteObserver } from '@/src/components/customer/account/PostLoginRouteObserver';
import { ResidentAccountIncompletePanel } from '@/src/components/customer/account/ResidentAccountIncompletePanel';
import { ResidentPortalCoreErrorPanel } from '@/src/components/customer/account/ResidentPortalCoreErrorPanel';
import { ResidentStaySection } from '@/src/components/customer/account/ResidentStaySection';
import { requireCustomerSession } from '@/src/lib/auth/guards';
import type { ResidentPaymentsSub, ResidentStaySub } from '@/src/lib/accountNavigation';
import { loadResidentAccountContextSafe } from '@/src/services/residentAccountContextSafe';

export async function ResidentAccountPage({
  next,
  title,
  staySub,
  paymentsSub = 'due',
}: {
  next: string;
  title: string;
  staySub: ResidentStaySub;
  paymentsSub?: ResidentPaymentsSub;
}) {
  const session = await requireCustomerSession(next);
  const contextLoad = await loadResidentAccountContextSafe(session.customerId, session.email);

  if (!contextLoad.ok) {
    return (
      <main className="mx-auto max-w-lg px-4 py-12">
        <PostLoginRouteObserver
          step={`${next.replaceAll('/', '_')}_context_failed`}
          customerId={session.customerId}
          email={session.email}
          extra={{ reason: contextLoad.reason, error: contextLoad.errorMessage }}
        />
        {contextLoad.reason === 'not_found' ? (
          <p className="text-sm text-rose-700">Account not found.</p>
        ) : contextLoad.reason === 'incomplete' ? (
          <ResidentAccountIncompletePanel />
        ) : (
          <ResidentPortalCoreErrorPanel />
        )}
      </main>
    );
  }

  return (
    <main className="apg-resident-portal-main mx-auto w-full max-w-4xl px-4 py-10 sm:px-6">
      <header className="apg-resident-page-header mb-5 max-md:mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">{title}</h1>
      </header>
      <ResidentStaySection
        preloaded={contextLoad.ctx}
        customerId={session.customerId}
        staySub={staySub}
        paymentsSub={paymentsSub}
      />
    </main>
  );
}
