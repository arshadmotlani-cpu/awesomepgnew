import type { ReactNode } from 'react';
import Link from 'next/link';

type Props = {
  title: string;
  description: string;
  actionLabel?: string;
  actionHref?: string;
  children?: ReactNode;
};

export function PgAdminEmptyModule({ title, description, actionLabel, actionHref, children }: Props) {
  return (
    <div className="pga-card flex flex-col items-center px-6 py-12 text-center">
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-[var(--pga-muted)]">{description}</p>
      {children}
      {actionLabel && actionHref ? (
        <Link href={actionHref} className="pga-btn-primary mt-6">
          {actionLabel}
        </Link>
      ) : null}
    </div>
  );
}