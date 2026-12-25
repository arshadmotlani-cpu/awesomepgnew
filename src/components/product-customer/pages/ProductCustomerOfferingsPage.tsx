import { ProductEmptyState } from '@/src/components/product-customer/ProductEmptyState';
import type { WebsiteOffering } from '@/src/lib/website/types';

type Props = {
  title: string;
  intro: string;
  items: WebsiteOffering[];
};

export function ProductCustomerOfferingsPage({ title, intro, items }: Props) {
  return (
    <div className="space-y-6 px-4 py-8">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        <p className="mt-1 text-sm leading-relaxed text-[var(--pc-muted)]">{intro}</p>
      </header>
      {items.length === 0 ? (
        <ProductEmptyState
          title={`No ${title.toLowerCase()} yet`}
          description="The owner can add these in the workspace Setup area. Nothing is shown until configured."
        />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {items.map((item) => (
            <li key={item.id} className="product-card p-5">
              <p className="font-semibold">{item.title}</p>
              <p className="mt-2 text-sm leading-relaxed text-[var(--pc-muted)]">{item.body}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}