const VARIANT_STYLES = {
  ok: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  degraded: 'bg-amber-100 text-amber-800 border-amber-200',
  error: 'bg-rose-100 text-rose-800 border-rose-200',
  loading: 'bg-slate-100 text-slate-700 border-slate-200',
};

const DOT_STYLES = {
  ok: 'bg-emerald-500',
  degraded: 'bg-amber-500',
  error: 'bg-rose-500',
  loading: 'bg-slate-400 animate-pulse',
};

export default function StatusBadge({ variant = 'loading', label }) {
  const badgeClass = VARIANT_STYLES[variant] || VARIANT_STYLES.loading;
  const dotClass = DOT_STYLES[variant] || DOT_STYLES.loading;

  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-wide ${badgeClass}`}
    >
      <span className={`h-2 w-2 rounded-full ${dotClass}`} aria-hidden="true" />
      {label}
    </span>
  );
}
