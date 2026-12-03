import React, { createContext, useContext, useState, useCallback, useRef } from 'react';

/**
 * Toast / Snackbar notification system.
 *
 * Usage:
 *   1. Wrap your app (or a subtree) with <ToastProvider>
 *   2. In any component: const { showToast } = useToast();
 *   3. Call: showToast('Saved successfully', 'success')
 *
 * Types: 'success' | 'update' | 'save' | 'delete' | 'reset' | 'warning' | 'error' | 'danger' | 'info'
 * Duration: optional ms (default 3500). Pass 0 for sticky (manual close only).
 */

const ToastContext = createContext(null);

let _toastId = 0;

// ── Config per type ───────────────────────────────────────────────────────────
const TOAST_CONFIG = {
  success: { label: 'Success',  stripe: '#16a34a', labelColor: '#16a34a', labelBg: '#dcfce7' },
  update:  { label: 'Updated',  stripe: '#0583ad', labelColor: '#0583ad', labelBg: 'rgba(5,131,173,0.1)' },
  save:    { label: 'Saved',    stripe: '#3d9b1f', labelColor: '#3d9b1f', labelBg: 'rgba(61,155,31,0.1)' },
  delete:  { label: 'Deleted',  stripe: '#dc2626', labelColor: '#dc2626', labelBg: '#fee2e2' },
  reset:   { label: 'Reset',    stripe: '#ea580c', labelColor: '#ea580c', labelBg: '#ffedd5' },
  warning: { label: 'Warning',  stripe: '#d97706', labelColor: '#b45309', labelBg: '#fef3c7' },
  error:   { label: 'Error',    stripe: '#dc3f3f', labelColor: '#dc3f3f', labelBg: '#fee2e2' },
  danger:  { label: 'Error',    stripe: '#dc3f3f', labelColor: '#dc3f3f', labelBg: '#fee2e2' },
  info:    { label: 'Info',     stripe: '#0583ad', labelColor: '#0583ad', labelBg: 'rgba(5,131,173,0.1)' },
};

// ── Single Toast item ─────────────────────────────────────────────────────────
const ToastItem = ({ toast, onRemove }) => {
  const cfg = TOAST_CONFIG[toast.type] || TOAST_CONFIG.info;
  const progressRef = useRef(null);

  return (
    <div
      className={`tst-item tst-item--${toast.type} ${toast.exiting ? 'tst-item--out' : ''}`}
      role="alert"
      aria-live="assertive"
    >
      {/* Left stripe */}
      <div className="tst-stripe" style={{ background: cfg.stripe }} />

      <div className="tst-content">
        {/* Label pill */}
        <span
          className="tst-label"
          style={{ background: cfg.labelBg, color: cfg.labelColor }}
        >
          {cfg.label}
        </span>

        {/* Message */}
        <span className="tst-msg">{toast.message}</span>
      </div>

      {/* Progress bar */}
      {toast.duration > 0 && (
        <div className="tst-progress-track">
          <div
            ref={progressRef}
            className="tst-progress-bar"
            style={{
              background: cfg.stripe,
              animationDuration: `${toast.duration}ms`,
            }}
          />
        </div>
      )}

      {/* Close */}
      <button className="tst-close" onClick={() => onRemove(toast.id)} aria-label="Dismiss">
        ✕
      </button>
    </div>
  );
};

