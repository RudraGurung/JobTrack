import StatusBadge from '../components/StatusBadge.jsx';
import { useHealth } from '../hooks/useHealth.js';
import { API_BASE_URL } from '../services/api.js';

function getOverallBadge(loading, error, data) {
  if (loading) return { variant: 'loading', label: 'Checking API' };
  if (error || !data) return { variant: 'error', label: 'Unreachable' };
  if (data.status === 'ok') return { variant: 'ok', label: 'Operational' };
  return { variant: 'degraded', label: 'Degraded' };
}

function getDatabaseBadge(loading, error, data) {
  if (loading) return { variant: 'loading', label: 'Checking' };
  if (error || !data) return { variant: 'error', label: 'Unknown' };
  if (data.database?.state === 'connected') return { variant: 'ok', label: 'Connected' };
  return { variant: 'degraded', label: data.database?.state || 'Disconnected' };
}

function formatUptime(seconds) {
  if (typeof seconds !== 'number') return '—';
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return `${minutes}m ${remainingSeconds}s`;
}

export default function StatusPage() {
  const { data, loading, error, refresh } = useHealth();
  const overall = getOverallBadge(loading, error, data);
  const database = getDatabaseBadge(loading, error, data);

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-2xl">
        <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-900">JobTrack</h1>
            <p className="mt-1 text-sm text-slate-600">
              Interval 1 Foundation — API &amp; Database Health Monitor
            </p>
          </div>
          <button
            type="button"
            onClick={refresh}
            disabled={loading}
            className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? 'Refreshing...' : 'Refresh Status'}
          </button>
        </header>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <h2 className="text-lg font-semibold text-slate-900">System Health</h2>
            <StatusBadge variant={overall.variant} label={overall.label} />
          </div>

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
            >
              {error}
            </div>
          )}

          <dl className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-xl bg-slate-50 p-4">
              <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
                API Service
              </dt>
              <dd className="mt-1 text-base font-semibold text-slate-900">
                {data?.service || 'jobtrack-api'}
              </dd>
            </div>

            <div className="rounded-xl bg-slate-50 p-4">
              <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
                MongoDB
              </dt>
              <dd className="mt-2">
                <StatusBadge variant={database.variant} label={database.label} />
              </dd>
            </div>

            <div className="rounded-xl bg-slate-50 p-4">
              <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Environment
              </dt>
              <dd className="mt-1 text-base font-semibold text-slate-900">
                {data?.environment || '—'}
              </dd>
            </div>

            <div className="rounded-xl bg-slate-50 p-4">
              <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Uptime</dt>
              <dd className="mt-1 text-base font-semibold text-slate-900">
                {formatUptime(data?.uptimeSeconds)}
              </dd>
            </div>
          </dl>

          <footer className="mt-6 flex flex-col gap-1 border-t border-slate-100 pt-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
            <span>Endpoint: {API_BASE_URL}/health</span>
            <span>
              Last checked:{' '}
              {data?.timestamp ? new Date(data.timestamp).toLocaleString() : 'Not available'}
            </span>
          </footer>
        </section>
      </div>
    </main>
  );
}
