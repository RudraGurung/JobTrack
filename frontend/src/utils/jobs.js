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

export const INTERVIEW_TYPES = ['phone', 'technical', 'hr', 'onsite', 'final', 'other'];

export const INTERVIEW_STATUSES = ['scheduled', 'completed', 'cancelled'];

export const ASSESSMENT_STATUSES = ['pending', 'submitted', 'passed', 'failed'];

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

export const INTERVIEW_TYPE_LABELS = {
  phone: 'Phone',
  technical: 'Technical',
  hr: 'HR',
  onsite: 'Onsite',
  final: 'Final',
  other: 'Other',
};

export const INTERVIEW_STATUS_LABELS = {
  scheduled: 'Scheduled',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

export const ASSESSMENT_STATUS_LABELS = {
  pending: 'Pending',
  submitted: 'Submitted',
  passed: 'Passed',
  failed: 'Failed',
};

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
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
  if (!trimmed || trimmed.length > 2000) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

export function getTodayLocalDateString() {
  const now = new Date();
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
}

export function toDateInputValue(value) {
  if (!value) return '';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toISOString().slice(0, 10);
}

export function toLocalDateTimeInputValue(value) {
  if (!value) return '';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '';
  return `${parsed.getFullYear()}-${pad2(parsed.getMonth() + 1)}-${pad2(parsed.getDate())}T${pad2(parsed.getHours())}:${pad2(parsed.getMinutes())}`;
}

export function dateInputToIsoUtc(dateStr) {
  if (typeof dateStr !== 'string') return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utcMidnight = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
  if (
    Number.isNaN(utcMidnight.getTime()) ||
    utcMidnight.getUTCFullYear() !== year ||
    utcMidnight.getUTCMonth() !== month - 1 ||
    utcMidnight.getUTCDate() !== day
  ) {
    return null;
  }
  return `${match[1]}-${match[2]}-${match[3]}T00:00:00.000Z`;
}

export function localDateTimeInputToIsoUtc(dateTimeStr) {
  if (typeof dateTimeStr !== 'string') return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(dateTimeStr.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hours = Number(match[4]);
  const minutes = Number(match[5]);
  const localDate = new Date(year, month - 1, day, hours, minutes, 0, 0);
  if (
    Number.isNaN(localDate.getTime()) ||
    localDate.getFullYear() !== year ||
    localDate.getMonth() !== month - 1 ||
    localDate.getDate() !== day
  ) {
    return null;
  }
  return localDate.toISOString();
}