// ── Provider ──────────────────────────────────────────────────────────────────
export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    // Trigger exit animation first
    setToasts((prev) =>
      prev.map((t) => (t.id === id ? { ...t, exiting: true } : t))
    );
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 320);
  }, []);

  const showToast = useCallback((message, type = 'info', duration = 3500) => {
    const id = ++_toastId;
    setToasts((prev) => [...prev, { id, message, type, duration, exiting: false }]);
    if (duration > 0) {
      setTimeout(() => removeToast(id), duration);
    }
    return id;
  }, [removeToast]);

  return (
    <ToastContext.Provider value={{ showToast, removeToast }}>
      {children}

      {/* Toast container — top-right */}
      <div className="tst-container" aria-label="Notifications">
        {toasts.map((t) => (
          <ToastItem key={t.id} toast={t} onRemove={removeToast} />
        ))}
      </div>

      <style>{`
        /* ── Container ──────────────────────────────────── */
        .tst-container {
          position: fixed;
          top: 18px; right: 18px;
          z-index: 999999;
          display: flex; flex-direction: column;
          gap: 10px;
          pointer-events: none;
          max-width: 360px; width: calc(100vw - 36px);
        }

        /* ── Toast item ─────────────────────────────────── */
        .tst-item {
          background: #fff;
          border-radius: 10px;
          display: flex;
          align-items: stretch;
          overflow: hidden;
          position: relative;
          pointer-events: all;
          box-shadow:
            0 8px 30px -4px rgba(0,0,0,0.15),
            0 0 0 1px rgba(0,0,0,0.05);
          animation: tst-slidein 0.28s cubic-bezier(0.22, 1, 0.36, 1) forwards;
          min-height: 52px;
        }
        .tst-item--out {
          animation: tst-slideout 0.28s ease-in forwards;
        }

        /* ── Stripe ─────────────────────────────────────── */
        .tst-stripe {
          width: 4px;
          flex-shrink: 0;
        }

        /* ── Content area ───────────────────────────────── */
        .tst-content {
          flex: 1;
          padding: 12px 14px 12px 12px;
          display: flex;
          align-items: center;
          gap: 10px;
          flex-wrap: wrap;
          min-width: 0;
        }

        /* ── Label pill ─────────────────────────────────── */
        .tst-label {
          font-size: 10.5px; font-weight: 700;
          text-transform: uppercase; letter-spacing: 0.07em;
          padding: 2px 8px; border-radius: 20px;
          white-space: nowrap;
          flex-shrink: 0;
          font-family: 'Outfit', sans-serif;
        }

        /* ── Message text ───────────────────────────────── */
        .tst-msg {
          font-size: 13px; color: #334155;
          line-height: 1.45;
          font-family: 'IBM Plex Sans', sans-serif;
          font-weight: 500;
          flex: 1; min-width: 0;
        }

        /* ── Close button ───────────────────────────────── */
        .tst-close {
          background: none; border: none;
          color: #94a3b8; cursor: pointer;
          font-size: 11px;
          padding: 0 12px;
          align-self: stretch;
          display: flex; align-items: center;
          transition: color 0.15s, background 0.15s;
          flex-shrink: 0;
          border-left: 1px solid #f1f5f9;
        }
        .tst-close:hover { color: #334155; background: #f8fafc; }

        /* ── Progress bar ───────────────────────────────── */
        .tst-progress-track {
          position: absolute;
          bottom: 0; left: 4px; right: 0;
          height: 2.5px;
          background: rgba(0,0,0,0.05);
          border-radius: 0 0 10px 10px;
          overflow: hidden;
        }
        .tst-progress-bar {
          height: 100%;
          border-radius: inherit;
          transform-origin: left;
          animation: tst-progress linear forwards;
          opacity: 0.6;
        }

        /* ── Animations ─────────────────────────────────── */
        @keyframes tst-slidein {
          from { opacity: 0; transform: translateX(60px) scale(0.95); }
          to   { opacity: 1; transform: translateX(0)    scale(1);    }
        }
        @keyframes tst-slideout {
          from { opacity: 1; transform: translateX(0)    scale(1);    }
          to   { opacity: 0; transform: translateX(60px) scale(0.95); }
        }
        @keyframes tst-progress {
          from { transform: scaleX(1); }
          to   { transform: scaleX(0); }
        }
      `}</style>
    </ToastContext.Provider>
  );
};

// ── Hook ──────────────────────────────────────────────────────────────────────
export const useToast = () => {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within a <ToastProvider>');
  return ctx;
};

export default ToastProvider;
