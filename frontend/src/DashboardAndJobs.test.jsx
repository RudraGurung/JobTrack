import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router';
import { QueryClientProvider } from '@tanstack/react-query';
import { AppRoutes, createQueryClient } from './App.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { TOKEN_STORAGE_KEY } from './services/api.js';
import { formatLocalDate, formatLocalDateTime } from './utils/jobs.js';

function jsonResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

function LocationDisplay() {
  const location = useLocation();
  return <div data-testid="current-location">{`${location.pathname}${location.search}`}</div>;
}

function renderApp(initialEntries = ['/']) {
  const queryClient = createQueryClient();
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <MemoryRouter initialEntries={initialEntries}>
          <AppRoutes />
          <LocationDisplay />
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}

const SAMPLE_USER = { id: 'u1', name: 'Alex Morgan', email: 'alex@example.com' };

const SAMPLE_STATS = {
  total: 12,
  byStatus: {
    saved: 1,
    applied: 5,
    assessment: 2,
    interview: 2,
    offer: 1,
    rejected: 1,
    withdrawn: 0,
  },
  upcomingInterviews: 1,
  pendingAssessments: 1,
  followUpsDue: 1,
  recent: [
    {
      id: 'j1',
      company: 'Northstar Cloud',
      position: 'Backend Engineer',
      status: 'interview',
      appliedDate: '2026-05-10T00:00:00.000Z',
    },
  ],
};

const SAMPLE_UPCOMING = {
  days: 14,
  interviews: [
    {
      id: 'int-1',
      jobId: 'j1',
      company: 'Northstar Cloud',
      position: 'Backend Engineer',
      scheduledAt: '2026-06-05T15:00:00.000Z',
      type: 'technical',
      status: 'scheduled',
      link: 'https://meet.example.com/safe',
    },
  ],
  assessments: [
    {
      id: 'oa-1',
      jobId: 'j2',
      company: 'Apex Robotics',
      position: 'API Engineer',
      title: 'System Design OA',
      dueDate: '2026-06-06T12:00:00.000Z',
      platform: 'HackerRank',
      status: 'pending',
      link: 'javascript:alert(1)',
    },
  ],
  followUps: [
    {
      jobId: 'j3',
      company: 'Meridian Data',
      position: 'Platform Engineer',
      followUpDate: '2026-06-07T00:00:00.000Z',
    },
  ],
  overdue: {
    interviews: [
      {
        id: 'int-old',
        jobId: 'j4',
        company: 'Overdue Interview Co',
        position: 'SWE',
        scheduledAt: '2026-05-01T10:00:00.000Z',
        type: 'hr',
        status: 'scheduled',
        link: '',
      },
    ],
    assessments: [
      {
        id: 'oa-old',
        jobId: 'j5',
        company: 'Overdue OA Co',
        position: 'Dev',
        title: 'Past Due Challenge',
        dueDate: '2026-05-02T10:00:00.000Z',
        status: 'pending',
        link: '',
      },
    ],
    followUps: [
      {
        jobId: 'j6',
        company: 'Overdue Followup Co',
        position: 'Dev',
        followUpDate: '2026-05-03T00:00:00.000Z',
      },
    ],
  },
};

const SAMPLE_JOBS = [
  {
    _id: 'job-1',
    company: 'Northstar Cloud',
    position: 'Backend Engineer',
    status: 'interview',
    jobType: 'full-time',
    location: 'Remote',
    appliedDate: '2026-05-10T00:00:00.000Z',
  },
  {
    _id: 'job-2',
    company: 'Apex Robotics',
    position: 'Frontend Engineer',
    status: 'applied',
    jobType: 'contract',
    location: 'Austin, TX',
    appliedDate: '2026-05-09T00:00:00.000Z',
  },
];

