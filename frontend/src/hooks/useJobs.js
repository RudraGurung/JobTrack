import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createJob,
  fetchJob,
  fetchJobs,
  fetchJobStats,
  fetchUpcomingJobs,
  updateJob,
} from '../services/api.js';

export const jobKeys = {
  all: ['jobs'],
  list: (filters) => ['jobs', 'list', filters],
  detail: (id) => ['jobs', 'detail', id],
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

export function useJob(id) {
  return useQuery({
    queryKey: jobKeys.detail(id),
    queryFn: ({ signal }) => fetchJob(id, signal),
    enabled: Boolean(id),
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

export function useCreateJob() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => createJob(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: jobKeys.all });
    },
  });
}

export function useUpdateJob(id) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => updateJob(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: jobKeys.all });
    },
  });
}
