import 'server-only';

import { headers } from 'next/headers';
import {
  isNewProductStagingFromHeaders,
  isNewProductStagingHost,
  requestHostnameFromHeaders,
} from '@/src/lib/product/stagingProductMode';

export async function isNewProductStagingForRequest(): Promise<boolean> {
  const h = await headers();
  return isNewProductStagingFromHeaders(h);
}

export { isNewProductStagingHost, requestHostnameFromHeaders };