describe('Dashboard and Jobs List UI', () => {
  beforeEach(() => {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, 'valid-token');
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  describe('DashboardPage', () => {
    it('shows loading skeleton, then renders stats, all 7 statuses, recent, upcoming, overdue, and blocks unsafe links', async () => {
      let resolveStats;
      fetch.mockImplementation((url) => {
        const u = String(url);
        if (u.includes('/auth/me')) {
          return Promise.resolve(jsonResponse({ success: true, data: { user: SAMPLE_USER } }));
        }
        if (u.includes('/jobs/stats')) {
          return new Promise((resolve) => {
            resolveStats = resolve;
          });
        }
        if (u.includes('/jobs/upcoming')) {
          return Promise.resolve(jsonResponse({ success: true, data: SAMPLE_UPCOMING }));
        }
        return Promise.resolve(jsonResponse({ success: true, data: {} }));
      });

      renderApp(['/']);

      expect(await screen.findByLabelText(/loading dashboard/i)).toBeInTheDocument();

      await act(async () => {
        resolveStats(jsonResponse({ success: true, data: SAMPLE_STATS }));
      });

      expect(await screen.findByText('Total Applications')).toBeInTheDocument();
      expect(screen.getByText('12')).toBeInTheDocument();
      expect(screen.getByText('Status Distribution')).toBeInTheDocument();
      expect(screen.getByRole('progressbar', { name: 'Withdrawn: 0' })).toBeInTheDocument();
      expect(screen.getByText('Overdue Items')).toBeInTheDocument();
      expect(screen.getByText(/Overdue Interview Co/)).toBeInTheDocument();
      expect(screen.getByText('Past Due Challenge')).toBeInTheDocument();
      expect(screen.getByText('Overdue Followup Co')).toBeInTheDocument();

      // Safe https link rendered, unsafe javascript: link NOT rendered as an <a>
      const safeLink = screen.getByRole('link', { name: /meeting link/i });
      expect(safeLink).toHaveAttribute('href', 'https://meet.example.com/safe');
      expect(screen.queryByRole('link', { name: /open assessment/i })).not.toBeInTheDocument();
    });

    it('renders error state with Retry button and recovers when retried', async () => {
      let failStats = true;
      fetch.mockImplementation(async (url) => {
        const u = String(url);
        if (u.includes('/auth/me')) {
          return jsonResponse({ success: true, data: { user: SAMPLE_USER } });
        }
        if (u.includes('/jobs/stats')) {
          if (failStats) {
            return jsonResponse(
              { success: false, error: { code: 'SERVER_ERROR', message: 'Stats unavailable' } },
              500
            );
          }
          return jsonResponse({ success: true, data: SAMPLE_STATS });
        }
        return jsonResponse({ success: true, data: SAMPLE_UPCOMING });
      });

      const user = userEvent.setup();
      renderApp(['/']);

      expect(
        await screen.findByText('Stats unavailable', {}, { timeout: 4000 })
      ).toBeInTheDocument();
      failStats = false;
      await user.click(screen.getByRole('button', { name: /retry/i }));

      expect(await screen.findByText('Total Applications')).toBeInTheDocument();
    });

    it('renders friendly empty state when total applications is 0', async () => {
      fetch.mockImplementation(async (url) => {
        const u = String(url);
        if (u.includes('/auth/me')) {
          return jsonResponse({ success: true, data: { user: SAMPLE_USER } });
        }
        if (u.includes('/jobs/stats')) {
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

      renderApp(['/']);
      expect(
        await screen.findByRole('heading', { name: /no applications yet/i })
      ).toBeInTheDocument();
    });
  });

  describe('JobsPage', () => {
    it('renders applications list, syncs filters to URL, resets page on filter change, and paginates', async () => {
      const requestedUrls = [];
      fetch.mockImplementation(async (url) => {
        const u = String(url);
        requestedUrls.push(u);
        if (u.includes('/auth/me')) {
          return jsonResponse({ success: true, data: { user: SAMPLE_USER } });
        }
        if (u.includes('/jobs')) {
          return jsonResponse({
            success: true,
            data: SAMPLE_JOBS,
            page: u.includes('page=2') ? 2 : 1,
            limit: 10,
            total: 15,
            totalPages: 2,
          });
        }
        return jsonResponse({ success: true, data: {} });
      });

      const user = userEvent.setup();
      renderApp(['/jobs?page=2']);

      expect(await screen.findByText('15 applications found')).toBeInTheDocument();
      expect(screen.getAllByText('Northstar Cloud').length).toBeGreaterThan(0);
      expect(screen.getByText('Page 2 of 2')).toBeInTheDocument();

      // Change status filter -> resets page to 1 and updates URL
      await user.selectOptions(screen.getByLabelText(/^status$/i), 'interview');

      await waitFor(() => {
        expect(screen.getByTestId('current-location').textContent).toContain('status=interview');
        expect(screen.getByTestId('current-location').textContent).toContain('page=1');
      });

      expect(
        requestedUrls.some(
          (u) => u.includes('/jobs?') && u.includes('status=interview') && u.includes('page=1')
        )
      ).toBe(true);

      // Change jobType and sort filters -> pass right params and reset page to 1
      await user.selectOptions(screen.getByLabelText(/job type/i), 'remote');
      await user.selectOptions(screen.getByLabelText(/sort by/i), 'company');

      await waitFor(() => {
        expect(
          requestedUrls.some(
            (u) =>
              u.includes('/jobs?') &&
              u.includes('jobType=remote') &&
              u.includes('sort=company') &&
              u.includes('page=1')
          )
        ).toBe(true);
      });

      // Pagination Next -> page=2
      await user.click(screen.getByRole('button', { name: /^next$/i }));
      await waitFor(() => {
        expect(screen.getByTestId('current-location').textContent).toContain('page=2');
      });
    });

    it('falls back to defaults when URL contains invalid filter or sort values', async () => {
      const requestedUrls = [];
      fetch.mockImplementation(async (url) => {
        const u = String(url);
        requestedUrls.push(u);
        if (u.includes('/auth/me')) {
          return jsonResponse({ success: true, data: { user: SAMPLE_USER } });
        }
        return jsonResponse({
          success: true,
          data: SAMPLE_JOBS,
          page: 1,
          limit: 10,
          total: 2,
          totalPages: 1,
        });
      });

      renderApp(['/jobs?status=bogus&jobType=magic&sort=password&page=0']);

      expect(await screen.findByText('2 applications found')).toBeInTheDocument();
      const jobsCall = requestedUrls.find((u) => u.includes('/jobs?'));
      expect(jobsCall).toContain('sort=-appliedDate');
      expect(jobsCall).toContain('page=1');
      expect(jobsCall).not.toContain('status=bogus');
      expect(jobsCall).not.toContain('jobType=magic');
    });

    it('debounces search and location inputs by 300ms before updating URL and calling API', async () => {
      fetch.mockImplementation(async (url) => {
        const u = String(url);
        if (u.includes('/auth/me')) {
          return jsonResponse({ success: true, data: { user: SAMPLE_USER } });
        }
        return jsonResponse({
          success: true,
          data: SAMPLE_JOBS,
          page: 1,
          limit: 10,
          total: 2,
          totalPages: 1,
        });
      });

      renderApp(['/jobs']);
      expect(await screen.findByText('2 applications found')).toBeInTheDocument();

      vi.useFakeTimers();

      const searchInput = screen.getByLabelText(/^search$/i);
      const locationInput = screen.getByLabelText(/^location$/i);
      fireEvent.change(searchInput, { target: { value: 'Northstar' } });
      fireEvent.change(locationInput, { target: { value: 'Remote' } });

      // Not yet debounced at 200ms
      await act(async () => {
        vi.advanceTimersByTime(200);
      });
      expect(screen.getByTestId('current-location').textContent).not.toContain('search=Northstar');
      expect(screen.getByTestId('current-location').textContent).not.toContain('location=Remote');

      // Applied after 300ms
      await act(async () => {
        vi.advanceTimersByTime(150);
      });
      expect(screen.getByTestId('current-location').textContent).toContain('search=Northstar');
      expect(screen.getByTestId('current-location').textContent).toContain('location=Remote');
    });

    it('distinguishes between "no applications yet" and "no results match your filters"', async () => {
      fetch.mockImplementation(async (url) => {
        const u = String(url);
        if (u.includes('/auth/me')) {
          return jsonResponse({ success: true, data: { user: SAMPLE_USER } });
        }
        return jsonResponse({
          success: true,
          data: [],
          page: 1,
          limit: 10,
          total: 0,
          totalPages: 0,
        });
      });

      const user = userEvent.setup();
      renderApp(['/jobs?status=offer']);

      expect(
        await screen.findByRole('heading', { name: /no results match your filters/i })
      ).toBeInTheDocument();

      await user.click(screen.getAllByRole('button', { name: /clear filters/i })[0]);

      expect(
        await screen.findByRole('heading', { name: /no applications yet/i })
      ).toBeInTheDocument();
    });

    it('formats UTC dates in local timezone and falls back cleanly on invalid or missing dates', () => {
      const utcEvening = '2026-03-15T22:00:00Z';
      const expectedDate = new Intl.DateTimeFormat(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      }).format(new Date(utcEvening));
      const expectedDateTime = new Intl.DateTimeFormat(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      }).format(new Date(utcEvening));

      expect(formatLocalDate(utcEvening)).toBe(expectedDate);
      expect(formatLocalDateTime(utcEvening)).toBe(expectedDateTime);

      for (const bad of ['not-a-date', '', null, undefined]) {
        expect(formatLocalDate(bad)).toBe('—');
        expect(formatLocalDateTime(bad)).toBe('—');
      }
    });
  });
});
