'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { ImageFileInputInline } from '@/src/components/shared/ImageFileInput';
import { submitRoomChangeTransferMeterAction } from '@/app/(customer)/account/resident/room-change-actions';
import { uploadDepositRefundEvidenceClient } from '@/src/lib/client/uploadDepositRefundEvidenceClient';

/** Lets a resident send (or correct) their old-room reading while the move is pending. */
export function TransferMeterSubmit({
  requestId,
  bookingId,
  status,
}: {
  requestId: string;
  bookingId: string;
  status: { verified: boolean; submittedUnits: number | null };
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [units, setUnits] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  if (status.verified) {
    return <p className="text-xs text-emerald-700">Staff have verified your meter reading.</p>;
  }

  function submit() {
    if (!file || !units.trim() || !Number.isFinite(Number(units))) {
      setMessage('Enter the meter reading and choose a photo.');
      return;
    }
    startTransition(async () => {
      setMessage(null);
      try {
        const uploaded = await uploadDepositRefundEvidenceClient(file, {
          uploadType: 'meter_photo',
          bookingId,
        });
        const res = await submitRoomChangeTransferMeterAction({
          requestId,
          readingUnits: Number(units),
          meterImageUrl: uploaded.url,
        });
        setMessage(res.ok ? 'Reading sent. Staff will verify it on the day.' : res.message);
        if (res.ok) router.refresh();
      } catch (err) {
        setMessage(err instanceof Error ? err.message : 'Could not send the reading.');
      }
    });
  }

  return (
    <div className="space-y-2 rounded-lg border border-zinc-200 p-3">
      <p className="font-medium text-zinc-900">Current room meter</p>
      {status.submittedUnits != null ? (
        <p className="text-xs text-zinc-500">
          You sent {status.submittedUnits}. Send again only to correct it.
        </p>
      ) : null}
      <input
        type="number"
        inputMode="decimal"
        min={0}
        step="0.01"
        value={units}
        onChange={(e) => setUnits(e.target.value)}
        placeholder="Meter reading"
        className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
      />
      <ImageFileInputInline
        className="block w-full text-sm"
        onFileSelected={(selected) => setFile(selected ?? null)}
      />
      {file ? <p className="text-xs text-zinc-500">{file.name}</p> : null}
      <button
        type="button"
        onClick={submit}
        disabled={pending}
        className="rounded-lg bg-zinc-900 px-3 py-2 text-sm font-semibold text-white disabled:opacity-60"
      >
        {pending ? 'Sending…' : 'Send reading'}
      </button>
      {message ? <p className="text-xs text-zinc-600">{message}</p> : null}
    </div>
  );
}
