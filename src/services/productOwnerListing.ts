import 'server-only';

import { and, eq, isNull } from 'drizzle-orm';
import { db } from '@/src/db/client';
import { pgs } from '@/src/db/schema';
import type { PgPublicListingStatus } from '@/src/db/schema/enums';
import { adminCanAccessPg } from '@/src/lib/auth/roles';
import type { AdminSession } from '@/src/lib/auth/session';
import { isPgPublicListingStatus } from '@/src/lib/pg/publicListing';
import { invalidatePublicPgCache } from '@/src/lib/cache/invalidate';

export async function setOwnerPropertyPublicListingStatus(
  session: AdminSession,
  input: { pgId: string; status: PgPublicListingStatus },
): Promise<void> {
  if (session.role !== 'super_admin') {
    throw new Error('Only the owner can publish public listings.');
  }
  if (!isPgPublicListingStatus(input.status)) {
    throw new Error('Invalid listing status.');
  }
  if (!adminCanAccessPg(session, input.pgId)) {
    throw new Error('You do not have access to this property.');
  }

  const [row] = await db
    .select({ slug: pgs.slug })
    .from(pgs)
    .where(and(eq(pgs.id, input.pgId), isNull(pgs.archivedAt)))
    .limit(1);
  if (!row) throw new Error('Property not found.');

  await db
    .update(pgs)
    .set({
      publicListingStatus: input.status,
      updatedAt: new Date(),
    })
    .where(eq(pgs.id, input.pgId));

  await invalidatePublicPgCache({ pgSlug: row.slug, pgId: input.pgId });
}