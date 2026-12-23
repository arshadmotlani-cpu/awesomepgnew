import { desc, inArray } from 'drizzle-orm';
import { db } from '@/src/db/client';
import { roomChangeRequests, roomTransferMeterReadings } from '@/src/db/schema';
import { crossRoomTransferRequired } from '@/src/lib/roomTransfer/roomChangeTransferMeterEvidence';
import { roomTransferMeterReadingsReady } from '@/src/lib/roomTransfer/roomChangeTransferMeterSchema';

/** What the resident sees for their own open cross-room requests. */
export async function loadResidentTransferMeterStatus(
  requestIds: string[],
): Promise<Map<string, { verified: boolean; submittedUnits: number | null }>> {
  const result = new Map<string, { verified: boolean; submittedUnits: number | null }>();
  if (requestIds.length === 0 || !(await roomTransferMeterReadingsReady())) return result;

  const [requests, readings] = await Promise.all([
    db
      .select({
        id: roomChangeRequests.id,
        fromBedId: roomChangeRequests.fromBedId,
        toBedId: roomChangeRequests.toBedId,
      })
      .from(roomChangeRequests)
      .where(inArray(roomChangeRequests.id, requestIds)),
    db
      .select()
      .from(roomTransferMeterReadings)
      .where(inArray(roomTransferMeterReadings.roomChangeRequestId, requestIds))
      .orderBy(desc(roomTransferMeterReadings.createdAt)),
  ]);

  for (const request of requests) {
    if (!(await crossRoomTransferRequired(request.fromBedId, request.toBedId))) continue;
    const own = readings.filter((r) => r.roomChangeRequestId === request.id);
    const submitted = own.find((r) => r.source === 'resident');
    result.set(request.id, {
      verified: own.some((r) => r.source === 'staff' && r.readingKind === 'old_room_closing'),
      submittedUnits: submitted ? Number(submitted.units) : null,
    });
  }
  return result;
}
