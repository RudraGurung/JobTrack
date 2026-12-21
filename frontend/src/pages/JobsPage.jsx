import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router';
import StatusBadge from '../components/StatusBadge.jsx';
import { useDebounce } from '../hooks/useDebounce.js';
import { useJobsList } from '../hooks/useJobs.js';
import {
  ALLOWED_SORT_VALUES,
  APPLICATION_STATUSES,
  JOB_TYPES,
  JOB_TYPE_LABELS,
  SORT_OPTIONS,
  STATUS_META,
  formatLocalDate,
} from '../utils/jobs.js';

const DEFAULT_SORT = '-appliedDate';
const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;

function parseUrlParams(searchParams) {
  const rawSearch = (searchParams.get('search') || '').slice(0, 100);
  const rawLocation = (searchParams.get('location') || '').slice(0, 100);
  const rawStatus = searchParams.get('status') || '';
  const rawJobType = searchParams.get('jobType') || '';
  const rawSort = searchParams.get('sort') || '';
  const rawPage = Number(searchParams.get('page'));

  return {
    search: rawSearch,
    location: rawLocation,
    status: APPLICATION_STATUSES.includes(rawStatus) ? rawStatus : '',
    jobType: JOB_TYPES.includes(rawJobType) ? rawJobType : '',
    sort: ALLOWED_SORT_VALUES.has(rawSort) ? rawSort : DEFAULT_SORT,
    page: Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : DEFAULT_PAGE,
    limit: DEFAULT_LIMIT,
  };
}

function JobsSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading applications" className="space-y-3">
      {[1, 2, 3, 4, 5].map((n) => (
        <div
          key={n}
          className="h-16 animate-pulse rounded-xl border border-slate-200 bg-white p-4"
        />
      ))}
    </div>
  );
}

