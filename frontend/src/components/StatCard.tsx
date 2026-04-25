type StatCardProps = {
  label: string;
  value: string | number;
  subLabel?: string;
};

export function StatCard({ label, value, subLabel }: StatCardProps) {
  return (
    <div className="signal-panel rounded-xl p-5">
      <p className="signal-muted text-xs font-medium uppercase tracking-wide">{label}</p>
      <p className="mt-2 text-3xl font-bold">{value}</p>
      {subLabel ? <p className="signal-muted mt-1 text-xs">{subLabel}</p> : null}
    </div>
  );
}
