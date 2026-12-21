import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { QueryClientProvider } from '@tanstack/react-query';
import { appRoutes, createQueryClient } from './App.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { TOKEN_STORAGE_KEY } from './services/api.js';
import { dateInputToIsoUtc, formatLocalDate, toDateInputValue } from './utils/jobs.js';
import { buildJobPayload, createInitialJobFormValues } from './utils/jobValidation.js';
import { LEAVE_MESSAGE, unsaved } from './utils/unsavedGuard.js';

function jsonResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

const SAMPLE_USER = { id: 'u1', name: 'Alex Morgan', email: 'alex@example.com' };

const EMPTY_STATS = {
  total: 1,
  byStatus: {
    saved: 0,
    applied: 1,
    assessment: 0,
    interview: 0,
    offer: 0,
    rejected: 0,
    withdrawn: 0,
  },
  upcomingInterviews: 0,
  pendingAssessments: 0,
  followUpsDue: 0,
  recent: [],
};

const EMPTY_UPCOMING = {
  days: 14,
  interviews: [],
  assessments: [],
  followUps: [],
  overdue: { interviews: [], assessments: [], followUps: [] },
};

function renderWithRouter(initialEntries = ['/jobs/new']) {
  const queryClient = createQueryClient();
  const router = createMemoryRouter(appRoutes, { initialEntries });
  const view = render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </QueryClientProvider>
  );
  return { ...view, queryClient, router };
}

function setupDefaultFetch(overrides = {}) {
  const counts = { stats: 0, upcoming: 0 };
  fetch.mockImplementation(async (url, init) => {
    const u = String(url);
    if (u.includes('/auth/me')) {
      return jsonResponse({ success: true, data: { user: SAMPLE_USER } });
    }
    if (u.includes('/health')) {
      return jsonResponse({
        success: true,
        data: { service: 'jobtrack-api', status: 'ok', database: { state: 'connected' } },
      });
    }
    if (u.includes('/jobs/stats')) {
      counts.stats += 1;
      return jsonResponse({ success: true, data: EMPTY_STATS });
    }
    if (u.includes('/jobs/upcoming')) {
      counts.upcoming += 1;
      return jsonResponse({ success: true, data: EMPTY_UPCOMING });
    }
    if (overrides.onRequest) {
      const custom = await overrides.onRequest(u, init);
      if (custom) return custom;
    }
    if (u.includes('/jobs') && (!init?.method || init.method === 'GET')) {
      return jsonResponse({ success: true, data: [], page: 1, limit: 10, total: 0, totalPages: 0 });
    }
    return jsonResponse({ success: true, data: {} });
  });
  return counts;
}

