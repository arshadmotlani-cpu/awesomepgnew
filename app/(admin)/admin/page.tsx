import { redirect } from 'next/navigation';
import { ProductOwnerHome } from '@/src/components/product-owner/ProductOwnerHome';
import { isNewProductStagingForRequest } from '@/src/lib/product/stagingProductMode.server';
import { loadProductOwnerDashboardCounts } from '@/src/services/productOwnerDashboard';
import { loadOwnerSetupState } from '@/src/services/productOwnerSetup';
import { requireAdminSession } from '@/src/lib/auth/guards';

export default async function AdminHomeRedirect({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (await isNewProductStagingForRequest()) {
    const session = await requireAdminSession('/admin');
    const [counts, setupState] = await Promise.all([
      loadProductOwnerDashboardCounts(),
      loadOwnerSetupState(session),
    ]);
    return <ProductOwnerHome counts={counts} setup={setupState.progress} />;
  }

  const sp = await searchParams;
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(sp)) {
    if (typeof value === 'string') qs.set(key, value);
    else if (Array.isArray(value)) value.forEach((v) => qs.append(key, v));
  }
  const query = qs.toString();
  redirect(query ? `/admin/overview?${query}` : '/admin/overview');
}
