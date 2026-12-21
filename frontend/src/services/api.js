const rawBaseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

export const API_BASE_URL = rawBaseUrl.replace(/\/+$/, '');
export const TOKEN_STORAGE_KEY = 'jobtrack_token';

let unauthorizedHandler = null;

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = typeof handler === 'function' ? handler : null;
}

export function getStoredToken() {
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token) {
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors (e.g., private browsing or quota limits)
  }
}

export function clearStoredToken() {
  try {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export class ApiError extends Error {
  constructor(message, { status = 500, code = 'INTERNAL_ERROR', details = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export async function apiRequest(
  path,
  { method = 'GET', body, headers = {}, signal, skipAuthRedirect = false } = {}
) {
  const token = getStoredToken();
  const requestHeaders = {
    Accept: 'application/json',
    ...headers,
  };

  if (body !== undefined) {
    requestHeaders['Content-Type'] = 'application/json';
  }

  if (token) {
    requestHeaders.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: requestHeaders,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw err;
    }
    throw new ApiError('Unable to reach the server. Please check your connection.', {
      status: 0,
      code: 'NETWORK_ERROR',
    });
  }

  const payload = await response.json().catch(() => null);

  if (!response.ok || payload?.success === false) {
    const apiCode = payload?.error?.code || 'REQUEST_FAILED';
    const apiMessage = payload?.error?.message || `Request failed (HTTP ${response.status})`;
    const apiDetails = payload?.error?.details || null;

    if (response.status === 401 && !skipAuthRedirect) {
      clearStoredToken();
      if (unauthorizedHandler) {
        unauthorizedHandler();
      }
    }

    throw new ApiError(apiMessage, {
      status: response.status,
      code: apiCode,
      details: apiDetails,
    });
  }

  return payload;
}

export async function fetchHealth(signal) {
  const payload = await apiRequest('/health', { signal, skipAuthRedirect: true });
  return payload.data;
}

export async function registerUser({ name, email, password }) {
  const payload = await apiRequest('/auth/register', {
    method: 'POST',
    body: { name, email, password },
    skipAuthRedirect: true,
  });
  return payload.data;
}

export async function loginUser({ email, password }) {
  const payload = await apiRequest('/auth/login', {
    method: 'POST',
    body: { email, password },
    skipAuthRedirect: true,
  });
  return payload.data;
}

export async function fetchCurrentUser(signal) {
  const payload = await apiRequest('/auth/me', { signal });
  return payload.data;
}

export async function fetchJobs(params = {}, signal) {
  const searchParams = new URLSearchParams();
  for (const key of ['search', 'status', 'jobType', 'location', 'sort', 'page', 'limit']) {
    const val = params[key];
    if (val !== undefined && val !== null && val !== '') {
      searchParams.set(key, String(val));
    }
  }
  const qs = searchParams.toString();
  const payload = await apiRequest(`/jobs${qs ? `?${qs}` : ''}`, { signal });
  return {
    data: payload.data || [],
    page: payload.page ?? 1,
    limit: payload.limit ?? 10,
    total: payload.total ?? 0,
    totalPages: payload.totalPages ?? 0,
  };
}

export async function fetchJobStats(signal) {
  const payload = await apiRequest('/jobs/stats', { signal });
  return payload.data;
}

export async function fetchUpcomingJobs(days = 14, signal) {
  const payload = await apiRequest(`/jobs/upcoming?days=${encodeURIComponent(days)}`, { signal });
  return payload.data;
}

export async function fetchJob(id, signal) {
  const payload = await apiRequest(`/jobs/${encodeURIComponent(id)}`, { signal });
  return payload.data;
}

export async function createJob(jobPayload) {
  const payload = await apiRequest('/jobs', {
    method: 'POST',
    body: jobPayload,
  });
  return payload.data;
}

export async function updateJob(id, jobPayload) {
  const payload = await apiRequest(`/jobs/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: jobPayload,
  });
  return payload.data;
}
