import { STATUS_META } from '../utils/jobs.js';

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

export default function StatusBadge({ status, variant = 'loading', label }) {
  if (status) {
    const meta = STATUS_META[status] || {
      label: status,
      badgeClass: 'bg-slate-100 text-slate-800 border-slate-300',
      dotClass: 'bg-slate-500',
    };

    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.badgeClass}`}
      >
        <span className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} aria-hidden="true" />
        <span>{label || meta.label}</span>
      </span>
    );
  }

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
