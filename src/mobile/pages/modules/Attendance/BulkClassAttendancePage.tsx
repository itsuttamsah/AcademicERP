import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { Save, RotateCcw, Search } from 'lucide-react';
import NepaliDate from 'nepali-date-converter';
import NepaliDatePicker from '../../../../components/NepaliDatePicker';
import API_URL from '../../../../config/api';
import { useTeacher } from '../../../../teacher/context/TeacherContext';
import { useSchedule } from '../../../../context/ScheduleContext';
import { MobilePageHeader, MarksKeypad } from '../../../components';

// ── Today in BS ───────────────────────────────────────────────────────────────
const getTodayBs = () => {
  const t = new NepaliDate();
  return `${t.getYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
};

interface ClassRow {
  class_id: number;
  class_name: string;
  section_id: number | null;
  section_name: string | null;
  total_students: number;
  present_count: number | null; // null = not yet saved for this date
}

const rowKey = (r: ClassRow) => `${r.class_id}-${r.section_id ?? 'null'}`;

// ─────────────────────────────────────────────────────────────────────────────
const BulkClassAttendancePage: React.FC = () => {
  const { token } = useTeacher();
  const { activeYear } = useSchedule();

  const [date, setDate] = useState<string>(() => getTodayBs());
  const [search, setSearch] = useState('');
  const [tableRows, setTableRows] = useState<ClassRow[]>([]);
  // presentMap: { rowKey → present_count }
  const [presentMap, setPresentMap] = useState<Record<string, number>>({});
  const [isFetched, setIsFetched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<{ text: string; ok: boolean } | null>(null);

  // Keypad integration state
  const [activeRowKey, setActiveRowKey] = useState<string | null>(null);
  const [draftVal, setDraftVal] = useState<string>("");
  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const authH = () => ({ Authorization: `Bearer ${token}` });

  // ── Load data ─────────────────────────────────────────────────────────────
  const loadData = useCallback(async () => {
    if (!token || !activeYear) return;
    setIsFetched(false);
    setSaveMsg(null);
    setActiveRowKey(null);
    try {
      const res = await fetch(
        `${API_URL}/api/attendance/bulk-class?date=${date}&academic_year=${activeYear}`,
        { headers: authH() }
      );
      if (!res.ok) {
        setSaveMsg({ text: 'Failed to load class list.', ok: false });
        return;
      }
      const data: ClassRow[] = await res.json();
      setTableRows(data);

      // Pre-fill present from saved data (null means not yet saved today)
      const pm: Record<string, number> = {};
      data.forEach((r) => {
        pm[rowKey(r)] = r.present_count ?? 0;
      });
      setPresentMap(pm);
      setIsFetched(true);
    } catch {
      setSaveMsg({ text: 'Network error. Could not connect to server.', ok: false });
    }
  }, [date, activeYear, token]);

  useEffect(() => { loadData(); }, [loadData]);

  // ── Reset ─────────────────────────────────────────────────────────────────
  const handleReset = () => {
    setDate(getTodayBs());
    setSearch('');
    setTableRows([]);
    setPresentMap({});
    setIsFetched(false);
    setSaveMsg(null);
    setActiveRowKey(null);
  };

  // ── Helpers ───────────────────────────────────────────────────────────────
  const getPresent = (r: ClassRow) => presentMap[rowKey(r)] ?? 0;
  const getAbsent  = (r: ClassRow) => Math.max(0, (r.total_students || 0) - getPresent(r));

  // ── Filtered rows ─────────────────────────────────────────────────────────
  const filteredRows = useMemo(() =>
    tableRows.filter((r) =>
      (r.class_name   || '').toLowerCase().includes(search.toLowerCase()) ||
      (r.section_name || '').toLowerCase().includes(search.toLowerCase())
    ),
  [tableRows, search]);

  // ── Totals ────────────────────────────────────────────────────────────────
  const totals = useMemo(() => ({
    totalStudents: filteredRows.reduce((s, r) => s + (r.total_students || 0), 0),
    totalPresent:  filteredRows.reduce((s, r) => s + getPresent(r), 0),
    totalAbsent:   filteredRows.reduce((s, r) => s + getAbsent(r), 0),
  }), [filteredRows, presentMap]);

  // ── Save ──────────────────────────────────────────────────────────────────
  const handleSave = async () => {
    if (!isFetched || tableRows.length === 0) return;
    setSaving(true);
    setSaveMsg(null);
    try {
      const records = tableRows.map((r) => ({
        class_id:       r.class_id,
        section_id:     r.section_id ?? null,
        total_students: r.total_students || 0,
        present_count:  getPresent(r),
        absent_count:   getAbsent(r),
      }));

      const res = await fetch(`${API_URL}/api/attendance/bulk-class`, {
        method: 'POST',
        headers: { ...authH(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ date, academic_year: activeYear, records }),
      });

      if (res.ok) {
        setSaveMsg({ text: '✓ Bulk attendance saved successfully!', ok: true });
        setTimeout(() => setSaveMsg(null), 3000);
      } else {
        const err = await res.json().catch(() => ({}));
        setSaveMsg({ text: (err as any).error || '✗ Failed to save.', ok: false });
      }
    } catch {
      setSaveMsg({ text: '✗ Network error. Please try again.', ok: false });
    } finally {
      setSaving(false);
    }
  };

  // ── Keypad controls ────────────────────────────────────────────────────────
  const openKeypad = (key: string, total: number) => {
    setActiveRowKey(key);
    const currentVal = presentMap[key] ?? 0;
    setDraftVal(currentVal === 0 ? "" : String(currentVal));
  };

  const closeKeypad = () => {
    setActiveRowKey(null);
  };

  const activeRowIdx = activeRowKey ? filteredRows.findIndex(r => rowKey(r) === activeRowKey) : -1;
  const activeMaxStudents = activeRowIdx >= 0 ? filteredRows[activeRowIdx].total_students : 100;

  const handleKeypadChange = (newVal: string, max: number) => {
    if (newVal === "") {
      setDraftVal("");
      if (activeRowKey) {
        setPresentMap((prev) => ({ ...prev, [activeRowKey]: 0 }));
      }
      return;
    }
    const num = parseInt(newVal, 10) || 0;
    if (num > max) return;
    setDraftVal(newVal);
    if (activeRowKey) {
      setPresentMap((prev) => ({ ...prev, [activeRowKey]: num }));
    }
  };

  const advanceRow = (dir: 'next' | 'prev') => {
    if (!activeRowKey) return;
    const nextIdx = activeRowIdx + (dir === 'next' ? 1 : -1);
    if (nextIdx >= 0 && nextIdx < filteredRows.length) {
      const nextRow = filteredRows[nextIdx];
      openKeypad(rowKey(nextRow), nextRow.total_students);
    } else if (dir === 'next') {
      closeKeypad();
      handleSave();
    } else {
      closeKeypad();
    }
  };

  // Auto-scroll selected row into viewport
  useEffect(() => {
    if (!activeRowKey) return;
    cardRefs.current[activeRowKey]?.scrollIntoView({
      block: 'center',
      behavior: 'smooth',
    });
  }, [activeRowKey]);

  // ─────────────────────────────────────────────────────────────────────────
  return (
    <div
      className="mob-dash bca-page"
      style={{ display: 'flex', flexDirection: 'column', height: '100vh', background: '#f8fafc' }}
    >
      <style>{`
        .bca-page {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
        }

        /* ── Filters bar ── */
        .bca-page .bca-filters {
          background: white;
          border-bottom: 1px solid #e2e8f0;
          padding: 12px 16px;
          display: flex;
          flex-direction: column;
          gap: 10px;
        }

        .bca-page .bca-label {
          font-size: 11px;
          font-weight: 600;
          color: #64748b;
          text-transform: uppercase;
          letter-spacing: 0.4px;
          margin-bottom: 4px;
          display: block;
        }

        /* ── Search ── */
        .bca-page .bca-search-wrap {
          position: relative;
        }
        .bca-page .bca-search-wrap input {
          width: 100%;
          padding: 9px 12px 9px 34px;
          border: 1px solid #e2e8f0;
          border-radius: 8px;
          font-size: 13px;
          background: #f8fafc;
          box-sizing: border-box;
          outline: none;
        }
        .bca-page .bca-search-wrap input:focus {
          border-color: var(--primary, #0e7c86);
          background: white;
        }
        .bca-page .bca-search-icon {
          position: absolute;
          left: 10px;
          top: 50%;
          transform: translateY(-50%);
          color: #94a3b8;
          display: flex;
          align-items: center;
        }

        /* ── Totals summary strip ── */
        .bca-page .bca-totals {
          background: white;
          border-bottom: 1px solid #e2e8f0;
          padding: 10px 16px;
          display: grid;
          grid-template-columns: 1fr 1fr 1fr;
          gap: 8px;
        }
        .bca-page .bca-total-chip {
          display: flex;
          flex-direction: column;
          align-items: center;
          padding: 8px;
          border-radius: 8px;
          gap: 2px;
        }
        .bca-page .bca-total-chip .bca-chip-val {
          font-size: 18px;
          font-weight: 800;
          line-height: 1;
        }
        .bca-page .bca-total-chip .bca-chip-lbl {
          font-size: 10px;
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 0.3px;
          opacity: 0.8;
        }

        /* ── Scrollable class list ── */
        .bca-page .bca-list {
          flex: 1;
          overflow-y: auto;
        }

        /* ── Class card ── */
        .bca-page .bca-card {
          background: white;
          border-bottom: 1px solid #f1f5f9;
          padding: 12px 16px;
          display: flex;
          align-items: center;
          gap: 12px;
          transition: background-color 0.2s;
        }
        .bca-page .bca-card.active {
          background-color: #f8fafc;
        }

        .bca-page .bca-card-info {
          flex: 1;
          min-width: 0;
        }
        .bca-page .bca-card-class {
          font-size: 14px;
          font-weight: 700;
          color: #0f172a;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .bca-page .bca-card-section {
          font-size: 11px;
          color: #64748b;
          margin-top: 1px;
        }
        .bca-page .bca-card-total {
          font-size: 11px;
          color: #94a3b8;
          margin-top: 2px;
        }

        .bca-page .bca-inputs {
          display: flex;
          align-items: center;
          gap: 8px;
          flex-shrink: 0;
        }

        /* Present Button trigger */
        .bca-page .bca-input-wrap {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 3px;
        }
        .bca-page .bca-input-lbl {
          font-size: 9px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.3px;
          color: #64748b;
        }
        .bca-page .bca-present-btn {
          width: 58px;
          height: 40px;
          display: flex;
          align-items: center;
          justify-content: center;
          border: 2px solid #e2e8f0;
          border-radius: 8px;
          font-size: 16px;
          font-weight: 700;
          color: #15803d;
          background: #f0fdf4;
          cursor: pointer;
          outline: none;
          transition: all 0.2s;
        }
        .bca-page .bca-present-btn.active {
          border-color: #15803d;
          box-shadow: 0 0 0 3px rgba(21,128,61,0.12);
          background: #dcfce7;
        }

        /* Absent badge */
        .bca-page .bca-absent-badge {
          width: 58px;
          height: 40px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 8px;
          font-size: 16px;
          font-weight: 700;
        }

        /* ── Footer actions ── */
        .bca-page .bca-footer {
          background: white;
          border-top: 1px solid #e2e8f0;
          padding: 12px 16px;
          display: flex;
          gap: 8px;
          align-items: center;
        }

        /* ── Save/error message ── */
        .bca-page .bca-msg {
          padding: 10px 16px;
          text-align: center;
          font-size: 13px;
          font-weight: 600;
          border-radius: 0;
        }
        .bca-page .bca-msg.ok  { background: #dcfce7; color: #15803d; }
        .bca-page .bca-msg.err { background: #fee2e2; color: #991b1b; }

        /* ── Empty state ── */
        .bca-page .bca-empty {
          padding: 48px 24px;
          text-align: center;
          color: #94a3b8;
          font-size: 13.5px;
        }

        /* ── Action button ── */
        .bca-page .bca-btn {
          flex: 1;
          height: 44px;
          border: none;
          border-radius: 10px;
          font-size: 14px;
          font-weight: 700;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          transition: opacity 0.15s;
        }
        .bca-page .bca-btn:disabled { opacity: 0.5; cursor: not-allowed; }
        .bca-page .bca-btn-save   { background: var(--primary, #0e7c86); color: white; }
        .bca-page .bca-btn-reset  { background: #f1f5f9; color: #475569; flex: 0; padding: 0 16px; }
      `}</style>

      <MobilePageHeader title="Bulk Class Attendance" />

      {/* ── Filters ── */}
      <div className="bca-filters">
        <div>
          <span className="bca-label">Date (BS)</span>
          <NepaliDatePicker
            value={date}
            onChange={(val: string) => {
              setDate(val);
              setTableRows([]);
              setPresentMap({});
              setIsFetched(false);
              setSaveMsg(null);
            }}
            placeholder="Select date"
          />
        </div>

        <div className="bca-search-wrap">
          <span className="bca-search-icon"><Search size={14} /></span>
          <input
            type="text"
            placeholder="Search by class or section…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            disabled={!isFetched}
          />
        </div>
      </div>

      {/* ── Totals summary ── */}
      {isFetched && tableRows.length > 0 && (
        <div className="bca-totals">
          <div className="bca-total-chip" style={{ background: '#f1f5f9', color: '#334155' }}>
            <span className="bca-chip-val">{totals.totalStudents}</span>
            <span className="bca-chip-lbl">Total</span>
          </div>
          <div className="bca-total-chip" style={{ background: '#dcfce7', color: '#15803d' }}>
            <span className="bca-chip-val">{totals.totalPresent}</span>
            <span className="bca-chip-lbl">Present</span>
          </div>
          <div className="bca-total-chip" style={{ background: '#fee2e2', color: '#dc2626' }}>
            <span className="bca-chip-val">{totals.totalAbsent}</span>
            <span className="bca-chip-lbl">Absent</span>
          </div>
        </div>
      )}

      {/* ── Save/error message ── */}
      {saveMsg && (
        <div className={`bca-msg ${saveMsg.ok ? 'ok' : 'err'}`}>{saveMsg.text}</div>
      )}

      {/* ── Class list ── */}
      <div
        className="bca-list"
        style={{ paddingBottom: activeRowKey ? '340px' : '16px' }}
      >
        {!isFetched && (
          <div className="bca-empty">Loading class list…</div>
        )}

        {isFetched && filteredRows.length === 0 && (
          <div className="bca-empty">No classes found.</div>
        )}

        {isFetched && filteredRows.map((row) => {
          const key     = rowKey(row);
          const present = getPresent(row);
          const absent  = getAbsent(row);
          const isActive = activeRowKey === key;
          const displayVal = isActive ? draftVal : present;

          return (
            <div
              key={key}
              ref={(el) => { cardRefs.current[key] = el; }}
              className={`bca-card ${isActive ? 'active' : ''}`}
            >
              {/* Class info */}
              <div className="bca-card-info">
                <div className="bca-card-class">
                  {row.class_name}
                  {row.section_name ? ` — ${row.section_name}` : ''}
                </div>
                <div className="bca-card-total">
                  Total students: <strong>{row.total_students}</strong>
                </div>
              </div>

              {/* Present input + Absent display */}
              <div className="bca-inputs">
                {/* Present — trigger keypad */}
                <div className="bca-input-wrap">
                  <span className="bca-input-lbl" style={{ color: '#15803d' }}>Present</span>
                  <button
                    type="button"
                    className={`bca-present-btn ${isActive ? 'active' : ''}`}
                    onClick={() => openKeypad(key, row.total_students)}
                  >
                    {displayVal === "" ? "0" : displayVal}
                  </button>
                </div>

                {/* Absent — auto-calculated, read-only */}
                <div className="bca-input-wrap">
                  <span className="bca-input-lbl" style={{ color: '#dc2626' }}>Absent</span>
                  <div
                    className="bca-absent-badge"
                    style={{
                      background: absent > 0 ? '#fee2e2' : '#f8fafc',
                      color:      absent > 0 ? '#dc2626' : '#94a3b8',
                      border:     `2px solid ${absent > 0 ? '#fca5a5' : '#e2e8f0'}`,
                    }}
                    title={`${row.total_students} − ${present} = ${absent}`}
                  >
                    {absent}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* ── Footer actions ── */}
      <div className="bca-footer">
        {isFetched && Object.values(presentMap).some((v) => v > 0) && (
          <button className="bca-btn bca-btn-reset" onClick={handleReset}>
            <RotateCcw size={14} /> Reset
          </button>
        )}
        <button
          className="bca-btn bca-btn-save"
          onClick={handleSave}
          disabled={saving || !isFetched || tableRows.length === 0}
        >
          <Save size={16} />
          {saving ? 'Saving…' : 'Save Bulk Attendance'}
        </button>
      </div>

      {/* ── Custom Keypad Sheet ── */}
      {activeRowKey && (
        <div style={{ position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 200 }}>
          <MarksKeypad
            key={activeRowKey}
            value={draftVal}
            maxMarks={activeMaxStudents}
            allowDecimals={false}
            isLastStudent={activeRowIdx === filteredRows.length - 1}
            onChange={(val) => handleKeypadChange(val, activeMaxStudents)}
            onNext={() => advanceRow('next')}
            onPrevious={() => advanceRow('prev')}
            onClose={closeKeypad}
          />
        </div>
      )}
    </div>
  );
};

export default BulkClassAttendancePage;

