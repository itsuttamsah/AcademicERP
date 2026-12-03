import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from "react";
import { createPortal } from "react-dom";

/**
 * Styled Confirm / Alert Dialog — replaces browser-native window.confirm() and window.alert().
 *
 * Usage (imperative — works anywhere, no React context needed):
 *   import { confirmDialog, alertDialog } from "@/components/ConfirmDialog";
 *
 *   const ok = await confirmDialog("Delete this record?", { type: "danger" });
 *   if (ok) { ... }
 *
 *   await alertDialog("Saved successfully!", { type: "success" });
 *
 * Options:
 *   type: "info" | "success" | "warning" | "danger"  (default "info")
 *   title: string  (auto-derived from type if omitted)
 *   confirmLabel: string  (default "Confirm")
 *   cancelLabel: string   (default "Cancel")
 *   width: string  (default "420px")
 *
 * Provider:
 *   Wrap your app root with <ConfirmDialogProvider> — done in main.tsx.
 */

let _resolveDialog = null;
let _showDialog = null;

const TYPE_CONFIG = {
  info:    { icon: "i", iconBg: "rgba(5,131,173,0.12)",   iconColor: "#0583ad", accent: "#0583ad", title: "Information" },
  success: { icon: "✓", iconBg: "rgba(22,163,74,0.12)",   iconColor: "#16a34a", accent: "#16a34a", title: "Success"     },
  warning: { icon: "!", iconBg: "rgba(217,119,6,0.12)",   iconColor: "#d97706", accent: "#d97706", title: "Warning"     },
  danger:  { icon: "!", iconBg: "rgba(220,38,38,0.12)",   iconColor: "#dc2626", accent: "#dc2626", title: "Are you sure?" },
};

const INITIAL = {
  open: false,
  message: "",
  title: "",
  type: "info",
  confirmLabel: "Confirm",
  cancelLabel: "Cancel",
  showCancel: true,
  width: "420px",
};

const ConfirmCtx = createContext(null);

