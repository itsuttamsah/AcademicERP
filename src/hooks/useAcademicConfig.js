// src/hooks/useAcademicConfig.js
// Fetches and caches the academic setup configuration (sectionWiseSubjectMapping, sectionWiseMarkSetup, etc.)
import { useState, useEffect } from 'react';
import API_URL from '../config/api';

const cache = { data: null, fetching: false, callbacks: [] };

export const useAcademicConfig = () => {
  const [config, setConfig] = useState(cache.data || {
    sectionWiseSubjectMapping: false,
    sectionWiseMarkSetup: false,
  });
  const [loading, setLoading] = useState(!cache.data);

  useEffect(() => {
    if (cache.data) {
      setConfig(cache.data);
      setLoading(false);
      return;
    }

    // Dedup in-flight requests
    if (cache.fetching) {
      cache.callbacks.push(setConfig);
      return;
    }

    cache.fetching = true;
    const token = localStorage.getItem('erp_token');
    fetch(`${API_URL}/api/academic-setup-config`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        if (data) {
          cache.data = data;
          setConfig(data);
          cache.callbacks.forEach(cb => cb(data));
        }
      })
      .catch(err => console.error('Failed to fetch academic config:', err))
      .finally(() => {
        cache.fetching = false;
        cache.callbacks = [];
        setLoading(false);
      });
  }, []);

  // Expose a refresh function to bust cache (used after saving on config page)
  const refresh = () => {
    cache.data = null;
    setLoading(true);
    const token = localStorage.getItem('erp_token');
    fetch(`${API_URL}/api/academic-setup-config`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(res => res.ok ? res.json() : null)
      .then(data => { if (data) { cache.data = data; setConfig(data); } })
      .catch(err => console.error(err))
      .finally(() => setLoading(false));
  };

  return { config, loading, refresh };
};
