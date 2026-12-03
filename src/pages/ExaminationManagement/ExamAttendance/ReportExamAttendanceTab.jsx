// src/pages/ExaminationManagement/ExamAttendance/ReportExamAttendanceTab.jsx
import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { Search, FileSpreadsheet, FileWarning, ClipboardList, Printer, Download } from 'lucide-react';
import SearchableSelect from '@/components/SearchableSelect';
import AlertModal from '@/components/AlertModal';
import apiClient from '@/utils/apiClient';
import NepaliDate from 'nepali-date-converter';
import './ExamAttendance.css';

const ReportExamAttendanceTab = () => {
  const [reportMode, setReportMode] = useState('summary'); // 'summary' | 'ledger' | 'absentees'

  // Options states
  const [examOptions, setExamOptions] = useState([]);
  const [classOptions, setClassOptions] = useState([]);
  const [sectionOptions, setSectionOptions] = useState([]);
  const [shiftOptions, setShiftOptions] = useState([]);
  const [roomOptions, setRoomOptions] = useState([]);
  const [examDates, setExamDates] = useState([]);

  // Selected values
  const [selectedExam, setSelectedExam] = useState('');
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedSection, setSelectedSection] = useState('');
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedShift, setSelectedShift] = useState('');
  const [selectedRoom, setSelectedRoom] = useState('');

  const [reportRows, setReportRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [schoolInfo, setSchoolInfo] = useState({});
  const [modal, setModal] = useState({
    show: false,
    title: '',
    message: '',
    type: 'success',
    showCancel: false,
  });

  // Conversion helpers: AD <-> BS
  // Use the Date-object constructor (same as ExamAttendanceTab) — avoids off-by-one month issues
  const adToBs = (adStr) => {
    if (!adStr) return '';
    try {
      const date = new Date(adStr);
      if (isNaN(date.getTime())) return '';
      const nd = new NepaliDate(date);
      return nd.format('YYYY-MM-DD');
    } catch (e) { return ''; }
  };

  const bsToAd = (bsStr) => {
    if (!bsStr) return '';
    try {
      const nd = new NepaliDate(bsStr);
      const ad = nd.getAD();
      return `${ad.year}-${String(ad.month + 1).padStart(2, '0')}-${String(ad.date).padStart(2, '0')}`;
    } catch (e) { return ''; }
  };

  // Generate date range excluding holidays
  const generateDateRange = (startAd, endAd, holidayAds) => {
    const dates = [];
    const start = new Date(startAd);
    const end = new Date(endAd);
    const holidaySet = new Set((holidayAds || []).map(h => h ? h.slice(0, 10) : null).filter(Boolean));
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      const adStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      if (!holidaySet.has(adStr)) {
        dates.push(adStr);
      }
    }
    return dates;
  };

  // Fetch initial options (static lists: exams, classes, sections, shifts, and school_info)
  useEffect(() => {
    (async () => {
      try {
        const [examData, classData, secData, shiftData, schoolData] = await Promise.all([
          apiClient.get('/api/exam-types').catch(() => []),
          apiClient.get('/api/classes').catch(() => []),
          apiClient.get('/api/sections/assignments').catch(() => []),
          apiClient.get('/api/exam-shifts').catch(() => []),
          apiClient.get('/api/config/school_info').catch(() => ({}))
        ]);

        if (Array.isArray(examData)) {
          setExamOptions(examData.map(e => ({ value: e.id.toString(), label: e.display_name || e.name || e.exam_name })));
        }
        if (Array.isArray(classData)) {
          setClassOptions(classData.map(c => ({ value: c.id.toString(), label: c.name || c.class_name })));
        }
        if (Array.isArray(secData)) {
          setSectionOptions(secData);
        }
        if (Array.isArray(shiftData)) {
          setShiftOptions(shiftData.map(s => ({ value: s.id.toString(), label: s.name })));
        }
        setSchoolInfo(schoolData || {});
      } catch (err) {
        console.error('Failed to load initial report options', err);
      }
    })();
  }, []);

  // Class sections selector filter
  const filteredSections = useMemo(() => {
    if (!selectedClass) return [];
    return sectionOptions
      .filter(s => String(s.class_id) === String(selectedClass))
      .map(s => ({ value: s.section_id.toString(), label: s.section_name || s.name }));
  }, [selectedClass, sectionOptions]);

  // Load exam rooms when exam is selected (rooms are exam-specific)
  useEffect(() => {
    if (!selectedExam) {
      setRoomOptions([]);
      setSelectedRoom('');
      return;
    }
    (async () => {
      try {
        const data = await apiClient.get(`/api/exam-attendance/report/exam-rooms?exam_id=${selectedExam}`);
        setRoomOptions((data || []).map(r => ({ value: r.id.toString(), label: `Room ${r.room_no}` })));
      } catch (err) {
        console.error('Failed to load exam rooms:', err);
      }
    })();
  }, [selectedExam]);

  // Load Exam Dates config when Exam type selected
  useEffect(() => {
    if (!selectedExam) {
      setExamDates([]);
      setSelectedDate('');
      return;
    }
    (async () => {
      try {
        const config = await apiClient.get(`/api/exam-period-config?exam_id=${selectedExam}`);
        if (config && config.start_date && config.end_date) {
          const allDates = generateDateRange(config.start_date, config.end_date, config.holidays || []);
          setExamDates(
            allDates.map(adDate => {
              const bsDate = adToBs(adDate);
              return { value: bsDate, label: bsDate };
            }).filter(d => d.value)
          );
        } else {
          setExamDates([]);
        }
        setSelectedDate('');
      } catch (err) {
        console.error('Failed to load exam dates for reports', err);
        setExamDates([]);
      }
    })();
  }, [selectedExam]);

  // Load report data
  const loadReport = async () => {
    if (!selectedExam) {
      setModal({
        show: true,
        title: 'Selection Required',
        message: 'Please select an Exam Type.',
        type: 'warning',
        showCancel: false
      });
      return;
    }

    setLoading(true);
    try {
      let url = '';

      if (reportMode === 'summary') {
        url = `/api/exam-attendance/report/class-summary?exam_id=${selectedExam}`;
        if (selectedClass) url += `&class_id=${selectedClass}`;
        if (selectedSection) url += `&section_id=${selectedSection}`;
      } else if (reportMode === 'ledger') {
        if (!selectedDate) {
          setModal({
            show: true,
            title: 'Selection Required',
            message: 'Please select an Exam Date.',
            type: 'warning',
            showCancel: false
          });
          setLoading(false);
          return;
        }
        const adDate = bsToAd(selectedDate);
        url = `/api/exam-attendance/report/daily-ledger?exam_id=${selectedExam}&exam_date=${adDate}`;
        if (selectedShift) url += `&shift_id=${selectedShift}`;
        if (selectedRoom) url += `&room_id=${selectedRoom}`;
      } else if (reportMode === 'absentees') {
        url = `/api/exam-attendance/report/absentees?exam_id=${selectedExam}`;
        if (selectedDate) {
          url += `&exam_date=${bsToAd(selectedDate)}`;
        }
        if (selectedClass) url += `&class_id=${selectedClass}`;
      }

      const data = await apiClient.get(url);
      setReportRows(data || []);
    } catch (err) {
      console.error('Load report error:', err);
      setModal({
        show: true,
        title: 'Error',
        message: err.message || 'Failed to load report data.',
        type: 'error',
        showCancel: false
      });
    } finally {
      setLoading(false);
    }
  };

  // Print handler
  const handlePrint = useCallback(() => {
    window.print();
  }, []);

  const modeTitles = {
    summary: 'Class-Section Attendance Summary',
    ledger: 'Daily Attendance Ledger',
    absentees: 'Absentees Report',
  };

  // Find labels for active selections to show in the printed header
  const selectedExamLabel = examOptions.find(o => o.value === selectedExam)?.label || '';
  const selectedClassLabel = classOptions.find(o => o.value === selectedClass)?.label || '';
  const selectedSectionLabel = filteredSections.find(o => o.value === selectedSection)?.label || '';
  const selectedShiftLabel = shiftOptions.find(o => o.value === selectedShift)?.label || '';
  const selectedRoomLabel = roomOptions.find(o => o.value === selectedRoom)?.label || '';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0', height: '100%' }}>
      
      {/* ── Print Only Header (Visible only when printing) ── */}
      <div className="ea-print-header" style={{ display: 'none' }}>
        <div style={{ textAlign: 'center', marginBottom: '20px', borderBottom: '2px solid #334155', paddingBottom: '12px' }}>
          <h1 style={{ margin: '0 0 4px 0', fontSize: '24px', fontWeight: 800, color: '#0f172a', textTransform: 'uppercase' }}>
            {schoolInfo.displayName || schoolInfo.name || 'EXAMINATION DIVISION'}
          </h1>
          {schoolInfo.slogan && (
            <p style={{ margin: '0 0 6px 0', fontSize: '12px', fontStyle: 'italic', color: '#64748b' }}>
              "{schoolInfo.slogan}"
            </p>
          )}
          <p style={{ margin: '0', fontSize: '13px', color: '#475569', fontWeight: 500 }}>
            {schoolInfo.address || ''} {schoolInfo.phone ? `| Tel: ${schoolInfo.phone}` : ''} {schoolInfo.email ? `| Email: ${schoolInfo.email}` : ''}
          </p>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '20px' }}>
          <div>
            <h2 style={{ margin: '0 0 6px 0', fontSize: '18px', fontWeight: 700, color: '#1e293b' }}>
              {modeTitles[reportMode]}
            </h2>
            <div style={{ display: 'flex', gap: '16px', fontSize: '12px', color: '#475569', flexWrap: 'wrap' }}>
              <span><strong>Exam:</strong> {selectedExamLabel}</span>
              {reportMode === 'summary' && selectedClassLabel && (
                <span><strong>Class-Section:</strong> {selectedClassLabel}{selectedSectionLabel ? `-${selectedSectionLabel}` : ''}</span>
              )}
              {reportMode === 'ledger' && (
                <>
                  <span><strong>Date:</strong> {selectedDate}</span>
                  {selectedShiftLabel && <span><strong>Shift:</strong> {selectedShiftLabel}</span>}
                  {selectedRoomLabel && <span><strong>Room:</strong> {selectedRoomLabel}</span>}
                </>
              )}
              {reportMode === 'absentees' && (
                <>
                  {selectedDate && <span><strong>Date:</strong> {selectedDate}</span>}
                  {selectedClassLabel && <span><strong>Class:</strong> {selectedClassLabel}</span>}
                </>
              )}
            </div>
          </div>
          <div style={{ fontSize: '11px', color: '#64748b', textAlign: 'right' }}>
            <strong>Generated Date:</strong> {new NepaliDate().format('YYYY-MM-DD')} (BS)
          </div>
        </div>
      </div>

      {/* ── Mode Selection Buttons ── */}
      <div className="report-mode-toggle no-print" style={{ display: 'flex', gap: '10px', marginBottom: '20px', flexWrap: 'wrap', alignItems: 'center' }}>
        <button
          type="button"
          className={`ea-btn ${reportMode === 'summary' ? 'ea-btn-primary' : 'ea-btn-outline'}`}
          onClick={() => { setReportMode('summary'); setReportRows([]); }}
        >
          <FileSpreadsheet size={15} />
          Class-Section Summary
        </button>
        <button
          type="button"
          className={`ea-btn ${reportMode === 'ledger' ? 'ea-btn-primary' : 'ea-btn-outline'}`}
          onClick={() => { setReportMode('ledger'); setReportRows([]); }}
        >
          <ClipboardList size={15} />
          Daily Ledger
        </button>
        <button
          type="button"
          className={`ea-btn ${reportMode === 'absentees' ? 'ea-btn-primary' : 'ea-btn-outline'}`}
          onClick={() => { setReportMode('absentees'); setReportRows([]); }}
        >
          <FileWarning size={15} />
          Absentees Report
        </button>

        {/* Print button — only visible when report is loaded */}
        {reportRows.length > 0 && (
          <button
            type="button"
            className="ea-btn ea-btn-outline no-print"
            onClick={handlePrint}
            style={{ marginLeft: 'auto' }}
          >
            <Printer size={15} />
            Print Report
          </button>
        )}
      </div>

      {/* ── Filter Controls ── */}
      <div className="ea-controls no-print" style={{ alignItems: 'flex-end', justifyContent: 'space-between', paddingBottom: '20px', borderBottom: '1px solid #f1f5f9' }}>
        <div style={{ display: 'flex', gap: '14px', flex: 1, alignItems: 'flex-end', flexWrap: 'wrap' }}>
          
          {/* Always Show Exam Type */}
          <div className="ea-field" style={{ minWidth: 260 }}>
            <label>Exam Type</label>
            <SearchableSelect
              options={examOptions}
              value={selectedExam}
              onChange={(val) => { setSelectedExam(val); setReportRows([]); }}
              placeholder="Select Exam Type"
            />
          </div>

          {/* Mode Specific: Class / Section Summary */}
          {reportMode === 'summary' && (
            <>
              <div className="ea-field" style={{ minWidth: 180 }}>
                <label>Class</label>
                <SearchableSelect
                  options={classOptions}
                  value={selectedClass}
                  onChange={(val) => { setSelectedClass(val); setSelectedSection(''); setReportRows([]); }}
                  placeholder="All Classes"
                  disabled={!selectedExam}
                />
              </div>
              <div className="ea-field" style={{ minWidth: 180 }}>
                <label>Section</label>
                <SearchableSelect
                  options={filteredSections}
                  value={selectedSection}
                  onChange={(val) => { setSelectedSection(val); setReportRows([]); }}
                  placeholder="All Sections"
                  disabled={!selectedClass}
                />
              </div>
            </>
          )}

          {/* Mode Specific: Daily Ledger */}
          {reportMode === 'ledger' && (
            <>
              <div className="ea-field" style={{ minWidth: 180 }}>
                <label>Exam Date</label>
                <SearchableSelect
                  options={examDates}
                  value={selectedDate}
                  onChange={(val) => { setSelectedDate(val); setReportRows([]); }}
                  placeholder="Select Date"
                  disabled={!selectedExam}
                />
              </div>
              <div className="ea-field" style={{ minWidth: 160 }}>
                <label>Shift</label>
                <SearchableSelect
                  options={shiftOptions}
                  value={selectedShift}
                  onChange={(val) => { setSelectedShift(val); setReportRows([]); }}
                  placeholder="All Shifts"
                  disabled={!selectedExam}
                />
              </div>
              <div className="ea-field" style={{ minWidth: 160 }}>
                <label>Room No.</label>
                <SearchableSelect
                  options={roomOptions}
                  value={selectedRoom}
                  onChange={(val) => { setSelectedRoom(val); setReportRows([]); }}
                  placeholder="All Rooms"
                  disabled={!selectedExam}
                />
              </div>
            </>
          )}

          {/* Mode Specific: Absentees */}
          {reportMode === 'absentees' && (
            <>
              <div className="ea-field" style={{ minWidth: 180 }}>
                <label>Exam Date (Optional)</label>
                <SearchableSelect
                  options={examDates}
                  value={selectedDate}
                  onChange={(val) => { setSelectedDate(val); setReportRows([]); }}
                  placeholder="All Dates"
                  disabled={!selectedExam}
                />
              </div>
              <div className="ea-field" style={{ minWidth: 180 }}>
                <label>Class (Optional)</label>
                <SearchableSelect
                  options={classOptions}
                  value={selectedClass}
                  onChange={(val) => { setSelectedClass(val); setReportRows([]); }}
                  placeholder="All Classes"
                  disabled={!selectedExam}
                />
              </div>
            </>
          )}

        </div>

        {/* Action button */}
        <div style={{ marginBottom: '0' }}>
          <button
            type="button"
            className="btn-save"
            onClick={loadReport}
            disabled={loading || !selectedExam}
            style={{ minWidth: 120 }}
          >
            <Search size={14} />
            {loading ? 'Loading...' : 'Load Report'}
          </button>
        </div>
      </div>

      {/* ── Dynamic Table View ── */}
      <div className="data-table-wrap" style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column', marginTop: '20px' }}>
        <div className="data-table-container" style={{ height: '100%', overflowY: 'auto' }}>
          <table className="data-table">
            <thead style={{ position: 'sticky', top: 0, zIndex: 10, background: '#f8fafc' }}>
              
              {/* Table Headers depending on selected reportMode */}
              {reportMode === 'summary' && (
                <tr>
                  <th style={{ width: 80 }}>S.NO</th>
                  <th style={{ width: 130 }}>SYMBOL NO.</th>
                  <th style={{ width: 130 }}>STUDENT ID</th>
                  <th>STUDENT NAME</th>
                  <th style={{ width: 140 }}>CLASS-SEC</th>
                  <th style={{ width: 130, textAlign: 'center' }}>PRESENT</th>
                  <th style={{ width: 130, textAlign: 'center' }}>ABSENT</th>
                  <th style={{ width: 130, textAlign: 'center' }}>ATTENDANCE RATE</th>
                </tr>
              )}

              {reportMode === 'ledger' && (
                <tr>
                  <th style={{ width: 80 }}>S.NO</th>
                  <th style={{ width: 130 }}>SYMBOL NO.</th>
                  <th style={{ width: 130 }}>STUDENT ID</th>
                  <th>STUDENT NAME</th>
                  <th style={{ width: 140 }}>CLASS-SEC</th>
                  <th style={{ width: 180 }}>ROOM</th>
                  <th style={{ width: 150 }}>SHIFT</th>
                  <th style={{ width: 120, textAlign: 'center' }}>STATUS</th>
                </tr>
              )}

              {reportMode === 'absentees' && (
                <tr>
                  <th style={{ width: 80 }}>S.NO</th>
                  <th style={{ width: 130 }}>SYMBOL NO.</th>
                  <th style={{ width: 130 }}>STUDENT ID</th>
                  <th>STUDENT NAME</th>
                  <th style={{ width: 140 }}>CLASS-SEC</th>
                  <th style={{ width: 130 }}>DATE</th>
                  <th style={{ width: 180 }}>ROOM</th>
                  <th style={{ width: 150 }}>SHIFT</th>
                </tr>
              )}

            </thead>
            <tbody>
              {reportRows.length > 0 ? (
                reportRows.map((row, idx) => {
                  const sNo = idx + 1;
                  const symbol = row.symbol_no || '—';
                  const admNo = row.admission_no || row.student_id || '—';
                  const name = row.student_name || '—';
                  
                  let classSec = '—';
                  if (row.class_name) {
                    classSec = row.section_name ? `${row.class_name}-${row.section_name}` : row.class_name;
                  }

                  if (reportMode === 'summary') {
                    const present = row.present_days || 0;
                    const absent = row.absent_days || 0;
                    const total = row.total_days || 0;
                    const rate = total > 0 ? Math.round((present / total) * 100) : 0;
                    
                    return (
                      <tr key={idx}>
                        <td>{sNo}</td>
                        <td>{symbol}</td>
                        <td>{admNo}</td>
                        <td>{name}</td>
                        <td>{classSec}</td>
                        <td style={{ textAlign: 'center', color: '#16a34a', fontWeight: 'bold' }}>{present}</td>
                        <td style={{ textAlign: 'center', color: '#dc2626', fontWeight: 'bold' }}>{absent}</td>
                        <td style={{ textAlign: 'center' }}>
                          <span style={{ 
                            padding: '3px 8px', 
                            borderRadius: '4px', 
                            fontSize: '12px', 
                            fontWeight: 600,
                            background: rate >= 75 ? '#dcfce7' : '#fee2e2',
                            color: rate >= 75 ? '#15803d' : '#b91c1c'
                          }}>
                            {rate}%
                          </span>
                        </td>
                      </tr>
                    );
                  }

                  if (reportMode === 'ledger') {
                    const status = row.status || 'P';
                    const room = row.room_name || '—';
                    const shift = row.shift_name || '—';

                    return (
                      <tr key={idx}>
                        <td>{sNo}</td>
                        <td>{symbol}</td>
                        <td>{admNo}</td>
                        <td>{name}</td>
                        <td>{classSec}</td>
                        <td>{room}</td>
                        <td>{shift}</td>
                        <td style={{ textAlign: 'center' }}>
                          <span style={{
                            padding: '3px 8px',
                            borderRadius: '4px',
                            fontSize: '11px',
                            fontWeight: 'bold',
                            background: status === 'P' ? '#dcfce7' : '#fee2e2',
                            color: status === 'P' ? '#15803d' : '#b91c1c'
                          }}>
                            {status === 'P' ? 'PRESENT' : 'ABSENT'}
                          </span>
                        </td>
                      </tr>
                    );
                  }

                  if (reportMode === 'absentees') {
                    const date = row.exam_date ? adToBs(row.exam_date.slice(0, 10)) : '—';
                    const room = row.room_name || '—';
                    const shift = row.shift_name || '—';

                    return (
                      <tr key={idx}>
                        <td>{sNo}</td>
                        <td>{symbol}</td>
                        <td>{admNo}</td>
                        <td>{name}</td>
                        <td>{classSec}</td>
                        <td>{date}</td>
                        <td>{room}</td>
                        <td>{shift}</td>
                      </tr>
                    );
                  }

                  return null;
                })
              ) : (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: '60px 24px', color: '#94a3b8', background: '#fff' }}>
                    {loading ? 'Loading report data…' : 'Select an exam and filters to load the report.'}
                  </td>
                </tr>
              )}

              {/* Summary footer row */}
              {reportRows.length > 0 && reportMode === 'summary' && (() => {
                const totalPresent = reportRows.reduce((s, r) => s + (r.present_days || 0), 0);
                const totalAbsent  = reportRows.reduce((s, r) => s + (r.absent_days  || 0), 0);
                return (
                  <tr style={{ background: '#f0f9ff', fontWeight: 700, borderTop: '2px solid #cbd5e1' }}>
                    <td colSpan={5} style={{ textAlign: 'right', padding: '10px 14px', color: '#1e293b' }}>TOTAL ({reportRows.length} students)</td>
                    <td style={{ textAlign: 'center', color: '#16a34a' }}>{totalPresent}</td>
                    <td style={{ textAlign: 'center', color: '#dc2626' }}>{totalAbsent}</td>
                    <td style={{ textAlign: 'center', color: '#0583ad' }}>—</td>
                  </tr>
                );
              })()}

              {reportRows.length > 0 && reportMode === 'absentees' && (
                <tr style={{ background: '#fef2f2', fontWeight: 700, borderTop: '2px solid #fecaca' }}>
                  <td colSpan={8} style={{ textAlign: 'center', padding: '10px 14px', color: '#dc2626' }}>
                    Total Absentees: {reportRows.length}
                  </td>
                </tr>
              )}

              {reportRows.length > 0 && reportMode === 'ledger' && (() => {
                const presentCount = reportRows.filter(r => r.status === 'P').length;
                const absentCount  = reportRows.filter(r => r.status === 'A').length;
                return (
                  <tr style={{ background: '#f0f9ff', fontWeight: 700, borderTop: '2px solid #cbd5e1' }}>
                    <td colSpan={7} style={{ textAlign: 'right', padding: '10px 14px', color: '#1e293b' }}>TOTAL ({reportRows.length} students)</td>
                    <td style={{ textAlign: 'center' }}>
                      <span style={{ color: '#16a34a' }}>{presentCount}P</span>
                      <span style={{ color: '#94a3b8', margin: '0 4px' }}>/</span>
                      <span style={{ color: '#dc2626' }}>{absentCount}A</span>
                    </td>
                  </tr>
                );
              })()}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Alert Modal ── */}
      {modal.show && (
        <AlertModal
          show={modal.show}
          title={modal.title}
          message={modal.message}
          type={modal.type}
          showCancel={modal.showCancel}
          onClose={() => setModal({ ...modal, show: false })}
        />
      )}

    </div>
  );
};

export default ReportExamAttendanceTab;