export const ConfirmDialogProvider = ({ children }) => {
  const [state, setState] = useState(INITIAL);
  const [exiting, setExiting] = useState(false);
  const confirmBtnRef = useRef(null);

  useEffect(() => {
    _showDialog = (opts) =>
      new Promise((resolve) => {
        _resolveDialog = resolve;
        setExiting(false);
        setState({ ...INITIAL, open: true, ...opts });
      });
    return () => { _showDialog = null; };
  }, []);

  useEffect(() => {
    if (state.open) {
      setTimeout(() => confirmBtnRef.current?.focus(), 80);
    }
  }, [state.open]);

  const close = useCallback((result) => {
    setExiting(true);
    setTimeout(() => {
      setState(INITIAL);
      setExiting(false);
      if (_resolveDialog) { _resolveDialog(result); _resolveDialog = null; }
    }, 220);
  }, []);

  const handleKeyDown = useCallback((e) => {
    if (!state.open) return;
    if (e.key === "Escape") close(false);
    if (e.key === "Enter") close(true);
  }, [state.open, close]);

  useEffect(() => {
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);

  const cfg = TYPE_CONFIG[state.type] || TYPE_CONFIG.info;
  const title = state.title || cfg.title;

  return (
    React.createElement(ConfirmCtx.Provider, { value: { confirmDialog: _showDialog } },
      children,
      state.open && createPortal(
        React.createElement("div", {
          className: "cdlg-backdrop" + (exiting ? " cdlg-backdrop--out" : ""),
          onClick: (e) => { if (e.target === e.currentTarget) close(false); },
          role: "dialog",
          "aria-modal": "true",
          "aria-labelledby": "cdlg-title",
          "aria-describedby": "cdlg-body",
        },
          React.createElement("div", {
            className: "cdlg-panel" + (exiting ? " cdlg-panel--out" : ""),
            style: { maxWidth: state.width },
          },
            React.createElement("div", { className: "cdlg-icon-wrap", style: { background: cfg.iconBg } },
              React.createElement("span", { className: "cdlg-icon", style: { color: cfg.iconColor } }, cfg.icon)
            ),
            React.createElement("h2", { id: "cdlg-title", className: "cdlg-title", style: { color: cfg.accent } }, title),
            React.createElement("p", { id: "cdlg-body", className: "cdlg-body" }, state.message),
            React.createElement("div", { className: "cdlg-actions" },
              state.showCancel && React.createElement("button", {
                className: "cdlg-btn cdlg-btn--cancel",
                onClick: () => close(false),
              }, state.cancelLabel),
              React.createElement("button", {
                ref: confirmBtnRef,
                className: "cdlg-btn cdlg-btn--confirm",
                style: { background: cfg.accent },
                onClick: () => close(true),
              }, state.confirmLabel)
            ),
            React.createElement("style", null, `
              .cdlg-backdrop,.cdlg-panel,.cdlg-panel *{font-family:"IBM Plex Sans","Poppins","Inter",sans-serif;}
              .cdlg-backdrop{position:fixed;inset:0;z-index:9999990;background:rgba(10,47,75,0.48);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;padding:16px;animation:cdlg-fadein 0.18s ease forwards;}
              .cdlg-backdrop--out{animation:cdlg-fadeout 0.2s ease forwards;}
              .cdlg-panel{width:100%;background:#ffffff;border-radius:16px;padding:32px 28px 24px;box-shadow:0 24px 60px -8px rgba(10,47,75,0.28),0 0 0 1px rgba(5,131,173,0.08);text-align:center;animation:cdlg-scalein 0.22s cubic-bezier(0.22,1,0.36,1) forwards;display:flex;flex-direction:column;align-items:center;gap:0;}
              .cdlg-panel--out{animation:cdlg-scaleout 0.2s ease-in forwards;}
              .cdlg-icon-wrap{width:56px;height:56px;border-radius:50%;display:flex;align-items:center;justify-content:center;margin-bottom:16px;flex-shrink:0;}
              .cdlg-icon{font-size:22px;font-weight:800;line-height:1;font-family:"IBM Plex Sans","Poppins",sans-serif;}
              .cdlg-title{margin:0 0 10px;font-size:17px;font-weight:700;letter-spacing:-0.01em;font-family:"IBM Plex Sans","Poppins",sans-serif;}
              .cdlg-body{margin:0 0 24px;font-size:14px;color:#475569;line-height:1.6;font-weight:400;max-width:340px;font-family:"IBM Plex Sans",sans-serif;}
              .cdlg-actions{display:flex;gap:10px;justify-content:center;width:100%;}
              .cdlg-btn{border:none;border-radius:8px;padding:9px 22px;font-size:13.5px;font-weight:600;cursor:pointer;transition:opacity 0.15s,transform 0.12s;letter-spacing:0.01em;min-width:90px;font-family:"IBM Plex Sans","Poppins",sans-serif;}
              .cdlg-btn:active{transform:scale(0.97);}
              .cdlg-btn:focus-visible{outline:2px solid #0583ad;outline-offset:2px;}
              .cdlg-btn--cancel{background:#f1f5f9;color:#475569;}
              .cdlg-btn--cancel:hover{background:#e2e8f0;}
              .cdlg-btn--confirm{color:#fff;}
              .cdlg-btn--confirm:hover{opacity:0.88;}
              @keyframes cdlg-fadein{from{opacity:0}to{opacity:1}}
              @keyframes cdlg-fadeout{from{opacity:1}to{opacity:0}}
              @keyframes cdlg-scalein{from{opacity:0;transform:scale(0.88) translateY(12px)}to{opacity:1;transform:scale(1) translateY(0)}}
              @keyframes cdlg-scaleout{from{opacity:1;transform:scale(1) translateY(0)}to{opacity:0;transform:scale(0.88) translateY(12px)}}
            `)
          )
        ),
        document.body
      )
    )
  );
};

export const confirmDialog = (message, options = {}) => {
  if (!_showDialog) return Promise.resolve(window.confirm(message));
  return _showDialog({ message, showCancel: true, confirmLabel: "Confirm", cancelLabel: "Cancel", ...options });
};

export const alertDialog = (message, options = {}) => {
  if (!_showDialog) { window.alert(message); return Promise.resolve(); }
  return _showDialog({ message, showCancel: false, confirmLabel: "OK", type: "info", ...options });
};

export const useConfirmDialog = () => {
  const ctx = useContext(ConfirmCtx);
  if (!ctx) throw new Error("useConfirmDialog must be used inside <ConfirmDialogProvider>");
  return ctx;
};

export default ConfirmDialogProvider;
