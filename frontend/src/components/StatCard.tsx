type StatCardProps = {
  label: string;
  value: string | number;
  subLabel?: string;
};

export function StatCard({ label, value, subLabel }: StatCardProps) {
  return (
    <div className="signal-panel p-5 transition-all duration-200 hover:border-[var(--signal-border-bright)]">
      <p className="signal-muted text-[10px] font-medium uppercase tracking-[0.14em]">
        <span className="mr-1.5 text-[var(--signal-accent)] opacity-60">//</span>
        {label}
      </p>
      <p className="mt-3 font-mono text-3xl font-semibold leading-none tracking-tight text-[var(--signal-accent)]">
        {value}
      </p>
      {subLabel ? (
        <p className="signal-muted mt-2 text-[11px] tracking-wide">{subLabel}</p>
      ) : null}
    </div>
  );
}
