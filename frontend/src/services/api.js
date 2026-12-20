const rawBaseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

export const API_BASE_URL = rawBaseUrl.replace(/\/+$/, '');

export async function fetchHealth(signal) {
  const response = await fetch(`${API_BASE_URL}/health`, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
    },
    signal,
  });

  const payload = await response.json().catch(() => null);

  if (!response.ok || !payload?.success) {
    const message = payload?.error?.message || `Health check failed (HTTP ${response.status})`;
    throw new Error(message);
  }

  return payload.data;
}
