import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { Search } from 'lucide-react';
import SearchableSelect from '@/components/SearchableSelect';
import { useSchedule } from '@/context/ScheduleContext';
import AlertModal from '@/components/AlertModal';
import apiClient from '@/utils/apiClient';
// ── Nepali months (1-indexed) ─────────────────────────────────────────────────
const BS_MONTHS = [
  '', 'Baishakh','Jestha','Ashadh','Shrawan',
  'Bhadra','Ashwin','Kartik','Mangsir',
  'Poush','Magh','Falgun','Chaitra',
];
const MONTH_OPTIONS = BS_MONTHS.slice(1).map((name, i) => ({
  value: String(i + 1), label: name,
}));

// ── Frozen column config ──────────────────────────────────────────────────────
const FC = [
  { key: 'regd', label: 'REGD NO',        width: 112, left: 0   },
  { key: 'roll', label: 'ROLL NO',        width: 80,  left: 112 },
  { key: 'name', label: "STUDENT'S NAME", width: 210, left: 192 },
];
const TH_BG = '#f8fafc';

const stickyTh = (fc, isLast) => ({
  position: 'sticky', left: fc.left, zIndex: 4,
  background: TH_BG,
  width: fc.width, minWidth: fc.width, maxWidth: fc.width,
  ...(isLast ? { borderRight: '2px solid #c8c8d9', boxShadow: '4px 0 8px -2px rgba(0,0,0,0.10)' } : {}),
});
const stickyTd = (fc, isLast) => ({
  position: 'sticky', left: fc.left, zIndex: 2,
  background: '#ffffff',
  width: fc.width, minWidth: fc.width, maxWidth: fc.width,
  ...(isLast ? { borderRight: '2px solid #c8c8d9', boxShadow: '4px 0 8px -2px rgba(0,0,0,0.08)' } : {}),
});

