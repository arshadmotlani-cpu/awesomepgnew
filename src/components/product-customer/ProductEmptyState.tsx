type Props = {
  title: string;
  description: string;
  action?: React.ReactNode;
};

export function ProductEmptyState({ title, description, action }: Props) {
  return (
    <div className="rounded-2xl border border-dashed border-[var(--pc-border)] bg-[var(--pc-surface)] px-6 py-10 text-center">
      <p className="text-base font-semibold text-[var(--pc-text)]">{title}</p>
      <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-[var(--pc-muted)]">
        {description}
      </p>
      {action ? <div className="mt-6 flex justify-center">{action}</div> : null}
    </div>
  );
}