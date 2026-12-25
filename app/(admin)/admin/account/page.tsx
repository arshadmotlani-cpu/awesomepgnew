import { ProductOwnerAccount } from '@/src/components/product-owner/ProductOwnerAccount';
import { requireAdminSession } from '@/src/lib/auth/guards';

export const dynamic = 'force-dynamic';

export default async function ProductOwnerAccountPage() {
  const session = await requireAdminSession('/admin/account');
  return (
    <div className="space-y-2">
      <h2 className="text-xl font-semibold">Account</h2>
      <ProductOwnerAccount adminName={session.fullName} adminEmail={session.email} />
    </div>
  );
}