// ─────────────────────────────────────────────────────────────────────────────
const MonthlyAttendance = () => {
  const { classes, assignedSections, students, activeYear } = useSchedule();

  const [selectedClass,   setSelectedClass]   = useState('');
  const [selectedSection, setSelectedSection] = useState('');
  const [selectedMonth,   setSelectedMonth]   = useState('1');
  const [workingDays,     setWorkingDays]     = useState('');   // total working days this month

  const [search,    setSearch]    = useState('');
  const [tableRows, setTableRows] = useState([]);

  // presentDays: user-entered present count per student — { [student_id]: number }
  const [presentDays, setPresentDays] = useState({});

  const [isFetched, setIsFetched] = useState(false);
  const [saving,    setSaving]    = useState(false);

  const [alertModal, setAlertModal] = useState({ show: false, title: '', message: '', type: 'success' });
  const showAlert = (title, msg, type = 'success') =>
    setAlertModal({ show: true, title, message: msg, type });

  // ── Options ──────────────────────────────────────────────────────────────────
  const classOptions = useMemo(() =>
    classes.map(c => ({ value: String(c.id), label: c.name })), [classes]);

  const sectionOptions = useMemo(() => {
    if (!selectedClass) return [];
    return assignedSections
      .filter(as => String(as.class_id) === String(selectedClass))
      .map(as => ({ value: String(as.section_id), label: as.sectionName || as.section_name }));
  }, [assignedSections, selectedClass]);

  const classHasSection = useMemo(() =>
    selectedClass
      ? assignedSections.some(as => String(as.class_id) === String(selectedClass))
      : true,
    [assignedSections, selectedClass]);

  const visibleMonth = selectedMonth ? parseInt(selectedMonth, 10) : null;
  const totalWorkingDays = Math.max(0, parseInt(workingDays, 10) || 0);

  // ── Reset ─────────────────────────────────────────────────────────────────────
  const handleReset = () => {
    setSelectedClass(''); setSelectedSection(''); setSelectedMonth('1'); setWorkingDays('');
    setSearch(''); setTableRows([]); setPresentDays({}); setIsFetched(false);
  };

  // ── Load ──────────────────────────────────────────────────────────────────────
  const loadData = useCallback(async () => {
    const needsSec = classHasSection;
    if (!selectedClass || !selectedMonth || (needsSec && !selectedSection)) {
      setTableRows([]); setPresentDays({}); setIsFetched(false);
      return;
    }

    try {
      const data = await apiClient.get('/api/attendance/student/monthly-summary', {
        params: {
          class_id: selectedClass,
          ...(needsSec && selectedSection ? { section_id: selectedSection } : {}),
          month: selectedMonth,
          academic_year: activeYear,
        },
      });

      // Pre-fill present days from API (daily records aggregate)
      const initial = {};
      Object.entries(data).forEach(([sid, months]) => {
        const monthData = months[selectedMonth] || months[parseInt(selectedMonth, 10)];
        if (monthData) {
          initial[sid] = monthData.present_days ?? 0;
          // Pre-fill working days from first student's total if not set
          if (!workingDays && monthData.total_days > 0) {
            setWorkingDays(String(monthData.total_days));
          }
        }
      });
      setPresentDays(initial);
    } catch {
      setPresentDays({});
    }

    // Build student rows
    const filtered = students.filter(s => {
      const cm = String(s.class_id) === String(selectedClass);
      if (!needsSec) return cm;
      return cm && String(s.section_id) === String(selectedSection);
    });

    const rows = filtered
      .map((s, idx) => ({
        student_id: s.id,
        regd_no:    s.registration_no || '',
        roll_no:    s.roll_no != null ? Number(s.roll_no) : idx + 1,
        name:       `${s.first_name || ''} ${s.last_name || ''}`.trim(),
      }))
      .sort((a, b) => a.roll_no - b.roll_no);

    setTableRows(rows);
    setIsFetched(true);
  }, [selectedClass, selectedSection, selectedMonth, classHasSection, students, activeYear]);

  useEffect(() => { loadData(); }, [loadData]);

  // ── Edit present ──────────────────────────────────────────────────────────────
  const updatePresent = (studentId, raw) => {
    const num = Math.max(0, parseInt(raw, 10) || 0);
    setPresentDays(prev => ({ ...prev, [studentId]: num }));
  };

  const getPresent = (studentId) => presentDays[studentId] ?? 0;
  const getAbsent  = (studentId) => Math.max(0, totalWorkingDays - getPresent(studentId));

  // ── Save ──────────────────────────────────────────────────────────────────────
  const handleSave = async () => {
    if (!isFetched || tableRows.length === 0 || !visibleMonth) return;
    setSaving(true);
    try {
      const records = tableRows.map(row => ({
        student_id:   row.student_id,
        month_no:     visibleMonth,
        present_days: getPresent(row.student_id),
        absent_days:  getAbsent(row.student_id),
        leave_days:   0,
      }));

      await apiClient.post('/api/attendance/student/monthly-summary', {
        class_id: selectedClass,
        section_id: selectedSection || null,
        academic_year: activeYear,
        records,
      });
      window.dispatchEvent(new Event('erp_data_changed'));
      showAlert('Saved', 'Monthly attendance saved successfully!', 'success');
    } catch (err) {
      showAlert('Save Failed', err.message || 'Network error. Please try again.', 'danger');
    } finally {
      setSaving(false);
    }
  };

  // ── Filtered rows ─────────────────────────────────────────────────────────────
  const filteredRows = useMemo(() =>
    tableRows.filter(r =>
      r.name.toLowerCase().includes(search.toLowerCase()) ||
      String(r.regd_no).toLowerCase().includes(search.toLowerCase()) ||
      String(r.roll_no).includes(search)
    ), [tableRows, search]);

  // ── Render ────────────────────────────────────────────────────────────────────
  return (
    <div className="sub-tab-content" style={{ padding: '16px 20px 20px 20px', paddingTop: '10px' }}>

      {/* ── Filter Row ─────────────────────────────────────────────── */}
      <div style={{ marginBottom: 0 }}>
        <div style={{
          display: 'grid',
          gridTemplateColumns: classHasSection
            ? '200px 200px 200px 140px'
            : '200px 200px 140px',
          gap: '20px',
          alignItems: 'end',
        }}>
          {/* Class */}
          <div className="form-group" style={{ margin: 0 }}>
            <label style={{ fontSize: '12px', fontWeight: '500', color: '#475569', marginBottom: '4px', display: 'block' }}>
              Class <span className="req">*</span>
            </label>
            <SearchableSelect
              options={classOptions} value={selectedClass}
              onChange={val => {
                setSelectedClass(val); setSelectedSection('');
                setTableRows([]); setPresentDays({}); setWorkingDays(''); setIsFetched(false);
              }}
              placeholder="Select Class"
            />
          </div>

          {/* Section */}
          {classHasSection && (
            <div className="form-group" style={{ margin: 0 }}>
              <label style={{ fontSize: '12px', fontWeight: '500', color: '#475569', marginBottom: '4px', display: 'block' }}>
                Section <span className="req">*</span>
              </label>
              <SearchableSelect
                options={sectionOptions} value={selectedSection}
                onChange={val => { setSelectedSection(val); setTableRows([]); setPresentDays({}); setWorkingDays(''); setIsFetched(false); }}
                placeholder="Select Section"
              />
            </div>
          )}

          {/* Month */}
          <div className="form-group" style={{ margin: 0 }}>
            <label style={{ fontSize: '12px', fontWeight: '500', color: '#475569', marginBottom: '4px', display: 'block' }}>
              Month <span className="req">*</span>
            </label>
            <SearchableSelect
              options={MONTH_OPTIONS} value={selectedMonth}
              onChange={val => { setSelectedMonth(val); setTableRows([]); setPresentDays({}); setWorkingDays(''); setIsFetched(false); }}
              placeholder="Select Month"
            />
          </div>

          {/* Working Days */}
          <div className="form-group" style={{ margin: 0 }}>
            <label style={{ fontSize: '12px', fontWeight: '500', color: '#475569', marginBottom: '4px', display: 'block' }}>
              Working Days
            </label>
            <input
              type="number"
              min="0"
              max="32"
              value={workingDays}
              placeholder="e.g. 25"
              onChange={e => setWorkingDays(e.target.value)}
              style={{
                width: '100%',
                height: '36px',
                padding: '0 10px',
                border: '1px solid #cbd5e1',
                borderRadius: '4px',
                fontSize: '13px',
                color: '#334155',
                background: '#fff',
                outline: 'none',
                boxSizing: 'border-box',
                fontWeight: totalWorkingDays > 0 ? '600' : '400',
              }}
              onFocus={e => e.target.style.borderColor = 'var(--primary)'}
              onBlur={e => e.target.style.borderColor = '#cbd5e1'}
            />
          </div>
        </div>
      </div>

      {/* ── Search + Buttons Row ───────────────────────────────────── */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginBottom: '12px', marginTop: '16px' }}>
        <div className="tbl-search">
          <input
            type="text"
            placeholder="Search by name, regd no or roll no"
            value={search}
            onChange={e => setSearch(e.target.value)}
            disabled={!isFetched}
          />
          <div className="tbl-search-icon"><Search size={16} /></div>
        </div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          {selectedClass && (
            <button type="button" className="btn-reset" onClick={handleReset}>Reset</button>
          )}
          {isFetched && tableRows.length > 0 && (
            <button type="button" className="btn-save" onClick={handleSave} disabled={saving}>
              {saving ? 'Saving…' : 'Save'}
            </button>
          )}
        </div>
      </div>

      {/* ── Working days info strip ─────────────────────────────────── */}
      {isFetched && visibleMonth && totalWorkingDays > 0 && (
        <div style={{
          marginBottom: '10px',
          padding: '7px 12px',
          background: '#f0f9ff',
          border: '1px solid #bae6fd',
          borderRadius: '6px',
          fontSize: '12px',
          color: '#0369a1',
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
        }}>
          <span style={{ fontWeight: '600' }}>{BS_MONTHS[visibleMonth]}</span>
          <span style={{ color: '#7dd3fc' }}>·</span>
          <span>Total working days: <b>{totalWorkingDays}</b></span>
          <span style={{ color: '#7dd3fc' }}>·</span>
          <span style={{ color: '#475569', fontSize: '11.5px' }}>
            Absent = {totalWorkingDays} − Present (auto-calculated)
          </span>
        </div>
      )}

      {/* ── Table ──────────────────────────────────────────────────── */}
      <div className="data-table-wrap">
        <div className="data-table-container" style={{ overflowX: 'auto' }}>
          <table
            className="data-table"
            style={{ borderCollapse: 'separate', borderSpacing: 0, tableLayout: 'fixed' }}
          >
            <thead>
              <tr>
                {/* Frozen headers */}
                {FC.map((fc, i) => (
                  <th key={fc.key} style={stickyTh(fc, i === FC.length - 1)}>
                    {fc.label}
                  </th>
                ))}

                {/* Month column header */}
                {visibleMonth && (
                  <th style={{ textAlign: 'center', minWidth: 200, padding: '7px 12px' }}>
                    <div style={{ fontWeight: '700', fontSize: '12px', letterSpacing: '0.4px', marginBottom: '6px' }}>
                      {BS_MONTHS[visibleMonth].toUpperCase()}
                      {totalWorkingDays > 0 && (
                        <span style={{ fontWeight: '400', fontSize: '10.5px', color: '#94a3b8', marginLeft: '6px' }}>
                          / {totalWorkingDays} days
                        </span>
                      )}
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', fontSize: '9.5px', fontWeight: '700' }}>
                      <span style={{ color: '#16a34a', width: '60px', textAlign: 'center' }}>PRESENT ✏</span>
                      <span style={{ color: '#dc2626', width: '60px', textAlign: 'center' }}>ABSENT</span>
                    </div>
                  </th>
                )}
              </tr>
            </thead>

            <tbody>
              {!isFetched ? (
                <tr>
                  <td
                    colSpan={FC.length + (visibleMonth ? 1 : 0)}
                    style={{ textAlign: 'center', padding: '48px', color: '#94a3b8', fontSize: '13.5px' }}
                  >
                    Select Class{classHasSection ? ', Section' : ''} and Month to load students.
                  </td>
                </tr>
              ) : filteredRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={FC.length + (visibleMonth ? 1 : 0)}
                    style={{ textAlign: 'center', padding: '36px', color: '#94a3b8', fontSize: '13.5px' }}
                  >
                    No students found.
                  </td>
                </tr>
              ) : (
                filteredRows.map(row => {
                  const p = getPresent(row.student_id);
                  const a = getAbsent(row.student_id);

                  return (
                    <tr key={row.student_id}>
                      {/* Frozen cells */}
                      <td style={{ ...stickyTd(FC[0], false), fontSize: '12.5px', color: '#64748b' }}>
                        {row.regd_no || '—'}
                      </td>
                      <td style={{ ...stickyTd(FC[1], false), textAlign: 'center', fontWeight: '600', color: '#475569' }}>
                        {row.roll_no}
                      </td>
                      <td style={{
                        ...stickyTd(FC[2], true),
                        fontWeight: '500', color: '#1e293b',
                        whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                      }}>
                        {row.name}
                      </td>

                      {/* Month cell */}
                      {visibleMonth && (
                        <td style={{ padding: '8px 12px', textAlign: 'center', verticalAlign: 'middle' }}>
                          <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', alignItems: 'center' }}>

                            {/* ── Present — EDITABLE ── */}
                            <input
                              type="number"
                              min="0"
                              max={totalWorkingDays || 31}
                              value={p === 0 ? '' : p}
                              placeholder="0"
                              onChange={e => updatePresent(row.student_id, e.target.value)}
                              style={{
                                width: '60px',
                                height: '32px',
                                textAlign: 'center',
                                border: `1.5px solid ${p > 0 ? '#86efac' : '#e2e8f0'}`,
                                borderRadius: '5px',
                                fontSize: '13px',
                                fontWeight: p > 0 ? '700' : '400',
                                color: p > 0 ? '#16a34a' : '#94a3b8',
                                background: p > 0 ? '#dcfce7' : '#f8fafc',
                                outline: 'none', padding: 0,
                                MozAppearance: 'textfield',
                                WebkitAppearance: 'none',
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

                            {/* ── Absent — AUTO-CALCULATED ── */}
                            <div style={{
                              width: '60px', height: '32px',
                              display: 'flex', alignItems: 'center', justifyContent: 'center',
                              background: a > 0 ? '#fee2e2' : '#f8fafc',
                              border: `1.5px solid ${a > 0 ? '#fca5a5' : '#e2e8f0'}`,
                              borderRadius: '5px',
                              fontSize: '13px', fontWeight: a > 0 ? '700' : '400',
                              color: a > 0 ? '#dc2626' : '#94a3b8',
                              userSelect: 'none',
                              cursor: 'default',
                            }}
                              title={totalWorkingDays > 0 ? `${totalWorkingDays} − ${p} = ${a}` : 'Enter Working Days to calculate'}
                            >
                              {totalWorkingDays > 0 ? a : '—'}
                            </div>
                          </div>

                          {/* Summary below */}
                          {totalWorkingDays > 0 && (
                            <div style={{ fontSize: '10px', color: '#94a3b8', marginTop: '3px' }}>
                              {p}/{totalWorkingDays} present
                            </div>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>

          {/* Remove number input spinners */}
          <style>{`
            .data-table input[type=number]::-webkit-inner-spin-button,
            .data-table input[type=number]::-webkit-outer-spin-button { -webkit-appearance: none; margin: 0; }
            .data-table input[type=number] { -moz-appearance: textfield; }
          `}</style>
        </div>
      </div>

      {/* Footer */}
      {isFetched && tableRows.length > 0 && (
        <div style={{ marginTop: '12px', fontSize: '12.5px', color: '#64748b' }}>
          Showing {filteredRows.length} of {tableRows.length} student{tableRows.length !== 1 ? 's' : ''}
          {visibleMonth ? ` · ${BS_MONTHS[visibleMonth]}` : ''}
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

export default MonthlyAttendance;
