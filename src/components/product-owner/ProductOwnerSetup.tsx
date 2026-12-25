export function ProductOwnerSetup() {
  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-dashed border-[var(--po-border)] bg-[var(--po-surface)] p-6">
        <h2 className="text-lg font-semibold">Business setup</h2>
        <p className="mt-2 text-sm leading-relaxed text-[var(--po-muted)]">
          Property, room, and resident data are not assembled automatically. When you ask us to load
          business data, setup flows will appear here.
        </p>
        <ul className="mt-4 space-y-2 text-sm text-[var(--po-muted)]">
          <li>· Properties — none yet</li>
          <li>· Pricing and beds — unavailable until properties exist</li>
          <li>· Billing — unavailable until residents exist</li>
        </ul>
      </section>
    </div>
  );
}