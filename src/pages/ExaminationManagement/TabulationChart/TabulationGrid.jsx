import React, { useState, useRef } from 'react';
import {
  ChevronFirst, ChevronLeft, ChevronRight, ChevronLast,
  RefreshCw, ArrowLeft, Maximize2, Save, Printer, Search
} from 'lucide-react';
import html2pdf from 'html2pdf.js';
import { useSchedule } from '../../../context/ScheduleContext';
import { StandardTabulationTemplate } from '../../../Templates/Tabulation/Standard';
import { getSubjectFullMarks, getSubjectPassMarks } from '../../../utils/tabulationUtils';

const TabulationGrid = ({ data, type = 'standard', reportKey, config }) => {
  const { results, subjects, examName, className } = data;
  const { schoolInfo, refreshData } = useSchedule();
  const [zoom, setZoom] = useState('100%');
  const [showZoom, setShowZoom] = useState(false);
  const reportRef = useRef(null);

  const activeReport = reportKey || type || 'standard';
  const isGrading = activeReport === 'Grading' || activeReport === 'modern_grading';
  const isNormalA4 = activeReport === 'Normal A4 TH_PR' || activeReport === 'terminal_report';
  const isStandard = !isGrading && !isNormalA4;

  // Pagination state for report templates
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const getScale = () => {
    if (zoom === 'Page Width') return 1.2;
    if (zoom === 'Whole Page') return 0.8;
    return parseInt(zoom) / 100;
  };

  const handleExportExcel = async () => {
    const ExcelJS = await import('exceljs');
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Tabulation');

    const totalFM = subjects.reduce((acc, s) => acc + getSubjectFullMarks(s), 0);
    const totalPM = subjects.reduce((acc, s) => acc + getSubjectPassMarks(s), 0);

    // 1. COLUMNS, HEADER ROWS & BRANDING
    let colLabels = [];
    if (isGrading) {
      colLabels = ['R.N', 'Name', 'Reg.No.'];
      subjects.forEach(() => colLabels.push('TH', 'O.G.', 'G.P.'));
      colLabels.push('F.G.', 'F.G.P.', 'Att.');
    } else if (isNormalA4) {
      colLabels = ['R.N', 'Name', 'Regd No.'];
      subjects.forEach(() => colLabels.push('TH', 'PR'));
      colLabels.push('GT', 'Per', 'Result', 'Total Fail (TH)', 'Total Fail (PR)', 'Total Fail', 'R.C', 'R.S', 'GPA', 'Att.');
    } else {
      colLabels = ['Roll No.', 'Name'];
      subjects.forEach(s => {
        const hasPr = parseFloat(s.full_pr) > 0 || parseFloat(s.pass_pr) > 0 || !!s.has_pr;
        if (hasPr) {
          colLabels.push(`${s.subject_name} (TH)`);
          colLabels.push(`${s.subject_name} (PR)`);
        } else {
          colLabels.push(s.subject_name);
        }
      });
      colLabels.push('Full Marks', 'Pass Marks', 'Obtained Marks', 'Obtained Per%', 'Division', 'Grade', 'R.C', 'R.S', 'Result', 'P.Days');
    }

    const headerRowIndex = 5;
    const dataStartRow = isStandard ? 6 : 7;
    sheet.properties.defaultRowHeight = 18;
    const freezeRows = isStandard ? headerRowIndex : headerRowIndex + 1;
    sheet.views = [{ state: 'frozen', xSplit: 0, ySplit: freezeRows }];

    const branding = [
      schoolInfo?.name || 'ACADEMIC ERP SYSTEM',
      schoolInfo?.address || '',
      `Tabulation Chart of ${className} of ${examName}`,
      ''
    ];

    branding.forEach((text, i) => {
      const row = sheet.getRow(i + 1);
      row.getCell(1).value = text;
      const lastCol = colLabels.length;
      sheet.mergeCells(i + 1, 1, i + 1, lastCol);
      row.getCell(1).alignment = { horizontal: 'center', vertical: 'middle' };
      if (i === 0) row.getCell(1).font = { bold: true, size: 14 };
      if (i === 2) row.getCell(1).font = { bold: true, size: 11 };
      row.height = i === 0 ? 24 : i === 2 ? 20 : 16;
    });

    const headerRow = sheet.getRow(headerRowIndex);
    headerRow.values = colLabels;
    headerRow.height = 22;
    headerRow.font = { bold: true, size: 10 };
    headerRow.eachCell(cell => {
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFDDEEFF' }
      };
      cell.border = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } };
      cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    });

    // Sub-headers for complex reports
    if (!isStandard) {
      const subHeaderRow = sheet.getRow(headerRowIndex + 1);
      subHeaderRow.height = 20;
      if (isGrading) {
        const subVals = ['', '', ''];
        subjects.forEach(() => subVals.push('TH', 'O.G.', 'G.P.'));
        subHeaderRow.values = [...subVals, '', '', ''];
      } else {
        const subVals = ['', '', ''];
        subjects.forEach(() => subVals.push('TH', 'PR'));
        subHeaderRow.values = [...subVals, '', '', '', '', '', '', '', '', '', ''];
      }
      subHeaderRow.font = { bold: true, size: 9 };
      subHeaderRow.eachCell(cell => {
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFEBF5FF' }
        };
        cell.border = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } };
        cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
      });

      const subCount = isGrading ? 3 : 2;
      subjects.forEach((s, i) => {
        const start = 4 + (i * subCount);
        sheet.mergeCells(headerRowIndex, start, headerRowIndex, start + subCount - 1);
      });
    }

    sheet.autoFilter = {
      from: { row: headerRowIndex, column: 1 },
      to: { row: headerRowIndex, column: colLabels.length }
    };

    // 3. STUDENT DATA
    let startRow = dataStartRow;
    results.forEach((r, idx) => {
      const row = sheet.getRow(startRow + idx);
      let values = [];
      if (isStandard) {
        values = [r.roll_no, r.name];
        subjects.forEach((s, si) => {
          const sr = r.subjectResults?.[si];
          const hasPr = parseFloat(s.full_pr) > 0 || parseFloat(s.pass_pr) > 0 || !!s.has_pr;
          if (hasPr) {
            values.push(sr?.isAbsentTh ? 'Ab' : (sr?.th !== undefined && sr?.th !== null ? sr.th : '-'));
            values.push(sr?.isAbsentPr ? 'Ab' : (sr?.pr !== undefined && sr?.pr !== null ? sr.pr : '-'));
          } else {
            values.push(sr?.isAb ? 'Ab' : (sr?.total ?? sr?.th ?? '-'));
          }
        });
        const attVal = r.present_days !== undefined && r.present_days !== null
          ? r.present_days
          : (r.presentDays !== undefined && r.presentDays !== null ? r.presentDays : (r.attendance || '0'));
        values.push(totalFM, totalPM, r.totalObtainedMarks, r.overallPercent, r.overallDivision, r.overallGrade, r.classRank, r.sectionRank, r.resultStatus, attVal);
      } else if (isGrading) {
        const attVal = r.present_days !== undefined && r.present_days !== null
          ? r.present_days
          : (r.presentDays !== undefined && r.presentDays !== null ? r.presentDays : (r.attendance || '0'));
        values = [r.roll_no, r.name, r.reg_no];
        r.subjectResults.forEach(sr => values.push(sr.th, sr.grade, sr.gp));
        values.push(r.overallGrade, r.overallGPA, attVal);
      } else {
        const attVal = r.present_days !== undefined && r.present_days !== null
          ? r.present_days
          : (r.presentDays !== undefined && r.presentDays !== null ? r.presentDays : (r.attendance || '0'));
        values = [r.roll_no, r.name, r.reg_no];
        r.subjectResults.forEach(sr => values.push(sr.th, sr.pr));
        values.push(r.totalObtainedMarks, r.overallPercent, r.resultStatus, r.failCount, 0, r.failCount, r.classRank, r.sectionRank, r.overallGPA, attVal);
      }
      row.values = values;
      row.eachCell(cell => {
        cell.border = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } };
        cell.alignment = { horizontal: 'center', vertical: 'middle' };
      });
      row.getCell(2).alignment = { horizontal: 'left', vertical: 'middle' };
    });

    const colWidths = colLabels.map((label, i) => {
      if (i === 1) return { width: 36 };
      if (label.toLowerCase().includes('name')) return { width: 30 };
      if (label.length > 20) return { width: 18 };
      return { width: 12 };
    });
    sheet.columns = colWidths;
    sheet.pageSetup = {
      paperSize: 9,
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: { left: 0.3, right: 0.3, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 }
    };

    // 4. DOWNLOAD
    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Tabulation_${className}_${examName}.xlsx`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const handleExportPDF = () => {
    const element = reportRef.current;
    if (!element) return;

    const cloneWrapper = document.createElement('div');
    cloneWrapper.style.position = 'fixed';
    cloneWrapper.style.left = '-9999px';
    cloneWrapper.style.top = '0';
    cloneWrapper.style.width = '1040px';
    cloneWrapper.style.height = 'auto';
    cloneWrapper.style.overflow = 'hidden';
    cloneWrapper.style.visibility = 'hidden';

    const clone = element.cloneNode(true);
    clone.style.transform = 'none';
    clone.style.width = '1040px';
    clone.style.maxWidth = '1040px';
    clone.style.boxSizing = 'border-box';
    clone.style.padding = '0';
    clone.style.height = 'auto';
    clone.style.minHeight = '0';

    const styleTag = document.createElement('style');
    styleTag.textContent = `
      html, body { width: 1040px !important; min-width: 1040px !important; background: transparent !important; }
      .tabulation-print-container { width: 1040px !important; max-width: 1040px !important; background: transparent !important; }
      .page-sheet { display:block !important; width: 1040px !important; max-width: 1040px !important; background: #fff !important; box-shadow: none !important; page-break-after: always !important; page-break-inside: avoid !important; }
      .page-sheet:last-child { page-break-after: auto !important; }
      table { table-layout: fixed !important; width: 100% !important; border-collapse: collapse !important; }
      thead { display: table-header-group !important; }
      tbody { display: table-row-group !important; }
      tr { page-break-inside: avoid !important; break-inside: avoid !important; }
      th, td { white-space: normal !important; word-break: break-word !important; overflow-wrap: break-word !important; font-size: 9px !important; padding: 2px 3px !important; }
    `;
    clone.prepend(styleTag);

    clone.querySelectorAll('.tabulation-print-container').forEach(container => {
      container.style.background = 'transparent';
    });
    clone.querySelectorAll('.page-sheet').forEach(page => {
      page.style.width = '1040px';
      page.style.maxWidth = '1040px';
    });

    cloneWrapper.appendChild(clone);
    document.body.appendChild(cloneWrapper);

    const opt = {
      margin: 5,
      filename: `Tabulation_${className}_${examName}.pdf`,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 1.5, useCORS: true, scrollY: 0, windowWidth: 1040 },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'landscape' },
      pagebreak: { mode: ['css', 'legacy'] }
    };

    html2pdf().from(clone).set(opt).save().then(() => {
      document.body.removeChild(cloneWrapper);
    }).catch(() => {
      document.body.removeChild(cloneWrapper);
    });
  };

  const handlePrint = () => {
    const element = reportRef.current;
    if (!element) return;

    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    printWindow.document.write('<html><head><title>Tabulation Chart</title>');

    // Copy all style sheets and tags
    const styles = document.querySelectorAll('style, link[rel="stylesheet"]');
    styles.forEach(style => {
      printWindow.document.write(style.outerHTML);
    });

    // Add printable stylesheet to force layout fit and page margins
    printWindow.document.write(`<style>
      @page {
        size: A4 landscape;
        margin: 5mm;
      }
      body {
        margin: 0;
        padding: 0;
        background: #fff;
      }
      .tabulation-print-container {
        padding: 0 !important;
        margin: 0 !important;
        background: #fff !important;
      }
      .page-sheet {
        box-shadow: none !important;
        margin: 0 auto 20px auto !important;
        page-break-after: always !important;
        page-break-inside: avoid !important;
      }
      .page-sheet:last-child {
        page-break-after: avoid !important;
      }
      @media print {
        .page-sheet {
          margin: 0 !important;
          page-break-after: always !important;
        }
        .page-sheet:last-child {
          page-break-after: avoid !important;
        }
      }
    </style>`);

    printWindow.document.write('</head><body>');
    printWindow.document.write(element.innerHTML);
    printWindow.document.write('</body></html>');
    printWindow.document.close();

    // Trigger printing once loaded
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
      printWindow.close();
    }, 500);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0', height: '100%', overflow: 'hidden' }}>
      <ReportToolbar
        totalPages={totalPages}
        currentPage={currentPage}
        setCurrentPage={setCurrentPage}
        zoom={zoom}
        setZoom={setZoom}
        showZoom={showZoom}
        setShowZoom={setShowZoom}
        onRefresh={refreshData}
        onExportExcel={handleExportExcel}
        onExportPDF={handleExportPDF}
        onPrint={handlePrint}
      />

      <div style={{
        flex: 1,
        background: '#f1f5f9',
        padding: '30px 20px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        overflow: 'auto'
      }}>
        <div
          ref={reportRef}
          style={{
            transform: `scale(${getScale()})`,
            transformOrigin: 'top center',
            transition: 'transform 0.2s ease',
            marginBottom: '100px'
          }}
        >
          {isGrading ? (
            <GradingReport results={results} subjects={subjects} examName={examName} className={className} schoolInfo={schoolInfo} config={config} />
          ) : isNormalA4 ? (
            <NormalA4Report results={results} subjects={subjects} examName={examName} className={className} schoolInfo={schoolInfo} config={config} />
          ) : (
            <StandardTabulationTemplate results={results} subjects={subjects} examName={examName} className={className} schoolInfo={schoolInfo} config={config} currentPage={currentPage} onPageCount={setTotalPages} />
          )}
        </div>
      </div>
    </div>
  );
};

const ReportToolbar = ({ totalPages = 1, currentPage = 1, setCurrentPage, zoom, setZoom, showZoom, setShowZoom, onRefresh, onExportExcel, onExportPDF, onPrint }) => {
  const [showExport, setShowExport] = useState(false);
  const [findText, setFindText] = useState('');

  const zoomOptions = ['Page Width', 'Whole Page', '50%', '75%', '100%', '150%', '200%'];

  const handleFind = (e) => {
    if (e.key === 'Enter' || !e.key) {
      window.find(findText);
    }
  };

  const goFirst = () => setCurrentPage(1);
  const goPrev = () => setCurrentPage(prev => Math.max(1, prev - 1));
  const goNext = () => setCurrentPage(prev => Math.min(totalPages, prev + 1));
  const goLast = () => setCurrentPage(totalPages);

  return (
    <div className="no-print" style={{
      background: '#fff',
      border: '1px solid #d1d5db',
      height: '42px',
      display: 'flex',
      alignItems: 'center',
      padding: '0 10px',
      gap: '2px',
      boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.05)',
      position: 'relative',
      zIndex: 1000
    }}>
      <ToolbarBtn icon={<ChevronFirst size={16} />} disabled={currentPage <= 1} onClick={goFirst} />
      <ToolbarBtn icon={<ChevronLeft size={16} />} disabled={currentPage <= 1} onClick={goPrev} />
      <div style={{ display: 'flex', alignItems: 'center', gap: '5px', margin: '0 8px', fontSize: '12px', color: '#374151' }}>
        <input
          type="text"
          value={currentPage}
          onChange={e => setCurrentPage(Number(e.target.value) || 1)}
          style={{
            width: '32px',
            height: '18px',
            textAlign: 'center',
            border: '1px solid #cbd5e1',
            outline: 'none',
            fontSize: '11px',
            background: '#fff'
          }}
        />
        <span>of {totalPages}</span>
      </div>
      <ToolbarBtn icon={<ChevronRight size={16} />} disabled={currentPage >= totalPages} onClick={goNext} />
      <ToolbarBtn icon={<ChevronLast size={16} />} disabled={currentPage >= totalPages} onClick={goLast} />

      <div style={dividerStyle} />

      <ToolbarBtn icon={<RefreshCw size={14} />} onClick={onRefresh} title="Refresh Data" />
      <ToolbarBtn icon={<ArrowLeft size={16} />} onClick={() => window.history.back()} title="Go Back" />

      <div style={dividerStyle} />

      {/* Zoom dropdown */}
      <div style={{ position: 'relative' }}>
        <div
          onClick={() => setShowZoom(!showZoom)}
          style={{
            height: '24px',
            minWidth: '90px',
            fontSize: '12px',
            border: '1px solid #cbd5e1',
            padding: '0 8px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: '#fff',
            cursor: 'pointer',
            margin: '0 5px',
            borderRadius: '2px'
          }}
        >
          {zoom}
          <div style={{ width: '0', height: '0', borderLeft: '3px solid transparent', borderRight: '3px solid transparent', borderTop: '4px solid #4b5563', marginLeft: '4px' }} />
        </div>

        {showZoom && (
          <div style={{
            position: 'absolute',
            top: '28px',
            left: '5px',
            background: '#fff',
            border: '1px solid #d1d5db',
            boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)',
            borderRadius: '4px',
            width: '110px',
            zIndex: 2000,
            overflow: 'hidden'
          }}>
            {zoomOptions.map(opt => (
              <div
                key={opt}
                style={{
                  ...exportItemStyle,
                  background: zoom === opt ? '#0583ad' : 'transparent',
                  color: zoom === opt ? '#fff' : '#374151'
                }}
                onMouseEnter={e => { if (zoom !== opt) e.target.style.background = '#f3f4f6'; }}
                onMouseLeave={e => { if (zoom !== opt) e.target.style.background = 'transparent'; }}
                onClick={() => { setZoom(opt); setShowZoom(false); }}
              >
                {opt}
              </div>
            ))}
          </div>
        )}
      </div>

      <ToolbarBtn icon={<Maximize2 size={14} />} onClick={() => setZoom('100%')} title="Reset Zoom" />

      <div style={dividerStyle} />

      <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
        <ToolbarBtn icon={<Save size={16} />} onClick={() => setShowExport(!showExport)} title="Export" />
        <div
          onClick={() => setShowExport(!showExport)}
          style={{ width: '0', height: '0', borderLeft: '3px solid transparent', borderRight: '3px solid transparent', borderTop: '4px solid #4b5563', marginLeft: '-4px', marginTop: '2px', cursor: 'pointer' }}
        />

        {showExport && (
          <div style={{
            position: 'absolute',
            top: '35px',
            left: '0',
            background: '#fff',
            border: '1px solid #d1d5db',
            boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)',
            borderRadius: '4px',
            width: '120px',
            zIndex: 2000,
            overflow: 'hidden'
          }}>
            <div
              style={exportItemStyle}
              onMouseEnter={e => { e.target.style.background = '#0583ad'; e.target.style.color = '#fff'; }}
              onMouseLeave={e => { e.target.style.background = 'transparent'; e.target.style.color = '#374151'; }}
              onClick={() => { onExportExcel(); setShowExport(false); }}
            >Excel (.xlsx)</div>
            <div
              style={exportItemStyle}
              onMouseEnter={e => { e.target.style.background = '#0583ad'; e.target.style.color = '#fff'; }}
              onMouseLeave={e => { e.target.style.background = 'transparent'; e.target.style.color = '#374151'; }}
              onClick={() => { onExportPDF(); setShowExport(false); }}
            >PDF Document</div>
          </div>
        )}
      </div>

      <div style={dividerStyle} />

      <ToolbarBtn icon={<Printer size={16} />} onClick={onPrint} title="Print" />

      <div style={dividerStyle} />

      <div style={{ display: 'flex', alignItems: 'center', border: '1px solid #cbd5e1', height: '24px', marginLeft: '5px', padding: '0 5px', background: '#fff' }}>
        <input
          type="text"
          value={findText}
          onChange={e => setFindText(e.target.value)}
          onKeyDown={handleFind}
          style={{ border: 'none', outline: 'none', fontSize: '11px', width: '100px' }}
        />
        <div style={{ width: '1px', height: '14px', background: '#e5e7eb', margin: '0 5px' }} />
        <span
          style={{ fontSize: '11px', color: '#6b7280', cursor: 'pointer' }}
          onClick={() => handleFind({})}
        >Find</span>
        <span style={{ margin: '0 4px', color: '#e5e7eb' }}>|</span>
        <span
          style={{ fontSize: '11px', color: '#6b7280', cursor: 'pointer' }}
          onClick={() => window.find(findText, false, false, true)}
        >Next</span>
      </div>
    </div>
  );
};

const exportItemStyle = {
  padding: '8px 12px',
  fontSize: '12px',
  color: '#374151',
  cursor: 'pointer',
  transition: 'background 0.2s'
};

const ToolbarBtn = ({ icon, onClick, disabled, title }) => (
  <button
    onClick={onClick}
    disabled={disabled}
    title={title}
    style={{
      width: '30px',
      height: '30px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'transparent',
      border: 'none',
      cursor: disabled ? 'default' : 'pointer',
      color: disabled ? '#d1d5db' : '#4b5563',
      borderRadius: '2px',
      transition: 'background 0.2s'
    }}
    onMouseEnter={(e) => !disabled && (e.currentTarget.style.background = '#f3f4f6')}
    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
  >
    {icon}
  </button>
);

const dividerStyle = { width: '1px', height: '24px', background: '#e5e7eb', margin: '0 5px' };

/**
 * REPORT: GRADING
 */
const GradingReport = ({ results, subjects, examName, className, schoolInfo }) => {
  return (
    <div style={reportContainerStyle}>
      <ReportHeader examName={examName} className={className} schoolInfo={schoolInfo} />
      <div style={{ overflowX: 'auto' }}>
        <table style={tableStyle}>
          <thead>
            <tr>
              <th rowSpan="2" style={thStyle}>R.N</th>
              <th rowSpan="2" style={{ ...thStyle, textAlign: 'left', minWidth: '180px' }}>Name</th>
              <th rowSpan="2" style={thStyle}>Reg.No.</th>
              {subjects.map(s => (
                <th key={s.subject_id} colSpan="3" style={thStyle}>{s.subject_name}</th>
              ))}
              <th style={thStyle}>F.G.</th>
              <th style={thStyle}>F.G.P.</th>
              <th style={thStyle}>Att.</th>
            </tr>
            <tr>
              {subjects.map(s => (
                <React.Fragment key={`sub-${s.subject_id}`}>
                  <th style={thSubStyle}>TH</th>
                  <th style={thSubStyle}>O.G.</th>
                  <th style={thSubStyle}>G.P.</th>
                </React.Fragment>
              ))}
              <th colSpan="3"></th>
            </tr>
          </thead>
          <tbody>
            {results.map((r, idx) => (
              <tr key={r.student_id} style={{ background: idx % 2 === 0 ? '#fff' : '#f8fafc' }}>
                <td style={tdStyle}>{r.roll_no}</td>
                <td style={{ ...tdStyle, textAlign: 'left', fontWeight: '700' }}>{r.name}</td>
                <td style={tdStyle}>{r.reg_no}</td>
                {r.subjectResults.map(sr => (
                  <React.Fragment key={sr.subject_id}>
                    <td style={tdStyle}>{sr.th}</td>
                    <td style={{ ...tdStyle, color: sr.isFail ? 'red' : 'inherit' }}>{sr.grade}</td>
                    <td style={tdStyle}>{sr.gp}</td>
                  </React.Fragment>
                ))}
                <td style={{ ...tdStyle, fontWeight: '700' }}>{r.overallGrade}</td>
                <td style={{ ...tdStyle, fontWeight: '700' }}>{r.overallGPA}</td>
                <td style={tdStyle}>{r.present_days ?? r.presentDays ?? r.attendance ?? '0'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

/**
 * REPORT: NORMAL A4 TH_PR
 */
const NormalA4Report = ({ results, subjects, examName, className, schoolInfo }) => {
  return (
    <div style={reportContainerStyle}>
      <ReportHeader examName={examName} className={className} schoolInfo={schoolInfo} />
      <div style={{ overflowX: 'auto' }}>
        <table style={tableStyle}>
          <thead>
            <tr>
              <th rowSpan="4" style={thStyle}>R.N</th>
              <th rowSpan="4" style={{ ...thStyle, textAlign: 'left', minWidth: '180px' }}>Name</th>
              <th rowSpan="4" style={thStyle}>Regd No.</th>
              <th colSpan={subjects.length} style={thStyle}>Compulsory</th>
              <th rowSpan="4" style={thStyle}>GT</th>
              <th rowSpan="4" style={thStyle}>Per</th>
              <th rowSpan="4" style={thStyle}>Result</th>
              <th colSpan="3" style={thStyle}>Total Fail</th>
              <th rowSpan="4" style={thStyle}>R.C</th>
              <th rowSpan="4" style={thStyle}>R.S</th>
              <th rowSpan="4" style={thStyle}>GPA</th>
              <th rowSpan="4" style={thStyle}>Att.</th>
            </tr>
            <tr>
              {subjects.map(s => <th key={s.subject_id} style={thStyle}>{s.subject_name}</th>)}
              <th rowSpan="3" style={thSubStyle}>TH</th>
              <th rowSpan="3" style={thSubStyle}>PR</th>
              <th rowSpan="3" style={thSubStyle}>Total</th>
            </tr>
            <tr>
              {subjects.map(s => <th key={`sub-th-${s.subject_id}`} style={thSubStyle}>TH</th>)}
            </tr>
            <tr>
              {subjects.map(s => <th key={`sub-fm-${s.subject_id}`} style={thSubStyle}>{parseFloat(s.full_th) + parseFloat(s.full_pr)}</th>)}
            </tr>
          </thead>
          <tbody>
            {results.map((r, idx) => (
              <tr key={r.student_id} style={{ background: idx % 2 === 0 ? '#fff' : '#f8fafc' }}>
                <td style={tdStyle}>{r.roll_no}</td>
                <td style={{ ...tdStyle, textAlign: 'left', fontWeight: '700' }}>{r.name}</td>
                <td style={tdStyle}>{r.reg_no}</td>
                {r.subjectResults.map(sr => (
                  <td key={sr.subject_id} style={{ ...tdStyle, color: sr.isFail ? 'red' : 'inherit' }}>
                    {sr.total}
                  </td>
                ))}
                <td style={{ ...tdStyle, fontWeight: '700' }}>{r.totalObtainedMarks}</td>
                <td style={tdStyle}>{r.overallPercent}</td>
                <td style={{ ...tdStyle, fontWeight: '800', color: r.resultStatus === 'FAIL' ? 'red' : '#059669' }}>{r.resultStatus}</td>
                <td style={tdStyle}>{r.failCount}</td>
                <td style={tdStyle}>0</td>
                <td style={tdStyle}>{r.failCount}</td>
                <td style={tdStyle}>{r.classRank}</td>
                <td style={tdStyle}>{r.sectionRank}</td>
                <td style={tdStyle}>{r.overallGPA}</td>
                <td style={tdStyle}>{r.present_days ?? r.presentDays ?? r.attendance ?? '0'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

const ReportHeader = ({ examName, className, schoolInfo }) => (
  <div style={{ textAlign: 'center', marginBottom: '35px', fontFamily: '"Times New Roman", Times, serif', color: '#000' }}>
    <h2 style={{ margin: '0', fontSize: '24px', fontWeight: '900', textTransform: 'uppercase' }}>
      {schoolInfo?.name || 'SCHOOL NAME NOT CONFIGURED'}
    </h2>
    <p style={{ margin: '8px 0', fontSize: '15px', fontWeight: '700' }}>
      {schoolInfo?.address || 'Kalaiya-2, Dohari (Bara), Nepal'}
    </p>
    <div style={{ margin: '20px auto', width: 'fit-content', borderBottom: '1.5px solid #000', paddingBottom: '4px' }}>
      <h3 style={{ margin: '0', fontSize: '16px', fontWeight: '800' }}>
        Tabulation Chart of {className} of {examName}
      </h3>
    </div>
  </div>
);

// --- Styles ---
const reportContainerStyle = {
  background: '#fff',
  padding: '60px',
  minWidth: 'fit-content',
  margin: '0 auto',
  color: '#000'
};

const tableStyle = {
  width: '100%',
  borderCollapse: 'collapse',
  fontSize: '13px',
  color: '#000',
  fontFamily: '"Times New Roman", Times, serif',
  border: '1.5px solid #000'
};

const thStyle = {
  border: '1px solid #000',
  padding: '10px 6px',
  textAlign: 'center',
  fontWeight: '800',
  background: '#fff',
  whiteSpace: 'nowrap'
};

const thSubStyle = {
  border: '1px solid #000',
  padding: '6px',
  textAlign: 'center',
  fontWeight: '700',
  fontSize: '11px',
  background: '#fff'
};

const tdStyle = {
  border: '1px solid #000',
  padding: '8px 6px',
  textAlign: 'center',
  whiteSpace: 'nowrap'
};

const nameTdStyle = {
  ...tdStyle,
  textAlign: 'left',
  minWidth: '220px',
  fontWeight: '600'
};

export default TabulationGrid;