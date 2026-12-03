import { useEffect, useRef } from 'react';

/**
 * usePageRefresh(fetchFn, deps)
 *
 * Calls fetchFn:
 *  1. On mount (initial load)
 *  2. When the browser tab/window becomes visible again
 *  3. When any page fires the 'erp_data_changed' event (after save/add/edit/delete)
 *  4. When any value in deps changes
 *
 * This means pages always show fresh data when you switch to them,
 * without any full page reload or flicker.
 */
const usePageRefresh = (fetchFn, deps = []) => {
  const fetchRef = useRef(fetchFn);
  useEffect(() => { fetchRef.current = fetchFn; });

  useEffect(() => {
    // Initial fetch
    fetchRef.current();

    const COOLDOWN_MS = 2000;
    let lastFetch = Date.now();

    const refresh = () => {
      if (Date.now() - lastFetch > COOLDOWN_MS) {
        lastFetch = Date.now();
        fetchRef.current();
      }
    };

    // Refetch when browser tab becomes visible
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') refresh();
    };

    // Refetch when any page saves/adds/edits/deletes data
    const handleDataChanged = () => refresh();

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('erp_data_changed', handleDataChanged);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('erp_data_changed', handleDataChanged);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
};

export default usePageRefresh;
