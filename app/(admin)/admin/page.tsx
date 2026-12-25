import { redirect } from 'next/navigation';
import { ProductOwnerHome } from '@/src/components/product-owner/ProductOwnerHome';
import { isNewProductStagingForRequest } from '@/src/lib/product/stagingProductMode.server';
import { loadProductOwnerDashboardCounts } from '@/src/services/productOwnerDashboard';

export default async function AdminHomeRedirect({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (await isNewProductStagingForRequest()) {
    const counts = await loadProductOwnerDashboardCounts();
    return <ProductOwnerHome counts={counts} />;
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
