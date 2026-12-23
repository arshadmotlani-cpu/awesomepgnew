'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { cancelRoomChangeRequestAction } from '@/app/(admin)/admin/room-change-actions';

export function CancelRoomTransferForm({ requestId }: { requestId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    startTransition(async () => {
      try {
        const result = await cancelRoomChangeRequestAction({ requestId, reason });
        setError(result.ok ? null : result.message);
        if (result.ok) router.refresh();
      } catch {
        setError('Could not cancel the transfer. Please try again.');
      }
    });
  }

  return (
    <details className="mt-3 text-sm">
      <summary className="cursor-pointer text-zinc-400">Cancel this transfer</summary>
      <form onSubmit={onSubmit} className="mt-2 grid gap-2">
        <p className="text-zinc-400">
          Releases the new bed and cancels unpaid room-change charges. Readings and photos are kept.
        </p>
        <input
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          required
          maxLength={500}
          placeholder="Reason"
          className="w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2"
        />
        <button
          type="submit"
          disabled={pending}
          className="justify-self-start rounded-lg border border-red-400/50 px-4 py-2 font-semibold text-red-300 disabled:opacity-60"
        >
          {pending ? 'Cancelling…' : 'Cancel transfer'}
        </button>
        {error ? <p className="text-red-300">{error}</p> : null}
      </form>
    </details>
  );
}
