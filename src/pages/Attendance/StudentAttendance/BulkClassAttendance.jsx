import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { Search } from 'lucide-react';
import NepaliDate from 'nepali-date-converter';
import NepaliDatePicker from '@/components/NepaliDatePicker';
import { useSchedule } from '@/context/ScheduleContext';
import AlertModal from '@/components/AlertModal';
import apiClient from '@/utils/apiClient';
// ── Today in BS ───────────────────────────────────────────────────────────────
const getTodayBs = () => {
  const t = new NepaliDate();
  return `${t.getYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
};

// ─────────────────────────────────────────────────────────────────────────────
const BulkClassAttendance = () => {
  const { activeYear } = useSchedule();

  // ── Filter state ──────────────────────────────────────────────────────────
  const [date, setDate] = useState(() => getTodayBs());

  // ── Table state ───────────────────────────────────────────────────────────
  const [search,    setSearch]    = useState('');
  const [tableRows, setTableRows] = useState([]);   // all class/section rows
  // presentMap: { rowKey → present_count }
  const [presentMap, setPresentMap] = useState({});
  const [isFetched,  setIsFetched]  = useState(false);
  const [saving,     setSaving]     = useState(false);

  const [alertModal, setAlertModal] = useState({ show: false, title: '', message: '', type: 'success' });
  const showAlert = (title, msg, type = 'success') =>
    setAlertModal({ show: true, title, message: msg, type });

  // ── Row key helper ────────────────────────────────────────────────────────
  const rowKey = (r) => `${r.class_id}-${r.section_id ?? 'null'}`;

  // ── Load data ─────────────────────────────────────────────────────────────
  const loadData = useCallback(async () => {
    try {
      const data = await apiClient.get('/api/attendance/bulk-class', {
        params: { date, academic_year: activeYear },
      });

      // Separate rows: class-only (no section) vs class+section
      const rows = data.map((r, idx) => ({ ...r, _idx: idx }));
      setTableRows(rows);

      // Pre-fill present from saved data (null means not yet saved today)
      const pm = {};
      rows.forEach(r => {
        pm[rowKey(r)] = r.present_count ?? 0;
      });
      setPresentMap(pm);
      setIsFetched(true);
    } catch (err) {
      console.error('Bulk load error:', err);
      showAlert('Load Failed', err.message || 'Could not connect to server.', 'danger');
    }
  }, [date, activeYear]);

  useEffect(() => { loadData(); }, [loadData]);

  // ── Reset ─────────────────────────────────────────────────────────────────
  const handleReset = () => {
    setDate(getTodayBs());
    setSearch('');
    setTableRows([]);
    setPresentMap({});
    setIsFetched(false);
  };

  // ── Update present ────────────────────────────────────────────────────────
  const updatePresent = (key, raw) => {
    const num = Math.max(0, parseInt(raw, 10) || 0);
    setPresentMap(prev => ({ ...prev, [key]: num }));
  };

  // ── Helpers ───────────────────────────────────────────────────────────────
  const getPresent = (r) => presentMap[rowKey(r)] ?? 0;
  const getAbsent  = (r) => Math.max(0, (r.total_students || 0) - getPresent(r));

  // ── Filtered rows ─────────────────────────────────────────────────────────
  const filteredRows = useMemo(() =>
    tableRows.filter(r =>
      (r.class_name   || '').toLowerCase().includes(search.toLowerCase()) ||
      (r.section_name || '').toLowerCase().includes(search.toLowerCase())
    ), [tableRows, search]);

  // ── Totals row ────────────────────────────────────────────────────────────
  const totals = useMemo(() => ({
    totalStudents: filteredRows.reduce((s, r) => s + (r.total_students || 0), 0),
    totalPresent:  filteredRows.reduce((s, r) => s + getPresent(r), 0),
    totalAbsent:   filteredRows.reduce((s, r) => s + getAbsent(r), 0),
  }), [filteredRows, presentMap]);

  // ── Save ──────────────────────────────────────────────────────────────────
  const handleSave = async () => {
    if (!isFetched || tableRows.length === 0) return;
    setSaving(true);
    try {
      const records = tableRows.map(r => ({
        class_id:      r.class_id,
        section_id:    r.section_id ?? null,
        total_students: r.total_students || 0,
        present_count: getPresent(r),
        absent_count:  getAbsent(r),
      }));

      await apiClient.post('/api/attendance/bulk-class', { date, academic_year: activeYear, records });
      window.dispatchEvent(new Event('erp_data_changed'));
      showAlert('Saved', 'Bulk attendance saved successfully!', 'success');
    } catch (err) {
      showAlert('Save Failed', err.message || 'Network error. Please try again.', 'danger');
    } finally {
      setSaving(false);
    }
  };

  // ─────────────────────────────────────────────────────────────────────────
  return (
    <div className="sub-tab-content" style={{ padding: '16px 20px 20px 20px', paddingTop: '10px' }}>

      {/* ── Filter Row — only Date ──────────────────────────────────── */}
      <div style={{ marginBottom: 0 }}>
        <div style={{ display: 'grid', gridTemplateColumns: '200px', gap: '20px' }}>
          <div className="form-group" style={{ margin: 0 }}>
            <label style={{ fontSize: '12px', fontWeight: '500', color: '#475569', marginBottom: '4px', display: 'block' }}>
              Date <span className="req">*</span>
            </label>
            <NepaliDatePicker
              value={date}
              onChange={val => { setDate(val); setTableRows([]); setPresentMap({}); setIsFetched(false); }}
            />
          </div>
        </div>
      </div>

      {/* ── Search + Buttons Row ───────────────────────────────────── */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginBottom: '16px', marginTop: '16px' }}>
        <div className="tbl-search">
          <input
            type="text"
            placeholder="Search by class or section"
            value={search}
            onChange={e => setSearch(e.target.value)}
            disabled={!isFetched}
          />
          <div className="tbl-search-icon"><Search size={16} /></div>
        </div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          {(isFetched && Object.values(presentMap).some(v => v > 0)) && (
            <button type="button" className="btn-reset" onClick={handleReset}>Reset</button>
          )}
          {isFetched && tableRows.length > 0 && (
            <button type="button" className="btn-save" onClick={handleSave} disabled={saving}>
              {saving ? 'Saving…' : 'Save'}
            </button>
          )}
        </div>
      </div>

      {/* ── Table ──────────────────────────────────────────────────── */}
      <div className="data-table-wrap">
        <div className="data-table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th style={{ width: 56, textAlign: 'center' }}>S.N</th>
                <th>CLASS</th>
                <th>SECTION</th>
                <th style={{ textAlign: 'center', width: 130 }}>TOTAL STUDENTS</th>
                <th style={{ textAlign: 'center', width: 120 }}>PRESENT</th>
                <th style={{ textAlign: 'center', width: 120 }}>ABSENT</th>
              </tr>
            </thead>

            <tbody>
              {!isFetched ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', padding: '48px', color: '#94a3b8', fontSize: '13.5px' }}>
                    Loading class list…
                  </td>
                </tr>
              ) : filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', padding: '36px', color: '#94a3b8', fontSize: '13.5px' }}>
                    No classes found.
                  </td>
                </tr>
              ) : (
                <>
                  {filteredRows.map((row, idx) => {
                    const p = getPresent(row);
                    const a = getAbsent(row);
                    const key = rowKey(row);

                    return (
                      <tr key={key}>
                        {/* S.N */}
                        <td style={{ textAlign: 'center', color: '#94a3b8', fontSize: '12.5px', fontWeight: '500' }}>
                          {idx + 1}
                        </td>

                        {/* Class */}
                        <td style={{ fontWeight: '600', color: '#1e293b' }}>
                          {row.class_name}
                        </td>

                        {/* Section */}
                        <td style={{ color: '#475569' }}>
                          {row.section_name || <span style={{ color: '#cbd5e1', fontSize: '12px' }}>—</span>}
                        </td>

                        {/* Total Students */}
                        <td style={{ textAlign: 'center', fontWeight: '600', color: '#334155' }}>
                          <span style={{
                            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                            minWidth: '36px', height: '28px',
                            background: '#f1f5f9', border: '1px solid #e2e8f0',
                            borderRadius: '5px', fontSize: '13px', fontWeight: '600', color: '#475569',
                          }}>
                            {row.total_students}
                          </span>
                        </td>

                        {/* Present — EDITABLE */}
                        <td style={{ textAlign: 'center', padding: '8px 12px' }}>
                          <input
                            type="number"
                            min="0"
                            max={row.total_students}
                            value={p === 0 ? '' : p}
                            placeholder="0"
                            onChange={e => updatePresent(key, e.target.value)}
                            style={{
                              width: '64px', height: '32px',
                              textAlign: 'center',
                              border: `1.5px solid ${p > 0 ? '#86efac' : '#e2e8f0'}`,
                              borderRadius: '5px',
                              fontSize: '13px', fontWeight: p > 0 ? '700' : '400',
                              color: p > 0 ? '#16a34a' : '#94a3b8',
                              background: p > 0 ? '#dcfce7' : '#f8fafc',
                              outline: 'none', padding: 0,
                              MozAppearance: 'textfield', WebkitAppearance: 'none',
                            }}
                            onFocus={e => {
                              e.target.style.borderColor = '#16a34a';
                              e.target.style.boxShadow = '0 0 0 2px rgba(22,163,74,0.15)';
                              e.target.select();
                            }}
                            onBlur={e => {
                              e.target.style.borderColor = p > 0 ? '#86efac' : '#e2e8f0';
                              e.target.style.boxShadow = 'none';
                            }}
                          />
                        </td>

                        {/* Absent — AUTO-CALCULATED */}
                        <td style={{ textAlign: 'center', padding: '8px 12px' }}>
                          <span style={{
                            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                            width: '64px', height: '32px',
                            background: a > 0 ? '#fee2e2' : '#f8fafc',
                            border: `1.5px solid ${a > 0 ? '#fca5a5' : '#e2e8f0'}`,
                            borderRadius: '5px',
                            fontSize: '13px', fontWeight: a > 0 ? '700' : '400',
                            color: a > 0 ? '#dc2626' : '#94a3b8',
                            userSelect: 'none',
                          }}
                            title={`${row.total_students} − ${p} = ${a}`}
                          >
                            {a}
                          </span>
                        </td>
                      </tr>
                    );
                  })}

                  {/* ── Totals Row ──────────────────────────────────── */}
                  <tr style={{ background: '#f8fafc', fontWeight: '700' }}>
                    <td colSpan={3} style={{
                      textAlign: 'right', padding: '10px 16px',
                      fontSize: '12.5px', color: '#475569', fontWeight: '700',
                      letterSpacing: '0.3px',
                    }}>
                      TOTAL
                    </td>

                    {/* Total Students sum */}
                    <td style={{ textAlign: 'center', padding: '10px 12px' }}>
                      <span style={{
                        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                        minWidth: '40px', height: '28px',
                        background: '#e2e8f0', border: '1px solid #cbd5e1',
                        borderRadius: '5px', fontSize: '13px', fontWeight: '700', color: '#334155',
                      }}>
                        {totals.totalStudents}
                      </span>
                    </td>

                    {/* Total Present sum */}
                    <td style={{ textAlign: 'center', padding: '10px 12px' }}>
                      <span style={{
                        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                        width: '64px', height: '32px',
                        background: totals.totalPresent > 0 ? '#dcfce7' : '#f8fafc',
                        border: `1.5px solid ${totals.totalPresent > 0 ? '#86efac' : '#e2e8f0'}`,
                        borderRadius: '5px',
                        fontSize: '13px', fontWeight: '700',
                        color: totals.totalPresent > 0 ? '#16a34a' : '#94a3b8',
                      }}>
                        {totals.totalPresent}
                      </span>
                    </td>

                    {/* Total Absent sum */}
                    <td style={{ textAlign: 'center', padding: '10px 12px' }}>
                      <span style={{
                        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                        width: '64px', height: '32px',
                        background: totals.totalAbsent > 0 ? '#fee2e2' : '#f8fafc',
                        border: `1.5px solid ${totals.totalAbsent > 0 ? '#fca5a5' : '#e2e8f0'}`,
                        borderRadius: '5px',
                        fontSize: '13px', fontWeight: '700',
                        color: totals.totalAbsent > 0 ? '#dc2626' : '#94a3b8',
                      }}>
                        {totals.totalAbsent}
                      </span>
                    </td>
                  </tr>
                </>
              )}
            </tbody>
          </table>

          {/* Remove number spinners */}
          <style>{`
            .data-table input[type=number]::-webkit-inner-spin-button,
            .data-table input[type=number]::-webkit-outer-spin-button { -webkit-appearance: none; margin: 0; }
            .data-table input[type=number] { -moz-appearance: textfield; }
          `}</style>
        </div>
      </div>

      {/* ── Footer ────────────────────────────────────────────────── */}
      {isFetched && tableRows.length > 0 && (
        <div style={{ marginTop: '12px', fontSize: '12.5px', color: '#64748b', display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
          <span>{filteredRows.length} class/section row{filteredRows.length !== 1 ? 's' : ''}</span>
          <span style={{ color: '#16a34a', fontWeight: '600' }}>Present: {totals.totalPresent}</span>
          <span style={{ color: '#dc2626', fontWeight: '600' }}>Absent: {totals.totalAbsent}</span>
          <span style={{ color: '#94a3b8' }}>Absent = Total − Present (auto)</span>
        </div>
      )}

      <AlertModal
        show={alertModal.show}
        title={alertModal.title}
        message={alertModal.message}
        type={alertModal.type}
        onClose={() => setAlertModal(a => ({ ...a, show: false }))}
        confirmText="OK"
      />
    </div>
  );
};

export default BulkClassAttendance;
