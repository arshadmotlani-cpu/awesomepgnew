/**
 * Cross-room transfer meter column — deploy before enforcing evidence gate.
 */
import { sql } from 'drizzle-orm';
import { db } from '@/src/db/client';

let readyPromise: Promise<boolean> | null = null;

export function roomChangeTransferMeterSchemaReady(): Promise<boolean> {
  readyPromise ??= db
    .execute<{ ready: boolean }>(sql`
      SELECT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'room_change_requests'
          AND column_name = 'transfer_meter_log_id'
      ) AS ready
    `)
    .then((rows) => Boolean(rows[0]?.ready));
  return readyPromise;
}

export async function roomTransferMeterReadingsReady(): Promise<boolean> {
  // Not cached while false, so the feature switches on as soon as the migration runs.
  if (readingsReady) return true;
  const rows = await db.execute<{ ready: boolean }>(sql`
    SELECT to_regclass('public.room_transfer_meter_readings') IS NOT NULL AS ready
  `);
  readingsReady = Boolean(rows[0]?.ready);
  return readingsReady;
}

let readingsReady = false;
