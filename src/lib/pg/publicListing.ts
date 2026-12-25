import { and, eq, type SQL } from 'drizzle-orm';
import { pgs } from '@/src/db/schema';
import type { PgPublicListingStatus } from '@/src/db/schema/enums';

export const PG_PUBLIC_LISTING_STATUSES = ['draft', 'published', 'unpublished'] as const;

export function isPgPublicListingStatus(value: string): value is PgPublicListingStatus {
  return (PG_PUBLIC_LISTING_STATUSES as readonly string[]).includes(value);
}

/** Rows eligible for the public customer website (Explore, home cards, legacy public list). */
export function publicPgListingWhere(extra?: SQL): SQL {
  const base = and(eq(pgs.isActive, true), eq(pgs.publicListingStatus, 'published'))!;
  return extra ? and(base, extra)! : base;
}