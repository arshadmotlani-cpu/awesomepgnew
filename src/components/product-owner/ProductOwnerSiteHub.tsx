import Link from 'next/link';

export function ProductOwnerSiteHub() {
  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-[var(--po-border)] bg-[var(--po-surface)] p-5 shadow-sm">
        <h3 className="text-base font-semibold">Customer website</h3>
        <p className="mt-1 text-sm text-[var(--po-muted)]">
          Edit home headline, publish changes, and preview the mobile experience.
        </p>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <Link
            href="/"
            target="_blank"
            className="rounded-xl border border-[var(--po-border)] px-4 py-2.5 text-center text-sm font-semibold"
          >
            Open live site
          </Link>
          <Link
            href="/admin/website/preview?page=home&device=mobile"
            className="rounded-xl bg-[var(--po-accent)] px-4 py-2.5 text-center text-sm font-semibold text-white"
          >
            Preview mobile home
          </Link>
        </div>
      </section>
    </div>
  );
}