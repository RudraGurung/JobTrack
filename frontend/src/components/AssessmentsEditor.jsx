import { ASSESSMENT_STATUSES, ASSESSMENT_STATUS_LABELS } from '../utils/jobs.js';
import { JOB_FIELD_LIMITS, createEmptyAssessment } from '../utils/jobValidation.js';

export default function AssessmentsEditor({ assessments, onChange, errors = {} }) {
  const atLimit = assessments.length >= JOB_FIELD_LIMITS.maxSubdocItems;

  function handleAdd() {
    if (atLimit) return;
    onChange([...assessments, createEmptyAssessment()]);
  }

  function handleRemove(index) {
    onChange(assessments.filter((_, idx) => idx !== index));
  }

  function handleItemChange(index, field, value) {
    const next = assessments.map((item, idx) =>
      idx === index ? { ...item, [field]: value } : item
    );
    onChange(next);
  }

  return (
    <fieldset className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <legend className="text-base font-semibold text-slate-900">
            Assessments ({assessments.length}/{JOB_FIELD_LIMITS.maxSubdocItems})
          </legend>
          <p className="text-xs text-slate-600">
            Track coding challenges, take-home assignments, and deadlines.
          </p>
        </div>
        <button
          type="button"
          onClick={handleAdd}
          disabled={atLimit}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Add assessment
        </button>
      </div>

      {errors.assessments && (
        <p role="alert" className="text-xs text-rose-600">
          {errors.assessments}
        </p>
      )}

      {assessments.length === 0 ? (
        <p className="text-sm text-slate-500">No assessments added yet.</p>
      ) : (
        <div className="space-y-4">
          {assessments.map((item, index) => {
            const prefix = `assessments[${index}]`;
            const titleErr = errors[`${prefix}.title`];
            const dueErr = errors[`${prefix}.dueDate`];
            const platformErr = errors[`${prefix}.platform`];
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
                    Assessment #{index + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemove(index)}
                    aria-label={`Remove assessment ${index + 1}`}
                    className="text-xs font-medium text-rose-700 hover:text-rose-800 focus:outline-none focus:underline"
                  >
                    Remove
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div>
                    <label
                      htmlFor={`${prefix}-title`}
                      className="block text-xs font-medium text-slate-700"
                    >
                      Title <span className="text-rose-600">*</span>
                    </label>
                    <input
                      id={`${prefix}-title`}
                      data-field={`${prefix}.title`}
                      type="text"
                      value={item.title}
                      onChange={(e) => handleItemChange(index, 'title', e.target.value)}
                      placeholder="System Design Take-Home"
                      aria-invalid={Boolean(titleErr)}
                      aria-describedby={titleErr ? `${prefix}-title-err` : undefined}
                      className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    {titleErr && (
                      <p
                        id={`${prefix}-title-err`}
                        role="alert"
                        className="mt-1 text-xs text-rose-600"
                      >
                        {titleErr}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor={`${prefix}-dueDate`}
                      className="block text-xs font-medium text-slate-700"
                    >
                      Due date &amp; time <span className="text-rose-600">*</span>
                    </label>
                    <input
                      id={`${prefix}-dueDate`}
                      data-field={`${prefix}.dueDate`}
                      type="datetime-local"
                      value={item.dueDate}
                      onChange={(e) => handleItemChange(index, 'dueDate', e.target.value)}
                      aria-invalid={Boolean(dueErr)}
                      aria-describedby={dueErr ? `${prefix}-dueDate-err` : undefined}
                      className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    {dueErr && (
                      <p
                        id={`${prefix}-dueDate-err`}
                        role="alert"
                        className="mt-1 text-xs text-rose-600"
                      >
                        {dueErr}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor={`${prefix}-platform`}
                      className="block text-xs font-medium text-slate-700"
                    >
                      Platform (optional)
                    </label>
                    <input
                      id={`${prefix}-platform`}
                      data-field={`${prefix}.platform`}
                      type="text"
                      value={item.platform}
                      onChange={(e) => handleItemChange(index, 'platform', e.target.value)}
                      placeholder="HackerRank, CodeSignal, GitHub..."
                      aria-invalid={Boolean(platformErr)}
                      aria-describedby={platformErr ? `${prefix}-platform-err` : undefined}
                      className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    {platformErr && (
                      <p
                        id={`${prefix}-platform-err`}
                        role="alert"
                        className="mt-1 text-xs text-rose-600"
                      >
                        {platformErr}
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
                      {ASSESSMENT_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {ASSESSMENT_STATUS_LABELS[s]}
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
                    Assessment link (optional)
                  </label>
                  <input
                    id={`${prefix}-link`}
                    data-field={`${prefix}.link`}
                    type="url"
                    value={item.link}
                    onChange={(e) => handleItemChange(index, 'link', e.target.value)}
                    placeholder="https://assessments.example.com/..."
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
                    Assessment notes (optional)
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
