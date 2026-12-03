import React, { useState, useEffect, useRef } from 'react';
import DOMPurify from 'dompurify';
import { useSearchParams } from 'react-router-dom';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import {
  CheckCircle2, XCircle, Download, AlertCircle,
  Award, BookOpen, GraduationCap, ShieldCheck, Sparkles,
  FileText, Share2, ArrowLeft, User, Calendar, RefreshCw
} from 'lucide-react';
import { Spinner } from '../../components/ui/Spinner';
import NepaliDate from 'nepali-date-converter';
import API_URL from '../../config/api';
import { marksheetTemplates } from '../../Templates/Marksheet';

const PublicMarksheetVerify = () => {
  const [searchParams] = useSearchParams();
  const studentId = searchParams.get('student_id');
  const classId = searchParams.get('class_id');
  const examId = searchParams.get('exam_id');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [data, setData] = useState(null);
  const [student, setStudent] = useState(null);
  const [htmlContent, setHtmlContent] = useState('');
  const [generating, setGenerating] = useState(false);
  const [viewMode, setViewMode] = useState('mobile'); // 'mobile' | 'document'

  const contentRef = useRef(null);

  useEffect(() => {
    if (!studentId || !classId || !examId) {
      setError('Invalid verification link. Missing required parameters.');
      setLoading(false);
      return;
    }

    const fetchMarksheet = async () => {
      try {
        const res = await fetch(`${API_URL}/api/public/tabulation?student_id=${studentId}&class_id=${classId}&exam_id=${examId}`);
        if (!res.ok) throw new Error('Failed to fetch official marksheet record.');
        const resData = await res.json();

        if (!resData.students || resData.students.length === 0) {
          throw new Error('No official result found for this student record.');
        }

        setData(resData);
        const st = resData.students[0];
        setStudent(st);

        // Build traditional A4 document HTML for download / print view
        const studentDataArr = [{
          studentId: String(st.registration_no || st.student_id || st.id || '').trim(),
          name: `${st.first_name || ''} ${st.last_name || ''}`.trim(),
          classId,
          className: resData.class_name || 'Class',
          sectionName: st.section_name || '',
          rollNo: st.roll_no || '',
          fathersName: st.father_name || '',
          dob: st.dob_bs ? String(st.dob_bs).split(/[ T]/)[0].replace(/\//g, '-') : '',
          subjects: (st.subjects || []).map(sub => ({
            subject_name: sub.subject_name,
            full_th: sub.full_th, full_pr: sub.full_pr,
            pass_th: sub.pass_th, pass_pr: sub.pass_pr,
            obtain_th: sub.obtain_th, obtain_pr: sub.obtain_pr,
            obtained: sub.obtained,
            highest_in_class: sub.highest_in_class ?? null,
            result: sub.result,
            grade: sub.grade,
            grade_point: sub.grade_point,
          })),
          totalFull: st.total_full,
          totalObtained: st.total_obtained,
          percentage: st.percentage,
          overallResult: st.result,
          division: st.division ?? null,
          gpa: st.gpa ?? null,
          rankInSection: st.rank_in_section ?? null,
          outOfSection: st.total_in_section ?? null,
          rankInClass: st.rank_in_class ?? null,
          outOfClass: st.total_in_class ?? null,
          highestInClass: st.highest_in_class ?? null,
          highestInSection: st.highest_in_section ?? null,
          highestGpaInClass: st.highest_gpa_in_class ?? null,
          highestGpaInSection: st.highest_gpa_in_section ?? null,
          remarks: st.remarks || st.comment || '',
          comment: st.comment || st.remarks || '',
        }];

        const template = marksheetTemplates[0]; // Normal template
        const issueDate = new NepaliDate(new Date()).format('YYYY-MM-DD');

        const html = template.buildHTML({
          students: studentDataArr,
          schoolInfo: resData.school_info || {},
          examName: resData.exam_name || 'Examination',
          issueDate,
          genConfig: resData.gen_config || {},
          examId
        });

        setHtmlContent(html);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchMarksheet();
  }, [studentId, classId, examId]);

  const handleDownloadPDF = async () => {
    if (!contentRef.current) return;
    setGenerating(true);
    try {
      const pageEl = contentRef.current.querySelector('.a4-page') || contentRef.current;
      const canvas = await html2canvas(pageEl, {
        scale: 1.5,
        useCORS: true,
        logging: false,
      });

      const imgData = canvas.toDataURL('image/jpeg', 1.0);
      const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();

      pdf.addImage(imgData, 'JPEG', 0, 0, pageWidth, pageHeight);
      const sName = student ? `${student.first_name}_${student.last_name}` : 'Student';
      pdf.save(`Marksheet_${sName}.pdf`);
    } catch (err) {
      console.error(err);
      alert('Failed to generate PDF download.');
    } finally {
      setGenerating(false);
    }
  };

  if (loading) {
    return (
      <div className="verify-loading-screen">
        <Spinner size="xl" color="#0d9488" text="Verifying Official Marksheet..." />
        <p style={{ marginTop: '8px', fontSize: '14px', color: '#64748b' }}>Connecting to School Examination Server</p>
        <style>{`
          .verify-loading-screen {
            display: flex; flex-direction: column; align-items: center; justify-content: center;
            min-height: 100vh; background: #f8fafc; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            color: #334155; text-align: center; padding: 20px;
          }
        `}</style>
      </div>
    );
  }

  if (error || !student) {
    return (
      <div className="verify-error-screen">
        <AlertCircle size={56} color="#ef4444" />
        <h2>Verification Failed</h2>
        <p>{error || 'Record could not be verified.'}</p>
        <style>{`
          .verify-error-screen {
            display: flex; flex-direction: column; align-items: center; justify-content: center;
            min-height: 100vh; background: #fff5f5; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            color: #991b1b; text-align: center; padding: 24px;
          }
          .verify-error-screen h2 { margin: 16px 0 8px 0; font-size: 22px; font-weight: 800; color: #7f1d1d; }
          .verify-error-screen p { margin: 0; font-size: 15px; color: #991b1b; max-width: 400px; }
        `}</style>
      </div>
    );
  }

  // Pass vs Fail determination
  const isPass = (student.result === 'Pass' || student.result === 'PASS' || student.result === 'Passed') &&
    (student.subjects || []).every(s => s.result !== 'Fail' && s.result !== 'FAIL');

  const schoolInfo = data.school_info || {};
  const examName = data.exam_name || 'Annual Examination';
  const className = data.class_name || 'Class';

  return (
    <div className="verify-page-wrapper">
      {/* Top Navbar */}
      <header className="verify-navbar">
        <div className="verify-nav-inner">
          <div className="verify-brand">
            <ShieldCheck size={24} className="verify-shield-icon" />
            <div>
              <span className="verify-brand-title">MEDHAVAN ACADEMIC ERP</span>
              <span className="verify-brand-sub">Official Result Verification Portal</span>
            </div>
          </div>
          <div className="verify-nav-actions">
            <button
              className={`view-toggle-btn ${viewMode === 'mobile' ? 'active' : ''}`}
              onClick={() => setViewMode('mobile')}
            >
              <Award size={15} /> Card View
            </button>
            <button
              className={`view-toggle-btn ${viewMode === 'document' ? 'active' : ''}`}
              onClick={() => setViewMode('document')}
            >
              <FileText size={15} /> A4 Marksheet
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="verify-main-content">

        {/* ── MOBILE / CARD VIEW (Phone Friendly) ── */}
        {viewMode === 'mobile' && (
          <div className="mobile-card-wrapper">
            
            {/* Official School Header */}
            <div className="school-header-card">
              {schoolInfo.logo && (
                <img src={`${API_URL}${schoolInfo.logo}`} alt="Logo" className="school-card-logo" />
              )}
              <h2 className="school-card-name">{schoolInfo.name || 'Educational Institution'}</h2>
              <p className="school-card-address">{schoolInfo.address || ''}</p>
              <div className="exam-card-badge">{examName} — {className}</div>
            </div>

            {/* 🌟 ANIMATED HERO RESULT BANNER 🌟 */}
            {isPass ? (
              <div className="hero-banner banner-pass animate-pop">
                <div className="banner-sparkles">
                  <Sparkles size={28} className="sparkle-1" />
                  <Sparkles size={20} className="sparkle-2" />
                </div>
                <div className="banner-icon-wrap pass-icon-bg">
                  <CheckCircle2 size={52} className="banner-icon" />
                </div>
                <h1 className="banner-headline">Congratulation! Keep it up! 🎉</h1>
                <p className="banner-subtext">Official Result Verified & Authenticated</p>

                <div className="banner-metrics-row">
                  <div className="metric-chip">
                    <span className="metric-lbl">Result</span>
                    <span className="metric-val pass-txt">PASSED</span>
                  </div>
                  {student.gpa !== null && student.gpa !== undefined && (
                    <div className="metric-chip">
                      <span className="metric-lbl">GPA</span>
                      <span className="metric-val">{student.gpa}</span>
                    </div>
                  )}
                  {student.division && (
                    <div className="metric-chip">
                      <span className="metric-lbl">Division</span>
                      <span className="metric-val">{student.division}</span>
                    </div>
                  )}
                  {student.percentage !== null && (
                    <div className="metric-chip">
                      <span className="metric-lbl">Percentage</span>
                      <span className="metric-val">{Number(student.percentage).toFixed(1)}%</span>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="hero-banner banner-fail animate-pop">
                <div className="banner-icon-wrap fail-icon-bg">
                  <XCircle size={52} className="banner-icon" />
                </div>
                <h1 className="banner-headline">Unsatisfactory Result! Do Labour Hard. 💪</h1>
                <p className="banner-subtext">Official Result Verified — Needs Improvement</p>

                <div className="banner-metrics-row">
                  <div className="metric-chip">
                    <span className="metric-lbl">Result</span>
                    <span className="metric-val fail-txt">FAILED</span>
                  </div>
                  {student.percentage !== null && (
                    <div className="metric-chip">
                      <span className="metric-lbl">Percentage</span>
                      <span className="metric-val">{Number(student.percentage).toFixed(1)}%</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Student Profile Info Card */}
            <div className="student-profile-card">
              <div className="student-card-title">
                <User size={18} color="#0583ad" /> Student Record
              </div>
              <div className="student-grid">
                <div className="student-field">
                  <span className="field-lbl">Student Name</span>
                  <span className="field-val highlight">{student.first_name} {student.last_name}</span>
                </div>
                <div className="student-field">
                  <span className="field-lbl">Registration / Symbol No.</span>
                  <span className="field-val">{student.registration_no || student.symbol_no || '—'}</span>
                </div>
                <div className="student-field">
                  <span className="field-lbl">Class & Section</span>
                  <span className="field-val">{className} {student.section_name ? `- ${student.section_name}` : ''}</span>
                </div>
                <div className="student-field">
                  <span className="field-lbl">Roll Number</span>
                  <span className="field-val">{student.roll_no || '—'}</span>
                </div>
                {student.father_name && (
                  <div className="student-field">
                    <span className="field-lbl">Father's Name</span>
                    <span className="field-val">{student.father_name}</span>
                  </div>
                )}
                {student.dob_bs && (
                  <div className="student-field">
                    <span className="field-lbl">Date of Birth (BS)</span>
                    <span className="field-val">{student.dob_bs}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Subject Wise Performance Card */}
            <div className="subjects-card">
              <div className="subjects-card-title">
                <BookOpen size={18} color="#0583ad" /> Subject Wise Performance
              </div>
              <div className="subjects-list">
                {(student.subjects || []).map((sub, idx) => {
                  const subFailed = sub.result === 'Fail' || sub.result === 'FAIL';
                  return (
                    <div key={idx} className={`subject-item ${subFailed ? 'sub-failed' : 'sub-passed'}`}>
                      <div className="sub-header">
                        <span className="sub-name">{sub.subject_name}</span>
                        <span className={`sub-badge ${subFailed ? 'badge-fail' : 'badge-pass'}`}>
                          {sub.grade ? `Grade: ${sub.grade}` : (subFailed ? 'FAIL' : 'PASS')}
                        </span>
                      </div>
                      <div className="sub-details">
                        <span className="sub-detail-chip">Full: {sub.full_marks}</span>
                        <span className="sub-detail-chip">Obtained: <strong>{sub.obtained !== null ? sub.obtained : '—'}</strong></span>
                        {sub.grade_point !== null && (
                          <span className="sub-detail-chip">GP: {sub.grade_point}</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Download PDF Footer Button */}
            <div className="mobile-actions-footer">
              <button className="download-pdf-btn" onClick={handleDownloadPDF} disabled={generating}>
                {generating ? <Spinner size="xs" inline color="currentColor" /> : <Download size={18} />}
                {generating ? 'Generating PDF...' : 'Download Official PDF Marksheet'}
              </button>
            </div>

          </div>
        )}

        {/* ── DOCUMENT VIEW (Traditional A4 Marksheet) ── */}
        {viewMode === 'document' && (
          <div className="document-view-wrapper">
            <div className="doc-toolbar">
              <h2>Official Printable Marksheet</h2>
              <button className="download-pdf-btn" onClick={handleDownloadPDF} disabled={generating}>
                {generating ? <Spinner size="xs" inline color="currentColor" /> : <Download size={18} />}
                {generating ? 'Downloading...' : 'Download PDF'}
              </button>
            </div>
            <div
              ref={contentRef}
              className="a4-container"
              dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(htmlContent || '') }}
            />
          </div>
        )}

      </main>

      {/* ── CSS STYLES FOR MOBILE VERIFICATION PAGE ── */}
      <style>{`
        .verify-page-wrapper {
          min-height: 100vh;
          background: #f1f5f9;
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
          color: #1e293b;
        }

        /* Navbar */
        .verify-navbar {
          background: #ffffff;
          border-bottom: 1px solid #e2e8f0;
          position: sticky;
          top: 0;
          z-index: 100;
          box-shadow: 0 2px 8px rgba(0,0,0,0.04);
        }
        .verify-nav-inner {
          max-width: 900px;
          margin: 0 auto;
          padding: 12px 16px;
          display: flex;
          align-items: center;
          justify-content: space-between;
        }
        .verify-brand {
          display: flex;
          align-items: center;
          gap: 10px;
        }
        .verify-shield-icon {
          color: #0583ad;
        }
        .verify-brand-title {
          font-size: 15px;
          font-weight: 800;
          color: #0583ad;
          display: block;
          line-height: 1.1;
        }
        .verify-brand-sub {
          font-size: 11px;
          color: #64748b;
          display: block;
        }
        .verify-nav-actions {
          display: flex;
          gap: 6px;
        }
        .view-toggle-btn {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          padding: 6px 12px;
          border-radius: 6px;
          font-size: 12px;
          font-weight: 600;
          border: 1px solid #cbd5e1;
          background: #f8fafc;
          color: #475569;
          cursor: pointer;
          transition: all 0.2s;
        }
        .view-toggle-btn.active {
          background: #0583ad;
          color: #ffffff;
          border-color: #056c8f;
        }

        /* Main Content */
        .verify-main-content {
          max-width: 600px;
          margin: 0 auto;
          padding: 16px;
        }

        /* School Header Card */
        .school-header-card {
          background: #ffffff;
          border-radius: 14px;
          padding: 20px;
          text-align: center;
          box-shadow: 0 4px 16px rgba(0,0,0,0.04);
          margin-bottom: 16px;
          border: 1px solid #e2e8f0;
        }
        .school-card-logo {
          max-height: 60px;
          margin-bottom: 10px;
          object-fit: contain;
        }
        .school-card-name {
          margin: 0;
          font-size: 18px;
          font-weight: 800;
          color: #0f172a;
        }
        .school-card-address {
          margin: 4px 0 10px 0;
          font-size: 13px;
          color: #64748b;
        }
        .exam-card-badge {
          display: inline-block;
          background: #f0f9ff;
          color: #0583ad;
          border: 1px solid #bae6fd;
          padding: 4px 12px;
          border-radius: 999px;
          font-size: 12px;
          font-weight: 700;
        }

        /* HERO ANIMATED BANNERS */
        .hero-banner {
          border-radius: 18px;
          padding: 28px 20px;
          text-align: center;
          color: #ffffff;
          position: relative;
          overflow: hidden;
          margin-bottom: 16px;
          box-shadow: 0 12px 30px rgba(0,0,0,0.15);
        }
        .banner-pass {
          background: linear-gradient(135deg, #047857, #10b981, #059669);
        }
        .banner-fail {
          background: linear-gradient(135deg, #be123c, #f43f5e, #e11d48);
        }
        .banner-sparkles {
          position: absolute;
          inset: 0;
          pointer-events: none;
          opacity: 0.4;
        }
        .sparkle-1 { position: absolute; top: 12px; left: 16px; animation: float 3s ease-in-out infinite; }
        .sparkle-2 { position: absolute; bottom: 12px; right: 16px; animation: float 4s ease-in-out infinite alternate; }

        @keyframes float {
          0% { transform: translateY(0px) rotate(0deg); }
          50% { transform: translateY(-8px) rotate(15deg); }
          100% { transform: translateY(0px) rotate(0deg); }
        }

        .animate-pop {
          animation: popIn 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275);
        }
        @keyframes popIn {
          from { transform: scale(0.92); opacity: 0; }
          to { transform: scale(1); opacity: 1; }
        }

        .banner-icon-wrap {
          width: 72px;
          height: 72px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          margin: 0 auto 14px auto;
          box-shadow: 0 6px 20px rgba(0,0,0,0.2);
        }
        .pass-icon-bg { background: rgba(255,255,255,0.25); backdrop-filter: blur(4px); }
        .fail-icon-bg { background: rgba(255,255,255,0.25); backdrop-filter: blur(4px); }
        .banner-icon { color: #ffffff; }

        .banner-headline {
          margin: 0 0 6px 0;
          font-size: 22px;
          font-weight: 900;
          letter-spacing: -0.02em;
          text-shadow: 0 2px 4px rgba(0,0,0,0.15);
        }
        .banner-subtext {
          margin: 0 0 18px 0;
          font-size: 13px;
          opacity: 0.9;
          font-weight: 500;
        }

        .banner-metrics-row {
          display: flex;
          justify-content: center;
          gap: 10px;
          flex-wrap: wrap;
        }
        .metric-chip {
          background: rgba(255,255,255,0.2);
          backdrop-filter: blur(6px);
          padding: 6px 14px;
          border-radius: 10px;
          display: flex;
          flex-direction: column;
          align-items: center;
          border: 1px solid rgba(255,255,255,0.3);
          min-width: 76px;
        }
        .metric-lbl { font-size: 10px; text-transform: uppercase; letter-spacing: 0.05em; opacity: 0.85; }
        .metric-val { font-size: 15px; font-weight: 800; }
        .pass-txt { color: #dcfce7; }
        .fail-txt { color: #ffe4e6; }

        /* Student Record Card */
        .student-profile-card, .subjects-card {
          background: #ffffff;
          border-radius: 14px;
          padding: 18px;
          margin-bottom: 16px;
          box-shadow: 0 4px 16px rgba(0,0,0,0.04);
          border: 1px solid #e2e8f0;
        }
        .student-card-title, .subjects-card-title {
          font-size: 14px;
          font-weight: 700;
          color: #0f172a;
          margin-bottom: 14px;
          display: flex;
          align-items: center;
          gap: 8px;
          padding-bottom: 10px;
          border-bottom: 1px solid #f1f5f9;
        }
        .student-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 12px;
        }
        @media (max-width: 480px) {
          .student-grid { grid-template-columns: 1fr; }
        }
        .student-field {
          display: flex;
          flex-direction: column;
        }
        .field-lbl {
          font-size: 11px;
          font-weight: 600;
          color: #64748b;
          text-transform: uppercase;
          letter-spacing: 0.03em;
        }
        .field-val {
          font-size: 14px;
          font-weight: 600;
          color: #1e293b;
        }
        .field-val.highlight {
          color: #0583ad;
          font-size: 15px;
          font-weight: 700;
        }

        /* Subjects List */
        .subjects-list {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }
        .subject-item {
          padding: 10px 12px;
          border-radius: 8px;
          border: 1px solid #e2e8f0;
          background: #fafafa;
        }
        .subject-item.sub-failed {
          border-color: #fecdd3;
          background: #fff5f5;
        }
        .sub-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 4px;
        }
        .sub-name {
          font-size: 13px;
          font-weight: 700;
          color: #1e293b;
        }
        .sub-badge {
          font-size: 11px;
          font-weight: 700;
          padding: 2px 8px;
          border-radius: 4px;
        }
        .badge-pass { background: #dcfce7; color: #15803d; }
        .badge-fail { background: #ffe4e6; color: #b91c1c; }
        .sub-details {
          display: flex;
          gap: 12px;
          font-size: 12px;
          color: #64748b;
        }
        .sub-detail-chip {
          background: #ffffff;
          padding: 2px 6px;
          border-radius: 4px;
          border: 1px solid #e2e8f0;
        }

        /* Actions Footer */
        .mobile-actions-footer {
          margin-top: 20px;
          text-align: center;
        }
        .download-pdf-btn {
          width: 100%;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          padding: 14px 20px;
          background: #0583ad;
          color: #ffffff;
          border: none;
          border-radius: 10px;
          font-size: 15px;
          font-weight: 700;
          cursor: pointer;
          box-shadow: 0 6px 20px rgba(5, 131, 173, 0.3);
          transition: background 0.2s;
        }
        .download-pdf-btn:hover {
          background: #056c8f;
        }

        /* Document View */
        .document-view-wrapper {
          max-width: 210mm;
          margin: 0 auto;
        }
        .doc-toolbar {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 16px;
        }
        .doc-toolbar h2 { margin: 0; font-size: 18px; color: #0f172a; }
        .a4-container {
          background: #ffffff;
          box-shadow: 0 10px 30px rgba(0,0,0,0.1);
          border-radius: 4px;
          overflow: hidden;
        }
      `}</style>
    </div>
  );
};

export default PublicMarksheetVerify;
