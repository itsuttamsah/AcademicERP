import React from "react";
import { Delete, X, ChevronLeft, ChevronRight, Check } from "lucide-react";

/**
 * MarksKeypad
 * ------------------------------------------------------------------
 * Custom in-app numeric keypad purpose-built for fast marks entry on
 * mobile. Renders as a sticky bottom sheet. Stateless / controlled:
 * the parent owns the current draft value and reacts to onChange /
 * onNext / onPrevious.
 */

export type MarksDraftValue = string; // '', '78', '78.5', 'A', 'NA'

interface MarksKeypadProps {
  value: MarksDraftValue;
  maxMarks: number;
  allowDecimals?: boolean;
  isLastStudent?: boolean;
  onChange: (value: MarksDraftValue) => void;
  onNext: () => void;
  onPrevious: () => void;
  onClose?: () => void;
}

const isSpecial = (v: string) => v === "A" || v === "NA";

export const MarksKeypad: React.FC<MarksKeypadProps> = ({
  value,
  maxMarks,
  allowDecimals = false,
  isLastStudent = false,
  onChange,
  onNext,
  onPrevious,
  onClose,
}) => {
  // Tracks whether the user has actively typed in THIS field-opening
  // session. Reset on every mount — the parent remounts this component
  // (via a per-field `key`) whenever the active field changes, so this
  // naturally starts fresh each time a field is opened, without the
  // parent needing to manage it. Used so the first digit typed on a
  // field that already has a saved value REPLACES it instead of
  // appending to it (e.g. overwriting "45" by typing "6" gives "6", not
  // "456").
  const [hasTyped, setHasTyped] = React.useState(false);
  const [warningMsg, setWarningMsg] = React.useState<string | null>(null);
  const warnTimerRef = React.useRef<number | null>(null);

  const showWarning = (msg: string) => {
    setWarningMsg(msg);
    if (warnTimerRef.current) window.clearTimeout(warnTimerRef.current);
    warnTimerRef.current = window.setTimeout(() => setWarningMsg(null), 2500);
  };

  /* ── input logic ─────────────────────────────────────────── */
  const pressDigit = (d: string) => {
    if (isSpecial(value)) {
      setHasTyped(true);
      onChange(d);
      return;
    }
    const base = !hasTyped && value !== "" ? "" : value;
    const next = base + d;
    if (/^0\d/.test(next)) return;
    const num = parseFloat(next);
    if (Number.isNaN(num)) return;
    if (num > maxMarks) {
      showWarning(`Marks cannot exceed Full Marks (${maxMarks})`);
      return;
    }
    if (num < 0) {
      showWarning("Marks cannot be less than 0");
      return;
    }
    if (next.includes(".") && next.split(".")[1]?.length > 2) return;
    setHasTyped(true);
    setWarningMsg(null);
    onChange(next);
  };

  const pressDecimal = () => {
    if (!allowDecimals) return;
    if (isSpecial(value)) {
      setHasTyped(true);
      onChange("0.");
      return;
    }
    const base = !hasTyped && value !== "" ? "" : value;
    if (base.includes(".")) return;
    setHasTyped(true);
    setWarningMsg(null);
    onChange(base === "" ? "0." : base + ".");
  };

  const pressSpecial = (s: "A" | "NA") => {
    setHasTyped(true);
    setWarningMsg(null);
    onChange(value === s ? "" : s);
  };

  const pressBackspace = () => {
    setHasTyped(true);
    setWarningMsg(null);
    if (value.length <= 1) {
      onChange("");
      return;
    }
    onChange(value.slice(0, -1));
  };

  const pressClear = () => {
    setHasTyped(true);
    if (value !== "") {
      showWarning("Mark cleared");
    }
    onChange("");
  };

  const isOverMax = (() => {
    if (isSpecial(value) || value === "" || value === ".") return false;
    const num = parseFloat(value);
    return !Number.isNaN(num) && num > maxMarks;
  })();

  const activeAlert = warningMsg || (isOverMax ? `Marks cannot exceed Full Marks (${maxMarks})` : null);

  return (
    <div className="mk-container" role="group" aria-label="Marks entry keypad">
      <style>{`
        @keyframes mk-slide-up {
          from { transform: translateY(100%); opacity: 0.8; }
          to { transform: translateY(0); opacity: 1; }
        }

        .mk-container {
          position: sticky;
          bottom: 0;
          left: 0;
          right: 0;
          background: var(--white, #ffffff);
          border-top: 1px solid var(--gray-border, #e2e8f0);
          border-radius: 16px 16px 0 0;
          box-shadow: 0 -2px 16px rgba(15, 23, 42, 0.06);
          padding: 10px 12px max(24px, calc(10px + env(safe-area-inset-bottom, 0px)));
          animation: mk-slide-up 0.25s cubic-bezier(0.16, 1, 0.3, 1);
          z-index: 200;
          font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
          touch-action: manipulation;
          -webkit-tap-highlight-color: transparent;
        }

        .mk-grabber-area {
          display: flex;
          justify-content: center;
          position: relative;
          margin-bottom: 8px;
          height: 12px;
          align-items: center;
        }

        .mk-grabber {
          width: 32px;
          height: 4px;
          border-radius: 2px;
          background: var(--gray-border, #e2e8f0);
        }

        .mk-close-btn {
          position: absolute;
          right: -4px;
          top: 50%;
          transform: translateY(-50%);
          background: transparent;
          border: none;
          color: var(--text-light, #94a3b8);
          cursor: pointer;
          padding: 6px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 50%;
          transition: background 0.2s;
        }
        .mk-close-btn:active {
          background: var(--page-bg, #f0f2f5);
        }

        .mk-error {
          background: rgba(239, 68, 68, 0.08);
          color: var(--red, #ef4444);
          font-size: 12px;
          font-weight: 600;
          text-align: center;
          padding: 6px 10px;
          border-radius: 6px;
          margin-bottom: 8px;
          border: 1px solid rgba(239, 68, 68, 0.2);
        }

        .mk-grid {
          display: grid;
          gap: 8px;
          margin-bottom: 8px;
        }
        .mk-grid-special { grid-template-columns: 1fr 1fr; }
        .mk-grid-num { grid-template-columns: repeat(3, 1fr); }
        .mk-grid-actions { grid-template-columns: 1fr 2fr; margin-top: 4px; }
        .mb-8 { margin-bottom: 8px; }

        .mk-key {
          height: 46px;
          border-radius: 10px;
          border: none;
          font-weight: 500;
          font-size: 18px;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          user-select: none;
          -webkit-tap-highlight-color: transparent;
          transition: transform 0.08s ease-out, background-color 0.1s ease, border-color 0.1s ease;
          position: relative;
          overflow: hidden;
        }
        .mk-key:active {
          transform: scale(0.96);
        }

        .mk-num {
          background: var(--gray-header, #f8fafc);
          color: var(--text-dark, #1e293b);
        }
        .mk-num:active {
          background: var(--gray-border, #e2e8f0);
        }

        .mk-special {
          font-size: 13px;
          font-weight: 600;
          background: var(--page-bg, #f0f2f5);
          color: var(--text-mid, #475569);
          border: 1px solid var(--gray-border, #e2e8f0);
        }
        .mk-special:active {
          background: var(--gray-border, #e2e8f0);
        }
        .mk-special.active {
          background: var(--secondary, #1e293b);
          color: var(--white, #ffffff);
          border-color: var(--secondary, #1e293b);
          box-shadow: 0 2px 6px rgba(30, 41, 59, 0.12);
        }
        .mk-special.active:active {
          background: var(--secondary-hover, #0f172a);
        }

        .mk-backspace {
          background: var(--white, #ffffff);
          color: var(--red, #ef4444);
          border: 1px solid var(--gray-border, #e2e8f0);
        }
        .mk-backspace:active {
          background: rgba(239, 68, 68, 0.05);
          border-color: var(--red, #ef4444);
        }

        .mk-clear {
          background: var(--white, #ffffff);
          color: var(--text-light, #94a3b8);
          border: 1px solid var(--gray-border, #e2e8f0);
          font-size: 13px;
          font-weight: 600;
        }
        .mk-clear:active {
          background: var(--gray-header, #f8fafc);
        }

        .mk-action {
          height: 46px;
          border-radius: 10px;
          border: none;
          font-weight: 600;
          font-size: 15px;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          gap: 6px;
          transition: transform 0.08s ease-out, background-color 0.1s ease;
          -webkit-tap-highlight-color: transparent;
        }
        .mk-action:active {
          transform: scale(0.98);
        }

        .mk-prev {
          background: var(--white, #ffffff);
          color: var(--text-mid, #475569);
          border: 1px solid var(--gray-border, #e2e8f0);
        }
        .mk-prev:active {
          background: var(--gray-header, #f8fafc);
        }

        .mk-next {
          background: var(--primary, #1387ad);
          color: var(--white, #ffffff);
          box-shadow: 0 2px 10px rgba(19, 135, 173, 0.2);
        }
        .mk-next:active {
          background: var(--primary-hover, #056c8f);
          box-shadow: 0 1px 4px rgba(19, 135, 173, 0.15);
        }

        .mk-next.finish {
          background: var(--green, #10b981);
          box-shadow: 0 2px 10px rgba(16, 185, 129, 0.2);
        }
        .mk-next.finish:active {
          background: var(--green-hover, #059669);
        }
      `}</style>

      {/* grabber + close */}
      <div className="mk-grabber-area">
        <div className="mk-grabber" />
        {onClose && (
          <button
            className="mk-close-btn"
            onClick={onClose}
            aria-label="Close keypad"
          >
            <X size={18} />
          </button>
        )}
      </div>

      {activeAlert && (
        <div className="mk-error">{activeAlert}</div>
      )}

      {/* status row: A / NA */}
      <div className="mk-grid mk-grid-special">
        <button
          className={`mk-key mk-special ${value === "A" ? "active" : ""}`}
          onClick={() => pressSpecial("A")}
        >
          A · Absent
        </button>
        <button
          className={`mk-key mk-special ${value === "NA" ? "active" : ""}`}
          onClick={() => pressSpecial("NA")}
        >
          NA · Not Applicable
        </button>
      </div>

      {/* number pad */}
      <div className="mk-grid mk-grid-num">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
          <button
            key={d}
            className="mk-key mk-num"
            onClick={() => pressDigit(d)}
          >
            {d}
          </button>
        ))}

        {allowDecimals ? (
          <button className="mk-key mk-num" onClick={pressDecimal}>
            .
          </button>
        ) : (
          <button className="mk-key mk-clear" onClick={pressClear}>
            Clear
          </button>
        )}

        <button className="mk-key mk-num" onClick={() => pressDigit("0")}>
          0
        </button>

        <button
          className="mk-key mk-backspace"
          onClick={pressBackspace}
          aria-label="Backspace"
        >
          <Delete size={18} />
        </button>
      </div>

      {allowDecimals && (
        <button className="mk-key mk-clear mb-8" onClick={pressClear}>
          Clear
        </button>
      )}

      {/* action row */}
      <div className="mk-grid mk-grid-actions">
        <button className="mk-action mk-prev" onClick={onPrevious}>
          <ChevronLeft size={16} /> Prev
        </button>
        <button
          className={`mk-action mk-next ${isLastStudent ? "finish" : ""}`}
          onClick={onNext}
        >
          {isLastStudent ? (
            <>
              <Check size={16} /> Save & Finish
            </>
          ) : (
            <>
              Next <ChevronRight size={16} />
            </>
          )}
        </button>
      </div>
    </div>
  );
};

export default MarksKeypad;