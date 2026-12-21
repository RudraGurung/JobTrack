import { Link, useNavigate, useParams } from 'react-router';
import JobForm from '../components/JobForm.jsx';
import { useJob, useUpdateJob } from '../hooks/useJobs.js';

function EditJobSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading application" className="space-y-6">
      <div className="h-8 w-48 animate-pulse rounded bg-slate-200" />
      <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white p-6" />
      <div className="h-40 animate-pulse rounded-xl border border-slate-200 bg-white p-6" />
    </div>
  );
}

export default function EditJobPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const jobQuery = useJob(id);
  const updateMutation = useUpdateJob(id);

  if (jobQuery.isLoading) {
    return <EditJobSkeleton />;
  }

  if (jobQuery.error) {
    if (jobQuery.error.status === 404 || jobQuery.error.status === 400) {
      return (
        <section className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <h1 className="text-xl font-bold text-slate-900">Job application not found</h1>
          <p className="mt-2 text-sm text-slate-600">
            This application does not exist or you do not have permission to view it.
          </p>
          <Link
            to="/jobs"
            className="mt-5 inline-flex items-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
          >
            Back to Applications
          </Link>
        </section>
      );
    }

    return (
      <div
        role="alert"
        aria-live="polite"
        className="flex flex-col items-start justify-between gap-4 rounded-xl border border-rose-200 bg-rose-50 p-6 sm:flex-row sm:items-center"
      >
        <div>
          <h1 className="text-sm font-semibold text-rose-900">Unable to load application</h1>
          <p className="mt-1 text-sm text-rose-800">
            {jobQuery.error.message || 'An unexpected error occurred.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => jobQuery.refetch()}
          className="rounded-lg bg-rose-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-rose-800 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:ring-offset-2"
        >
          Retry
        </button>
      </div>
    );
  }

  async function handleSubmit(payload) {
    await updateMutation.mutateAsync(payload);
  }

  function handleSaved() {
    navigate('/jobs', {
      replace: true,
      state: { successMessage: 'Application updated successfully.' },
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Edit application</h1>
        <p className="mt-1 text-sm text-slate-600">
          Update details, interviews, assessments, or follow-up dates.
        </p>
      </div>

      <JobForm
        key={jobQuery.data._id}
        initialJob={jobQuery.data}
        onSubmit={handleSubmit}
        onSaved={handleSaved}
        onCancel={() => navigate('/jobs')}
        isSubmitting={updateMutation.isPending}
        submitLabel="Save changes"
      />
    </div>
  );
}
