import { ProductOwnerSetupWizard } from '@/src/components/product-owner/ProductOwnerSetupWizard';
import type { OwnerPropertySummary } from '@/src/services/productOwnerSetup';
import type { WebsiteBranding } from '@/src/lib/website/types';

type Props = {
  branding: WebsiteBranding;
  properties: OwnerPropertySummary[];
};

export function ProductOwnerSetup({ branding, properties }: Props) {
  return <ProductOwnerSetupWizard branding={branding} properties={properties} />;
}