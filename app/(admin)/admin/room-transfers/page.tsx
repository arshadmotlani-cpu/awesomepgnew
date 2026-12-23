import { notFound } from 'next/navigation';
import { PageHeader } from '@/src/components/admin/PageHeader';
import { CancelRoomTransferForm } from '@/src/components/admin/roomTransfers/CancelRoomTransferForm';
import { VerifyRoomTransferForm } from '@/src/components/admin/roomTransfers/VerifyRoomTransferForm';
import { requireAdminSession } from '@/src/lib/auth/guards';
import {
  canVerifyRoomTransfers,
  listPendingRoomTransfers,
} from '@/src/services/roomTransferMeterVerification';

export const dynamic = 'force-dynamic';

export default async function AdminRoomTransfersPage() {
  const session = await requireAdminSession('/admin/room-transfers');
  if (!canVerifyRoomTransfers(session)) notFound();
  const transfers = await listPendingRoomTransfers(session);

  return (
    <>
      <PageHeader
        title="Room transfers"
        description="Read both meters on the day of the move. The resident moves once you verify."
      />
      {transfers.length === 0 ? (
        <p className="text-sm text-zinc-400">No room transfers are waiting for meter readings.</p>
      ) : (
        <ul className="space-y-4">
          {transfers.map((t) => (
            <li key={t.requestId} className="rounded-xl border border-white/10 p-4">
              <p className="font-semibold">
                {t.customerName} · {t.pgName} · Room {t.fromRoomNumber} → Room {t.toRoomNumber}
              </p>
              {t.needsIntervention ? (
                <p className="mt-1 text-sm font-semibold text-amber-200">
                  Needs staff action — more than 72 hours without verified meter readings. Verify
                  the readings or cancel the transfer.
                </p>
              ) : null}
              <p className="mt-1 text-sm text-zinc-400">
                Scheduled {t.scheduledTransferDate}
                {t.residentReading ? (
                  <>
                    {' '}
                    · Resident sent {t.residentReading.units}
                    {t.residentReading.photoHref ? (
                      <>
                        {' '}
                        (
                        <a
                          href={t.residentReading.photoHref}
                          target="_blank"
                          rel="noreferrer"
                          className="underline"
                        >
                          photo
                        </a>
                        )
                      </>
                    ) : null}
                  </>
                ) : (
                  ' · No resident reading yet'
                )}
              </p>
              {t.dueNow ? (
                <VerifyRoomTransferForm
                  requestId={t.requestId}
                  verified={t.verified}
                  closingBaselineUnits={t.closingBaselineUnits}
                  openingBaselineUnits={t.openingBaselineUnits}
                  suggestedClosingUnits={t.residentReading?.units ?? null}
                />
              ) : (
                <p className="mt-2 text-sm text-amber-200">
                  Readings open on the transfer date.
                </p>
              )}
              <CancelRoomTransferForm requestId={t.requestId} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
