import { Link } from 'react-router';
import StatusBadge from '../components/StatusBadge.jsx';
import { useJobStats, useUpcomingJobs } from '../hooks/useJobs.js';
import {
  APPLICATION_STATUSES,
  STATUS_META,
  formatLocalDate,
  formatLocalDateTime,
  isSafeHttpUrl,
} from '../utils/jobs.js';

function StatCard({ label, value }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-2 text-3xl font-bold text-slate-900">{value}</p>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading dashboard" className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((n) => (
          <div
            key={n}
            className="h-24 animate-pulse rounded-xl border border-slate-200 bg-white p-5"
          >
            <div className="h-3 w-24 rounded bg-slate-200" />
            <div className="mt-4 h-7 w-12 rounded bg-slate-200" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white p-6" />
        <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white p-6" />
      </div>
    </div>
  );
}

function SafeExternalLink({ href, children }) {
  if (!isSafeHttpUrl(href)) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-xs font-medium text-indigo-600 hover:text-indigo-500 focus:outline-none focus:underline"
    >
      {children}
    </a>
  );
}

export default function DashboardPage() {
  const statsQuery = useJobStats();
  const upcomingQuery = useUpcomingJobs(14);

  const isLoading = statsQuery.isLoading || upcomingQuery.isLoading;
  const error = statsQuery.error || upcomingQuery.error;

  function handleRetry() {
    statsQuery.refetch();
    upcomingQuery.refetch();
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Dashboard</h1>
        <DashboardSkeleton />
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Dashboard</h1>
        <div
          role="alert"
          aria-live="polite"
          className="flex flex-col items-start justify-between gap-4 rounded-xl border border-rose-200 bg-rose-50 p-6 sm:flex-row sm:items-center"
        >
          <div>
            <h2 className="text-sm font-semibold text-rose-900">Unable to load dashboard</h2>
            <p className="mt-1 text-sm text-rose-800">
              {error.message || 'An unexpected error occurred.'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleRetry}
            className="rounded-lg bg-rose-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-rose-800 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:ring-offset-2"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const stats = statsQuery.data || {
    total: 0,
    byStatus: {},
    upcomingInterviews: 0,
    pendingAssessments: 0,
    followUpsDue: 0,
    recent: [],
  };

  const upcoming = upcomingQuery.data || {
    interviews: [],
    assessments: [],
    followUps: [],
    overdue: { interviews: [], assessments: [], followUps: [] },
  };

  const overdueInterviews = upcoming.overdue?.interviews || [];
  const overdueAssessments = upcoming.overdue?.assessments || [];
  const overdueFollowUps = upcoming.overdue?.followUps || [];
  const hasOverdue =
    overdueInterviews.length > 0 || overdueAssessments.length > 0 || overdueFollowUps.length > 0;
  const hasUpcoming =
    upcoming.interviews.length > 0 ||
    upcoming.assessments.length > 0 ||
    upcoming.followUps.length > 0;

  if (stats.total === 0) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Dashboard</h1>
        <section className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">No applications yet</h2>
          <p className="mt-2 text-sm text-slate-600">
            Your job search dashboard will populate with metrics, status breakdowns, and upcoming
            deadlines once applications are added.
          </p>
          <Link
            to="/jobs/new"
            className="mt-5 inline-flex items-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
          >
            New application
          </Link>
        </section>
      </div>
    );
  }

  const maxStatusCount = Math.max(
    1,
    ...APPLICATION_STATUSES.map((status) => stats.byStatus?.[status] || 0)
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Dashboard</h1>
        <div className="flex items-center gap-3">
          <Link
            to="/jobs"
            className="text-sm font-medium text-indigo-600 hover:text-indigo-500 focus:outline-none focus:underline"
          >
            View all applications
          </Link>
          <Link
            to="/jobs/new"
            className="rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
          >
            New application
          </Link>
        </div>
      </div>

      <section
        aria-label="Summary statistics"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <StatCard label="Total Applications" value={stats.total} />
        <StatCard label="Upcoming Interviews" value={stats.upcomingInterviews} />
        <StatCard label="Pending Assessments" value={stats.pendingAssessments} />
        <StatCard label="Follow-ups Due" value={stats.followUpsDue} />
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section
          aria-labelledby="status-distribution-heading"
          className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <h2 id="status-distribution-heading" className="text-base font-semibold text-slate-900">
            Status Distribution
          </h2>
          <ul className="mt-4 space-y-3">
            {APPLICATION_STATUSES.map((status) => {
              const count = stats.byStatus?.[status] || 0;
              const meta = STATUS_META[status];
              const pct = count === 0 ? 0 : Math.max(6, Math.round((count / maxStatusCount) * 100));

              return (
                <li key={status} className="space-y-1">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-slate-700">{meta.label}</span>
                    <span className="font-semibold text-slate-900">{count}</span>
                  </div>
                  <div
                    className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100"
                    role="progressbar"
                    aria-label={`${meta.label}: ${count}`}
                    aria-valuenow={count}
                    aria-valuemin={0}
                    aria-valuemax={maxStatusCount}
                  >
                    <div
                      className={`h-full rounded-full transition-all ${meta.barClass}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        <section
          aria-labelledby="recent-applications-heading"
          className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <div className="flex items-center justify-between">
            <h2 id="recent-applications-heading" className="text-base font-semibold text-slate-900">
              Recent Applications
            </h2>
            <Link
              to="/jobs"
              className="text-xs font-medium text-indigo-600 hover:text-indigo-500 focus:outline-none focus:underline"
            >
              See all
            </Link>
          </div>
          {stats.recent?.length ? (
            <ul className="mt-4 divide-y divide-slate-100">
              {stats.recent.map((job) => (
                <li key={job.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">{job.company}</p>
                    <p className="truncate text-xs text-slate-600">
                      {job.position} • {formatLocalDate(job.appliedDate)}
                    </p>
                  </div>
                  <StatusBadge status={job.status} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-sm text-slate-500">No recent applications.</p>
          )}
        </section>
      </div>

      {hasOverdue && (
        <section
          aria-labelledby="overdue-heading"
          className="rounded-xl border border-rose-200 bg-rose-50/70 p-6 shadow-sm"
        >
          <h2 id="overdue-heading" className="text-base font-semibold text-rose-900">
            Overdue Items
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
            {overdueInterviews.length > 0 && (
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-rose-800">
                  Overdue Interviews ({overdueInterviews.length})
                </h3>
                <ul className="mt-2 space-y-2">
                  {overdueInterviews.map((item) => (
                    <li
                      key={item.id}
                      className="rounded-lg border border-rose-200 bg-white p-3 text-sm"
                    >
                      <p className="font-semibold text-slate-900">
                        {item.company} — {item.position}
                      </p>
                      <p className="text-xs text-slate-600">
                        {item.type} • {formatLocalDateTime(item.scheduledAt)}
                      </p>
                      <SafeExternalLink href={item.link}>Join link</SafeExternalLink>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {overdueAssessments.length > 0 && (
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-rose-800">
                  Overdue Assessments ({overdueAssessments.length})
                </h3>
                <ul className="mt-2 space-y-2">
                  {overdueAssessments.map((item) => (
                    <li
                      key={item.id}
                      className="rounded-lg border border-rose-200 bg-white p-3 text-sm"
                    >
                      <p className="font-semibold text-slate-900">{item.title}</p>
                      <p className="text-xs text-slate-600">
                        {item.company} • Due {formatLocalDateTime(item.dueDate)}
                      </p>
                      <SafeExternalLink href={item.link}>Open assessment</SafeExternalLink>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {overdueFollowUps.length > 0 && (
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-rose-800">
                  Overdue Follow-ups ({overdueFollowUps.length})
                </h3>
                <ul className="mt-2 space-y-2">
                  {overdueFollowUps.map((item) => (
                    <li
                      key={`${item.jobId}-${item.followUpDate}`}
                      className="rounded-lg border border-rose-200 bg-white p-3 text-sm"
                    >
                      <p className="font-semibold text-slate-900">{item.company}</p>
                      <p className="text-xs text-slate-600">
                        {item.position} • Due {formatLocalDate(item.followUpDate)}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>
      )}

      <section
        aria-labelledby="upcoming-heading"
        className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <h2 id="upcoming-heading" className="text-base font-semibold text-slate-900">
          Upcoming (Next 14 Days)
        </h2>

        {!hasUpcoming ? (
          <p className="mt-3 text-sm text-slate-600">
            No interviews, assessments, or follow-ups scheduled in the next 14 days.
          </p>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-6 md:grid-cols-3">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Interviews ({upcoming.interviews.length})
              </h3>
              {upcoming.interviews.length === 0 ? (
                <p className="mt-2 text-xs text-slate-500">None upcoming.</p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {upcoming.interviews.map((item) => (
                    <li key={item.id} className="rounded-lg border border-slate-200 p-3 text-sm">
                      <p className="font-semibold text-slate-900">{item.company}</p>
                      <p className="text-xs text-slate-600">
                        {item.position} • {item.type}
                      </p>
                      <p className="mt-1 text-xs text-slate-700">
                        {formatLocalDateTime(item.scheduledAt)}
                      </p>
                      <SafeExternalLink href={item.link}>Meeting link</SafeExternalLink>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Assessments ({upcoming.assessments.length})
              </h3>
              {upcoming.assessments.length === 0 ? (
                <p className="mt-2 text-xs text-slate-500">None upcoming.</p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {upcoming.assessments.map((item) => (
                    <li key={item.id} className="rounded-lg border border-slate-200 p-3 text-sm">
                      <p className="font-semibold text-slate-900">{item.title}</p>
                      <p className="text-xs text-slate-600">
                        {item.company}
                        {item.platform ? ` • ${item.platform}` : ''}
                      </p>
                      <p className="mt-1 text-xs text-slate-700">
                        Due {formatLocalDateTime(item.dueDate)}
                      </p>
                      <SafeExternalLink href={item.link}>Open assessment</SafeExternalLink>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Follow-ups ({upcoming.followUps.length})
              </h3>
              {upcoming.followUps.length === 0 ? (
                <p className="mt-2 text-xs text-slate-500">None upcoming.</p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {upcoming.followUps.map((item) => (
                    <li
                      key={`${item.jobId}-${item.followUpDate}`}
                      className="rounded-lg border border-slate-200 p-3 text-sm"
                    >
                      <p className="font-semibold text-slate-900">{item.company}</p>
                      <p className="text-xs text-slate-600">{item.position}</p>
                      <p className="mt-1 text-xs text-slate-700">
                        Follow up {formatLocalDate(item.followUpDate)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
