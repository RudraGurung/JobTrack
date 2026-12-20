export const APPLICATION_STATUSES = [
  'saved',
  'applied',
  'assessment',
  'interview',
  'offer',
  'rejected',
  'withdrawn',
];

export const JOB_TYPES = [
  'full-time',
  'part-time',
  'internship',
  'contract',
  'freelance',
  'remote',
];

export const SORT_OPTIONS = [
  { value: '-appliedDate', label: 'Applied date (newest)' },
  { value: 'appliedDate', label: 'Applied date (oldest)' },
  { value: '-createdAt', label: 'Date added (newest)' },
  { value: 'createdAt', label: 'Date added (oldest)' },
  { value: 'company', label: 'Company (A–Z)' },
  { value: '-company', label: 'Company (Z–A)' },
];

export const ALLOWED_SORT_VALUES = new Set(SORT_OPTIONS.map((opt) => opt.value));

export const STATUS_META = {
  saved: {
    label: 'Saved',
    badgeClass: 'bg-slate-100 text-slate-800 border-slate-300',
    dotClass: 'bg-slate-500',
    barClass: 'bg-slate-500',
  },
  applied: {
    label: 'Applied',
    badgeClass: 'bg-blue-50 text-blue-800 border-blue-200',
    dotClass: 'bg-blue-600',
    barClass: 'bg-blue-600',
  },
  assessment: {
    label: 'Assessment',
    badgeClass: 'bg-violet-50 text-violet-800 border-violet-200',
    dotClass: 'bg-violet-600',
    barClass: 'bg-violet-600',
  },
  interview: {
    label: 'Interview',
    badgeClass: 'bg-amber-50 text-amber-900 border-amber-300',
    dotClass: 'bg-amber-500',
    barClass: 'bg-amber-500',
  },
  offer: {
    label: 'Offer',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    dotClass: 'bg-emerald-600',
    barClass: 'bg-emerald-600',
  },
  rejected: {
    label: 'Rejected',
    badgeClass: 'bg-rose-50 text-rose-800 border-rose-200',
    dotClass: 'bg-rose-600',
    barClass: 'bg-rose-600',
  },
  withdrawn: {
    label: 'Withdrawn',
    badgeClass: 'bg-zinc-100 text-zinc-700 border-zinc-300',
    dotClass: 'bg-zinc-500',
    barClass: 'bg-zinc-500',
  },
};

export const JOB_TYPE_LABELS = {
  'full-time': 'Full-time',
  'part-time': 'Part-time',
  internship: 'Internship',
  contract: 'Contract',
  freelance: 'Freelance',
  remote: 'Remote',
};

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
});

const dateTimeFormatter = new Intl.DateTimeFormat(undefined, {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

export function formatLocalDate(value) {
  if (!value) return '—';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '—';
  return dateFormatter.format(parsed);
}

export function formatLocalDateTime(value) {
  if (!value) return '—';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '—';
  return dateTimeFormatter.format(parsed);
}

export function isSafeHttpUrl(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}