export default function JobsPage() {
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const urlFilters = useMemo(() => parseUrlParams(searchParams), [searchParams]);

  const [successMessage, setSuccessMessage] = useState(() => location.state?.successMessage || '');
  const [searchInput, setSearchInput] = useState(urlFilters.search);
  const [locationInput, setLocationInput] = useState(urlFilters.location);

  const debouncedSearch = useDebounce(searchInput, 300);
  const debouncedLocation = useDebounce(locationInput, 300);

  // Keep local inputs synchronized when URL changes via Clear filters or browser history
  useEffect(() => {
    setSearchInput(urlFilters.search);
  }, [urlFilters.search]);

  useEffect(() => {
    setLocationInput(urlFilters.location);
  }, [urlFilters.location]);

  // Sync debounced text inputs back to URL and reset page to 1
  useEffect(() => {
    const trimmedSearch = debouncedSearch.trim();
    const trimmedLocation = debouncedLocation.trim();
    if (trimmedSearch === urlFilters.search && trimmedLocation === urlFilters.location) {
      return;
    }

    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (trimmedSearch) next.set('search', trimmedSearch);
        else next.delete('search');

        if (trimmedLocation) next.set('location', trimmedLocation);
        else next.delete('location');

        next.set('page', '1');
        return next;
      },
      { replace: true }
    );
  }, [debouncedSearch, debouncedLocation, urlFilters.search, urlFilters.location, setSearchParams]);

  function updateFilterParam(key, value) {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (value) next.set(key, value);
      else next.delete(key);
      next.set('page', '1');
      return next;
    });
  }

  function updatePage(nextPage) {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set('page', String(nextPage));
      return next;
    });
  }

  function handleClearFilters() {
    setSearchInput('');
    setLocationInput('');
    setSearchParams({});
  }

  const jobsQuery = useJobsList(urlFilters);

  const hasActiveFilters = Boolean(
    urlFilters.search ||
    urlFilters.location ||
    urlFilters.status ||
    urlFilters.jobType ||
    urlFilters.sort !== DEFAULT_SORT
  );

  const jobs = jobsQuery.data?.data || [];
  const total = jobsQuery.data?.total ?? 0;
  const page = jobsQuery.data?.page ?? urlFilters.page;
  const totalPages = jobsQuery.data?.totalPages ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Applications</h1>
          <p aria-live="polite" className="mt-1 text-sm text-slate-600">
            {jobsQuery.isLoading
              ? 'Loading applications...'
              : `${total} ${total === 1 ? 'application' : 'applications'} found`}
          </p>
        </div>

        <div className="flex items-center gap-3">
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleClearFilters}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              Clear filters
            </button>
          )}
          <Link
            to="/jobs/new"
            className="rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
          >
            New application
          </Link>
        </div>
      </div>

      {successMessage && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-between gap-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
        >
          <span>{successMessage}</span>
          <button
            type="button"
            onClick={() => setSuccessMessage('')}
            aria-label="Dismiss notification"
            className="rounded px-2 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
          >
            Dismiss
          </button>
        </div>
      )}

      <section
        aria-label="Filter and sort applications"
        className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-5"
      >
        <div>
          <label htmlFor="jobs-search" className="block text-xs font-medium text-slate-700">
            Search
          </label>
          <input
            id="jobs-search"
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Company or position"
            className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div>
          <label htmlFor="jobs-status" className="block text-xs font-medium text-slate-700">
            Status
          </label>
          <select
            id="jobs-status"
            value={urlFilters.status}
            onChange={(e) => updateFilterParam('status', e.target.value)}
            className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="">All statuses</option>
            {APPLICATION_STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_META[s].label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="jobs-type" className="block text-xs font-medium text-slate-700">
            Job Type
          </label>
          <select
            id="jobs-type"
            value={urlFilters.jobType}
            onChange={(e) => updateFilterParam('jobType', e.target.value)}
            className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="">All types</option>
            {JOB_TYPES.map((t) => (
              <option key={t} value={t}>
                {JOB_TYPE_LABELS[t]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="jobs-location" className="block text-xs font-medium text-slate-700">
            Location
          </label>
          <input
            id="jobs-location"
            type="text"
            value={locationInput}
            onChange={(e) => setLocationInput(e.target.value)}
            placeholder="City or remote"
            className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div>
          <label htmlFor="jobs-sort" className="block text-xs font-medium text-slate-700">
            Sort by
          </label>
          <select
            id="jobs-sort"
            value={urlFilters.sort}
            onChange={(e) => updateFilterParam('sort', e.target.value)}
            className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            {SORT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </section>

      {jobsQuery.isLoading ? (
        <JobsSkeleton />
      ) : jobsQuery.error ? (
        <div
          role="alert"
          aria-live="polite"
          className="flex flex-col items-start justify-between gap-4 rounded-xl border border-rose-200 bg-rose-50 p-6 sm:flex-row sm:items-center"
        >
          <div>
            <h2 className="text-sm font-semibold text-rose-900">Unable to load applications</h2>
            <p className="mt-1 text-sm text-rose-800">
              {jobsQuery.error.message || 'An unexpected error occurred.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => jobsQuery.refetch()}
            className="rounded-lg bg-rose-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-rose-800 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:ring-offset-2"
          >
            Retry
          </button>
        </div>
      ) : jobs.length === 0 ? (
        hasActiveFilters ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
            <h2 className="text-base font-semibold text-slate-900">
              No results match your filters
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Try adjusting your search or clearing the active filters.
            </p>
            <button
              type="button"
              onClick={handleClearFilters}
              className="mt-4 inline-flex items-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
            >
              Clear filters
            </button>
          </section>
        ) : (
          <section className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
            <h2 className="text-base font-semibold text-slate-900">No applications yet</h2>
            <p className="mt-1 text-sm text-slate-600">
              You have not added any job applications yet.
            </p>
          </section>
        )
      ) : (
        <>
          {/* Wide screen table */}
          <div className="hidden overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm md:block">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th scope="col" className="px-4 py-3">
                    Company
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Position
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Status
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Type
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Location
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Applied
                  </th>
                  <th scope="col" className="px-4 py-3 text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {jobs.map((job) => (
                  <tr key={job._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-semibold text-slate-900">{job.company}</td>
                    <td className="px-4 py-3 text-slate-700">{job.position}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={job.status} />
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {JOB_TYPE_LABELS[job.jobType] || job.jobType}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{job.location || '—'}</td>
                    <td className="px-4 py-3 text-slate-600">{formatLocalDate(job.appliedDate)}</td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        to={`/jobs/${job._id}/edit`}
                        className="font-medium text-indigo-600 hover:text-indigo-500 focus:outline-none focus:underline"
                      >
                        Edit
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile stacked cards */}
          <ul className="space-y-3 md:hidden">
            {jobs.map((job) => (
              <li
                key={job._id}
                className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-slate-900">{job.company}</p>
                    <p className="text-sm text-slate-700">{job.position}</p>
                  </div>
                  <StatusBadge status={job.status} />
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                  <div className="flex flex-wrap gap-x-4 gap-y-1">
                    <span>{JOB_TYPE_LABELS[job.jobType] || job.jobType}</span>
                    <span>{job.location || 'No location'}</span>
                    <span>Applied {formatLocalDate(job.appliedDate)}</span>
                  </div>
                  <Link
                    to={`/jobs/${job._id}/edit`}
                    className="font-semibold text-indigo-600 hover:text-indigo-500 focus:outline-none focus:underline"
                  >
                    Edit
                  </Link>
                </div>
              </li>
            ))}
          </ul>

          {totalPages > 0 && (
            <nav
              aria-label="Pagination"
              className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm shadow-sm"
            >
              <span className="text-slate-600">
                Page {page} of {totalPages}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => updatePage(page - 1)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 transition hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => updatePage(page + 1)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 transition hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            </nav>
          )}
        </>
      )}
    </div>
  );
}
