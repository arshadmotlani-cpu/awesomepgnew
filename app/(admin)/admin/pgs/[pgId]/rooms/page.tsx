import { notFound } from 'next/navigation';
import { ClearPgOccupancyButton } from '@/src/components/admin/ClearPgOccupancyButton';
import { MarkPgFullyOccupiedButton } from '@/src/components/admin/MarkPgFullyOccupiedButton';
import { PgRoomOperationsPanel } from '@/src/components/admin/PgRoomOperationsPanel';
import { loadRoomElectricityPendingForPg } from '@/src/lib/billing/roomElectricityPendingAdmin';
import { RoomElectricityPendingWarningCard } from '@/src/components/admin/electricity/RoomElectricityPendingWarningCard';
import { requireAdminPagePermission } from '@/src/lib/auth/guards';
import { isBlobPublicConfigured } from '@/src/lib/storage/blob';
import { getPgAvailabilitySummary } from '@/src/services/availabilityService';
import {
  getArchivedBedCodesByRoom,
  getOccupiedBedIdsForPg,
  getPgInventory,
} from '@/src/services/pgInventory';
import { getPgForAdmin } from '@/src/services/pgAdmin';
import { loadRoomExitQueuesForPg } from '@/src/lib/exit/loadRoomExitQueue';
import { getRoomIntegrityReportForPg } from '@/src/services/roomIntegrityValidator';
import { getScheduledRoomConfigurationsByRoomForPg } from '@/src/services/roomConfigurationSchedule';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export default async function PgRoomsPage({ params }: { params: Promise<{ pgId: string }> }) {
  const session = await requireAdminPagePermission('pgs:write');
  const { pgId } = await params;
  const pg = await getPgForAdmin(pgId, session);
  if (!pg) notFound();

  const [inventory, archivedBedCodesByRoom, occupiedBedIds] = await Promise.all([
    getPgInventory(session, pgId),
    getArchivedBedCodesByRoom(session, pgId),
    getOccupiedBedIdsForPg(session, pgId),
  ]);
  const availabilitySummary = await getPgAvailabilitySummary(pgId);
  const integrityReport = await getRoomIntegrityReportForPg(pgId);
  const electricityPending = await loadRoomElectricityPendingForPg({ pgId });
  const roomExitQueues = await loadRoomExitQueuesForPg(pgId);
  const scheduledByRoom = await getScheduledRoomConfigurationsByRoomForPg(pgId);
  const scheduledConfigurationsByRoom = Object.fromEntries(scheduledByRoom);

  return (
    <section>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-zinc-500">Beds, per-room rent, and sharing capacity.</p>
        <div className="flex flex-wrap items-center gap-2">
          <ClearPgOccupancyButton pgId={pgId} pgName={pg.name} />
          <MarkPgFullyOccupiedButton pgId={pgId} pgName={pg.name} />
        </div>
      </div>
      {electricityPending.length > 0 ? (
        <div className="mb-4 space-y-3">
          {electricityPending.map((room) => (
            <RoomElectricityPendingWarningCard key={room.roomId} room={room} />
          ))}
        </div>
      ) : null}
      <PgRoomOperationsPanel
        pgId={pgId}
        pgSlug={pg.slug}
        floors={inventory.floors}
        beds={inventory.beds}
        blobUploadConfigured={isBlobPublicConfigured()}
        availabilitySummary={availabilitySummary}
        roomIntegrity={integrityReport.rooms}
        roomExitQueues={roomExitQueues}
        archivedBedCodesByRoom={archivedBedCodesByRoom}
        occupiedBedIds={[...occupiedBedIds]}
        scheduledConfigurationsByRoom={scheduledConfigurationsByRoom}
      />
    </section>
  );
}
