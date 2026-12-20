import { useCallback, useEffect, useState } from 'react';
import { fetchHealth } from '../services/api.js';

export function useHealth() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const checkHealth = useCallback(async (signal) => {
    setLoading(true);
    setError(null);
    try {
      const result = await fetchHealth(signal);
      setData(result);
    } catch (err) {
      if (err.name === 'AbortError') return;
      setData(null);
      setError(err.message || 'Unable to reach the JobTrack API');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    checkHealth(controller.signal);
    return () => controller.abort();
  }, [checkHealth]);

  return {
    data,
    loading,
    error,
    refresh: () => checkHealth(),
  };
}
