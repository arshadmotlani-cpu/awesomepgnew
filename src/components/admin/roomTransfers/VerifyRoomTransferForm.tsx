'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { ImageFileInputInline } from '@/src/components/shared/ImageFileInput';
import { verifyRoomTransferAction } from '@/app/(admin)/admin/room-transfers/actions';
import { prepareProofImageForUpload } from '@/src/lib/payments/clientProofImagePrep';

const field = 'w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-sm';

export function VerifyRoomTransferForm({
  requestId,
  verified,
  closingBaselineUnits,
  openingBaselineUnits,
  suggestedClosingUnits,
}: {
  requestId: string;
  verified: boolean;
  closingBaselineUnits: number;
  openingBaselineUnits: number;
  suggestedClosingUnits: number | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  // The shared picker clears its own value, so keep the chosen files here.
  const [photos, setPhotos] = useState<{ closingPhoto?: File; openingPhoto?: File }>({});

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(async () => {
      try {
        for (const [key, file] of Object.entries(photos)) {
          if (file) data.set(key, (await prepareProofImageForUpload(file)).file);
        }
        setResult(await verifyRoomTransferAction(data));
        router.refresh();
      } catch {
        setResult({ ok: false, message: 'Could not save the readings. Please try again.' });
      }
    });
  }

  return (
    <form onSubmit={onSubmit} className="mt-3 grid gap-3 sm:grid-cols-2">
      <input type="hidden" name="requestId" value={requestId} />
      {verified ? (
        <p className="text-sm sm:col-span-2">Readings are verified. Retry the move.</p>
      ) : (
        <>
          <label className="grid gap-1 text-sm">
            Old room closing reading (at least {closingBaselineUnits})
            <input
              name="closingUnits"
              type="number"
              step="0.01"
              min={closingBaselineUnits}
              required
              placeholder={suggestedClosingUnits != null ? `Resident: ${suggestedClosingUnits}` : ''}
              className={field}
            />
          </label>
          <label className="grid gap-1 text-sm">
            Old room meter photo (optional if the resident sent one)
            <ImageFileInputInline
              className={field}
              onFileSelected={(file) => setPhotos((p) => ({ ...p, closingPhoto: file }))}
            />
            {photos.closingPhoto ? <span className="text-xs">{photos.closingPhoto.name}</span> : null}
          </label>
          <label className="grid gap-1 text-sm">
            New room opening reading (at least {openingBaselineUnits})
            <input
              name="openingUnits"
              type="number"
              step="0.01"
              min={openingBaselineUnits}
              required
              className={field}
            />
          </label>
          <label className="grid gap-1 text-sm">
            New room meter photo (optional)
            <ImageFileInputInline
              className={field}
              onFileSelected={(file) => setPhotos((p) => ({ ...p, openingPhoto: file }))}
            />
            {photos.openingPhoto ? <span className="text-xs">{photos.openingPhoto.name}</span> : null}
          </label>
        </>
      )}
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60 sm:col-span-2"
      >
        {pending ? 'Saving…' : verified ? 'Complete the move' : 'Verify readings and move resident'}
      </button>
      {result ? (
        <p className={`text-sm sm:col-span-2 ${result.ok ? 'text-emerald-300' : 'text-red-300'}`}>
          {result.message}
        </p>
      ) : null}
    </form>
  );
}
