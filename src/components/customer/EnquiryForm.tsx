'use client';

import { useMemo, useState } from 'react';
import { pgWhatsAppUrl, siteWhatsAppUrl } from '@/src/lib/siteContact';

type PgOption = {
  name: string;
  contactPhone: string | null;
  contactWhatsapp: string | null;
};

export function EnquiryForm({ pgs, initialPg }: { pgs: PgOption[]; initialPg?: string }) {
  const [pgName, setPgName] = useState(initialPg && pgs.some((pg) => pg.name === initialPg) ? initialPg : pgs[0]?.name ?? '');
  const [moveIn, setMoveIn] = useState('');
  const [sharing, setSharing] = useState('double');
  const [note, setNote] = useState('');

  const href = useMemo(() => {
    const selected = pgs.find((pg) => pg.name === pgName);
    const message = [
      'Hi Awesome PG, I would like to schedule a visit.',
      `PG: ${pgName || '…'}`,
      `Move-in: ${moveIn || '…'}`,
      `Sharing: ${sharing}`,
      note.trim() ? `Note: ${note.trim()}` : null,
    ]
      .filter(Boolean)
      .join(' ');
    if (!selected) return siteWhatsAppUrl(message);
    return pgWhatsAppUrl(selected, message);
  }, [moveIn, note, pgName, pgs, sharing]);

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        window.open(href, '_blank', 'noopener,noreferrer');
      }}
    >
      <label className="block text-sm text-apg-silver">
        PG
        <select
          value={pgName}
          onChange={(event) => setPgName(event.target.value)}
          className="mt-1 w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-white"
        >
          {pgs.map((pg) => (
            <option key={pg.name} value={pg.name}>
              {pg.name}
            </option>
          ))}
        </select>
      </label>
      <label className="block text-sm text-apg-silver">
        Move-in date
        <input
          type="date"
          value={moveIn}
          onChange={(event) => setMoveIn(event.target.value)}
          className="mt-1 w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-white"
        />
      </label>
      <label className="block text-sm text-apg-silver">
        Sharing
        <select
          value={sharing}
          onChange={(event) => setSharing(event.target.value)}
          className="mt-1 w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-white"
        >
          <option value="single">Single</option>
          <option value="double">Double</option>
          <option value="triple">Triple</option>
        </select>
      </label>
      <label className="block text-sm text-apg-silver">
        Note
        <textarea
          value={note}
          onChange={(event) => setNote(event.target.value)}
          rows={3}
          className="mt-1 w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-white"
        />
      </label>
      <button
        type="submit"
        className="apg-glow-btn inline-flex min-h-[44px] w-full items-center justify-center rounded-xl bg-apg-orange text-sm font-semibold text-white"
      >
        Send enquiry on WhatsApp
      </button>
    </form>
  );
}
