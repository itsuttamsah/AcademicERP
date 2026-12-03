/**
 * Tabulation Template: Standard
 *
 * Layout: Landscape A4
 * Formatted for school tabulation sheets with school branding.
 * If a subject has Theory (TH) and Practical (PR), both are shown side-by-side with appropriate subheaders.
 */
import React from 'react';
import { getSubjectFullMarks, getSubjectPassMarks } from '../../utils/tabulationUtils';

export const templateMeta = {
  id: 'standard',
  label: 'Standard',
  type: 'Normal',
};

const ROWS_PER_PAGE = 22; // Standard 22 students per A4 landscape sheet

// Helper to chunk array
const chunkArray = (arr, size) => {
  const chunks = [];
  for (let i = 0; i < arr.length; i += size) {
    chunks.push(arr.slice(i, i + size));
  }
  return chunks;
};

// Rebalance final pages to prevent lonely orphan rows
const paginateResults = (results, rowsPerPage) => {
  if (!results || results.length === 0) return [[]];
  const fullPages = Math.ceil(results.length / rowsPerPage);
  const remainder = results.length % rowsPerPage;
  const isOrphan = fullPages > 1 && remainder > 0 && remainder < rowsPerPage * 0.3;
  if (!isOrphan) return chunkArray(results, rowsPerPage);
  const lastTwoTotal = rowsPerPage + remainder;
  const secondLastCount = Math.ceil(lastTwoTotal / 2);
  const priorResults = results.slice(0, results.length - lastTwoTotal);
  const secondLastPage = results.slice(results.length - lastTwoTotal, results.length - lastTwoTotal + secondLastCount);
  const lastPage = results.slice(results.length - lastTwoTotal + secondLastCount);
  return [...chunkArray(priorResults, rowsPerPage), secondLastPage, lastPage];
};

export const subjectHasPr = (s = {}) => {
  const fullPr = parseFloat(s.full_pr) || 0;
  const passPr = parseFloat(s.pass_pr) || 0;
  return fullPr > 0 || passPr > 0 || !!s.has_pr;
};

