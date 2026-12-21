import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { QueryClientProvider } from '@tanstack/react-query';
import { appRoutes, createQueryClient, shouldRetryQuery } from './App.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { TOKEN_STORAGE_KEY, apiRequest } from './services/api.js';

function jsonResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

function renderWithRouter(initialEntries = ['/']) {
  const queryClient = createQueryClient();
  const router = createMemoryRouter(appRoutes, { initialEntries });
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </QueryClientProvider>
  );
}

const SAMPLE_USER = {
  id: 'user-123',
  name: 'Alex Morgan',
  email: 'alex@example.com',
};

describe('JobTrack Frontend Auth & Routing', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('redirects unauthenticated users from protected route to /login', async () => {
    renderWithRouter(['/']);

    expect(
      await screen.findByRole('heading', { name: /sign in to jobtrack/i })
    ).toBeInTheDocument();
  });

  it('shows client-side validation errors on Login form', async () => {
    const user = userEvent.setup();
    renderWithRouter(['/login']);

    await user.click(await screen.findByRole('button', { name: /sign in/i }));

    expect(screen.getByText('Email is required')).toBeInTheDocument();
    expect(screen.getByText('Password is required')).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/email/i), 'not-an-email');
    await user.type(screen.getByLabelText(/^password$/i), 'short');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(screen.getByText('Please provide a valid email address')).toBeInTheDocument();
    expect(screen.getByText('Password must be at least 8 characters')).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('shows client-side validation errors on Register form including 72-char max', async () => {
    const user = userEvent.setup();
    renderWithRouter(['/register']);

    await user.click(await screen.findByRole('button', { name: /create account/i }));

    expect(screen.getByText('Name is required')).toBeInTheDocument();
    expect(screen.getByText('Email is required')).toBeInTheDocument();
    expect(screen.getByText('Password is required')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/full name/i), 'Alex Morgan');
    await user.type(screen.getByLabelText(/email/i), 'alex@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'a'.repeat(73));
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(screen.getByText('Password must not exceed 72 characters')).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('logs in successfully, saves token, and renders the dashboard', async () => {
    fetch.mockImplementation(async (url) => {
      if (String(url).includes('/auth/login')) {
        return jsonResponse({
          success: true,
          data: { token: 'mock-jwt-token', user: SAMPLE_USER },
        });
      }
      if (String(url).includes('/jobs/stats')) {
        return jsonResponse({
          success: true,
          data: {
            total: 0,
            byStatus: {},
            upcomingInterviews: 0,
            pendingAssessments: 0,
            followUpsDue: 0,
            recent: [],
          },
        });
      }
      return jsonResponse({
        success: true,
        data: {
          days: 14,
          interviews: [],
          assessments: [],
          followUps: [],
          overdue: { interviews: [], assessments: [], followUps: [] },
        },
      });
    });

    const user = userEvent.setup();
    renderWithRouter(['/']);

    await user.type(await screen.findByLabelText(/email/i), 'alex@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'StrongPassword123!');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByRole('heading', { name: /^dashboard$/i })).toBeInTheDocument();
    expect(screen.getByText('Alex Morgan')).toBeInTheDocument();
    expect(window.localStorage.getItem(TOKEN_STORAGE_KEY)).toBe('mock-jwt-token');
  });

  it('displays server errors on login failure (401 generic and 429 rate limit)', async () => {
    fetch.mockResolvedValueOnce(
      jsonResponse(
        {
          success: false,
          error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' },
        },
        401
      )
    );

    const user = userEvent.setup();
    renderWithRouter(['/login']);

    await user.type(await screen.findByLabelText(/email/i), 'alex@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'WrongPassword123!');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByText('Invalid email or password')).toBeInTheDocument();

    fetch.mockResolvedValueOnce(
      jsonResponse(
        {
          success: false,
          error: {
            code: 'RATE_LIMITED',
            message: 'Too many authentication attempts. Please try again later.',
          },
        },
        429
      )
    );

    await user.click(screen.getByRole('button', { name: /sign in/i }));
    expect(
      await screen.findByText('Too many authentication attempts. Please try again later.')
    ).toBeInTheDocument();
  });

  it('redirects authenticated users away from /login and handles logout', async () => {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, 'stored-token');
    fetch.mockImplementation(async (url) => {
      if (String(url).includes('/auth/me')) {
        return jsonResponse({
          success: true,
          data: { user: SAMPLE_USER },
        });
      }
      if (String(url).includes('/jobs/stats')) {
        return jsonResponse({
          success: true,
          data: {
            total: 0,
            byStatus: {},
            upcomingInterviews: 0,
            pendingAssessments: 0,
            followUpsDue: 0,
            recent: [],
          },
        });
      }
      return jsonResponse({
        success: true,
        data: {
          days: 14,
          interviews: [],
          assessments: [],
          followUps: [],
          overdue: { interviews: [], assessments: [], followUps: [] },
        },
      });
    });

    const user = userEvent.setup();
    renderWithRouter(['/login']);

    expect(await screen.findByRole('heading', { name: /^dashboard$/i })).toBeInTheDocument();
    expect(screen.getByText('Alex Morgan')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /logout/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /sign in to jobtrack/i })).toBeInTheDocument();
    });
    expect(window.localStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
  });

  it('renders a 404 page for unknown routes', async () => {
    renderWithRouter(['/some-missing-page']);

    expect(await screen.findByRole('heading', { name: /page not found/i })).toBeInTheDocument();
  });

  it('does not retry 4xx errors in React Query and retries 5xx/network errors once', () => {
    expect(shouldRetryQuery(0, { status: 400 })).toBe(false);
    expect(shouldRetryQuery(0, { status: 401 })).toBe(false);
    expect(shouldRetryQuery(0, { status: 403 })).toBe(false);
    expect(shouldRetryQuery(0, { status: 404 })).toBe(false);
    expect(shouldRetryQuery(0, { status: 429 })).toBe(false);
    expect(shouldRetryQuery(0, { status: 500 })).toBe(true);
    expect(shouldRetryQuery(1, { status: 500 })).toBe(false);
    expect(shouldRetryQuery(0, { status: 0 })).toBe(true);
  });

  it('clears token and React Query cache when an API request receives 401', async () => {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, 'stored-token');
    fetch.mockResolvedValueOnce(
      jsonResponse(
        {
          success: false,
          error: { code: 'UNAUTHORIZED', message: 'Expired' },
        },
        401
      )
    );

    const queryClient = createQueryClient();
    queryClient.setQueryData(['jobs'], [{ id: '1' }]);
    const router = createMemoryRouter(appRoutes, { initialEntries: ['/'] });

    render(
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <RouterProvider router={router} />
        </AuthProvider>
      </QueryClientProvider>
    );

    expect(
      await screen.findByRole('heading', { name: /sign in to jobtrack/i })
    ).toBeInTheDocument();
    expect(window.localStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
    expect(queryClient.getQueryData(['jobs'])).toBeUndefined();

    // Also verify apiRequest rejects with status 401 on subsequent unauthorized calls
    fetch.mockResolvedValueOnce(
      jsonResponse(
        { success: false, error: { code: 'UNAUTHORIZED', message: 'Unauthorized' } },
        401
      )
    );
    await expect(apiRequest('/jobs')).rejects.toMatchObject({ status: 401, code: 'UNAUTHORIZED' });
  });
});
