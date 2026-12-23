import { sql } from 'drizzle-orm';
import { date, index, numeric, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { meterLogs } from './meterLogs';
import { roomChangeRequests } from './roomChangeRequests';
import { rooms } from './rooms';

export const roomTransferMeterReadings = pgTable(
  'room_transfer_meter_readings',
  {
    id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
    roomChangeRequestId: uuid('room_change_request_id')
      .notNull()
      .references(() => roomChangeRequests.id, { onDelete: 'restrict' }),
    roomId: uuid('room_id')
      .notNull()
      .references(() => rooms.id, { onDelete: 'restrict' }),
    readingKind: text('reading_kind')
      .$type<'old_room_closing' | 'new_room_opening'>()
      .notNull(),
    source: text('source').$type<'resident' | 'staff'>().notNull(),
    units: numeric('units', { precision: 10, scale: 2 }).notNull(),
    photoUrl: text('photo_url'),
    readingDate: date('reading_date').notNull(),
    recordedById: uuid('recorded_by_id').notNull(),
    /** Set on the staff old-room closing row that billing reads. */
    meterLogId: uuid('meter_log_id').references(() => meterLogs.id, { onDelete: 'restrict' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('room_transfer_meter_readings_request_idx').on(t.roomChangeRequestId, t.createdAt)],
);

export type RoomTransferMeterReading = typeof roomTransferMeterReadings.$inferSelect;
