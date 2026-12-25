import { notFound } from 'next/navigation';
import { ProductOwnerSetup } from '@/src/components/product-owner/ProductOwnerSetup';
import { requireAdminSession } from '@/src/lib/auth/guards';
import { isNewProductStagingForRequest } from '@/src/lib/product/stagingProductMode.server';
import { loadOwnerSetupState } from '@/src/services/productOwnerSetup';

export const dynamic = 'force-dynamic';

export default async function ProductOwnerSetupPage() {
  if (!(await isNewProductStagingForRequest())) notFound();
  const session = await requireAdminSession('/admin/setup');
  if (session.role !== 'super_admin') notFound();
  const state = await loadOwnerSetupState(session);
  return (
    <div className="space-y-2">
      <h2 className="text-xl font-semibold">Setup</h2>
      <p className="text-sm text-[var(--po-muted)]">
        Step {state.progress.completedSteps} of {state.progress.totalSteps} complete.
      </p>
      <ProductOwnerSetup branding={state.branding} properties={state.properties} />
    </div>
  );
}