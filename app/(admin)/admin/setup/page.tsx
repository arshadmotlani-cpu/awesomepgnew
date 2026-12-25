import { ProductOwnerSetup } from '@/src/components/product-owner/ProductOwnerSetup';

export const dynamic = 'force-dynamic';

export default function ProductOwnerSetupPage() {
  return (
    <div className="space-y-2">
      <h2 className="text-xl font-semibold">Setup</h2>
      <ProductOwnerSetup />
    </div>
  );
}