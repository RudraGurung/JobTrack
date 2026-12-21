import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { QueryClientProvider } from '@tanstack/react-query';
import { appRoutes, createQueryClient } from './App.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { TOKEN_STORAGE_KEY } from './services/api.js';
import { getTodayLocalDateString } from './utils/jobs.js';
import { unsaved } from './utils/unsavedGuard.js';

function jsonResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

const SAMPLE_USER = { id: 'u1', name: 'Alex Morgan', email: 'alex@example.com' };

const EXISTING_JOB = {
  _id: 'job-123',
  user: 'u1',
  company: 'CloudScale',
  position: 'Backend Engineer',
  status: 'interview',
  jobType: 'remote',
  location: 'Remote',
  source: 'LinkedIn',
  appliedDate: '2026-05-01T00:00:00.000Z',
  followUpDate: '2026-05-15T00:00:00.000Z',
  notes: 'Existing notes',
  createdAt: '2026-05-01T00:00:00.000Z',
  updatedAt: '2026-05-02T00:00:00.000Z',
  interviews: [
    {
      _id: 'int-1',
      scheduledAt: '2026-05-10T14:00:00.000Z',
      type: 'technical',
      status: 'scheduled',
      link: 'https://meet.example.com/1',
      notes: 'System design',
    },
  ],
  assessments: [
    {
      _id: 'oa-1',
      title: 'Take-home API',
      dueDate: '2026-05-08T18:00:00.000Z',
      platform: 'GitHub',
      status: 'pending',
      link: 'https://github.com/example/oa',
      notes: '48 hours',
    },
  ],
};

function renderWithQueryClient(initialEntries) {
  const queryClient = createQueryClient();
  const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
  const router = createMemoryRouter(appRoutes, { initialEntries });
  const view = render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </QueryClientProvider>
  );
  return { ...view, queryClient, invalidateSpy, router };
}

