import React, { useState, useCallback, useRef } from 'react';
import { Construction } from 'lucide-react';

/**
 * Any dashboard tile that isn't wired up yet calls showComingSoon() instead
 * of navigating anywhere. Per instructions: only the Login module is
 * actually connected right now — every other module just tells the user
 * it's being worked on.
 */
export function useComingSoon() {
  const [message, setMessage] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showComingSoon = useCallback((label: string) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setMessage(`${label} — we're currently working on this.`);
    timerRef.current = setTimeout(() => setMessage(null), 2200);
  }, []);

  const ComingSoonToast = message ? (
    <div className="mob-toast">
      <Construction size={16} />
      {message}
    </div>
  ) : null;

  return { showComingSoon, ComingSoonToast };
}
