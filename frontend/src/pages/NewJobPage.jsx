import { useNavigate } from 'react-router';
import JobForm from '../components/JobForm.jsx';
import { useCreateJob } from '../hooks/useJobs.js';

export default function NewJobPage() {
  const navigate = useNavigate();
  const createMutation = useCreateJob();

  async function handleSubmit(payload) {
    await createMutation.mutateAsync(payload);
  }

  function handleSaved() {
    navigate('/jobs', {
      replace: true,
      state: { successMessage: 'Application created successfully.' },
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">New application</h1>
        <p className="mt-1 text-sm text-slate-600">
          Add a new job application along with any scheduled interviews or assessments.
        </p>
      </div>

      <JobForm
        onSubmit={handleSubmit}
        onSaved={handleSaved}
        onCancel={() => navigate('/jobs')}
        isSubmitting={createMutation.isPending}
        submitLabel="Create application"
      />
    </div>
  );
}
