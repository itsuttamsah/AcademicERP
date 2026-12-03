import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { Search, FileDown, FileUp } from 'lucide-react';
import * as XLSX from '@e965/xlsx';
import NepaliDate from 'nepali-date-converter';
import NepaliDatePicker from '@/components/NepaliDatePicker';
import SearchableSelect from '@/components/SearchableSelect';
import AlertModal from '@/components/AlertModal';
import apiClient from '@/utils/apiClient';
import './EmployeeManualAttendance.css';

const STATUS_LABEL = { P: 'Present', A: 'Absent', L: 'Leave' };

const BADGE = {
  P: { bg: '#dcfce7', color: '#16a34a', border: '#86efac' },
  A: { bg: '#fee2e2', color: '#dc2626', border: '#fca5a5' },
  L: { bg: '#fef9c3', color: '#ca8a04', border: '#fde047' },
};

const ManualAttendance = () => {
  // -- Get today's BS date --------------------------------------------
  const getTodayBs = () => {
    const t = new NepaliDate();
    return `${t.getYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
  };

  // -- Filter bar state -------------------------------------------------
  const [date, setDate] = useState(() => getTodayBs());
  const [selectedDepartment, setSelectedDepartment] = useState('');
  const [selectedShift, setSelectedShift] = useState('');

  // -- Source data --------------------------------------------------------
  const [teachers, setTeachers] = useState([]);
  const [shifts, setShifts] = useState([]);

  // -- Table state ----------------------------------------------------------
  const [search, setSearch] = useState('');
  const [tableRows, setTableRows] = useState([]);
  const [isFetched, setIsFetched] = useState(false);
  const [saving, setSaving] = useState(false);
  const importRef = useRef(null);
  // Snapshot of attendance as loaded from the server —
  // Reset restores to this without re-fetching or wiping the table.
  const originalRowsRef = useRef([]);
  const [sendNotifications, setSendNotifications] = useState(true);
  const [alertModal, setAlertModal] = useState({ show: false, title: '', message: '', type: 'success' });

  const showAlert = (title, message, type = 'success') =>
    setAlertModal({ show: true, title, message, type });

  // -- Sticky row height measurement -----------------------------------
  const labelRowRef = useRef(null);
  const controlsRowRef = useRef(null);

  useEffect(() => {
    const el = labelRowRef.current;
    if (!el) return;
    const update = () => document.documentElement.style.setProperty('--ea-label-row-height', `${el.offsetHeight}px`);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const el = controlsRowRef.current;
    if (!el) return;
    const update = () => document.documentElement.style.setProperty('--ea-controls-row-height', `${el.offsetHeight}px`);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // -- Load teachers + shifts once --------------------------------------
  useEffect(() => {
    (async () => {
      try {
        const data = await apiClient.get('/api/teachers');
        setTeachers((data || []).filter(t => (t.status || 'active') === 'active'));
      } catch (err) {
        console.error('Failed to load teachers', err);
      }
    })();

    (async () => {
      try {
        const data = await apiClient.get('/api/class-shifts');
        setShifts(data || []);
      } catch (err) {
        console.error('Failed to load shifts', err);
      }
    })();
  }, []);

  // -- Derived options ---------------------------------------------------
  const departmentOptions = useMemo(() => {
    const unique = Array.from(new Set(teachers.map(t => t.department).filter(Boolean))).sort();
    return [{ value: '', label: 'All' }, ...unique.map(d => ({ value: d, label: d }))];
  }, [teachers]);

  const shiftOptions = useMemo(() => ([
    { value: '', label: 'All' },
    ...shifts.map(s => ({ value: String(s.id), label: s.name })),
  ]), [shifts]);

  // ── Reset ─────────────────────────────────────────────────────────
  // Clears the search box and restores the table back to the
  // originally-loaded saved values — table stays visible, no re-fetch.
  const handleReset = () => {
    setSearch('');
    if (originalRowsRef.current.length > 0) {
      setTableRows(originalRowsRef.current.map(r => ({ ...r })));
    }
  };

  // -- Load employees + existing attendance (auto-triggered by filters) ----
  const loadEmployees = useCallback(async () => {
    if (!date || teachers.length === 0) {
      return;
    }

    const filteredTeachers = teachers.filter(t =>
      !selectedDepartment || t.department === selectedDepartment
    );

    let existingMap = {};
    try {
      const existing = await apiClient.get('/api/attendance/employee', {
        params: {
          date,
          ...(selectedDepartment ? { department: selectedDepartment } : {}),
          ...(selectedShift ? { shift_id: selectedShift } : {}),
        },
      });
      (existing || []).forEach(r => {
        existingMap[r.teacher_id] = { status: r.status, time_in: r.time_in || '', remarks: r.remarks || '' };
      });
    } catch (err) {
      console.error('Failed to load employee attendance', err);
    }

    const rows = filteredTeachers
      .map(t => ({
        teacher_id: t.id,
        emp_reg: t.employee_code || t.employee_id || '',
        name: `${t.first_name || ''} ${t.last_name || ''}`.trim(),
        department: t.department || '',
        status: existingMap[t.id]?.status || '',
        time_in: existingMap[t.id]?.time_in || '',
        remarks: existingMap[t.id]?.remarks || '',
      }))
      .sort((a, b) => a.name.localeCompare(b.name));

    setTableRows(rows);
    originalRowsRef.current = rows.map(r => ({ ...r }));
    setIsFetched(true);
  }, [teachers, selectedDepartment, selectedShift, date]);

  useEffect(() => {
    loadEmployees();
  }, [loadEmployees]);

  // -- Toggle attendance status ------------------------------------------
  // When P is clicked: auto-fill current time if the field is still empty.
  // When A or L is clicked: clear the time so it stays clean.
  const handleStatus = (idx, status) => {
    setTableRows(prev => prev.map((r, i) => {
      if (i !== idx) return r;
      if (status === 'P') {
        // Auto-fill current HH:MM only when the time is currently empty
        const now = new Date();
        const autoTime = r.time_in ||
          `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        return { ...r, status, time_in: autoTime };
      }
      // For A / L — clear the time field
      return { ...r, status, time_in: '' };
    }));
  };

  const handleTime = (idx, val) => {
    setTableRows(prev => prev.map((r, i) => i === idx ? { ...r, time_in: val } : r));
  };

  const handleRemarks = (idx, val) => {
    setTableRows(prev => prev.map((r, i) => i === idx ? { ...r, remarks: val } : r));
  };

  // -- Late detection -------------------------------------------------------
  // A row is "late" when: status is P, time_in is set, and time_in exceeds
  // the shift's start_time or late_notification_time.
  const getShiftThresholds = (row) => {
    let shift = null;
    if (selectedShift) {
      shift = shifts.find(s => String(s.id) === String(selectedShift));
    } else if (row?.shift_id) {
      shift = shifts.find(s => String(s.id) === String(row.shift_id));
    } else if (shifts.length > 0) {
      shift = shifts[0];
    }
    if (!shift) return null;

    const startTime = shift.start_time ? String(shift.start_time).substring(0, 5) : null;
    const lateTime  = shift.late_notification_time ? String(shift.late_notification_time).substring(0, 5) : null;
    return { startTime, lateTime, shift };
  };

  const isRowLate = (row) => {
    if (row.status !== 'P' || !row.time_in) return false;
    const thresholds = getShiftThresholds(row);
    if (!thresholds) return false;

    const { startTime, lateTime } = thresholds;
    const t = String(row.time_in).trim();

    // Check if time_in is >= late_notification_time OR > start_time
    if (lateTime && t >= lateTime) return true;
    if (startTime && t > startTime) return true;
    return false;
  };

  // -- Save attendance -----------------------------------------------------
  const handleSave = async () => {
    if (!isFetched || tableRows.length === 0) return;
    setSaving(true);
    try {
      const validRecords = tableRows
        .filter(r => r.status && ['P', 'A', 'L'].includes(r.status))
        .map(r => ({
          teacher_id: r.teacher_id,
          department: r.department,
          shift_id: selectedShift || null,
          status: r.status,
          time_in: r.time_in,
          remarks: r.remarks,
        }));

      if (validRecords.length === 0) {
        showAlert('No Attendance Marked', 'Please select attendance status (P, A, or L) for at least one employee.', 'danger');
        setSaving(false);
        return;
      }

      const payload = {
        date,
        sendNotifications,
        records: validRecords,
      };
      await apiClient.post('/api/attendance/employee', payload);
      window.dispatchEvent(new Event('erp_data_changed'));
      showAlert('Attendance Saved', 'Employee attendance has been saved successfully!', 'success');
    } catch (err) {
      console.error('Save failed', err);
      showAlert('Save Failed', err.message || 'Network error. Please try again.', 'danger');
    } finally {
      setSaving(false);
    }
  };

  // -- Export attendance to Excel -------------------------------------------
  const handleExport = () => {
    if (!isFetched || tableRows.length === 0) return;

    const nameParts = ['Employee_Attendance', selectedDepartment || 'All', date].filter(Boolean);
    const fileName = `${nameParts.join('_')}.xlsx`;

    const wsData = [
      ['Emp Reg', 'Employee Name', 'Attendance', 'Time', 'Remarks'],
      ...tableRows.map(r => [
        r.emp_reg || '',
        r.name,
        STATUS_LABEL[r.status] || r.status,
        r.time_in || '',
        r.remarks || '',
      ]),
    ];

    const ws = XLSX.utils.aoa_to_sheet(wsData);
    ws['!cols'] = [
      { wch: 14 },
      { wch: 28 },
      { wch: 12 },
      { wch: 10 },
      { wch: 35 },
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Attendance');
    XLSX.writeFile(wb, fileName);
  };

  // -- Import attendance from Excel -----------------------------------------
  const handleImport = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!isFetched || tableRows.length === 0) {
      showAlert('Load Employees First', 'Please wait for employees to load before importing.', 'danger');
      e.target.value = '';
      return;
    }

    const LABEL_MAP = { present: 'P', p: 'P', absent: 'A', a: 'A', leave: 'L', l: 'L' };

    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const wb = XLSX.read(ev.target.result, { type: 'array' });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json(ws, { defval: '' });

        const normalise = (obj) => {
          const out = {};
          Object.entries(obj).forEach(([k, v]) => { out[k.toLowerCase().trim()] = v; });
          return out;
        };

        let matched = 0;
        const updatedRows = tableRows.map(row => {
          const excelRow = rows
            .map(normalise)
            .find(r =>
              String(r['emp reg'] ?? r['emp_reg'] ?? r['empreg'] ?? '').trim() ===
              String(row.emp_reg).trim()
            );
          if (!excelRow) return row;

          const rawStatus = String(excelRow['attendance'] ?? excelRow['status'] ?? '').toLowerCase().trim();
          const status = LABEL_MAP[rawStatus] || row.status;
          const time_in = String(excelRow['time'] ?? row.time_in ?? '');
          const remarks = String(excelRow['remarks'] ?? row.remarks ?? '');
          matched++;
          return { ...row, status, time_in, remarks };
        });

        setTableRows(updatedRows);
        showAlert('Import Successful', `Imported ${matched} record${matched !== 1 ? 's' : ''} from "${file.name}".`, 'success');
      } catch (err) {
        console.error('Import error:', err);
        showAlert('Import Failed', 'Could not read the Excel file. Please use a valid .xlsx file.', 'danger');
      } finally {
        e.target.value = '';
      }
    };
    reader.readAsArrayBuffer(file);
  };

  // -- Filtered rows for search ----------------------------------------------
  const filteredRows = useMemo(() =>
    tableRows.filter(r =>
      r.name.toLowerCase().includes(search.toLowerCase()) ||
      String(r.emp_reg).toLowerCase().includes(search.toLowerCase())
    ),
    [tableRows, search]);

  return (
    <div className="sub-tab-content" style={{ padding: '0 20px 20px 20px' }}>

      {/* Row 1 - Labels */}
      <div ref={labelRowRef} className="ea-label-row-sticky" style={{ paddingTop: '16px', paddingBottom: '4px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '200px 200px 200px', gap: '20px' }}>
          <label style={{ fontSize: '12px', fontWeight: '500', color: '#475569' }}>Date</label>
          <label style={{ fontSize: '12px', fontWeight: '500', color: '#475569' }}>Department</label>
          <label style={{ fontSize: '12px', fontWeight: '500', color: '#475569' }}>Shift</label>
        </div>
      </div>

      {/* Row 2 - Fields + Search + Actions */}
      <div
        ref={controlsRowRef}
        className="ea-controls-row-sticky"
        style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', paddingBottom: '16px', flexWrap: 'wrap' }}
      >
        <div style={{ display: 'flex', gap: '20px', alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ width: 200 }}>
            <NepaliDatePicker value={date} onChange={val => setDate(val)} />
          </div>

          <div style={{ width: 200 }}>
            <SearchableSelect
              options={departmentOptions}
              value={selectedDepartment}
              onChange={val => setSelectedDepartment(val)}
              placeholder="All"
            />
          </div>

          <div style={{ width: 200 }}>
            <SearchableSelect
              options={shiftOptions}
              value={selectedShift}
              onChange={val => setSelectedShift(val)}
              placeholder="All"
            />
          </div>
        </div>

        <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
          <div className="tbl-search">
            <input
              type="text"
              placeholder="Search"
              value={search}
              onChange={e => setSearch(e.target.value)}
              disabled={!isFetched}
            />
            <div className="tbl-search-icon">
              <Search size={16} />
            </div>
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '13px', color: '#334155', fontWeight: 500, userSelect: 'none', marginLeft: '8px' }}>
            <input
              type="checkbox"
              checked={sendNotifications}
              onChange={e => setSendNotifications(e.target.checked)}
              style={{ display: 'none' }}
            />
            <span style={{
              width: '36px',
              height: '20px',
              backgroundColor: sendNotifications ? '#2563eb' : '#cbd5e1',
              borderRadius: '10px',
              position: 'relative',
              transition: 'background-color 0.2s',
              display: 'inline-block'
            }}>
              <span style={{
                width: '16px',
                height: '16px',
                backgroundColor: '#ffffff',
                borderRadius: '50%',
                position: 'absolute',
                top: '2px',
                left: sendNotifications ? '18px' : '2px',
                transition: 'left 0.2s'
              }} />
            </span>
            Send Notifications for Absent/Late
          </label>

          <button type="button" className="btn-reset" onClick={handleReset}>Reset</button>

          <input
            ref={importRef}
            type="file"
            accept=".xlsx,.xls"
            style={{ display: 'none' }}
            onChange={handleImport}
          />
          <button
            type="button"
            className="btn-reset"
            onClick={() => importRef.current?.click()}
            title="Import from Excel"
            style={{ display: 'flex', alignItems: 'center', gap: '5px' }}
          >
            <FileUp size={14} />
            Import
          </button>

          {isFetched && tableRows.length > 0 && (
            <button
              type="button"
              className="btn-reset"
              onClick={handleExport}
              title="Export to Excel"
              style={{ display: 'flex', alignItems: 'center', gap: '5px' }}
            >
              <FileDown size={14} />
              Export
            </button>
          )}

          <button type="button" className="btn-save" onClick={handleSave} disabled={saving || !isFetched || tableRows.length === 0}>
            {saving ? 'Saving...' : 'Save'}
          </button>
        </div>
      </div>

      {/* Row 3 - Attendance Table */}
      <div className="data-table-wrap">
        <div className="data-table-container ea-sticky-scroll">
          <table className="data-table">
            <thead className="ea-sticky-thead">
              <tr>
                <th style={{ width: 120 }}>EMP REG</th>
                <th>EMPLOYEE NAME</th>
                <th style={{ textAlign: 'center', width: 220 }}>ATTENDANCE</th>
                <th style={{ width: 120 }}>TIME</th>
                <th style={{ width: 240 }}>REMARKS</th>
              </tr>
            </thead>
            <tbody>
              {!isFetched ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', padding: '40px', color: '#94a3b8', fontSize: '13.5px' }}>
                    Loading employees...
                  </td>
                </tr>
              ) : filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', padding: '36px', color: '#94a3b8', fontSize: '13.5px' }}>
                    No employees found for the selected filters.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => {
                  const origIdx = tableRows.findIndex(r => r.teacher_id === row.teacher_id);
                  return (
                    <tr key={row.teacher_id}>
                      <td style={{ fontWeight: '600', color: '#475569' }}>
                        {row.emp_reg}
                      </td>

                      <td style={{ fontWeight: '500', color: '#1e293b' }}>
                        {row.name}
                      </td>

                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
                          {['P', 'A', 'L'].map(status => {
                            const isActive = row.status === status;
                            const badge = BADGE[status];
                            const label = status === 'P' ? 'Present' : status === 'A' ? 'Absent' : 'Leave';
                            return (
                              <label
                                key={status}
                                title={label}
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '5px',
                                  padding: '4px 10px',
                                  borderRadius: '4px',
                                  border: `1px solid ${isActive ? badge.border : '#d1d5db'}`,
                                  background: isActive ? badge.bg : '#f8fafc',
                                  color: isActive ? badge.color : '#64748b',
                                  fontWeight: isActive ? '700' : '500',
                                  fontSize: '12.5px',
                                  cursor: 'pointer',
                                  transition: 'all 0.12s ease',
                                  userSelect: 'none',
                                  letterSpacing: '0.2px',
                                }}
                              >
                                <input
                                  type="checkbox"
                                  checked={isActive}
                                  onChange={() => handleStatus(origIdx, status)}
                                  style={{ width: '13px', height: '13px', accentColor: badge.color, cursor: 'pointer' }}
                                />
                                {status}
                              </label>
                            );
                          })}
                        </div>
                      </td>

                      <td>
                        <input
                          type="time"
                          value={row.time_in}
                          onChange={e => handleTime(origIdx, e.target.value)}
                          className={isRowLate(row) ? 'time-late' : ''}
                          title={isRowLate(row) ? '⚠️ Late check-in' : ''}
                          style={{
                            width: '100%',
                            height: '30px',
                            padding: '0 8px',
                            border: '1px solid #d1d5db',
                            borderRadius: '3px',
                            fontSize: '12.5px',
                            color: '#334155',
                            outline: 'none',
                            background: '#fff',
                            boxSizing: 'border-box',
                          }}
                          onFocus={e => { if (!isRowLate(row)) e.target.style.borderColor = 'var(--primary)'; }}
                          onBlur={e  => { if (!isRowLate(row)) e.target.style.borderColor = '#d1d5db'; }}
                        />
                      </td>

                      <td>
                        <input
                          type="text"
                          value={row.remarks}
                          onChange={e => handleRemarks(origIdx, e.target.value)}
                          placeholder="Optional remarks..."
                          style={{
                            width: '100%',
                            height: '30px',
                            padding: '0 8px',
                            border: '1px solid #d1d5db',
                            borderRadius: '3px',
                            fontSize: '12.5px',
                            color: '#334155',
                            outline: 'none',
                            background: '#fff',
                            boxSizing: 'border-box',
                          }}
                          onFocus={e => e.target.style.borderColor = 'var(--primary)'}
                          onBlur={e => e.target.style.borderColor = '#d1d5db'}
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {isFetched && tableRows.length > 0 && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '12px', padding: '8px 4px', fontSize: '12.5px', color: '#64748b' }}>
          <span>
            Showing {filteredRows.length} of {tableRows.length} employee{tableRows.length !== 1 ? 's' : ''}
          </span>
          <div style={{ display: 'flex', gap: '16px', fontWeight: '600' }}>
            <span style={{ color: BADGE.P.color }}>P: {tableRows.filter(r => r.status === 'P').length}</span>
            <span style={{ color: BADGE.A.color }}>A: {tableRows.filter(r => r.status === 'A').length}</span>
            <span style={{ color: BADGE.L.color }}>L: {tableRows.filter(r => r.status === 'L').length}</span>
          </div>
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

export default ManualAttendance;