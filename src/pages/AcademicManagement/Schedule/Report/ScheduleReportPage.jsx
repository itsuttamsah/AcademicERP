import React, { useState, useEffect, useRef } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Printer, Download, X, CalendarDays, Mail, Send, Users } from 'lucide-react';
import html2pdf from 'html2pdf.js';
import API_URL from '../../../../config/api';
import TabNavigation from '../../../../components/TabNavigation';
import SearchableSelect from '../../../../components/SearchableSelect';
import AlertModal from '../../../../components/AlertModal';
import { useSchedule } from '../../../../context/ScheduleContext';
import Button from '../../../../components/ui/Button';

// ─── Tabs ────────────────────────────────────────────────────────────────────
const REPORT_TABS = [
  { label: 'CLASS-SECTION WISE', path: '/schedule/report/class-section' },
  { label: 'TEACHER WISE', path: '/schedule/report/teacher-wise' },
  { label: 'SHIFT WISE', path: '/schedule/report/shift-wise' },
];

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const tok = () => localStorage.getItem('erp_token');
const authH = () => ({ Authorization: `Bearer ${tok()}` });

const csKey = (classId, sectionId) => `${classId}|${sectionId || ''}`;

const workingDaysFor = (shift) =>
  DAYS.filter(d => d !== shift?.first_weekly_off && d !== shift?.second_weekly_off);

const ordinalSuffix = (n) => {
  const v = n % 100;
  if (v >= 11 && v <= 13) return 'th';
  switch (n % 10) {
    case 1: return 'st';
    case 2: return 'nd';
    case 3: return 'rd';
    default: return 'th';
  }
};

// ════════════════════════════════════════════════════════════════════════════════
// PDF DOWNLOAD & BLOB UTILITIES (Fast, on-demand execution)
// ════════════════════════════════════════════════════════════════════════════════
const downloadHtmlAsPdf = async (htmlContent, filename) => {
  const container = document.createElement('div');
  container.style.position = 'fixed';
  container.style.left = '-9999px';
  container.style.top = '0';
  container.style.width = '1050px';
  container.style.background = '#fff';
  container.innerHTML = htmlContent;
  document.body.appendChild(container);

  try {
    const opt = {
      margin: [6, 6, 6, 6],
      filename: filename || 'Routine.pdf',
      image: { type: 'jpeg', quality: 0.95 },
      html2canvas: { scale: 1.4, useCORS: true, logging: false },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'landscape' },
      pagebreak: { mode: 'css' },
    };
    await html2pdf().set(opt).from(container).save();
  } finally {
    if (document.body.contains(container)) {
      document.body.removeChild(container);
    }
  }
};

const getHtmlPdfBlob = async (htmlContent) => {
  const container = document.createElement('div');
  container.style.position = 'fixed';
  container.style.left = '-9999px';
  container.style.top = '0';
  container.style.width = '1050px';
  container.style.background = '#fff';
  container.innerHTML = htmlContent;
  document.body.appendChild(container);

  try {
    const opt = {
      margin: [6, 6, 6, 6],
      image: { type: 'jpeg', quality: 0.92 },
      html2canvas: { scale: 1.2, useCORS: true, logging: false },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'landscape' },
      pagebreak: { mode: 'css' },
    };
    const blob = await html2pdf().set(opt).from(container).outputPdf('blob');
    return blob;
  } finally {
    if (document.body.contains(container)) {
      document.body.removeChild(container);
    }
  }
};

// ════════════════════════════════════════════════════════════════════════════════
// HTML STRING BUILDERS FOR ROUTINES (Instantaneous in-memory generation)
// ════════════════════════════════════════════════════════════════════════════════
const wrapHtmlDocument = (title, bodyContent) => `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>${title}</title>
  <style>
    @page {
      size: A4 landscape;
      margin: 8mm 10mm;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: Arial, Helvetica, sans-serif;
      color: #0f172a;
      background: #fff;
      padding: 12px 16px;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .print-header {
      text-align: center;
      margin-bottom: 16px;
    }
    .print-title-1 {
      font-size: 16px;
      font-weight: 700;
      color: #0f172a;
      margin-bottom: 4px;
    }
    .print-title-2 {
      font-size: 13.5px;
      font-weight: 700;
      color: #334155;
    }
    .class-header-bar {
      background: #dbeafe !important;
      border: 1px solid #333;
      border-bottom: none;
      padding: 8px 14px;
      font-weight: 700;
      font-size: 13px;
      text-align: center;
    }
    table.routine-table {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
      font-size: 12px;
      border: 1px solid #333;
      margin-bottom: 20px;
    }
    table.routine-table th {
      border: 1px solid #333;
      background: #dbeafe !important;
      padding: 8px 4px;
      text-align: center;
      font-weight: 700;
      word-break: break-word;
      font-size: 11.5px;
    }
    table.routine-table td {
      border: 1px solid #333;
      padding: 6px 4px;
      text-align: center;
      vertical-align: middle;
      font-size: 11.5px;
      min-height: 44px;
    }
    table.routine-table td.day-cell {
      font-weight: 600;
      background: #f8fafc;
      width: 110px;
      text-align: left;
      padding-left: 8px;
    }
    .subj-name { font-weight: 700; color: #0f172a; line-height: 1.2; }
    .teach-name { font-style: italic; color: #475569; font-size: 10.5px; margin-top: 2px; }
    .optional-box {
      margin-top: 3px;
      padding-top: 3px;
      border-top: 1px dashed #999;
      font-size: 10px;
      color: #334155;
    }
    .signature-row {
      margin-top: 36px;
      display: flex;
      justify-content: space-between;
      padding: 0 40px;
      page-break-inside: avoid;
    }
    .sig-col { text-align: center; }
    .sig-line {
      width: 150px;
      border-top: 1px solid #000;
      margin-top: 35px;
      padding-top: 5px;
      font-size: 11px;
      font-weight: 600;
    }
    .class-block {
      margin-bottom: 24px;
      page-break-inside: avoid;
    }
    @media print {
      body { padding: 0; }
      .no-print { display: none !important; }
    }
  </style>
</head>
<body>
  ${bodyContent}
</body>
</html>`;

