import {
  INTERVIEW_STATUSES,
  INTERVIEW_STATUS_LABELS,
  INTERVIEW_TYPES,
  INTERVIEW_TYPE_LABELS,
} from '../utils/jobs.js';
import { JOB_FIELD_LIMITS, createEmptyInterview } from '../utils/jobValidation.js';

export default function InterviewsEditor({ interviews, onChange, errors = {} }) {
  const atLimit = interviews.length >= JOB_FIELD_LIMITS.maxSubdocItems;

  function handleAdd() {
    if (atLimit) return;
    onChange([...interviews, createEmptyInterview()]);
  }

  function handleRemove(index) {
    onChange(interviews.filter((_, idx) => idx !== index));
  }

  function handleItemChange(index, field, value) {
    const next = interviews.map((item, idx) =>
      idx === index ? { ...item, [field]: value } : item
    );
    onChange(next);
  }

  return (
    <fieldset className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <legend className="text-base font-semibold text-slate-900">
            Interviews ({interviews.length}/{JOB_FIELD_LIMITS.maxSubdocItems})
          </legend>
          <p className="text-xs text-slate-600">
            Track scheduled, completed, or cancelled interviews.
          </p>
        </div>
        <button
          type="button"
          onClick={handleAdd}
          disabled={atLimit}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Add interview
        </button>
      </div>

      {errors.interviews && (
        <p role="alert" className="text-xs text-rose-600">
          {errors.interviews}
        </p>
      )}

      {interviews.length === 0 ? (
        <p className="text-sm text-slate-500">No interviews added yet.</p>
      ) : (
        <div className="space-y-4">
          {interviews.map((item, index) => {
            const prefix = `interviews[${index}]`;
            const scheduledErr = errors[`${prefix}.scheduledAt`];
            const typeErr = errors[`${prefix}.type`];
            const statusErr = errors[`${prefix}.status`];
            const linkErr = errors[`${prefix}.link`];
            const notesErr = errors[`${prefix}.notes`];

            return (
              <div
                key={index}
                className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/70 p-4"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Interview #{index + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemove(index)}
                    aria-label={`Remove interview ${index + 1}`}
                    className="text-xs font-medium text-rose-700 hover:text-rose-800 focus:outline-none focus:underline"
                  >
                    Remove
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                  <div>
                    <label
                      htmlFor={`${prefix}-scheduledAt`}
                      className="block text-xs font-medium text-slate-700"
                    >
                      Date &amp; time <span className="text-rose-600">*</span>
                    </label>
                    <input
                      id={`${prefix}-scheduledAt`}
                      data-field={`${prefix}.scheduledAt`}
                      type="datetime-local"
                      value={item.scheduledAt}
                      onChange={(e) => handleItemChange(index, 'scheduledAt', e.target.value)}
                      aria-invalid={Boolean(scheduledErr)}
                      aria-describedby={scheduledErr ? `${prefix}-scheduledAt-err` : undefined}
                      className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    {scheduledErr && (
                      <p
                        id={`${prefix}-scheduledAt-err`}
                        role="alert"
                        className="mt-1 text-xs text-rose-600"
                      >
                        {scheduledErr}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor={`${prefix}-type`}
                      className="block text-xs font-medium text-slate-700"
                    >
                      Type
                    </label>
                    <select
                      id={`${prefix}-type`}
                      data-field={`${prefix}.type`}
                      value={item.type}
                      onChange={(e) => handleItemChange(index, 'type', e.target.value)}
                      aria-invalid={Boolean(typeErr)}
                      aria-describedby={typeErr ? `${prefix}-type-err` : undefined}
                      className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      {INTERVIEW_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {INTERVIEW_TYPE_LABELS[t]}
                        </option>
                      ))}
                    </select>
                    {typeErr && (
                      <p
                        id={`${prefix}-type-err`}
                        role="alert"
                        className="mt-1 text-xs text-rose-600"
                      >
                        {typeErr}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor={`${prefix}-status`}
                      className="block text-xs font-medium text-slate-700"
                    >
                      Status
                    </label>
                    <select
                      id={`${prefix}-status`}
                      data-field={`${prefix}.status`}
                      value={item.status}
                      onChange={(e) => handleItemChange(index, 'status', e.target.value)}
                      aria-invalid={Boolean(statusErr)}
                      aria-describedby={statusErr ? `${prefix}-status-err` : undefined}
                      className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      {INTERVIEW_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {INTERVIEW_STATUS_LABELS[s]}
                        </option>
                      ))}
                    </select>
                    {statusErr && (
                      <p
                        id={`${prefix}-status-err`}
                        role="alert"
                        className="mt-1 text-xs text-rose-600"
                      >
                        {statusErr}
                      </p>
                    )}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor={`${prefix}-link`}
                    className="block text-xs font-medium text-slate-700"
                  >
                    Meeting link (optional)
                  </label>
                  <input
                    id={`${prefix}-link`}
                    data-field={`${prefix}.link`}
                    type="url"
                    value={item.link}
                    onChange={(e) => handleItemChange(index, 'link', e.target.value)}
                    placeholder="https://meet.example.com/..."
                    aria-invalid={Boolean(linkErr)}
                    aria-describedby={linkErr ? `${prefix}-link-err` : undefined}
                    className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  {linkErr && (
                    <p
                      id={`${prefix}-link-err`}
                      role="alert"
                      className="mt-1 text-xs text-rose-600"
                    >
                      {linkErr}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor={`${prefix}-notes`}
                    className="block text-xs font-medium text-slate-700"
                  >
                    Interview notes (optional)
                  </label>
                  <textarea
                    id={`${prefix}-notes`}
                    data-field={`${prefix}.notes`}
                    rows={2}
                    value={item.notes}
                    onChange={(e) => handleItemChange(index, 'notes', e.target.value)}
                    aria-invalid={Boolean(notesErr)}
                    aria-describedby={notesErr ? `${prefix}-notes-err` : undefined}
                    className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  {notesErr && (
                    <p
                      id={`${prefix}-notes-err`}
                      role="alert"
                      className="mt-1 text-xs text-rose-600"
                    >
                      {notesErr}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </fieldset>
  );
}
