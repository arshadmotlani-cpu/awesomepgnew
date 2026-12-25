import Link from 'next/link';
import { ProductOwnerSignOut } from '@/src/components/product-owner/ProductOwnerSignOut';

type Props = {
  adminName: string;
  adminEmail: string;
};

export function ProductOwnerAccount({ adminName, adminEmail }: Props) {
  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-[var(--po-border)] bg-[var(--po-surface)] p-6 shadow-sm">
        <h2 className="text-lg font-semibold">Account</h2>
        <p className="mt-1 text-sm text-[var(--po-muted)]">{adminName}</p>
        <p className="text-sm text-[var(--po-muted)]">{adminEmail}</p>
        <div className="mt-6">
          <ProductOwnerSignOut />
        </div>
        <p className="mt-4 text-xs text-[var(--po-muted)]">
          Staging demo sign-in is Owner-only until business data assembly is authorized.
        </p>
      </section>
      <p className="text-center text-sm">
        <Link href="/" className="text-[var(--po-accent)] underline">
          View customer site
        </Link>
      </p>
    </div>
  );
}