import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { Search, RotateCcw, Check, FileDown, FileUp } from 'lucide-react';
import * as XLSX from '@e965/xlsx';
import NepaliDate from 'nepali-date-converter';
import NepaliDatePicker from '@/components/NepaliDatePicker';
import SearchableSelect from '@/components/SearchableSelect';
import { useSchedule } from '@/context/ScheduleContext';
import AlertModal from '@/components/AlertModal';
import apiClient from '@/utils/apiClient';
const ManualAttendance = () => {
  const { classes, assignedSections, students, activeYear } = useSchedule();

  // ── Get today's BS date ───────────────────────────────────────────
  const getTodayBs = () => {
    const t = new NepaliDate();
    return `${t.getYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
  };

  // ── Filter bar state ─────────────────────────────────────────────
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedSection, setSelectedSection] = useState('');
  const [date, setDate] = useState(() => getTodayBs());

  // ── Table state ───────────────────────────────────────────────────
  const [search, setSearch] = useState('');
  const [tableRows, setTableRows] = useState([]);
  const [isFetched, setIsFetched] = useState(false);
  const [saving, setSaving] = useState(false);
  const importRef = React.useRef(null);
  const [alertModal, setAlertModal] = useState({ show: false, title: '', message: '', type: 'success' });

  const showAlert = (title, message, type = 'success') =>
    setAlertModal({ show: true, title, message, type });

  // ── Derived options ───────────────────────────────────────────────
  const classOptions = useMemo(() =>
    classes.map(c => ({ value: String(c.id), label: c.name })),
    [classes]);

  const sectionOptions = useMemo(() => {
    if (!selectedClass) return [];
    return assignedSections
      .filter(as => String(as.class_id) === String(selectedClass))
      .map(as => ({ value: String(as.section_id), label: as.sectionName || as.section_name }));
  }, [assignedSections, selectedClass]);

  // True when the selected class has at least one assigned section
  const classHasSection = useMemo(() =>
    selectedClass
      ? assignedSections.some(as => String(as.class_id) === String(selectedClass))
      : true,
    [assignedSections, selectedClass]);

  // ── Reset ─────────────────────────────────────────────────────────
  const handleReset = () => {
    setSelectedClass('');
    setSelectedSection('');
    setDate(getTodayBs());   // restore today
    setSearch('');
    setTableRows([]);
    setIsFetched(false);
  };

  // ── Load students (auto-triggered by filter changes) ──────────────
  const loadStudents = useCallback(async () => {
    // Need class + date always; section only if the class has sections
    const needsSection = classHasSection;
    if (!selectedClass || !date || (needsSection && !selectedSection)) {
      setTableRows([]);
      setIsFetched(false);
      return;
    }

    try {
      const existing = await apiClient.get('/api/attendance/student', {
        params: {
          class_id: selectedClass,
          ...(needsSection && selectedSection ? { section_id: selectedSection } : {}),
          date,
          academic_year: activeYear,
        },
      });

      // Filter students by class (and section if applicable)
      const sectionStudents = students.filter(s => {
        const classMatch = String(s.class_id) === String(selectedClass);
        if (!needsSection) return classMatch;
        return classMatch && String(s.section_id) === String(selectedSection);
      });

      let existingMap = {};
      (existing || []).forEach(r => {
        existingMap[r.student_id] = { status: r.status, remarks: r.remarks || '' };
      });

      // Map and sort by roll_no numerically
      const rows = sectionStudents
        .map((s, idx) => ({
          student_id: s.id,
          regd_no: s.registration_no || '',
          roll_no: s.roll_no != null ? Number(s.roll_no) : (idx + 1),
          name: `${s.first_name || ''} ${s.last_name || ''}`.trim(),
          status: existingMap[s.id]?.status || 'P',
          remarks: existingMap[s.id]?.remarks || '',
        }))
        .sort((a, b) => a.roll_no - b.roll_no);

      setTableRows(rows);
      setIsFetched(true);
    } catch (err) {
      console.error('Failed to load students', err);
      const sectionStudents = students.filter(s => {
        const classMatch = String(s.class_id) === String(selectedClass);
        if (!classHasSection) return classMatch;
        return classMatch && String(s.section_id) === String(selectedSection);
      });
      const rows = sectionStudents
        .map((s, idx) => ({
          student_id: s.id,
          regd_no: s.registration_no || '',
          roll_no: s.roll_no != null ? Number(s.roll_no) : (idx + 1),
          name: `${s.first_name || ''} ${s.last_name || ''}`.trim(),
          status: 'P',
          remarks: '',
        }))
        .sort((a, b) => a.roll_no - b.roll_no);
      setTableRows(rows);
      setIsFetched(true);
    }
  }, [selectedClass, selectedSection, classHasSection, date, students, activeYear]);

  // ── Auto-load whenever all three filters are selected ─────────────
  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  // ── Toggle attendance status ──────────────────────────────────────
  const handleStatus = (idx, status) => {
    setTableRows(prev =>
      prev.map((r, i) => i === idx ? { ...r, status } : r)
    );
  };

  const handleRemarks = (idx, val) => {
    setTableRows(prev =>
      prev.map((r, i) => i === idx ? { ...r, remarks: val } : r)
    );
  };

  // ── Save attendance ───────────────────────────────────────────────
  const handleSave = async () => {
    if (!isFetched || tableRows.length === 0) return;
    setSaving(true);
    try {
      const payload = {
        class_id: selectedClass,
        section_id: selectedSection,
        date,
        academic_year: activeYear,
        records: tableRows.map(r => ({
          student_id: r.student_id,
          status: r.status,
          remarks: r.remarks,
        })),
      };
      await apiClient.post('/api/attendance/student', payload);
      window.dispatchEvent(new Event('erp_data_changed'));
      showAlert('Attendance Saved', 'Attendance has been saved successfully!', 'success');
    } catch (err) {
      console.error('Save failed', err);
      showAlert('Save Failed', err.message || 'Network error. Please try again.', 'danger');
    } finally {
      setSaving(false);
    }
  };

  // ── Export attendance to Excel ────────────────────────────────────
  const handleExport = () => {
    if (!isFetched || tableRows.length === 0) return;

    const STATUS_LABEL = { P: 'Present', A: 'Absent', L: 'Leave' };

    // Find class & section labels for the filename
    const classLabel  = classes.find(c => String(c.id) === String(selectedClass))?.name || selectedClass;
    const sectionLabel = sectionOptions.find(s => s.value === String(selectedSection))?.label || '';
    const nameParts = ['Attendance', classLabel, sectionLabel, date].filter(Boolean);
    const fileName = `${nameParts.join('_')}.xlsx`;

    const wsData = [
      ['Regd No', 'Roll No.', "Student's Name", 'Attendance', 'Remarks'],
      ...tableRows.map(r => [
        r.regd_no || '',
        r.roll_no,
        r.name,
        STATUS_LABEL[r.status] || r.status,
        r.remarks || '',
      ]),
    ];

    const ws = XLSX.utils.aoa_to_sheet(wsData);

    // Column widths
    ws['!cols'] = [
      { wch: 14 },  // Regd No
      { wch: 10 },  // Roll No.
      { wch: 30 },  // Student Name
      { wch: 12 },  // Attendance
      { wch: 35 },  // Remarks
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Attendance');
    XLSX.writeFile(wb, fileName);
  };

  // ── Import attendance from Excel ──────────────────────────────────
  const handleImport = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!isFetched || tableRows.length === 0) {
      showAlert('Load Students First', 'Please select Class, Section, and Date to load students before importing.', 'danger');
      e.target.value = '';
      return;
    }

    const LABEL_MAP = {
      present: 'P', p: 'P',
      absent:  'A', a: 'A',
      leave:   'L', l: 'L',
    };

    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const wb   = XLSX.read(ev.target.result, { type: 'array' });
        const ws   = wb.Sheets[wb.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json(ws, { defval: '' });

        // Normalise header names (lower-case, trim)
        const normalise = (obj) => {
          const out = {};
          Object.entries(obj).forEach(([k, v]) => { out[k.toLowerCase().trim()] = v; });
          return out;
        };

        let matched = 0;
        const updatedRows = tableRows.map(row => {
          // Match by Regd No (registration_no)
          const excelRow = rows
            .map(normalise)
            .find(r =>
              String(r['regd no'] ?? r['regd_no'] ?? r['regdno'] ?? r['registration no'] ?? r['registration_no'] ?? '').trim() ===
              String(row.regd_no).trim()
            );
          if (!excelRow) return row;

          const rawStatus = String(excelRow['attendance'] ?? excelRow['status'] ?? '').toLowerCase().trim();
          const status = LABEL_MAP[rawStatus] || row.status;
          const remarks = String(excelRow['remarks'] ?? row.remarks ?? '');
          matched++;
          return { ...row, status, remarks };
        });

        setTableRows(updatedRows);
        showAlert(
          'Import Successful',
          `Imported ${matched} record${matched !== 1 ? 's' : ''} from "${file.name}".`,
          'success'
        );
      } catch (err) {
        console.error('Import error:', err);
        showAlert('Import Failed', 'Could not read the Excel file. Please use a valid .xlsx file.', 'danger');
      } finally {
        e.target.value = '';
      }
    };
    reader.readAsArrayBuffer(file);
  };

  // ── Filtered rows for search ──────────────────────────────────────
  const filteredRows = useMemo(() =>
    tableRows.filter(r =>
      r.name.toLowerCase().includes(search.toLowerCase()) ||
      String(r.roll_no).includes(search)
    ),
    [tableRows, search]);

  // ── Attendance badge colours ──────────────────────────────────────
  const BADGE = {
    P: { bg: '#dcfce7', color: '#16a34a', border: '#86efac' },
    A: { bg: '#fee2e2', color: '#dc2626', border: '#fca5a5' },
    L: { bg: '#fef9c3', color: '#ca8a04', border: '#fde047' },
  };

  return (
    <div className="sub-tab-content" style={{ padding: '16px 20px 20px 20px', paddingTop: '10px' }}>

      {/* ── Filter Form ─────────────────────────────────────────── */}
      <div style={{ marginBottom: '0' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '200px 200px 200px', gap: '20px' }}>

          {/* Class */}
          <div className="form-group" style={{ margin: 0 }}>
            <label style={{ fontSize: '12px', fontWeight: '500', color: '#475569', marginBottom: '4px', display: 'block' }}>
              Class <span className="req">*</span>
            </label>
            <SearchableSelect
              options={classOptions}
              value={selectedClass}
              onChange={val => { setSelectedClass(val); setSelectedSection(''); setTableRows([]); setIsFetched(false); }}
              placeholder="Select Class"
            />
          </div>

          {/* Section */}
          <div className="form-group" style={{ margin: 0 }}>
            <label style={{ fontSize: '12px', fontWeight: '500', color: '#475569', marginBottom: '4px', display: 'block' }}>
              Section <span className="req">*</span>
            </label>
            <SearchableSelect
              options={sectionOptions}
              value={selectedSection}
              onChange={val => { setSelectedSection(val); setTableRows([]); setIsFetched(false); }}
              placeholder="Select Section"
            />
          </div>

          {/* Date */}
          <div className="form-group" style={{ margin: 0 }}>
            <label style={{ fontSize: '12px', fontWeight: '500', color: '#475569', marginBottom: '4px', display: 'block' }}>
              Date <span className="req">*</span>
            </label>
            <NepaliDatePicker
              value={date}
              onChange={val => { setDate(val); setTableRows([]); setIsFetched(false); }}
            />
          </div>

        </div>
      </div>


      {/* ── Row 3 – Search + Action Buttons ─────────────────────── */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginBottom: '16px', marginTop: '16px' }}>

        {/* Search */}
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

        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          {(selectedClass || isFetched) && (
            <button type="button" className="btn-reset" onClick={handleReset}>Reset</button>
          )}

          {/* Import – always visible once students are loaded */}
          {isFetched && tableRows.length > 0 && (
            <>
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
            </>
          )}

          {/* Export */}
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

          {/* Save */}
          {isFetched && tableRows.length > 0 && (
            <button type="button" className="btn-save" onClick={handleSave} disabled={saving}>
              {saving ? 'Saving…' : 'Save'}
            </button>
          )}
        </div>
      </div>

      {/* ── Attendance Table ─────────────────────────────────────── */}
      <div className="data-table-wrap">
        <div className="data-table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th style={{ width: 80, textAlign: 'center' }}>ROLL NO.</th>
                <th>STUDENT'S NAME</th>
                <th style={{ textAlign: 'center', width: 220 }}>ATTENDANCE</th>
                <th style={{ width: 240 }}>REMARKS</th>
              </tr>
            </thead>
            <tbody>
              {!isFetched ? (
                <tr>
                  <td colSpan={4} style={{ textAlign: 'center', padding: '40px', color: '#94a3b8', fontSize: '13.5px' }}>
                    Select Class, Section and Date to load students.
                  </td>
                </tr>
              ) : filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={4} style={{ textAlign: 'center', padding: '36px', color: '#94a3b8', fontSize: '13.5px' }}>
                    No students found for the selected filters.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row, idx) => {
                  // Find original index in tableRows for updates
                  const origIdx = tableRows.findIndex(r => r.student_id === row.student_id);
                  return (
                    <tr key={row.student_id}>
                      {/* Roll No */}
                      <td style={{ textAlign: 'center', fontWeight: '600', color: '#475569' }}>
                        {row.roll_no}
                      </td>

                      {/* Name */}
                      <td style={{ fontWeight: '500', color: '#1e293b' }}>
                        {row.name}
                      </td>

                      {/* Attendance – P / A / L checkboxes */}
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

                      {/* Remarks */}
                      <td>
                        <input
                          type="text"
                          value={row.remarks}
                          onChange={e => handleRemarks(origIdx, e.target.value)}
                          placeholder="Optional remarks…"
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

      {/* Footer summary */}
      {isFetched && tableRows.length > 0 && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '12px', padding: '8px 4px', fontSize: '12.5px', color: '#64748b' }}>
          <span>
            Showing {filteredRows.length} of {tableRows.length} student{tableRows.length !== 1 ? 's' : ''}
          </span>
          <div style={{ display: 'flex', gap: '16px', fontWeight: '600' }}>
            <span style={{ color: BADGE.P.color }}>
              P: {tableRows.filter(r => r.status === 'P').length}
            </span>
            <span style={{ color: BADGE.A.color }}>
              A: {tableRows.filter(r => r.status === 'A').length}
            </span>
            <span style={{ color: BADGE.L.color }}>
              L: {tableRows.filter(r => r.status === 'L').length}
            </span>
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
