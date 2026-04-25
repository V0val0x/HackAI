type StatCardProps = {
  label: string;
  value: string | number;
  subLabel?: string;
};

export function StatCard({ label, value, subLabel }: StatCardProps) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
      <p className="text-xs uppercase tracking-wide text-slate-400">{label}</p>
      <p className="mt-2 text-3xl font-semibold text-slate-100">{value}</p>
      {subLabel ? <p className="mt-1 text-xs text-slate-500">{subLabel}</p> : null}
    </div>
  );
}
