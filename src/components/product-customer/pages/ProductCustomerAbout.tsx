import { ProductEmptyState } from '@/src/components/product-customer/ProductEmptyState';
import type { WebsiteBranding } from '@/src/lib/website/types';

type Props = {
  branding: WebsiteBranding;
};

export function ProductCustomerAbout({ branding }: Props) {
  const hasStory = Boolean(branding.siteEmail || branding.sitePhone);
  return (
    <div className="space-y-6 px-4 py-8">
      <h1 className="text-2xl font-bold tracking-tight">About</h1>
      {hasStory ? (
        <div className="product-card space-y-3 p-6 text-sm leading-relaxed text-[var(--pc-muted)]">
          <p>
            We run premium paying-guest homes with a focus on clarity, comfort, and honest communication.
            Content on this page is managed by the owner in the workspace.
          </p>
        </div>
      ) : (
        <ProductEmptyState
          title="About content not published"
          description="The owner can add contact and branding in Setup, and expand site copy from the Site area."
        />
      )}
    </div>
  );
}