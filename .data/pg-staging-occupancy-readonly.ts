import { loadPgStagingEnv } from '../scripts/load-pg-staging-env.ts';

loadPgStagingEnv();
process.env.PG_STAGING_SEED = '1';

async function main() {
  const { assertPgStagingDatabaseIsolated } = await import('../src/lib/db/pgStagingSafety.ts');
  assertPgStagingDatabaseIsolated();
  const { db } = await import('../src/db/client.ts');
  const schema = await import('../src/db/schema/index.ts');

  const pgs = await db.select({ id: schema.pgs.id, slug: schema.pgs.slug }).from(schema.pgs);
  const floors = await db.select({ id: schema.floors.id, pgId: schema.floors.pgId }).from(schema.floors);
  const rooms = await db
    .select({ id: schema.rooms.id, floorId: schema.rooms.floorId, roomNumber: schema.rooms.roomNumber })
    .from(schema.rooms);
  const beds = await db
    .select({
      id: schema.beds.id,
      roomId: schema.beds.roomId,
      bedCode: schema.beds.bedCode,
      status: schema.beds.status,
    })
    .from(schema.beds);
  const reservations = await db
    .select({
      bookingId: schema.bedReservations.bookingId,
      bedId: schema.bedReservations.bedId,
      status: schema.bedReservations.status,
      kind: schema.bedReservations.kind,
    })
    .from(schema.bedReservations);
  const bookings = await db
    .select({
      id: schema.bookings.id,
      status: schema.bookings.status,
      customerId: schema.bookings.customerId,
      bookingCode: schema.bookings.bookingCode,
    })
    .from(schema.bookings);
  const transfers = await db
    .select({
      id: schema.roomChangeRequests.id,
      status: schema.roomChangeRequests.status,
      fromBedId: schema.roomChangeRequests.fromBedId,
      toBedId: schema.roomChangeRequests.toBedId,
      workflowState: schema.roomChangeRequests.workflowState,
    })
    .from(schema.roomChangeRequests);

  const floorById = new Map(floors.map((row) => [row.id, row]));
  const pgById = new Map(pgs.map((row) => [row.id, row]));
  const roomById = new Map(rooms.map((row) => [row.id, row]));

  process.stdout.write(
    `${JSON.stringify({
      beds: beds.map((bed) => {
        const room = roomById.get(bed.roomId);
        const floor = room ? floorById.get(room.floorId) : undefined;
        const pg = floor ? pgById.get(floor.pgId) : undefined;
        return { pg: pg?.slug, room: room?.roomNumber, bed: bed.bedCode, status: bed.status };
      }),
      bookings,
      reservations,
      transfers,
    })}\n`,
  );
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err instanceof Error ? err.message : 'query failed');
    process.exit(1);
  });
