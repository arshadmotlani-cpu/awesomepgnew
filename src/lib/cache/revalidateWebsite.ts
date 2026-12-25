import { revalidatePath } from 'next/cache';
import { cacheKeys } from '@/src/lib/cache/keys';
import { invalidateMemoryKey } from '@/src/lib/cache/readThrough';
import { getRedisClient } from '@/src/lib/cache/client';
import { invalidatePublicPgCache } from '@/src/lib/cache/invalidate';

const PUBLIC_WEBSITE_PATHS = ['/', '/explore', '/facilities', '/services', '/about', '/contact', '/pgs', '/enquiry', '/content'];

export async function revalidatePublishedWebsite(): Promise<void> {
  try {
    for (const path of PUBLIC_WEBSITE_PATHS) revalidatePath(path);
    revalidatePath('/account/home');
  } catch {
    // CLI / scripts
  }
  invalidateMemoryKey(cacheKeys.publicWebsiteSnapshot());
  const redis = getRedisClient();
  if (redis) {
    try {
      await redis.del(cacheKeys.publicWebsiteSnapshot());
    } catch {
      // cache miss on next read
    }
  }
  await invalidatePublicPgCache();
}