describe('Job Create & Edit Forms (Part 2A)', () => {
  beforeEach(() => {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, 'valid-token');
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    unsaved.dirty = false;
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('creates an application with right payload, invalidates cache, navigates to /jobs, and shows dismissible success banner', async () => {
    let postedBody = null;
    fetch.mockImplementation(async (url, init) => {
      const u = String(url);
      if (u.includes('/auth/me')) {
        return jsonResponse({ success: true, data: { user: SAMPLE_USER } });
      }
      if (u.endsWith('/jobs') && init?.method === 'POST') {
        postedBody = JSON.parse(init.body);
        return jsonResponse({ success: true, data: { _id: 'new-1', ...postedBody } }, 201);
      }
      if (u.includes('/jobs')) {
        return jsonResponse({
          success: true,
          data: [],
          page: 1,
          limit: 10,
          total: 0,
          totalPages: 0,
        });
      }
      return jsonResponse({ success: true, data: {} });
    });

    const user = userEvent.setup();
    const { invalidateSpy } = renderWithQueryClient(['/jobs/new']);

    await user.type(await screen.findByLabelText(/company/i), '  Acme Corp  ');
    await user.type(screen.getByLabelText(/position/i), 'Full Stack Engineer');
    await user.selectOptions(screen.getByLabelText(/^status$/i), 'applied');
    await user.selectOptions(screen.getByLabelText(/job type/i), 'remote');
    await user.click(screen.getByRole('button', { name: /create application/i }));

    expect(await screen.findByText('Application created successfully.')).toBeInTheDocument();
    expect(postedBody.company).toBe('Acme Corp');
    expect(postedBody.position).toBe('Full Stack Engineer');
    expect(postedBody._id).toBeUndefined();
    expect(postedBody.user).toBeUndefined();
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['jobs'] });

    await user.click(screen.getByRole('button', { name: /dismiss notification/i }));
    expect(screen.queryByText('Application created successfully.')).not.toBeInTheDocument();
  });

  it('blocks submit on required, link scheme, and future appliedDate errors, focuses first invalid field, and allows today', async () => {
    fetch.mockImplementation(async (url) => {
      if (String(url).includes('/auth/me')) {
        return jsonResponse({ success: true, data: { user: SAMPLE_USER } });
      }
      return jsonResponse({ success: true, data: {} });
    });

    const user = userEvent.setup();
    renderWithQueryClient(['/jobs/new']);

    const submitBtn = await screen.findByRole('button', { name: /create application/i });
    await user.click(submitBtn);

    expect(screen.getByText('Company is required')).toBeInTheDocument();
    expect(screen.getByText('Position is required')).toBeInTheDocument();
    expect(screen.getByLabelText(/company/i)).toHaveFocus();

    await user.type(screen.getByLabelText(/company/i), 'Acme');
    await user.type(screen.getByLabelText(/position/i), 'Dev');

    // Today is allowed
    const appliedInput = screen.getByLabelText(/applied date/i);
    expect(appliedInput).toHaveValue(getTodayLocalDateString());

    // Future date blocked
    fireEvent.change(appliedInput, { target: { value: '2099-01-01' } });
    await user.click(submitBtn);
    expect(screen.getByText('Applied date cannot be in the future')).toBeInTheDocument();
    fireEvent.change(appliedInput, { target: { value: getTodayLocalDateString() } });

    // Add interview with unsafe javascript: link -> blocked
    await user.click(screen.getByRole('button', { name: /add interview/i }));
    fireEvent.change(screen.getByLabelText(/date & time/i), {
      target: { value: '2026-06-01T10:00' },
    });
    await user.type(screen.getByLabelText(/meeting link/i), 'javascript:alert(1)');
    await user.click(submitBtn);
    expect(screen.getByText('Link must be a valid http:// or https:// URL')).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalledWith(
      expect.stringContaining('/jobs'),
      expect.objectContaining({ method: 'POST' })
    );
  });

  it('adds, removes, and enforces 20-item cap on interviews and assessments', async () => {
    fetch.mockImplementation(async (url) => {
      if (String(url).includes('/auth/me')) {
        return jsonResponse({ success: true, data: { user: SAMPLE_USER } });
      }
      return jsonResponse({ success: true, data: {} });
    });

    const user = userEvent.setup();
    renderWithQueryClient(['/jobs/new']);

    const addIntBtn = await screen.findByRole('button', { name: /add interview/i });
    const addOaBtn = screen.getByRole('button', { name: /add assessment/i });

    for (let i = 0; i < 20; i += 1) {
      await user.click(addIntBtn);
      await user.click(addOaBtn);
    }

    expect(screen.getByText('Interviews (20/20)')).toBeInTheDocument();
    expect(screen.getByText('Assessments (20/20)')).toBeInTheDocument();
    expect(addIntBtn).toBeDisabled();
    expect(addOaBtn).toBeDisabled();

    await user.click(screen.getByRole('button', { name: /remove interview 20/i }));
    await user.click(screen.getByRole('button', { name: /remove assessment 20/i }));
    expect(screen.getByText('Interviews (19/20)')).toBeInTheDocument();
    expect(screen.getByText('Assessments (19/20)')).toBeInTheDocument();
    expect(addIntBtn).toBeEnabled();
    expect(addOaBtn).toBeEnabled();
  });

  it('loads existing job on edit, sends only allowlisted fields + full arrays, maps server errors, and disables submit while saving', async () => {
    let patchBody = null;
    let resolvePatch;
    let returnServerError = true;

    fetch.mockImplementation(async (url, init) => {
      const u = String(url);
      if (u.includes('/auth/me')) {
        return jsonResponse({ success: true, data: { user: SAMPLE_USER } });
      }
      if (u.endsWith('/jobs/job-123') && (!init?.method || init.method === 'GET')) {
        return jsonResponse({ success: true, data: EXISTING_JOB });
      }
      if (u.endsWith('/jobs/job-123') && init?.method === 'PATCH') {
        patchBody = JSON.parse(init.body);
        if (returnServerError) {
          return jsonResponse(
            {
              success: false,
              error: {
                code: 'VALIDATION_ERROR',
                message: 'Validation failed',
                details: [{ field: 'company', message: 'Company rejected by server' }],
              },
            },
            400
          );
        }
        return new Promise((resolve) => {
          resolvePatch = resolve;
        });
      }
      if (u.includes('/jobs')) {
        return jsonResponse({
          success: true,
          data: [],
          page: 1,
          limit: 10,
          total: 0,
          totalPages: 0,
        });
      }
      return jsonResponse({ success: true, data: {} });
    });

    const user = userEvent.setup();
    const { invalidateSpy } = renderWithQueryClient(['/jobs/job-123/edit']);

    expect(await screen.findByDisplayValue('CloudScale')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Take-home API')).toBeInTheDocument();

    // First submit triggers mapped server error
    const saveBtn = screen.getByRole('button', { name: /save changes/i });
    await user.click(saveBtn);
    expect(await screen.findByText('Company rejected by server')).toBeInTheDocument();

    // Second submit succeeds, disables button while saving, sends allowlisted fields only
    returnServerError = false;
    await user.click(saveBtn);
    expect(screen.getByRole('button', { name: /saving.../i })).toBeDisabled();

    expect(patchBody._id).toBeUndefined();
    expect(patchBody.user).toBeUndefined();
    expect(patchBody.createdAt).toBeUndefined();
    expect(patchBody.interviews).toHaveLength(1);
    expect(patchBody.interviews[0]._id).toBeUndefined();
    expect(patchBody.assessments).toHaveLength(1);
    expect(patchBody.assessments[0]._id).toBeUndefined();

    resolvePatch(jsonResponse({ success: true, data: EXISTING_JOB }));

    expect(await screen.findByText('Application updated successfully.')).toBeInTheDocument();
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['jobs'] });
  });

  it('shows not found state when GET /api/jobs/:id returns 404', async () => {
    fetch.mockImplementation(async (url) => {
      const u = String(url);
      if (u.includes('/auth/me')) {
        return jsonResponse({ success: true, data: { user: SAMPLE_USER } });
      }
      if (u.endsWith('/jobs/missing-id')) {
        return jsonResponse(
          { success: false, error: { code: 'NOT_FOUND', message: 'Job application not found' } },
          404
        );
      }
      return jsonResponse({ success: true, data: {} });
    });

    renderWithQueryClient(['/jobs/missing-id/edit']);
    expect(
      await screen.findByRole('heading', { name: /job application not found/i })
    ).toBeInTheDocument();
  });

  it('warns on unsaved changes when cancelling or closing tab', async () => {
    fetch.mockImplementation(async (url) => {
      if (String(url).includes('/auth/me')) {
        return jsonResponse({ success: true, data: { user: SAMPLE_USER } });
      }
      return jsonResponse({ success: true, data: {} });
    });

    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const user = userEvent.setup();
    renderWithQueryClient(['/jobs/new']);

    await user.type(await screen.findByLabelText(/company/i), 'Unsaved Co');

    // Tab close / beforeunload event triggers preventDefault
    const beforeUnloadEvent = new window.Event('beforeunload', { cancelable: true });
    window.dispatchEvent(beforeUnloadEvent);
    expect(beforeUnloadEvent.defaultPrevented).toBe(true);

    // Cancel button prompts confirm and stays on page when user cancels
    await user.click(screen.getByRole('button', { name: /cancel/i }));
    await waitFor(() => expect(confirmSpy).toHaveBeenCalled());
    expect(screen.getByRole('heading', { name: /new application/i })).toBeInTheDocument();
  });
});
