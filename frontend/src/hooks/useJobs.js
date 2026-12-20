import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { fetchJobs, fetchJobStats, fetchUpcomingJobs } from '../services/api.js';

export const jobKeys = {
  all: ['jobs'],
  list: (filters) => ['jobs', 'list', filters],
  stats: () => ['jobs', 'stats'],
  upcoming: (days) => ['jobs', 'upcoming', days],
};

export function useJobsList(filters) {
  return useQuery({
    queryKey: jobKeys.list(filters),
    queryFn: ({ signal }) => fetchJobs(filters, signal),
    placeholderData: keepPreviousData,
  });
}

export function useJobStats() {
  return useQuery({
    queryKey: jobKeys.stats(),
    queryFn: ({ signal }) => fetchJobStats(signal),
  });
}

export function useUpcomingJobs(days = 14) {
  return useQuery({
    queryKey: jobKeys.upcoming(days),
    queryFn: ({ signal }) => fetchUpcomingJobs(days, signal),
  });
}
