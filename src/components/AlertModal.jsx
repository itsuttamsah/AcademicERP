import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

/**
 * AlertModal — Centered popup dialog with clean typography and modern actions.
 *
 * Supported `type` values:
 *  - "success"        → teal    | Record saved/created successfully
 *  - "update"         → teal    | Record updated successfully
 *  - "save"           → teal    | Data saved
 *  - "delete-confirm" → red     | Pre-delete warning (uses showCancel)
 *  - "delete"         → red     | Post-delete feedback
 *  - "reset"          → orange  | Pre-reset warning (uses showCancel)
 *  - "warning"        → amber   | Generic caution
 *  - "danger"         → red     | Destructive / error
 *  - "error"          → red     | Alias for danger
 *  - "info"           → teal    | Neutral information
 */
const AlertModal = ({
  show,
  title,
  message,
  type = 'success',
  onClose,
  onConfirm,
  confirmText = 'Okay',
  cancelText = 'Cancel',
  showCancel = false,
}) => {
  const confirmBtnRef = useRef(null);

  useEffect(() => {
    if (show && confirmBtnRef.current) {
      setTimeout(() => confirmBtnRef.current?.focus(), 50);
    }
  }, [show]);

  useEffect(() => {
    if (!show) return;
    const handleKey = (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (onConfirm) onConfirm();
        onClose();
      } else if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [show, onConfirm, onClose]);

  if (!show) return null;

  const config = {
    success: {
      titleColor: '#1e7e9a',
      btnBg: '#1e7e9a',
      defaultTitle: 'Uploaded Successful',
      defaultConfirm: 'Okay',
    },
    update: {
      titleColor: '#1e7e9a',
      btnBg: '#1e7e9a',
      defaultTitle: 'Record Updated',
      defaultConfirm: 'Okay',
    },
    save: {
      titleColor: '#1e7e9a',
      btnBg: '#1e7e9a',
      defaultTitle: 'Data Saved',
      defaultConfirm: 'Okay',
    },
    'delete-confirm': {
      titleColor: '#c92a2a',
      btnBg: '#c92a2a',
      defaultTitle: 'Delete File',
      defaultConfirm: 'Delete',
    },
    delete: {
      titleColor: '#c92a2a',
      btnBg: '#c92a2a',
      defaultTitle: 'Delete File',
      defaultConfirm: 'Delete',
    },
    reset: {
      titleColor: '#ea580c',
      btnBg: '#ea580c',
      defaultTitle: 'Confirm Reset',
      defaultConfirm: 'Reset',
    },
    warning: {
      titleColor: '#d97706',
      btnBg: '#d97706',
      defaultTitle: 'Warning',
      defaultConfirm: 'Proceed',
    },
    danger: {
      titleColor: '#c92a2a',
      btnBg: '#c92a2a',
      defaultTitle: 'Delete File',
      defaultConfirm: 'Okay',
    },
    error: {
      titleColor: '#c92a2a',
      btnBg: '#c92a2a',
      defaultTitle: 'Error',
      defaultConfirm: 'Okay',
    },
    info: {
      titleColor: '#1e7e9a',
      btnBg: '#1e7e9a',
      defaultTitle: 'Information',
      defaultConfirm: 'Okay',
    },
  };

  const cfg = config[type] || config.success;
  const displayTitle = title || cfg.defaultTitle;
  const displayConfirm = confirmText || cfg.defaultConfirm;

  return (
    <div className="am2-overlay" onClick={onClose}>
      <div className="am2-card" onClick={(e) => e.stopPropagation()}>
        {/* Top-Right Circular Close button */}
        <button className="am2-close" onClick={onClose} tabIndex={-1} aria-label="Close">
          <X size={12} strokeWidth={2.4} />
        </button>

        <div className="am2-content">
          {/* Centered Title */}
          <h2 className="am2-title" style={{ color: cfg.titleColor }}>
            {displayTitle}
          </h2>

          {/* Centered Message */}
          {message && <p className="am2-message">{message}</p>}

          {/* Centered Action Buttons */}
          <div className="am2-actions">
            {showCancel && (
              <button
                className="am2-btn am2-cancel"
                onClick={onClose}
                tabIndex={1}
              >
                {cancelText}
              </button>
            )}
            <button
              ref={confirmBtnRef}
              className="am2-btn am2-confirm"
              style={{ backgroundColor: cfg.btnBg }}
              tabIndex={0}
              onClick={() => {
                if (onConfirm) onConfirm();
                onClose();
              }}
            >
              {displayConfirm}
            </button>
          </div>
        </div>
      </div>

      <style>{`
        .am2-overlay {
          position: fixed; inset: 0;
          background: rgba(15, 23, 42, 0.42);
          backdrop-filter: blur(4px);
          display: flex; align-items: center; justify-content: center;
          z-index: 99999;
          padding: 16px;
          animation: am2-fade 0.15s ease forwards;
        }

        .am2-card {
          background: #ffffff;
          width: 480px; max-width: 92vw;
          border-radius: 8px;
          position: relative;
          padding: 42px 36px 36px;
          box-shadow:
            0 20px 40px -10px rgba(0, 0, 0, 0.15),
            0 0 0 1px rgba(0, 0, 0, 0.04);
          animation: am2-rise 0.22s cubic-bezier(0.16, 1, 0.3, 1) forwards;
          text-align: center;
        }

        .am2-close {
          position: absolute; top: 14px; right: 14px;
          background: #e5e7eb; border: none;
          color: #6b7280; cursor: pointer;
          width: 22px; height: 22px; border-radius: 50%;
          display: flex; align-items: center; justify-content: center;
          transition: background 0.15s, color 0.15s;
          padding: 0;
        }
        .am2-close:hover {
          background: #d1d5db; color: #1f2937;
        }

        .am2-content {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          text-align: center;
        }

        .am2-title {
          margin: 0 0 14px;
          font-size: 26px;
          font-weight: 700;
          font-family: 'IBM Plex Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
          letter-spacing: -0.01em;
          line-height: 1.25;
          text-align: center;
        }

        .am2-message {
          margin: 0 0 26px;
          font-size: 14.5px;
          color: #334155;
          line-height: 1.55;
          white-space: pre-wrap;
          font-family: 'IBM Plex Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
          max-width: 380px;
          text-align: center;
        }

        .am2-actions {
          display: flex;
          gap: 16px;
          justify-content: center;
          align-items: center;
          width: 100%;
        }

        .am2-btn {
          height: 38px;
          min-width: 100px;
          padding: 0 22px;
          border-radius: 4px;
          font-size: 14px;
          font-weight: 600;
          cursor: pointer;
          border: none;
          transition: all 0.15s ease;
          font-family: 'IBM Plex Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
          display: inline-flex;
          align-items: center;
          justify-content: center;
        }
        .am2-btn:focus-visible {
          outline: 2px solid #0284c7;
          outline-offset: 2px;
        }

        .am2-cancel {
          background: #d1e7dd;
          color: #111827;
          font-weight: 500;
        }
        .am2-cancel:hover {
          background: #c0ded2;
        }

        .am2-confirm {
          color: #ffffff;
        }
        .am2-confirm:hover {
          filter: brightness(0.92);
          transform: translateY(-0.5px);
        }
        .am2-confirm:active {
          transform: translateY(0);
          filter: brightness(0.85);
        }

        @keyframes am2-fade {
          from { opacity: 0; }
          to   { opacity: 1; }
        }
        @keyframes am2-rise {
          from { opacity: 0; transform: translateY(16px) scale(0.96); }
          to   { opacity: 1; transform: translateY(0)    scale(1);    }
        }
      `}</style>
    </div>
  );
};

export default AlertModal;
