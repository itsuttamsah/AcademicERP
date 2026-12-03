// Wrapper around fetch that automatically attaches the JWT auth header.
// Use this for all /api/website/* calls so they don't get 401'd.

import API_URL from '../../../config/api';

/**
 * Authenticated fetch for website management endpoints.
 * Automatically adds the Authorization header from localStorage.
 *
 * @param {string} url - The full URL to fetch (or path starting with '/')
 * @param {RequestInit} [options={}] - Standard fetch options
 * @returns {Promise<Response>}
 */
export const authFetch = (url, options = {}) => {
  const token = localStorage.getItem('erp_token');
  const headers = {
    ...(options.headers || {}),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  return fetch(url, { ...options, headers });
};

/**
 * Convenience: authenticated GET that returns parsed JSON (or [] on failure).
 */
export const authGet = async (url) => {
  try {
    const res = await authFetch(url);
    if (!res.ok) {
      console.error(`GET ${url} failed with status ${res.status}`);
      return null;
    }
    const text = await res.text();
    try {
      return JSON.parse(text);
    } catch {
      console.error(`GET ${url} returned non-JSON:`, text.slice(0, 200));
      return null;
    }
  } catch (err) {
    console.error(`GET ${url} network error:`, err);
    return null;
  }
};

export default authFetch;
