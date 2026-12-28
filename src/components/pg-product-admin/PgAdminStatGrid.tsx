type Stat = {
  label: string;
  value: string | number;
  hint?: string;
};

type Props = {
  stats: Stat[];
};

export function PgAdminStatGrid({ stats }: Props) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {stats.map((stat) => (
        <div key={stat.label} className="pga-card px-4 py-4">
          <p className="text-xs font-medium uppercase tracking-wide text-[var(--pga-muted)]">{stat.label}</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{stat.value}</p>
          {stat.hint ? <p className="mt-1 text-xs text-[var(--pga-muted)]">{stat.hint}</p> : null}
        </div>
      ))}
    </div>
  );
}