describe('Part 2A Review Fixes', () => {
  beforeEach(() => {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, 'valid-token');
    vi.stubGlobal('fetch', vi.fn());
    unsaved.dirty = false;
  });

  afterEach(() => {
    unsaved.dirty = false;
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('warns and stays on page for Dashboard, Applications, Status, Logout, and Back when dirty, and leaves after one confirmation', async () => {
    setupDefaultFetch();
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const user = userEvent.setup();

    const { router } = renderWithRouter(['/jobs', '/jobs/new']);
    const companyInput = await screen.findByLabelText(/company/i);
    await user.type(companyInput, 'Dirty Co');

    // Declining confirm keeps user on /jobs/new for every navigation target
    await user.click(screen.getByRole('link', { name: /^dashboard$/i }));
    expect(confirmSpy).toHaveBeenCalledWith(LEAVE_MESSAGE);
    expect(router.state.location.pathname).toBe('/jobs/new');

    await user.click(screen.getByRole('link', { name: /^applications$/i }));
    expect(router.state.location.pathname).toBe('/jobs/new');

    await user.click(screen.getByRole('link', { name: /^status$/i }));
    expect(router.state.location.pathname).toBe('/jobs/new');

    await user.click(screen.getByRole('button', { name: /^logout$/i }));
    expect(router.state.location.pathname).toBe('/jobs/new');

    // Browser Back blocked
    await act(async () => {
      router.navigate(-1);
    });
    expect(router.state.location.pathname).toBe('/jobs/new');

    // Confirming once leaves without asking twice
    confirmSpy.mockClear();
    confirmSpy.mockReturnValue(true);
    await user.click(screen.getByRole('link', { name: /^applications$/i }));

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/jobs');
    });
    expect(confirmSpy).toHaveBeenCalledTimes(1);
  });

  it('does not warn when clean, reverted to original value, or after a successful save', async () => {
    setupDefaultFetch({
      onRequest: async (u, init) => {
        if (u.endsWith('/jobs') && init?.method === 'POST') {
          return jsonResponse({ success: true, data: { _id: 'created-1' } }, 201);
        }
        return null;
      },
    });
    const confirmSpy = vi.spyOn(window, 'confirm');
    const user = userEvent.setup();

    const { router } = renderWithRouter(['/jobs/new']);
    await screen.findByLabelText(/company/i);

    // Clean form -> navigates without prompt
    await user.click(screen.getByRole('link', { name: /^applications$/i }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/jobs'));
    expect(confirmSpy).not.toHaveBeenCalled();

    // Navigate back to /jobs/new, dirty then revert -> no prompt
    await user.click(screen.getByRole('link', { name: /new application/i }));
    const companyInput2 = await screen.findByLabelText(/company/i);
    await user.type(companyInput2, 'Temp');
    await user.clear(companyInput2);
    expect(unsaved.dirty).toBe(false);

    await user.click(screen.getByRole('link', { name: /^applications$/i }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/jobs'));
    expect(confirmSpy).not.toHaveBeenCalled();

    // Successful save -> no prompt
    await user.click(screen.getByRole('link', { name: /new application/i }));
    await user.type(await screen.findByLabelText(/company/i), 'Saved Co');
    await user.type(screen.getByLabelText(/position/i), 'Engineer');
    await user.click(screen.getByRole('button', { name: /create application/i }));

    expect(await screen.findByText('Application created successfully.')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/jobs');
    expect(confirmSpy).not.toHaveBeenCalled();
  });

  it('maps nested server validation errors (interviews[2].link, interviews.2.link, assessments[0].dueDate) with aria-invalid, aria-describedby, and focus', async () => {
    let errorMode = 'dot-interview';
    setupDefaultFetch({
      onRequest: async (u, init) => {
        if (u.endsWith('/jobs') && init?.method === 'POST') {
          if (errorMode === 'dot-interview') {
            return jsonResponse(
              {
                success: false,
                error: {
                  code: 'VALIDATION_ERROR',
                  message: 'Validation failed',
                  details: [{ field: 'interviews.2.link', message: 'Server dot link error' }],
                },
              },
              400
            );
          }
          if (errorMode === 'bracket-interview') {
            return jsonResponse(
              {
                success: false,
                error: {
                  code: 'VALIDATION_ERROR',
                  message: 'Validation failed',
                  details: [{ field: 'interviews[2].link', message: 'Server bracket link error' }],
                },
              },
              400
            );
          }
          return jsonResponse(
            {
              success: false,
              error: {
                code: 'VALIDATION_ERROR',
                message: 'Validation failed',
                details: [{ field: 'assessments[0].dueDate', message: 'Server dueDate error' }],
              },
            },
            400
          );
        }
        return null;
      },
    });

    const user = userEvent.setup();
    renderWithRouter(['/jobs/new']);

    await user.type(await screen.findByLabelText(/company/i), 'Acme');
    await user.type(screen.getByLabelText(/position/i), 'Dev');

    const addInterviewBtn = screen.getByRole('button', { name: /add interview/i });
    await user.click(addInterviewBtn);
    await user.click(addInterviewBtn);
    await user.click(addInterviewBtn);

    const interviewDateInputs = screen.getAllByLabelText(/date & time/i);
    for (const input of interviewDateInputs) {
      fireEvent.change(input, { target: { value: '2026-06-01T10:00' } });
    }

    await user.click(screen.getByRole('button', { name: /add assessment/i }));
    await user.type(screen.getByLabelText(/^title/i), 'Coding OA');
    fireEvent.change(screen.getByLabelText(/due date & time/i), {
      target: { value: '2026-06-02T12:00' },
    });

    const submitBtn = screen.getByRole('button', { name: /create application/i });

    // 1. interviews.2.link (dot notation)
    errorMode = 'dot-interview';
    await user.click(submitBtn);
    const linkInput2 = document.querySelector('[data-field="interviews[2].link"]');
    expect(await screen.findByText('Server dot link error')).toBeInTheDocument();
    expect(linkInput2).toHaveAttribute('aria-invalid', 'true');
    expect(linkInput2).toHaveAttribute('aria-describedby', 'interviews[2]-link-err');
    expect(linkInput2).toHaveFocus();

    // 2. interviews[2].link (bracket notation)
    errorMode = 'bracket-interview';
    await user.click(submitBtn);
    expect(await screen.findByText('Server bracket link error')).toBeInTheDocument();
    expect(linkInput2).toHaveAttribute('aria-invalid', 'true');
    expect(linkInput2).toHaveFocus();

    // 3. assessments[0].dueDate
    errorMode = 'assessment-due';
    await user.click(submitBtn);
    const dueInput0 = document.querySelector('[data-field="assessments[0].dueDate"]');
    expect(await screen.findByText('Server dueDate error')).toBeInTheDocument();
    expect(dueInput0).toHaveAttribute('aria-invalid', 'true');
    expect(dueInput0).toHaveAttribute('aria-describedby', 'assessments[0]-dueDate-err');
    expect(dueInput0).toHaveFocus();
  });

  it('handles UTC date round-trip in Asia/Kolkata and America/Los_Angeles without day shifts', () => {
    const originalTz = process.env.TZ;

    for (const tz of ['Asia/Kolkata', 'America/Los_Angeles']) {
      process.env.TZ = tz;

      const utcMidnightJob = {
        company: 'Acme',
        position: 'Dev',
        status: 'applied',
        jobType: 'full-time',
        appliedDate: '2026-03-15T00:00:00.000Z',
        followUpDate: '2026-03-15T00:00:00.000Z',
      };

      const initial = createInitialJobFormValues(utcMidnightJob);
      expect(initial.appliedDate).toBe('2026-03-15');
      expect(initial.followUpDate).toBe('2026-03-15');
      expect(toDateInputValue('2026-03-15T00:00:00.000Z')).toBe('2026-03-15');

      // Saving untouched preserves the original stored value
      const untouchedPayload = buildJobPayload(initial, utcMidnightJob);
      expect(untouchedPayload.appliedDate).toBe('2026-03-15T00:00:00.000Z');
      expect(untouchedPayload.followUpDate).toBe('2026-03-15T00:00:00.000Z');

      // Legacy non-midnight stored value is also sent back unchanged if untouched
      const legacyJob = {
        ...utcMidnightJob,
        appliedDate: '2026-03-15T18:30:00.000Z',
        followUpDate: '2026-03-15T14:22:10.000Z',
      };
      const legacyInitial = createInitialJobFormValues(legacyJob);
      const legacyPayload = buildJobPayload(legacyInitial, legacyJob);
      expect(legacyPayload.appliedDate).toBe('2026-03-15T18:30:00.000Z');
      expect(legacyPayload.followUpDate).toBe('2026-03-15T14:22:10.000Z');

      // Edited date is converted to UTC midnight
      const editedPayload = buildJobPayload(
        { ...initial, appliedDate: '2026-03-16', followUpDate: '2026-03-18' },
        utcMidnightJob
      );
      expect(editedPayload.appliedDate).toBe('2026-03-16T00:00:00.000Z');
      expect(editedPayload.followUpDate).toBe('2026-03-18T00:00:00.000Z');
      expect(dateInputToIsoUtc('2026-03-16')).toBe('2026-03-16T00:00:00.000Z');

      // formatLocalDate formats in UTC and always shows day 15
      expect(formatLocalDate('2026-03-15T00:00:00.000Z')).toContain('15');
    }

    process.env.TZ = originalTz;
  });

  it('refetches stats and upcoming queries after create and after update', async () => {
    const existingJob = {
      _id: 'job-99',
      company: 'Refetch Co',
      position: 'Engineer',
      status: 'applied',
      jobType: 'full-time',
      appliedDate: '2026-03-15T00:00:00.000Z',
      interviews: [],
      assessments: [],
    };

    const counts = setupDefaultFetch({
      onRequest: async (u, init) => {
        if (u.endsWith('/jobs') && init?.method === 'POST') {
          return jsonResponse({ success: true, data: { _id: 'new-99' } }, 201);
        }
        if (u.endsWith('/jobs/job-99') && (!init?.method || init.method === 'GET')) {
          return jsonResponse({ success: true, data: existingJob });
        }
        if (u.endsWith('/jobs/job-99') && init?.method === 'PATCH') {
          return jsonResponse({ success: true, data: existingJob });
        }
        return null;
      },
    });

    const user = userEvent.setup();
    const { router } = renderWithRouter(['/']);

    // Initial dashboard load fetches stats (1) and upcoming (1)
    expect(await screen.findByText('Total Applications')).toBeInTheDocument();
    expect(counts.stats).toBe(1);
    expect(counts.upcoming).toBe(1);

    // Create flow -> navigates to /jobs, then returning to / refetches stats (2) and upcoming (2)
    await user.click(screen.getByRole('link', { name: /new application/i }));
    await user.type(await screen.findByLabelText(/company/i), 'Created Co');
    await user.type(screen.getByLabelText(/position/i), 'Dev');
    await user.click(screen.getByRole('button', { name: /create application/i }));
    expect(await screen.findByText('Application created successfully.')).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: /^dashboard$/i }));
    await waitFor(() => {
      expect(counts.stats).toBe(2);
      expect(counts.upcoming).toBe(2);
    });

    // Update flow -> navigates to /jobs, then returning to / refetches stats (3) and upcoming (3)
    await act(async () => {
      await router.navigate('/jobs/job-99/edit');
    });
    expect(await screen.findByDisplayValue('Refetch Co')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /save changes/i }));
    expect(await screen.findByText('Application updated successfully.')).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: /^dashboard$/i }));
    await waitFor(() => {
      expect(counts.stats).toBe(3);
      expect(counts.upcoming).toBe(3);
    });
  });
});
