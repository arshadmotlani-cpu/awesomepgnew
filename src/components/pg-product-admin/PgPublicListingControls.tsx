'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { setPgPublicListingStatusAction } from '@/app/(admin)/admin/pgs/publicListingActions';
import type { PgPublicListingStatus } from '@/src/db/schema/enums';

type Props = {
  pgId: string;
  status: PgPublicListingStatus;
  propertyName: string;
};

export function PgPublicListingControls({ pgId, status, propertyName }: Props) {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function run(next: PgPublicListingStatus) {
    setMessage(null);
    setError(null);
    startTransition(async () => {
      const res = await setPgPublicListingStatusAction({ pgId, status: next });
      if (!res.ok) setError(res.error ?? 'Could not update listing');
      else {
        setMessage(
          next === 'published'
            ? `${propertyName} is visible on Explore when active.`
            : next === 'unpublished'
              ? 'Removed from the public website.'
              : 'Saved as draft — hidden from the public website.',
        );
        router.refresh();
      }
    });
  }

  return (
    <section className="pga-card mb-6 px-4 py-4">
      <h2 className="text-sm font-semibold">Public website listing</h2>
      <p className="mt-1 text-sm text-[var(--pga-muted)]">
        Current status: <strong className="text-[var(--pga-text)]">{status}</strong>. Customers only
        see published, active properties on Explore.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {status !== 'published' ? (
          <button type="button" disabled={pending} className="pga-btn-primary" onClick={() => run('published')}>
            Publish on website
          </button>
        ) : null}
        {status === 'published' ? (
          <button
            type="button"
            disabled={pending}
            className="pga-btn-secondary"
            onClick={() => run('unpublished')}
          >
            Unpublish
          </button>
        ) : null}
        {status !== 'draft' ? (
          <button type="button" disabled={pending} className="pga-btn-secondary" onClick={() => run('draft')}>
            Mark draft
          </button>
        ) : null}
      </div>
      {message ? <p className="mt-3 text-sm text-emerald-700">{message}</p> : null}
      {error ? <p className="mt-3 text-sm text-red-700">{error}</p> : null}
    </section>
  );
}