const buildRoutineTableHtml = (periods, workingDays, renderCell) => `
  <table class="routine-table">
    <colgroup>
      <col style="width: 110px;" />
      ${periods.map(() => '<col />').join('')}
    </colgroup>
    <thead>
      <tr>
        <th>Day/Period</th>
        ${periods.map(p => `
          <th>
            <div>${p.period_no}<sup>${ordinalSuffix(p.period_no)}</sup> Period</div>
            <div style="font-weight: 400; font-size: 11px;">
              ${(p.start_time || '').slice(0, 5)}-${(p.end_time || '').slice(0, 5)}
            </div>
          </th>
        `).join('')}
      </tr>
    </thead>
    <tbody>
      ${workingDays.map(day => `
        <tr>
          <td class="day-cell">${day}</td>
          ${periods.map(p => `
            <td>${renderCell(day, p)}</td>
          `).join('')}
        </tr>
      `).join('')}
    </tbody>
  </table>
`;

const signatureRowHtml = `
  <div class="signature-row">
    <div class="sig-col">
      <div class="sig-line">Prepared By</div>
    </div>
    <div class="sig-col">
      <div class="sig-line">Principal</div>
    </div>
  </div>
`;

const buildClassSectionHtml = (title1, title2, periods, workingDays, scheduleMap) => {
  const tableHtml = buildRoutineTableHtml(periods, workingDays, (day, p) => {
    const cell = scheduleMap[`${day}_${p.id}`];
    if (!cell || !cell.subject_name) return '<span style="color: #ccc;">-</span>';
    let optHtml = '';
    if ((cell.optionals || []).length > 0) {
      optHtml = `<div class="optional-box">` +
        cell.optionals.map(o => `<div>${o.subject_name}${o.teacher_name ? ` (${o.teacher_name})` : ''}</div>`).join('') +
        `</div>`;
    }
    return `
      <div class="subj-name">${cell.subject_name}</div>
      ${cell.teacher_name ? `<div class="teach-name">${cell.teacher_name}</div>` : ''}
      ${optHtml}
    `;
  });

  const body = `
    <div class="print-header">
      <div class="print-title-1">${title1}</div>
      <div class="print-title-2">${title2}</div>
    </div>
    ${tableHtml}
    ${signatureRowHtml}
  `;

  return wrapHtmlDocument(title1, body);
};

const buildTeacherRoutineHtml = (title1, title2, periods, workingDays, scheduleMap) => {
  const tableHtml = buildRoutineTableHtml(periods, workingDays, (day, p) => {
    const cells = scheduleMap[`${day}_${p.id}`];
    if (!cells || cells.length === 0) return '<span style="color: #ccc;">-</span>';
    return cells.map((c, i) => `
      <div style="${i < cells.length - 1 ? 'margin-bottom: 4px; padding-bottom: 4px; border-bottom: 1px dashed #999;' : ''}">
        <div class="subj-name">${c.subject_name}</div>
        <div class="teach-name">${c.className}${c.optional ? ' (Optional)' : ''}</div>
      </div>
    `).join('');
  });

  const body = `
    <div class="print-header">
      <div class="print-title-1">${title1}</div>
      <div class="print-title-2">${title2}</div>
    </div>
    ${tableHtml}
    ${signatureRowHtml}
  `;

  return wrapHtmlDocument(title1, body);
};

const buildShiftRoutineHtml = (title1, title2, periods, workingDays, classes) => {
  const classesHtml = classes.map(cls => {
    const tableHtml = buildRoutineTableHtml(periods, workingDays, (day, p) => {
      const cell = cls.map[`${day}_${p.id}`];
      if (!cell || !cell.subject_name) return '<span style="color: #ccc;">-</span>';
      return `
        <div class="subj-name">${cell.subject_name}</div>
        ${cell.teacher_name ? `<div class="teach-name">${cell.teacher_name}</div>` : ''}
      `;
    });

    return `
      <div class="class-block">
        <div class="class-header-bar">Class: ${cls.label}</div>
        ${tableHtml}
      </div>
    `;
  }).join('');

  const body = `
    <div class="print-header">
      <div class="print-title-1">${title1}</div>
      <div class="print-title-2">${title2}</div>
    </div>
    ${classesHtml}
    ${signatureRowHtml}
  `;

  return wrapHtmlDocument(title1, body);
};

// ════════════════════════════════════════════════════════════════════════════════
// SHARED — PDF & PRINT PREVIEW PANEL (Instantaneous rendering via srcDoc)
// ════════════════════════════════════════════════════════════════════════════════
const previewBtnStyle = {
  display: 'flex', alignItems: 'center', gap: 6, padding: '6px 14px',
  borderRadius: 4, border: '1px solid rgba(255,255,255,0.2)', background: 'rgba(255,255,255,0.1)',
  color: '#fff', fontSize: 12.5, fontWeight: 600, cursor: 'pointer',
};

