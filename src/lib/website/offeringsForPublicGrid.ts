import type { WebsiteOffering } from '@/src/lib/website/types';

export function offeringsForPublicGrid(
  offerings: WebsiteOffering[],
  category: 'facility' | 'service',
): WebsiteOffering[] {
  return offerings.filter(
    (item) => item.enabled && (item.category === category || item.category === 'custom'),
  );
}