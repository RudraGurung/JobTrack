import { useEffect, useMemo, useRef, useState } from 'react';
import { useBlocker } from 'react-router';
import {
  APPLICATION_STATUSES,
  JOB_TYPES,
  JOB_TYPE_LABELS,
  STATUS_META,
  getTodayLocalDateString,
} from '../utils/jobs.js';
import {
  buildJobPayload,
  createInitialJobFormValues,
  validateJobForm,
} from '../utils/jobValidation.js';
import { confirmLeave, unsaved } from '../utils/unsavedGuard.js';
import AssessmentsEditor from './AssessmentsEditor.jsx';
import InterviewsEditor from './InterviewsEditor.jsx';

function normalizeServerFieldPath(field) {
  if (typeof field !== 'string') return '';
  return field.replace(/\.(\d+)\./g, '[$1].').replace(/\.(\d+)$/g, '[$1]');
}

export default function JobForm({
  initialJob = null,
  onSubmit,
  onSaved,
  onCancel,
  isSubmitting = false,
  submitLabel = 'Save application',
}) {
  const formRef = useRef(null);
  const initialValues = useMemo(() => createInitialJobFormValues(initialJob), [initialJob]);
  const [values, setValues] = useState(initialValues);
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState('');

  const isDirty = useMemo(
    () => JSON.stringify(values) !== JSON.stringify(initialValues),
    [values, initialValues]
  );

  useEffect(() => {
    unsaved.dirty = isDirty && !isSubmitting;
  }, [isDirty, isSubmitting]);

  useEffect(
    () => () => {
      unsaved.dirty = false;
    },
    []
  );

  const blocker = useBlocker(() => unsaved.dirty);

  useEffect(() => {
    if (blocker.state !== 'blocked') return;
    if (confirmLeave()) {
      blocker.proceed();
    } else {
      blocker.reset();
    }
  }, [blocker]);

  useEffect(() => {
    if (!isDirty || isSubmitting) return undefined;
    function handleBeforeUnload(event) {
      event.preventDefault();
      event.returnValue = '';
    }
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty, isSubmitting]);

  function updateField(field, value) {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  }

  function updateSubdocArray(key, nextArray) {
    setValues((prev) => ({ ...prev, [key]: nextArray }));
    setFieldErrors((prev) => {
      const next = { ...prev };
      for (const errKey of Object.keys(next)) {
        if (errKey === key || errKey.startsWith(`${key}[`)) {
          delete next[errKey];
        }
      }
      return next;
    });
  }

  function focusFirstInvalidField(errors) {
    const firstKey = Object.keys(errors)[0];
    if (!firstKey || !formRef.current) return;
    const escaped = firstKey.replace(/["\\]/g, '\\$&');
    const el = formRef.current.querySelector(`[data-field="${escaped}"]`);
    if (el && typeof el.focus === 'function') {
      el.focus();
    }
  }

  function handleCancelClick() {
    if (!confirmLeave()) {
      return;
    }
    onCancel();
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setServerError('');

    const errors = validateJobForm(values);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      focusFirstInvalidField(errors);
      return;
    }

    const payload = buildJobPayload(values, initialJob);
    try {
      unsaved.dirty = false;
      await onSubmit(payload);
      if (onSaved) {
        onSaved();
      }
    } catch (err) {
      unsaved.dirty = isDirty;
      if (err?.status === 429) {
        setServerError(err.message || 'Too many requests. Please wait a moment and try again.');
        return;
      }

      if (
        err?.code === 'VALIDATION_ERROR' &&
        Array.isArray(err.details) &&
        err.details.length > 0
      ) {
        const mapped = {};
        const unmapped = [];

        for (const detail of err.details) {
          if (detail?.field && detail?.message) {
            mapped[normalizeServerFieldPath(detail.field)] = detail.message;
          } else if (detail?.message) {
            unmapped.push(detail.message);
          }
        }

        if (Object.keys(mapped).length > 0) {
          setFieldErrors(mapped);
          focusFirstInvalidField(mapped);
        }
        if (unmapped.length > 0) {
          setServerError(unmapped.join('. '));
        } else if (Object.keys(mapped).length === 0) {
          setServerError(err.message || 'Validation failed.');
        }
        return;
      }

      setServerError(err?.message || 'Unable to save job application. Please try again.');
    }
  }

  const todayStr = getTodayLocalDateString();

  return (
    <form ref={formRef} onSubmit={handleSubmit} noValidate className="space-y-6">
      {serverError && (
        <div
          role="alert"
          aria-live="polite"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          {serverError}
        </div>
      )}

      <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-semibold text-slate-900">Application Details</h2>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label htmlFor="job-company" className="block text-sm font-medium text-slate-700">
              Company <span className="text-rose-600">*</span>
            </label>
            <input
              id="job-company"
              data-field="company"
              type="text"
              value={values.company}
              onChange={(e) => updateField('company', e.target.value)}
              aria-invalid={Boolean(fieldErrors.company)}
              aria-describedby={fieldErrors.company ? 'job-company-error' : undefined}
              placeholder="Acme Corp"
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            {fieldErrors.company && (
              <p id="job-company-error" role="alert" className="mt-1 text-xs text-rose-600">
                {fieldErrors.company}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="job-position" className="block text-sm font-medium text-slate-700">
              Position <span className="text-rose-600">*</span>
            </label>
            <input
              id="job-position"
              data-field="position"
              type="text"
              value={values.position}
              onChange={(e) => updateField('position', e.target.value)}
              aria-invalid={Boolean(fieldErrors.position)}
              aria-describedby={fieldErrors.position ? 'job-position-error' : undefined}
              placeholder="Full Stack Engineer"
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            {fieldErrors.position && (
              <p id="job-position-error" role="alert" className="mt-1 text-xs text-rose-600">
                {fieldErrors.position}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="job-status" className="block text-sm font-medium text-slate-700">
              Status
            </label>
            <select
              id="job-status"
              data-field="status"
              value={values.status}
              onChange={(e) => updateField('status', e.target.value)}
              aria-invalid={Boolean(fieldErrors.status)}
              aria-describedby={fieldErrors.status ? 'job-status-error' : undefined}
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {APPLICATION_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_META[s].label}
                </option>
              ))}
            </select>
            {fieldErrors.status && (
              <p id="job-status-error" role="alert" className="mt-1 text-xs text-rose-600">
                {fieldErrors.status}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="job-type" className="block text-sm font-medium text-slate-700">
              Job Type
            </label>
            <select
              id="job-type"
              data-field="jobType"
              value={values.jobType}
              onChange={(e) => updateField('jobType', e.target.value)}
              aria-invalid={Boolean(fieldErrors.jobType)}
              aria-describedby={fieldErrors.jobType ? 'job-type-error' : undefined}
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {JOB_TYPES.map((t) => (
                <option key={t} value={t}>
                  {JOB_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
            {fieldErrors.jobType && (
              <p id="job-type-error" role="alert" className="mt-1 text-xs text-rose-600">
                {fieldErrors.jobType}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="job-location" className="block text-sm font-medium text-slate-700">
              Location
            </label>
            <input
              id="job-location"
              data-field="location"
              type="text"
              value={values.location}
              onChange={(e) => updateField('location', e.target.value)}
              aria-invalid={Boolean(fieldErrors.location)}
              aria-describedby={fieldErrors.location ? 'job-location-error' : undefined}
              placeholder="Remote, Austin TX..."
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            {fieldErrors.location && (
              <p id="job-location-error" role="alert" className="mt-1 text-xs text-rose-600">
                {fieldErrors.location}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="job-source" className="block text-sm font-medium text-slate-700">
              Source
            </label>
            <input
              id="job-source"
              data-field="source"
              type="text"
              value={values.source}
              onChange={(e) => updateField('source', e.target.value)}
              aria-invalid={Boolean(fieldErrors.source)}
              aria-describedby={fieldErrors.source ? 'job-source-error' : undefined}
              placeholder="LinkedIn, Referral, Company Site..."
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            {fieldErrors.source && (
              <p id="job-source-error" role="alert" className="mt-1 text-xs text-rose-600">
                {fieldErrors.source}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="job-appliedDate" className="block text-sm font-medium text-slate-700">
              Applied Date
            </label>
            <input
              id="job-appliedDate"
              data-field="appliedDate"
              type="date"
              max={todayStr}
              value={values.appliedDate}
              onChange={(e) => updateField('appliedDate', e.target.value)}
              aria-invalid={Boolean(fieldErrors.appliedDate)}
              aria-describedby={fieldErrors.appliedDate ? 'job-appliedDate-error' : undefined}
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            {fieldErrors.appliedDate && (
              <p id="job-appliedDate-error" role="alert" className="mt-1 text-xs text-rose-600">
                {fieldErrors.appliedDate}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="job-followUpDate" className="block text-sm font-medium text-slate-700">
              Follow-up Date (optional)
            </label>
            <input
              id="job-followUpDate"
              data-field="followUpDate"
              type="date"
              value={values.followUpDate}
              onChange={(e) => updateField('followUpDate', e.target.value)}
              aria-invalid={Boolean(fieldErrors.followUpDate)}
              aria-describedby={fieldErrors.followUpDate ? 'job-followUpDate-error' : undefined}
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            {fieldErrors.followUpDate && (
              <p id="job-followUpDate-error" role="alert" className="mt-1 text-xs text-rose-600">
                {fieldErrors.followUpDate}
              </p>
            )}
          </div>
        </div>

        <div>
          <label htmlFor="job-notes" className="block text-sm font-medium text-slate-700">
            Notes
          </label>
          <textarea
            id="job-notes"
            data-field="notes"
            rows={4}
            value={values.notes}
            onChange={(e) => updateField('notes', e.target.value)}
            aria-invalid={Boolean(fieldErrors.notes)}
            aria-describedby={fieldErrors.notes ? 'job-notes-error' : undefined}
            placeholder="Role details, contacts, compensation notes..."
            className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          {fieldErrors.notes && (
            <p id="job-notes-error" role="alert" className="mt-1 text-xs text-rose-600">
              {fieldErrors.notes}
            </p>
          )}
        </div>
      </section>

      <InterviewsEditor
        interviews={values.interviews}
        onChange={(next) => updateSubdocArray('interviews', next)}
        errors={fieldErrors}
      />

      <AssessmentsEditor
        assessments={values.assessments}
        onChange={(next) => updateSubdocArray('assessments', next)}
        errors={fieldErrors}
      />

      <div className="flex flex-wrap items-center justify-end gap-3">
        <button
          type="button"
          onClick={handleCancelClick}
          disabled={isSubmitting}
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isSubmitting}
          className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? 'Saving...' : submitLabel}
        </button>
      </div>
    </form>
  );
}