const PdfPreviewPanel = ({ title, htmlContent, filename, onClose, extraActions, onDownload, downloading }) => {
  const iframeRef = useRef(null);

  if (!htmlContent) return null;

  const handlePrintNow = () => {
    if (iframeRef.current && iframeRef.current.contentWindow) {
      iframeRef.current.contentWindow.focus();
      iframeRef.current.contentWindow.print();
    }
  };

  return (
    <div style={{
      border: '1.5px solid #c8c8d9',
      borderRadius: 6,
      overflow: 'hidden',
      marginTop: 16,
    }}>
      <div style={{
        background: '#0f172a', color: '#fff', padding: '12px 20px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div onClick={onClose} title="Close preview" style={{
            cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
            width: 28, height: 28, borderRadius: '50%', background: 'rgba(255,255,255,0.1)',
          }}>
            <X size={16} />
          </div>
          <span style={{ fontWeight: 600, fontSize: 14 }}>{title}</span>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <button
            onClick={onDownload}
            disabled={downloading}
            style={{ ...previewBtnStyle, opacity: downloading ? 0.7 : 1, cursor: downloading ? 'wait' : 'pointer' }}
            title="Download PDF file"
          >
            <Download size={14} /> {downloading ? 'Preparing PDF…' : 'Download PDF'}
          </button>
          <button onClick={handlePrintNow} style={{ ...previewBtnStyle, background: '#0583ad' }} title="Print / Save as PDF">
            <Printer size={14} /> Print Now
          </button>
          {extraActions}
        </div>
      </div>
      <div style={{ height: 720, background: '#525659' }}>
        <iframe
          ref={iframeRef}
          srcDoc={htmlContent}
          style={{ width: '100%', height: '100%', border: 'none', background: '#fff' }}
          title={title}
        />
      </div>
    </div>
  );
};

const emptyState = (
  <div style={{ textAlign: 'center', padding: '60px 20px', color: '#94a3b8' }}>
    <CalendarDays size={44} style={{ margin: '0 auto 10px', opacity: 0.5 }} />
    <p>Select the filters above and click Generate to view the routine.</p>
  </div>
);