export const StandardTabulationTemplate = ({
  results = [],
  subjects = [],
  examName = '',
  className = '',
  schoolInfo = {},
  config = {},
  currentPage = 1,
  onPageCount,
  pageRefs
}) => {
  const totalFM = subjects.reduce((acc, s) => acc + getSubjectFullMarks(s), 0);
  const totalPM = subjects.reduce((acc, s) => acc + getSubjectPassMarks(s), 0);

  // Check if any subject in the exam has practical components
  const hasAnyPractical = subjects.some(subjectHasPr);

  // Summary statistics
  const totalStudents = results.length;
  const passCount = results.filter(r => r.resultStatus !== 'FAIL' && r.resultStatus !== 'F').length;
  const failCount = totalStudents - passCount;
  const passPercent = totalStudents > 0 ? ((passCount / totalStudents) * 100).toFixed(1) : '0.0';

  // Highest / Lowest marks per subject (handles TH and PR breakdown)
  const subjectStats = subjects.map((s, si) => {
    const hasPr = subjectHasPr(s);
    if (hasPr) {
      const thMarks = results
        .map(r => r.subjectResults?.[si])
        .filter(sr => sr && !sr.isAb && !sr.isAbsentTh && sr.th !== '-' && sr.th !== undefined && sr.th !== null)
        .map(sr => parseFloat(sr.obtain_th !== undefined && sr.obtain_th !== null ? sr.obtain_th : sr.th) || 0);
      const prMarks = results
        .map(r => r.subjectResults?.[si])
        .filter(sr => sr && !sr.isAb && !sr.isAbsentPr && sr.pr !== '-' && sr.pr !== undefined && sr.pr !== null)
        .map(sr => parseFloat(sr.obtain_pr !== undefined && sr.obtain_pr !== null ? sr.obtain_pr : sr.pr) || 0);
      return {
        hasPr: true,
        highestTh: thMarks.length ? Math.max(...thMarks) : '-',
        lowestTh: thMarks.length ? Math.min(...thMarks) : '-',
        highestPr: prMarks.length ? Math.max(...prMarks) : '-',
        lowestPr: prMarks.length ? Math.min(...prMarks) : '-',
      };
    } else {
      const marks = results
        .map(r => r.subjectResults?.[si])
        .filter(sr => sr && !sr.isAb && sr.total !== '-' && sr.total !== undefined && sr.total !== null)
        .map(sr => parseFloat(sr.total ?? sr.th) || 0);
      return {
        hasPr: false,
        highest: marks.length ? Math.max(...marks) : '-',
        lowest: marks.length ? Math.min(...marks) : '-',
      };
    }
  });

  const pages = paginateResults(results, ROWS_PER_PAGE);
  const localRefs = React.useRef([]);

  React.useEffect(() => {
    if (typeof onPageCount === 'function') {
      onPageCount(pages.length);
    }
  }, [pages.length, onPageCount]);

  // Scroll to target page when currentPage changes
  React.useEffect(() => {
    const idx = Math.max(0, Math.min(currentPage - 1, pages.length - 1));
    const ref = (pageRefs || localRefs).current[idx];
    if (ref) {
      ref.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [currentPage, pages.length, pageRefs]);

  const refs = pageRefs || localRefs;

  return (
    <div className="tabulation-print-container" style={containerStyle}>
      <style>{`
        @media print {
          html, body, #root, .main-container, .content-wrapper, .page-content, .module-container, .sub-tab-content {
            margin: 0 !important; padding: 0 !important; border: none !important;
            width: 100% !important; height: auto !important; min-height: 0 !important;
            background: transparent !important; box-shadow: none !important;
            display: block !important; position: static !important;
          }
          .sidebar, .header-stack, .no-print, #global-page-loader, button, input { display: none !important; }
          .tabulation-print-container { margin: 0 !important; padding: 0 !important; width: 100% !important; max-width: 100% !important; display: block !important; background: transparent !important; }
          table { table-layout: fixed !important; width: 100% !important; border-collapse: collapse !important; }
          thead { display: table-header-group !important; }
          tbody { display: table-row-group !important; }
          tr { page-break-inside: avoid !important; break-inside: avoid !important; }
          th, td { word-break: break-word !important; overflow-wrap: break-word !important; white-space: normal !important; font-size: 9px !important; padding: 2px 3px !important; }
          .page-sheet { display: block !important; box-shadow: none !important; margin: 0 !important; padding: 8mm 6mm !important; width: 100% !important; max-width: 100% !important; height: auto !important; page-break-after: always !important; page-break-inside: avoid !important; box-sizing: border-box !important; background: #fff !important; border: none !important; }
          .page-sheet:last-child { page-break-after: auto !important; }
        }
      `}</style>

      {pages.map((pageRows, idx) => {
        const isLastPage = idx === pages.length - 1;
        return (
          <div key={idx} ref={el => { refs.current[idx] = el; }} style={pageSheetStyle} className="page-sheet">
            {/* Header */}
            <div style={headerStyle}>
              <div style={schoolNameStyle}>{schoolInfo?.name || 'SCHOOL NAME'}</div>
              <div style={addressStyle}>{schoolInfo?.address || 'Address, Nepal'}</div>
              <div style={examTitleStyle}>Tabulation Of Class :- {className} of exam {examName}</div>
            </div>

            {/* Table */}
            <table style={tableStyle}>
              <thead>
                <tr style={{ height: hasAnyPractical ? '26px' : '32px' }}>
                  <th rowSpan={hasAnyPractical ? 2 : 1} style={{ ...thBase, width: '50px', minWidth: '45px' }}>Std ID</th>
                  <th rowSpan={hasAnyPractical ? 2 : 1} style={{ ...thBase, width: '28px', minWidth: '28px' }}>S.N</th>
                  <th rowSpan={hasAnyPractical ? 2 : 1} style={{ ...thBase, textAlign: 'left', width: '150px', minWidth: '120px', maxWidth: '180px' }}>Name</th>
                  {subjects.map(s => {
                    const hasPr = subjectHasPr(s);
                    return (
                      <th
                        key={s.subject_id}
                        colSpan={hasPr ? 2 : 1}
                        rowSpan={hasPr ? 1 : 2}
                        style={{
                          ...thBase,
                          minWidth: hasPr ? '56px' : '36px',
                        }}
                      >
                        {s.subject_name}
                      </th>
                    );
                  })}
                  <th rowSpan={hasAnyPractical ? 2 : 1} style={{ ...thBase, width: '50px', minWidth: '44px', whiteSpace: 'normal', lineHeight: '1.1' }}>Full<br />Marks</th>
                  <th rowSpan={hasAnyPractical ? 2 : 1} style={{ ...thBase, width: '50px', minWidth: '44px', whiteSpace: 'normal', lineHeight: '1.1' }}>Pass<br />Marks</th>
                  <th rowSpan={hasAnyPractical ? 2 : 1} style={thBase}>Obtained Marks</th>
                  <th rowSpan={hasAnyPractical ? 2 : 1} style={thBase}>Obtained Per%</th>
                  <th rowSpan={hasAnyPractical ? 2 : 1} style={{ ...thBase, width: '65px', minWidth: '60px' }}>Division</th>
                  <th rowSpan={hasAnyPractical ? 2 : 1} style={thBase}>Grade</th>
                  <th rowSpan={hasAnyPractical ? 2 : 1} style={{ ...thBase, minWidth: '28px' }} title="Rank In Class">R.C</th>
                  <th rowSpan={hasAnyPractical ? 2 : 1} style={{ ...thBase, minWidth: '28px' }} title="Rank In Section">R.S</th>
                  <th rowSpan={hasAnyPractical ? 2 : 1} style={thBase}>Result</th>
                  <th rowSpan={hasAnyPractical ? 2 : 1} style={thBase}>P.Days</th>
                </tr>

                {/* Sub-header row for subjects with Practical */}
                {hasAnyPractical && (
                  <tr style={{ height: '18px' }}>
                    {subjects.map(s => {
                      if (!subjectHasPr(s)) return null;
                      return (
                        <React.Fragment key={`sub-subhdr-${s.subject_id}`}>
                          <th style={{ ...thBase, fontSize: '8px', padding: '1px 2px', minWidth: '28px', background: '#f8fafc' }}>TH</th>
                          <th style={{ ...thBase, fontSize: '8px', padding: '1px 2px', minWidth: '28px', background: '#f8fafc' }}>PR</th>
                        </React.Fragment>
                      );
                    })}
                  </tr>
                )}
              </thead>

              <tbody>
                {pageRows.map((r) => {
                  const isFail = r.resultStatus === 'FAIL' || r.resultStatus === 'F';
                  return (
                    <tr key={r.student_id || r.roll_no} style={{ height: '22px' }}>
                      <td style={tdCenter}>{r.student_id || r.roll_no}</td>
                      <td style={tdCenter}>{r.roll_no}</td>
                      <td style={tdName}>{r.name}</td>
                      {subjects.map((s, si) => {
                        const sr = r.subjectResults?.[si];
                        const hasPr = subjectHasPr(s);

                        if (hasPr) {
                          const passTh = parseFloat(s.pass_th) || 0;
                          const passPr = parseFloat(s.pass_pr) || 0;
                          const isFailTh = sr?.isFail && (passTh > 0 && parseFloat(sr?.th) < passTh);
                          const isFailPr = sr?.isFail && (passPr > 0 && parseFloat(sr?.pr) < passPr);

                          return (
                            <React.Fragment key={s.subject_id}>
                              <td style={{ ...tdCenter, color: (sr?.isAbsentTh || isFailTh) ? '#dc2626' : '#000', fontWeight: (sr?.isAbsentTh || isFailTh) ? '700' : '400', fontSize: '8.5px', padding: '2px 1px' }}>
                                {sr?.isAbsentTh ? (config?.absentSymbol || '*') : (sr?.th !== undefined && sr?.th !== null ? sr.th : '-')}
                              </td>
                              <td style={{ ...tdCenter, color: (sr?.isAbsentPr || isFailPr) ? '#dc2626' : '#000', fontWeight: (sr?.isAbsentPr || isFailPr) ? '700' : '400', fontSize: '8.5px', padding: '2px 1px' }}>
                                {sr?.isAbsentPr ? (config?.absentSymbol || '*') : (sr?.pr !== undefined && sr?.pr !== null ? sr.pr : '-')}
                              </td>
                            </React.Fragment>
                          );
                        }

                        return (
                          <td key={s.subject_id} style={{ ...tdCenter, color: sr?.isFail ? '#dc2626' : '#000', fontWeight: sr?.isFail ? '700' : '400' }}>
                            {sr?.isAb ? (config?.absentSymbol || '*') : (sr?.total ?? sr?.th ?? '-')}
                          </td>
                        );
                      })}
                      <td style={tdCenter}>{totalFM}</td>
                      <td style={tdCenter}>{totalPM}</td>
                      <td style={{ ...tdCenter, fontWeight: '700' }}>{r.totalObtainedMarks}</td>
                      <td style={tdCenter}>{r.overallPercent}</td>
                      <td style={{ ...tdCenter, color: isFail ? '#dc2626' : '#000' }}>{r.overallDivision}</td>
                      <td style={tdCenter}>{r.overallGrade}</td>
                      <td style={tdCenter}>{r.classRank}</td>
                      <td style={tdCenter}>{r.sectionRank}</td>
                      <td style={{ ...tdCenter, fontWeight: '800', color: isFail ? '#dc2626' : '#15803d' }}>{r.resultStatus}</td>
                      <td style={tdCenter}>
                        {r.present_days !== undefined && r.present_days !== null
                          ? r.present_days
                          : (r.presentDays !== undefined && r.presentDays !== null
                            ? r.presentDays
                            : (r.attendance || '0'))}
                      </td>
                    </tr>
                  );
                })}
              </tbody>

              {/* Summary footer on last page */}
              {isLastPage && (
                <tfoot>
                  <tr style={{ background: '#f0fdf4' }}>
                    <td colSpan={3} style={{ ...tdCenter, fontWeight: '800', fontSize: '10px' }}>HIGHEST MARKS</td>
                    {subjects.map((s, i) => {
                      const ss = subjectStats[i];
                      if (ss.hasPr) {
                        return (
                          <React.Fragment key={`hi-${s.subject_id}`}>
                            <td style={{ ...tdCenter, fontWeight: '700', color: '#15803d', fontSize: '8.5px', padding: '2px 1px' }}>{ss.highestTh}</td>
                            <td style={{ ...tdCenter, fontWeight: '700', color: '#15803d', fontSize: '8.5px', padding: '2px 1px' }}>{ss.highestPr}</td>
                          </React.Fragment>
                        );
                      }
                      return (
                        <td key={`hi-${s.subject_id}`} style={{ ...tdCenter, fontWeight: '700', color: '#15803d', fontSize: '8.5px' }}>{ss.highest}</td>
                      );
                    })}
                    <td colSpan={10} style={tdCenter}></td>
                  </tr>
                  <tr style={{ background: '#fef2f2' }}>
                    <td colSpan={3} style={{ ...tdCenter, fontWeight: '800', fontSize: '10px' }}>LOWEST MARKS</td>
                    {subjects.map((s, i) => {
                      const ss = subjectStats[i];
                      if (ss.hasPr) {
                        return (
                          <React.Fragment key={`lo-${s.subject_id}`}>
                            <td style={{ ...tdCenter, fontWeight: '700', color: '#dc2626', fontSize: '8.5px', padding: '2px 1px' }}>{ss.lowestTh}</td>
                            <td style={{ ...tdCenter, fontWeight: '700', color: '#dc2626', fontSize: '8.5px', padding: '2px 1px' }}>{ss.lowestPr}</td>
                          </React.Fragment>
                        );
                      }
                      return (
                        <td key={`lo-${s.subject_id}`} style={{ ...tdCenter, fontWeight: '700', color: '#dc2626', fontSize: '8.5px' }}>{ss.lowest}</td>
                      );
                    })}
                    <td colSpan={10} style={tdCenter}></td>
                  </tr>
                </tfoot>
              )}
            </table>

            {/* Summary statistics + signatures (last page only) */}
            {isLastPage && (
              <>
                <div style={summaryBarStyle}>
                  <div style={summaryItemStyle}>
                    <span style={summaryLabelStyle}>Total Students</span>
                    <span style={summaryValueStyle}>{totalStudents}</span>
                  </div>
                  <div style={summaryItemStyle}>
                    <span style={summaryLabelStyle}>Pass</span>
                    <span style={{ ...summaryValueStyle, color: '#15803d' }}>{passCount}</span>
                  </div>
                  <div style={summaryItemStyle}>
                    <span style={summaryLabelStyle}>Fail</span>
                    <span style={{ ...summaryValueStyle, color: '#dc2626' }}>{failCount}</span>
                  </div>
                  <div style={summaryItemStyle}>
                    <span style={summaryLabelStyle}>Pass %</span>
                    <span style={{ ...summaryValueStyle, color: '#0082a6' }}>{passPercent}%</span>
                  </div>
                </div>
                <div style={signatureRowStyle}>
                  {['Class Teacher', 'Exam Coordinator', 'Principal Sign'].map(label => (
                    <div key={label} style={signatureBlockStyle}>
                      <div style={signatureLineStyle}></div>
                      <span style={signatureLabelStyle}>{label}</span>
                    </div>
                  ))}
                </div>
              </>
            )}

            {/* Page number */}
            <div style={pageNumberStyle}>Page {idx + 1} of {pages.length}</div>
          </div>
        );
      })}
    </div>
  );
};

// Styles
const containerStyle = {
  background: '#f1f5f9',
  padding: '10px 0',
  width: '100%',
};

const pageSheetStyle = {
  background: '#fff',
  width: '100%',
  maxWidth: '1123px',
  minHeight: '794px',
  padding: '10px 14px 28px 14px',
  margin: '0 auto 25px auto',
  boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1), 0 2px 4px -1px rgba(0,0,0,0.06)',
  position: 'relative',
  boxSizing: 'border-box',
};

const headerStyle = {
  textAlign: 'center',
  marginBottom: '6px',
};

const schoolNameStyle = {
  fontSize: '17px',
  fontWeight: '900',
  textTransform: 'uppercase',
  letterSpacing: '0.5px',
  lineHeight: '1.3',
  fontFamily: '"Times New Roman", Times, serif',
};

const addressStyle = {
  fontSize: '12px',
  fontWeight: '600',
  margin: '2px 0',
  fontFamily: '"Times New Roman", Times, serif',
};

const examTitleStyle = {
  fontSize: '12px',
  fontWeight: '800',
  margin: '3px 0 4px',
  borderBottom: '1.5px solid #000',
  display: 'inline-block',
  paddingBottom: '1px',
  fontFamily: '"Times New Roman", Times, serif',
};

const tableStyle = {
  width: '100%',
  tableLayout: 'fixed',
  borderCollapse: 'collapse',
  fontSize: '8.5px',
  color: '#000',
  fontFamily: '"Times New Roman", Times, serif',
};

const thBase = {
  border: '1px solid #000',
  padding: '2px 3px',
  textAlign: 'center',
  fontWeight: '800',
  background: '#fff',
  whiteSpace: 'normal',
  wordBreak: 'break-word',
  overflowWrap: 'break-word',
  lineHeight: '1.1',
  fontSize: '9px',
};

const tdCenter = {
  border: '1px solid #000',
  padding: '2px 2px',
  textAlign: 'center',
  whiteSpace: 'normal',
  fontSize: '9px',
  lineHeight: '1.2',
  verticalAlign: 'middle',
};

const tdName = {
  ...tdCenter,
  textAlign: 'left',
  fontWeight: '600',
  paddingLeft: '4px',
};

const summaryBarStyle = {
  display: 'flex',
  justifyContent: 'center',
  gap: '40px',
  margin: '6px 0 4px',
  padding: '4px 0',
  borderTop: '1.5px solid #000',
  borderBottom: '1.5px solid #000',
};

const summaryItemStyle = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: '1px',
};

const summaryLabelStyle = {
  fontSize: '10px',
  fontWeight: '600',
  textTransform: 'uppercase',
  color: '#444',
};

const summaryValueStyle = {
  fontSize: '15px',
  fontWeight: '900',
};

const signatureRowStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  marginTop: '10px',
  paddingTop: '4px',
};

const signatureBlockStyle = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: '3px',
  minWidth: '120px',
};

const signatureLineStyle = {
  width: '110px',
  borderBottom: '1px solid #000',
};

const signatureLabelStyle = {
  fontSize: '10px',
  fontWeight: '700',
  fontFamily: '"Times New Roman", Times, serif',
};

const pageNumberStyle = {
  position: 'absolute',
  bottom: '10px',
  right: '20px',
  fontSize: '10px',
  fontWeight: '600',
  fontFamily: '"Times New Roman", Times, serif',
  color: '#000',
};

export default StandardTabulationTemplate;