// ════════════════════════════════════════════════════════════════════════════════
// TAB 1 — CLASS-SECTION WISE
// ════════════════════════════════════════════════════════════════════════════════
const ClassSectionWiseTab = () => {
  const { activeYear } = useSchedule();
  const [csOptions, setCsOptions] = useState([]);
  const [csLookup, setCsLookup] = useState([]);
  const [shiftsRaw, setShiftsRaw] = useState([]);
  const [selCs, setSelCs] = useState('');
  const [selShift, setSelShift] = useState('');
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [htmlContent, setHtmlContent] = useState(null);
  const [reportMeta, setReportMeta] = useState(null);
  const [alert, setAlert] = useState({ show: false });

  useEffect(() => {
    (async () => {
      try {
        const [lookupRes, shiftRes] = await Promise.all([
          fetch(`${API_URL}/api/class-schedules/lookup`, { headers: authH() }),
          fetch(`${API_URL}/api/class-shifts`, { headers: authH() }),
        ]);
        if (lookupRes.ok) {
          const rows = await lookupRes.json();
          setCsLookup(rows);
          setCsOptions(rows.map(r => ({
            value: csKey(r.class_id, r.section_id),
            label: `${r.class_name}${r.section_name ? '-' + r.section_name : ''}`,
          })));
        }
        if (shiftRes.ok) setShiftsRaw(await shiftRes.json());
      } catch (e) { console.error(e); }
    })();
  }, []);

  const shiftOptions = shiftsRaw.map(s => ({ value: String(s.id), label: s.name }));

  // Auto-sync shift to whatever the class-section's saved schedule actually uses
  useEffect(() => {
    if (!selCs) return;
    const row = csLookup.find(r => csKey(r.class_id, r.section_id) === selCs);
    if (row && row.shift_id) {
      setSelShift(String(row.shift_id));
    }
  }, [selCs, csLookup]);

  const handleGenerate = async () => {
    if (!selCs || !selShift) {
      return setAlert({ show: true, title: 'Required', message: 'Please select Class-Section and Shift.', type: 'danger' });
    }
    setLoading(true);
    setHtmlContent(null);
    try {
      const [classId, sectionId] = selCs.split('|');
      const sectionParam = sectionId ? `&section_id=${sectionId}` : '';
      const [schedRes, periodRes] = await Promise.all([
        fetch(`${API_URL}/api/class-schedules?class_id=${classId}${sectionParam}`, { headers: authH() }),
        fetch(`${API_URL}/api/class-periods?shift_id=${selShift}`, { headers: authH() }),
      ]);
      if (!schedRes.ok || !periodRes.ok) throw new Error('Failed to load schedule');
      const schedData = await schedRes.json();
      const periods = (await periodRes.json()).filter(p => !p.is_break);

      if (!schedData || !schedData.entries || schedData.entries.length === 0) {
        setAlert({ show: true, title: 'No Data', message: 'No schedule found for this Class-Section under the selected shift.', type: 'warning' });
        setLoading(false);
        return;
      }

      const map = {};
      (schedData.entries || []).forEach(e => {
        const key = `${e.day_name}_${e.period_id}`;
        const opts = (schedData.optionals || []).filter(o => o.entry_id === e.id);
        map[key] = { subject_name: e.subject_name, teacher_name: (e.teacher_name || '').trim(), optionals: opts };
      });

      const shift = shiftsRaw.find(s => String(s.id) === String(selShift));
      const workingDays = workingDaysFor(shift);
      const csRow = csLookup.find(r => csKey(r.class_id, r.section_id) === selCs);
      const csLabel = `${csRow?.class_name || ''}${csRow?.section_name ? '-' + csRow.section_name : ''}`;
      const shiftLabel = shift?.name || '';

      const title1 = `ClassWiseRoutine-AcademicYear-${activeYear || ''}`;
      const title2 = `Class: ${csLabel} – ${shiftLabel}`;

      const html = buildClassSectionHtml(title1, title2, periods, workingDays, map);
      setHtmlContent(html);
      setReportMeta({
        title: `Class Routine — ${csLabel} (${shiftLabel})`,
        filename: `${title1}-${csLabel}.pdf`,
      });
    } catch (e) {
      console.error(e);
      setAlert({ show: true, title: 'Error', message: 'Failed to generate routine.', type: 'danger' });
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = async () => {
    if (!htmlContent || !reportMeta) return;
    setDownloading(true);
    try {
      await downloadHtmlAsPdf(htmlContent, reportMeta.filename);
    } catch (e) {
      console.error(e);
      setAlert({ show: true, title: 'Download Error', message: 'Could not generate PDF download.', type: 'danger' });
    } finally {
      setDownloading(false);
    }
  };

  return (
    <>
      <div className="schedule-shift-bar">
        <div className="schedule-shift-left">
          <div className="schedule-shift-col">
            <label className="schedule-shift-label">Class-Section</label>
            <SearchableSelect value={selCs} options={csOptions} placeholder="Select Class-Section" onChange={setSelCs} />
          </div>
          <div className="schedule-shift-col">
            <label className="schedule-shift-label">Shift</label>
            <SearchableSelect value={selShift} options={shiftOptions} placeholder="Select Shift" onChange={setSelShift} />
          </div>
        </div>
        <div className="schedule-shift-btns">
          <Button variant="primary" disabled={loading} onClick={handleGenerate}>
            {loading ? 'Loading…' : 'Generate & Print'}
          </Button>
        </div>
      </div>

      {!htmlContent && !loading && emptyState}

      <PdfPreviewPanel
        title={reportMeta?.title || 'Class Routine'}
        htmlContent={htmlContent}
        filename={reportMeta?.filename || 'ClassRoutine.pdf'}
        onClose={() => setHtmlContent(null)}
        onDownload={handleDownload}
        downloading={downloading}
      />

      <AlertModal {...alert} onClose={() => setAlert({ show: false })} />
    </>
  );
};

// ════════════════════════════════════════════════════════════════════════════════
// SHARED — style helpers for SendRoutineModal
// ════════════════════════════════════════════════════════════════════════════════
const srmLabelStyle = { display: 'block', fontSize: 12, fontWeight: 600, color: '#475569', marginBottom: 4 };
const srmOutlineBtn = {
  padding: '7px 16px', borderRadius: 4, border: '1px solid #cbd5e1', background: '#fff',
  color: '#334155', fontSize: 13, fontWeight: 600, cursor: 'pointer',
};
const srmPrimaryBtn = {
  padding: '7px 18px', borderRadius: 4, border: 'none', background: 'var(--primary)',
  color: '#fff', fontSize: 13, fontWeight: 700, cursor: 'pointer',
};
const SrmSummaryPill = ({ label, value, color }) => (
  <div style={{ border: '1px solid #e5e7eb', borderRadius: 4, padding: '6px 10px' }}>
    <div style={{ fontSize: 18, fontWeight: 700, color }}>{value}</div>
    <div style={{ fontSize: 10.5, color: '#64748b', fontWeight: 600 }}>{label}</div>
  </div>
);

// ════════════════════════════════════════════════════════════════════════════════
// SHARED — "Send Routine to Teachers" popup modal
// ════════════════════════════════════════════════════════════════════════════════
const SendRoutineModal = ({ show, onClose, teacherOptions, allTeachers, shiftOptions, defaultShiftId, sendOneRoutine }) => {
  const [mode, setMode] = useState('single');
  const [teacherId, setTeacherId] = useState('');
  const [shiftId, setShiftId] = useState('');
  const [message, setMessage] = useState('');
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(null);
  const [results, setResults] = useState(null);

  useEffect(() => {
    if (show) {
      setShiftId(defaultShiftId || '');
      setResults(null);
      setProgress(null);
    }
  }, [show, defaultShiftId]);

  if (!show) return null;

  const handleSend = async () => {
    if (!shiftId || (mode === 'single' && !teacherId)) return;

    const targets = mode === 'all'
      ? allTeachers.map(t => ({
        id: String(t.id),
        label: `${t.first_name || ''} ${t.last_name || ''}`.trim() || t.name || `Teacher #${t.id}`,
      }))
      : [{ id: teacherId, label: teacherOptions.find(t => t.value === teacherId)?.label || '' }];

    setRunning(true);
    setResults(null);
    const outcome = [];
    for (let i = 0; i < targets.length; i++) {
      setProgress({ index: i + 1, total: targets.length, name: targets[i].label });
      const result = await sendOneRoutine(targets[i].id, shiftId, message.trim());
      outcome.push({ teacher: targets[i].label, status: result.status });
    }
    setRunning(false);
    setProgress(null);
    setResults(outcome);
  };

  const summary = results ? {
    sent: results.filter(r => r.status === 'sent').length,
    noEmail: results.filter(r => r.status === 'no_email').length,
    noData: results.filter(r => r.status === 'no_data').length,
    failed: results.filter(r => r.status === 'failed' || r.status === 'error').length,
  } : null;

  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)',
      display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1200,
    }}>
      <div style={{
        background: '#fff', borderRadius: 8, width: 480, maxWidth: '95%',
        boxShadow: '0 12px 28px rgba(0,0,0,0.18)', maxHeight: '90vh',
        overflowY: 'auto', display: 'flex', flexDirection: 'column',
      }}>
        <div style={{
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          padding: '14px 20px', borderBottom: '1px solid #e5e7eb',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 15, color: '#0f172a' }}>
            <Send size={16} /> Send Routine to Teachers
          </div>
          <button
            onClick={() => !running && onClose()}
            disabled={running}
            style={{ background: 'transparent', border: 'none', cursor: running ? 'not-allowed' : 'pointer', color: '#64748b' }}
          >
            <X size={18} />
          </button>
        </div>

        <div style={{ padding: '18px 20px', flex: 1 }}>
          {!results && (
            <>
              <div style={{ display: 'flex', gap: 18, marginBottom: 16 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, cursor: 'pointer', fontWeight: 600, color: '#334155' }}>
                  <input type="radio" checked={mode === 'single'} onChange={() => setMode('single')} disabled={running} />
                  Selected Teacher
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, cursor: 'pointer', fontWeight: 600, color: '#334155' }}>
                  <input type="radio" checked={mode === 'all'} onChange={() => setMode('all')} disabled={running} />
                  <Users size={13} /> All Teachers ({allTeachers.length})
                </label>
              </div>

              {mode === 'single' && (
                <div style={{ marginBottom: 14 }}>
                  <label style={srmLabelStyle}>Teacher</label>
                  <SearchableSelect value={teacherId} options={teacherOptions} placeholder="Select Teacher" onChange={setTeacherId} disabled={running} />
                </div>
              )}

              <div style={{ marginBottom: 14 }}>
                <label style={srmLabelStyle}>Shift</label>
                <SearchableSelect value={shiftId} options={shiftOptions} placeholder="Select Shift" onChange={setShiftId} disabled={running} />
                <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 3 }}>
                  Each teacher's routine is generated for this shift. Teachers with no periods in it are skipped and listed at the end.
                </div>
              </div>

              <div style={{ marginBottom: 6 }}>
                <label style={srmLabelStyle}>Message (optional)</label>
                <textarea
                  rows={3}
                  value={message}
                  onChange={e => setMessage(e.target.value)}
                  disabled={running}
                  placeholder="e.g. Please review your updated periods for this term."
                  style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 4, padding: '8px 10px', fontSize: 13, fontFamily: 'inherit', resize: 'vertical', boxSizing: 'border-box' }}
                />
                <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 3 }}>
                  This note is added to the email body below the routine attachment.
                </div>
              </div>

              {running && progress && (
                <div style={{ marginTop: 14, fontSize: 12.5, color: '#475569' }}>
                  Sending {progress.index} of {progress.total} — {progress.name}…
                  <div style={{ height: 6, background: '#e2e8f0', borderRadius: 3, marginTop: 6, overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${(progress.index / progress.total) * 100}%`, background: 'var(--primary)', transition: 'width 0.2s' }} />
                  </div>
                </div>
              )}
            </>
          )}

          {results && summary && (
            <div>
              <div style={{ fontSize: 13.5, fontWeight: 700, marginBottom: 10, color: '#0f172a' }}>Send Complete</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 12 }}>
                <SrmSummaryPill label="Sent" value={summary.sent} color="#16a34a" />
                <SrmSummaryPill label="No Email on File" value={summary.noEmail} color="#d97706" />
                <SrmSummaryPill label="No Periods" value={summary.noData} color="#64748b" />
                <SrmSummaryPill label="Failed" value={summary.failed} color="#dc2626" />
              </div>
              {results.some(r => r.status !== 'sent') && (
                <div style={{ maxHeight: 140, overflowY: 'auto', border: '1px solid #e5e7eb', borderRadius: 4, fontSize: 12 }}>
                  {results.filter(r => r.status !== 'sent').map((r, i) => (
                    <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 10px', borderBottom: '1px solid #f1f5f9' }}>
                      <span>{r.teacher}</span>
                      <span style={{ color: r.status === 'no_email' ? '#d97706' : r.status === 'no_data' ? '#64748b' : '#dc2626', fontWeight: 600 }}>
                        {r.status === 'no_email' ? 'No email on file' : r.status === 'no_data' ? 'No periods found' : 'Failed'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, padding: '14px 20px', borderTop: '1px solid #e5e7eb' }}>
          {!results ? (
            <>
              <button onClick={onClose} disabled={running} style={{ ...srmOutlineBtn, opacity: running ? 0.6 : 1, cursor: running ? 'not-allowed' : 'pointer' }}>Cancel</button>
              <button
                onClick={handleSend}
                disabled={running || !shiftId || (mode === 'single' && !teacherId)}
                style={{ ...srmPrimaryBtn, opacity: (running || !shiftId || (mode === 'single' && !teacherId)) ? 0.5 : 1, cursor: (running || !shiftId || (mode === 'single' && !teacherId)) ? 'not-allowed' : 'pointer' }}
              >
                {running ? 'Sending…' : mode === 'all' ? `Send to All (${allTeachers.length})` : 'Send'}
              </button>
            </>
          ) : (
            <button onClick={onClose} style={srmPrimaryBtn}>Done</button>
          )}
        </div>
      </div>
    </div>
  );
};

// ════════════════════════════════════════════════════════════════════════════════
// TAB 2 — TEACHER WISE
// ════════════════════════════════════════════════════════════════════════════════
const TeacherWiseTab = () => {
  const { activeYear } = useSchedule();
  const [teachers, setTeachers] = useState([]);
  const [shiftsRaw, setShiftsRaw] = useState([]);
  const [selTeacher, setSelTeacher] = useState('');
  const [selShift, setSelShift] = useState('');
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [emailing, setEmailing] = useState(false);
  const [htmlContent, setHtmlContent] = useState(null);
  const [reportMeta, setReportMeta] = useState(null);
  const [alert, setAlert] = useState({ show: false });
  const [showSendModal, setShowSendModal] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const [tRes, sRes] = await Promise.all([
          fetch(`${API_URL}/api/teachers`, { headers: authH() }),
          fetch(`${API_URL}/api/class-shifts`, { headers: authH() }),
        ]);
        if (tRes.ok) setTeachers(await tRes.json());
        if (sRes.ok) setShiftsRaw(await sRes.json());
      } catch (e) { console.error(e); }
    })();
  }, []);

  const teacherOptions = teachers.map(t => ({
    value: String(t.id),
    label: `${t.first_name || ''} ${t.last_name || ''}`.trim() || t.name || `Teacher #${t.id}`,
  }));
  const shiftOptions = shiftsRaw.map(s => ({ value: String(s.id), label: s.name }));

  const handleGenerate = async () => {
    if (!selTeacher || !selShift) {
      return setAlert({ show: true, title: 'Required', message: 'Please select Teacher Name and Shift.', type: 'danger' });
    }
    setLoading(true);
    setHtmlContent(null);
    try {
      const [repRes, periodRes] = await Promise.all([
        fetch(`${API_URL}/api/class-schedules/teacher-report?teacher_id=${selTeacher}&shift_id=${selShift}`, { headers: authH() }),
        fetch(`${API_URL}/api/class-periods?shift_id=${selShift}`, { headers: authH() }),
      ]);
      if (!repRes.ok || !periodRes.ok) throw new Error('Failed to load schedule');
      const repData = await repRes.json();
      const periods = (await periodRes.json()).filter(p => !p.is_break);

      const totalEntries = (repData.entries || []).length + (repData.optionals || []).length;
      if (totalEntries === 0) {
        setAlert({ show: true, title: 'No Data', message: 'No periods found for this teacher in the selected shift.', type: 'warning' });
        setLoading(false);
        return;
      }

      const map = {};
      (repData.entries || []).forEach(e => {
        const key = `${e.day_name}_${e.period_id}`;
        if (!map[key]) map[key] = [];
        map[key].push({ subject_name: e.subject_name, className: `${e.class_name}${e.section_name ? '-' + e.section_name : ''}`, optional: false });
      });
      (repData.optionals || []).forEach(o => {
        const key = `${o.day_name}_${o.period_id}`;
        if (!map[key]) map[key] = [];
        map[key].push({ subject_name: o.subject_name, className: `${o.class_name}${o.section_name ? '-' + o.section_name : ''}`, optional: true });
      });

      const shift = shiftsRaw.find(s => String(s.id) === String(selShift));
      const workingDays = workingDaysFor(shift);
      const teacherLabel = teacherOptions.find(t => t.value === selTeacher)?.label || '';
      const shiftLabel = shift?.name || '';

      const title1 = `TeacherWiseRoutine-AcademicYear-${activeYear || ''}`;
      const title2 = `${teacherLabel} – ${shiftLabel}`;

      const html = buildTeacherRoutineHtml(title1, title2, periods, workingDays, map);
      setHtmlContent(html);
      setReportMeta({
        title: `Teacher Routine — ${teacherLabel} (${shiftLabel})`,
        filename: `${title1}-${teacherLabel}.pdf`,
        teacherLabel,
        shiftLabel,
      });
    } catch (e) {
      console.error(e);
      setAlert({ show: true, title: 'Error', message: 'Failed to generate routine.', type: 'danger' });
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = async () => {
    if (!htmlContent || !reportMeta) return;
    setDownloading(true);
    try {
      await downloadHtmlAsPdf(htmlContent, reportMeta.filename);
    } catch (e) {
      console.error(e);
      setAlert({ show: true, title: 'Download Error', message: 'Could not generate PDF download.', type: 'danger' });
    } finally {
      setDownloading(false);
    }
  };

  const handleEmailToTeacher = async () => {
    if (!htmlContent || !selTeacher) return;
    setEmailing(true);
    try {
      const blob = await getHtmlPdfBlob(htmlContent);
      const formData = new FormData();
      formData.append('file', blob, `TeacherWiseRoutine-${reportMeta?.teacherLabel || 'Teacher'}.pdf`);
      formData.append('teacher_id', selTeacher);
      if (selShift) formData.append('shift_id', selShift);
      if (reportMeta?.shiftLabel) formData.append('shift_label', reportMeta.shiftLabel);

      const res = await fetch(`${API_URL}/api/class-schedules/email-teacher-routine`, {
        method: 'POST',
        headers: authH(),
        body: formData,
      });
      const data = await res.json();

      if (data.sent) {
        setAlert({
          show: true, type: 'success', title: 'Routine Emailed',
          message: `Sent to ${data.count} of ${data.total} email address${data.total === 1 ? '' : 'es'} on file for ${reportMeta?.teacherLabel || 'this teacher'}.`
        });
      } else if (data.reason === 'no_email_address') {
        setAlert({
          show: true, type: 'info', title: 'No Email On File',
          message: `${reportMeta?.teacherLabel || 'This teacher'} doesn't have an office or personal email address on file yet.`
        });
      } else if (data.reason === 'smtp_not_configured') {
        setAlert({
          show: true, type: 'info', title: 'Email Not Configured',
          message: 'Outgoing email hasn\'t been set up yet. Configure SMTP under Communication → Setup first.'
        });
      } else {
        setAlert({ show: true, type: 'danger', title: 'Send Failed', message: 'Could not send the routine email. Please try again.' });
      }
    } catch (e) {
      console.error(e);
      setAlert({ show: true, type: 'danger', title: 'Error', message: 'Could not send the routine email.' });
    } finally {
      setEmailing(false);
    }
  };

  const sendOneRoutine = async (teacherId, shiftId, message) => {
    try {
      const [repRes, periodRes] = await Promise.all([
        fetch(`${API_URL}/api/class-schedules/teacher-report?teacher_id=${teacherId}&shift_id=${shiftId}`, { headers: authH() }),
        fetch(`${API_URL}/api/class-periods?shift_id=${shiftId}`, { headers: authH() }),
      ]);
      if (!repRes.ok || !periodRes.ok) return { status: 'failed' };
      const repData = await repRes.json();
      const periods = (await periodRes.json()).filter(p => !p.is_break);

      const totalEntries = (repData.entries || []).length + (repData.optionals || []).length;
      if (totalEntries === 0) return { status: 'no_data' };

      const map = {};
      (repData.entries || []).forEach(e => {
        const key = `${e.day_name}_${e.period_id}`;
        if (!map[key]) map[key] = [];
        map[key].push({ subject_name: e.subject_name, className: `${e.class_name}${e.section_name ? '-' + e.section_name : ''}`, optional: false });
      });
      (repData.optionals || []).forEach(o => {
        const key = `${o.day_name}_${o.period_id}`;
        if (!map[key]) map[key] = [];
        map[key].push({ subject_name: o.subject_name, className: `${o.class_name}${o.section_name ? '-' + o.section_name : ''}`, optional: true });
      });

      const shift = shiftsRaw.find(s => String(s.id) === String(shiftId));
      const workingDays = workingDaysFor(shift);
      const teacherLabel = teacherOptions.find(t => t.value === String(teacherId))?.label
        || teachers.find(t => String(t.id) === String(teacherId))?.name
        || `Teacher #${teacherId}`;

      const title1 = `TeacherWiseRoutine-AcademicYear-${activeYear || ''}`;
      const title2 = `${teacherLabel} – ${shift?.name || ''}`;
      const html = buildTeacherRoutineHtml(title1, title2, periods, workingDays, map);

      const blob = await getHtmlPdfBlob(html);

      const formData = new FormData();
      formData.append('file', blob, `TeacherWiseRoutine-${teacherLabel}.pdf`);
      formData.append('teacher_id', teacherId);
      formData.append('shift_id', shiftId);
      if (shift?.name) formData.append('shift_label', shift.name);
      if (message) formData.append('message', message);

      const res = await fetch(`${API_URL}/api/class-schedules/email-teacher-routine`, {
        method: 'POST',
        headers: authH(),
        body: formData,
      });
      const data = await res.json();

      if (data.sent) return { status: 'sent' };
      if (data.reason === 'no_email_address') return { status: 'no_email' };
      return { status: 'failed' };
    } catch (e) {
      console.error(e);
      return { status: 'failed' };
    }
  };

  return (
    <>
      <div className="schedule-shift-bar">
        <div className="schedule-shift-left">
          <div className="schedule-shift-col">
            <label className="schedule-shift-label">Teacher Name</label>
            <SearchableSelect value={selTeacher} options={teacherOptions} placeholder="Select Teacher" onChange={setSelTeacher} />
          </div>
          <div className="schedule-shift-col">
            <label className="schedule-shift-label">Shift</label>
            <SearchableSelect value={selShift} options={shiftOptions} placeholder="Select Shift" onChange={setSelShift} />
          </div>
        </div>
        <div className="schedule-shift-btns" style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
          <Button variant="primary" disabled={loading} onClick={handleGenerate}>
            {loading ? 'Loading…' : 'Generate & Print'}
          </Button>
          <Button
            variant="outline"
            icon={Send}
            onClick={() => setShowSendModal(true)}
          >
            Send Routine to Teachers
          </Button>
        </div>
      </div>

      {!htmlContent && !loading && emptyState}

      <PdfPreviewPanel
        title={reportMeta?.title || 'Teacher Routine'}
        htmlContent={htmlContent}
        filename={reportMeta?.filename || 'TeacherRoutine.pdf'}
        onClose={() => setHtmlContent(null)}
        onDownload={handleDownload}
        downloading={downloading}
        extraActions={
          <button onClick={handleEmailToTeacher} disabled={emailing} style={{ ...previewBtnStyle, background: '#16a34a' }}>
            <Mail size={14} /> {emailing ? 'Sending…' : 'Email to Teacher'}
          </button>
        }
      />

      <SendRoutineModal
        show={showSendModal}
        onClose={() => setShowSendModal(false)}
        teacherOptions={teacherOptions}
        allTeachers={teachers}
        shiftOptions={shiftOptions}
        defaultShiftId={selShift}
        sendOneRoutine={sendOneRoutine}
      />

      <AlertModal {...alert} onClose={() => setAlert({ show: false })} />
    </>
  );
};

// ════════════════════════════════════════════════════════════════════════════════
// TAB 3 — SHIFT WISE
// ════════════════════════════════════════════════════════════════════════════════
const ShiftWiseTab = () => {
  const { activeYear } = useSchedule();
  const [shiftsRaw, setShiftsRaw] = useState([]);
  const [selShift, setSelShift] = useState('');
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [htmlContent, setHtmlContent] = useState(null);
  const [reportMeta, setReportMeta] = useState(null);
  const [alert, setAlert] = useState({ show: false });

  useEffect(() => {
    (async () => {
      try {
        const r = await fetch(`${API_URL}/api/class-shifts`, { headers: authH() });
        if (r.ok) setShiftsRaw(await r.json());
      } catch (e) { console.error(e); }
    })();
  }, []);

  const shiftOptions = shiftsRaw.map(s => ({ value: String(s.id), label: s.name }));

  const handleGenerate = async () => {
    if (!selShift) {
      return setAlert({ show: true, title: 'Required', message: 'Please select a Shift.', type: 'danger' });
    }
    setLoading(true);
    setHtmlContent(null);
    try {
      const [lookupRes, periodRes] = await Promise.all([
        fetch(`${API_URL}/api/class-schedules/lookup?shift_id=${selShift}`, { headers: authH() }),
        fetch(`${API_URL}/api/class-periods?shift_id=${selShift}`, { headers: authH() }),
      ]);
      if (!lookupRes.ok || !periodRes.ok) throw new Error('Failed to load schedule');
      const csRows = await lookupRes.json();
      const periods = (await periodRes.json()).filter(p => !p.is_break);

      if (!csRows || csRows.length === 0) {
        setAlert({ show: true, title: 'No Data', message: 'No class-section has a saved schedule under this shift.', type: 'warning' });
        setLoading(false);
        return;
      }

      const schedResults = await Promise.all(csRows.map(row => {
        const sectionParam = row.section_id ? `&section_id=${row.section_id}` : '';
        return fetch(`${API_URL}/api/class-schedules?class_id=${row.class_id}${sectionParam}`, { headers: authH() })
          .then(r => r.ok ? r.json() : { entries: [], optionals: [] });
      }));

      const classes = csRows.map((row, idx) => {
        const data = schedResults[idx];
        const map = {};
        (data.entries || []).forEach(e => {
          const key = `${e.day_name}_${e.period_id}`;
          const opts = (data.optionals || []).filter(o => o.entry_id === e.id);
          map[key] = { subject_name: e.subject_name, teacher_name: (e.teacher_name || '').trim(), optionals: opts };
        });
        return {
          label: `${row.class_name}${row.section_name ? '-' + row.section_name : ''}`,
          map,
        };
      });

      const shift = shiftsRaw.find(s => String(s.id) === String(selShift));
      const workingDays = workingDaysFor(shift);
      const shiftLabel = shift?.name || '';

      const title1 = `ShiftWiseRoutine-AcademicYear-${activeYear || ''}`;
      const title2 = `Shift: ${shiftLabel}`;

      const html = buildShiftRoutineHtml(title1, title2, periods, workingDays, classes);
      setHtmlContent(html);
      setReportMeta({
        title: `Shift Routine — ${shiftLabel}`,
        filename: `${title1}-${shiftLabel}.pdf`,
      });
    } catch (e) {
      console.error(e);
      setAlert({ show: true, title: 'Error', message: 'Failed to generate routine.', type: 'danger' });
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = async () => {
    if (!htmlContent || !reportMeta) return;
    setDownloading(true);
    try {
      await downloadHtmlAsPdf(htmlContent, reportMeta.filename);
    } catch (e) {
      console.error(e);
      setAlert({ show: true, title: 'Download Error', message: 'Could not generate PDF download.', type: 'danger' });
    } finally {
      setDownloading(false);
    }
  };

  return (
    <>
      <div className="schedule-shift-bar">
        <div className="schedule-shift-left">
          <div className="schedule-shift-col">
            <label className="schedule-shift-label">Shift</label>
            <SearchableSelect value={selShift} options={shiftOptions} placeholder="Select Shift" onChange={setSelShift} />
          </div>
        </div>
        <div className="schedule-shift-btns">
          <Button variant="primary" disabled={loading} onClick={handleGenerate}>
            {loading ? 'Loading…' : 'Generate & Print'}
          </Button>
        </div>
      </div>

      {!htmlContent && !loading && emptyState}

      <PdfPreviewPanel
        title={reportMeta?.title || 'Shift Routine'}
        htmlContent={htmlContent}
        filename={reportMeta?.filename || 'ShiftRoutine.pdf'}
        onClose={() => setHtmlContent(null)}
        onDownload={handleDownload}
        downloading={downloading}
      />

      <AlertModal {...alert} onClose={() => setAlert({ show: false })} />
    </>
  );
};

// ════════════════════════════════════════════════════════════════════════════════
// SCHEDULE REPORT PAGE (default export)
// ════════════════════════════════════════════════════════════════════════════════
const ScheduleReportPage = () => (
  <div className="module-container">
    <TabNavigation tabs={REPORT_TABS} />
    <div className="sub-tab-content" style={{ padding: '5px 20px 0' }}>
      <Routes>
        <Route index element={<Navigate to="class-section" replace />} />
        <Route path="class-section" element={<ClassSectionWiseTab />} />
        <Route path="teacher-wise" element={<TeacherWiseTab />} />
        <Route path="shift-wise" element={<ShiftWiseTab />} />
      </Routes>
    </div>
  </div>
);

export default ScheduleReportPage;