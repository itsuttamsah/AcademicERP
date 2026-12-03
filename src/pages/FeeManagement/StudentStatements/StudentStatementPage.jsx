import React, { useState, useEffect, useMemo } from 'react';
import './StudentStatement.css';
import SearchableSelect from '@/components/SearchableSelect';
import { useSchedule } from '@/context/ScheduleContext';
import { Printer, User } from 'lucide-react';
import API_URL from '@/config/api';
import apiClient from '@/utils/apiClient';

import StudentVoucherTab from './tabs/StudentVoucherTab';
import StudentLedgerTab from './tabs/StudentLedgerTab';
import ClassLedgerTab from './tabs/ClassLedgerTab';
const MONTH_NAMES = [
  'BAISHAKH', 'JESTHA', 'ASHADH', 'SHRAWAN',
  'BHADAU', 'ASHWIN', 'KARTIK', 'MANGSIR',
  'POUSH', 'MAGH', 'FALGUN', 'CHAITRA'
];

const StudentStatementPage = () => {
  const [activeTab, setActiveTab] = useState('ledger');
  const { classes, students, activeYear } = useSchedule();
  const [classId, setClassId] = useState('all');
  const [showLeft, setShowLeft] = useState(false);
  const [reportType, setReportType] = useState('statement');

  // Per-tab student selections (isolates data between tabs)
  const [ledgerStudentId, setLedgerStudentId] = useState('');
  const [voucherStudentId, setVoucherStudentId] = useState('');

  // Summary data for the currently active student tab
  const [summaryData, setSummaryData] = useState(null);
  const [imgError, setImgError] = useState(false);

  // Derive the active student ID based on tab
  const currentStudentId = activeTab === 'ledger' ? ledgerStudentId : activeTab === 'voucher' ? voucherStudentId : '';
  const setCurrentStudentId = activeTab === 'ledger' ? setLedgerStudentId : setVoucherStudentId;



  // ScheduleContext's shared `students` list is always active-only — its
  // backend call has no status param, and the server's default excludes
  // left/passout/dropout/etc. at the SQL level. That list is shared by ~95
  // other pages that should stay active-only by default, so we don't touch
  // it globally. Instead, only when this page's "Show Left Student" is
  // checked, fetch the full (status=all) list here and use that instead.
  const [leftInclusiveStudents, setLeftInclusiveStudents] = useState(null);

  useEffect(() => {
    if (!showLeft) {
      setLeftInclusiveStudents(null); // fall back to context's active-only list
      return;
    }
    let cancelled = false;
    const fetchAllStudents = async () => {
      try {
        const data = await apiClient.get('/api/students?status=all');
        if (!cancelled) setLeftInclusiveStudents(data);
      } catch (err) {
        console.error('Failed to fetch full student list (incl. left):', err);
      }
    };
    fetchAllStudents();
    return () => { cancelled = true; };
  }, [showLeft]);

  const baseStudents = showLeft && leftInclusiveStudents ? leftInclusiveStudents : (students || []);

  // Filter students based on class & showLeft
  const filteredStudents = useMemo(() => {
    let list = baseStudents;
    if (!showLeft) {
      list = list.filter(s => s.status !== 'left' && s.status !== 'passout');
    }
    if (classId && classId !== 'all') {
      list = list.filter(s => (s.class_id || '').toString() === classId);
    }
    return list;
  }, [baseStudents, classId, showLeft]);

  const classOptions = [
    { value: 'all', label: 'All Classes' },
    ...(classes || []).map(c => ({ value: c.id.toString(), label: c.name || c.class_name }))
  ];

  const studentOptions = filteredStudents.map(s => ({
    value: s.id.toString(),
    label: `${s.name || (s.first_name + ' ' + (s.last_name || ''))}${s.roll_no ? ` (Roll: ${s.roll_no})` : ''} - ${s.registration_no || ''} - ${s.class_name || 'No Class'}`
  }));

  // Fetch summary data for the header profile & metrics (only for student tabs)
  useEffect(() => {
    const studentId = String(currentStudentId || '').trim();
    if (!/^\d+$/.test(studentId)) {
      setSummaryData(null);
      setImgError(false);
      return;
    }

    const fetchSummary = async () => {
      try {
        const yearParam = activeYear ? `?academic_year=${encodeURIComponent(activeYear)}` : '';
        const data = await apiClient.get(`/api/fee-ledger/${encodeURIComponent(studentId)}${yearParam}`);
        setSummaryData(data);
      } catch {
        setSummaryData(null);
      }
    };

    fetchSummary();
  }, [currentStudentId, activeYear]);

  // Selected student details
  const selectedStudent = summaryData?.student || (currentStudentId ? (students || []).find(s => s.id.toString() === currentStudentId) : null);

  // Helper to resolve full photo URL with backend API_URL
  const getPhotoUrl = (photo) => {
    if (!photo) return null;
    if (photo.startsWith('http://') || photo.startsWith('https://')) return photo;
    
    let path = photo;
    if (!path.startsWith('/uploads/')) {
      path = `/uploads/students/${photo.startsWith('/') ? photo.substring(1) : photo}`;
    }
    return `${API_URL}${path}`;
  };

  const photoUrl = useMemo(() => getPhotoUrl(selectedStudent?.photo), [selectedStudent?.photo]);

  // Reset image error state if the URL changes
  useEffect(() => {
    setImgError(false);
  }, [photoUrl]);

  // Financial summary metrics
  const summaryMetrics = useMemo(() => {
    if (!summaryData) {
      return {
        uptoMonth: '-',
        openingAmount: 0,
        feeAmount: 0,
        discountAmount: 0,
        paidAmount: 0,
        balanceAmount: 0
      };
    }

    const opening = Number(summaryData.openingBalance) || 0;
    const bills = summaryData.bills || [];
    const credits = summaryData.credits || [];

    let totalFee = 0;
    let totalDiscount = 0;
    let maxMonthIdx = -1;

    (summaryData.debits || []).forEach(debit => {
      if (debit.type === 'debit') totalFee += Number(debit.amount) || 0;
      if (debit.type === 'credit') totalDiscount += Number(debit.amount) || 0;
      if (debit.billing_month && debit.billing_month > maxMonthIdx) maxMonthIdx = debit.billing_month;
    });

    let totalPaid = 0;
    credits.forEach(c => {
      if (c.particulars === 'Discount') totalDiscount += Number(c.amount) || 0;
      else totalPaid += Number(c.amount) || 0;
    });

    const balance = opening + totalFee - totalDiscount - totalPaid;
    const uptoMonthStr = maxMonthIdx >= 1 ? MONTH_NAMES[maxMonthIdx - 1] : '-';

    return {
      uptoMonth: uptoMonthStr,
      openingAmount: opening,
      feeAmount: totalFee,
      discountAmount: totalDiscount,
      paidAmount: totalPaid,
      balanceAmount: balance
    };
  }, [summaryData]);

  const tabs = [
    { id: 'ledger', label: 'STUDENT LEDGER' },
    { id: 'voucher', label: 'STUDENT VOUCHER' },
    { id: 'class-ledger', label: 'CLASS LEDGER' },
  ];

  // Determine if we show student-level filters (not on class-ledger tab)
  const showStudentFilters = activeTab !== 'class-ledger';

  return (
    <div className="module-container student-statement-page">

      {/* 100% FREEZED STICKY HEADER BLOCK (TABS + FILTERS + SUMMARY + PROFILE) */}
      <div className="all-header-sticky-wrapper">

        {/* GLOBAL TAB NAVIGATION */}
        <div className="tab-nav">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              className={`tab-nav-link${activeTab === tab.id ? ' active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* FREEZED SUMMARY & FILTERS BLOCK — only show for student-level tabs */}
        {showStudentFilters && (
          <div className="freezed-header-block" style={{ padding: '12px 20px' }}>

            <div className="statement-middle-section" style={{ padding: 0 }}>

              {/* Left Column: Filters & Financial Summary Box */}
              <div className="left-controls-column">

                {/* Filter Bar */}
                <div className="statement-filter-bar">
                  <div className="filter-item flex-1">
                    <label className="filter-label">SELECT CLASS<span className="req">*</span></label>
                    <SearchableSelect options={classOptions} value={classId} onChange={(v) => { setClassId(v); setLedgerStudentId(''); setVoucherStudentId(''); }} placeholder="" />
                  </div>

                  <div className="filter-item flex-2">
                    <label className="filter-label">SELECT STUDENT<span className="req">*</span></label>
                    <SearchableSelect
                      options={studentOptions}
                      value={currentStudentId}
                      onChange={setCurrentStudentId}
                      placeholder=""
                      hideSearch={false}
                    />
                  </div>

                  <div className="filter-item flex-1">
                    <label className="filter-label">SELECT REPORT<span className="req">*</span></label>
                    <SearchableSelect options={[{ value: 'statement', label: 'Statement' }, { value: 'summary', label: 'Summary' }]} value={reportType} onChange={setReportType} placeholder="" />
                  </div>

                  <div className="filter-checkbox-item">
                    <label className="checkbox-label">
                      <input type="checkbox" checked={showLeft} onChange={(e) => setShowLeft(e.target.checked)} />
                      <span>Show Left Student</span>
                    </label>
                  </div>
                </div>

                {/* Summary Box & Print Row */}
                <div className="summary-box-row">
                  <div className="unified-summary-box">
                    <div className="summary-col upto-month-col">
                      <span className="summary-col-title">UPTO MONTH</span>
                      <span className="summary-col-val month-val">{summaryMetrics.uptoMonth}</span>
                    </div>

                    <div className="summary-col">
                      <span className="summary-col-title">Opening Amount</span>
                      <span className="summary-col-val blue-val">{summaryMetrics.openingAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
                    </div>

                    <div className="summary-col">
                      <span className="summary-col-title">Fee Amount</span>
                      <span className="summary-col-val blue-val">{summaryMetrics.feeAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
                    </div>

                    <div className="summary-col">
                      <span className="summary-col-title">Discount Amount</span>
                      <span className="summary-col-val blue-val">{summaryMetrics.discountAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
                    </div>

                    <div className="summary-col">
                      <span className="summary-col-title">Paid Amount</span>
                      <span className="summary-col-val green-val">{summaryMetrics.paidAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
                    </div>

                    <div className="summary-col last-col">
                      <span className="summary-col-title">Balance Amount</span>
                      <span className="summary-col-val red-val">{summaryMetrics.balanceAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
                    </div>
                  </div>

                  {/* Orange Print Button */}
                  <div className="print-btn-wrap">
                    <span className="print-text">Print</span>
                    <button className="orange-print-circle-btn" onClick={() => window.print()} title="Print Statement">
                      <Printer size={18} color="#fff" />
                    </button>
                  </div>
                </div>

              </div>

              {/* Right Column: Student Profile Box */}
              <div className="right-profile-column">
                <div className="profile-card-header">Student Profile</div>
                <div className="profile-card-body">
                  <div className="profile-avatar-wrap">
                    {photoUrl && !imgError ? (
                      <img
                        src={photoUrl}
                        alt="Student"
                        className="profile-img"
                        onError={() => setImgError(true)}
                      />
                    ) : (
                      <div className="profile-avatar-placeholder">
                        <User size={26} color="#0284c7" />
                      </div>
                    )}
                  </div>

                  <div className="profile-details-grid">
                    <div className="profile-detail-row">
                      <span className="detail-lbl">Name:</span>
                      <span className="detail-val bold">{selectedStudent ? (selectedStudent.name || `${selectedStudent.first_name || ''} ${selectedStudent.last_name || ''}`.trim()) : ''}</span>
                    </div>
                    <div className="profile-detail-row">
                      <span className="detail-lbl">Class-Sec:</span>
                      <span className="detail-val">{selectedStudent ? `${selectedStudent.class_name || ''} ${selectedStudent.section_name || ''}`.trim() : ''}</span>
                    </div>
                    <div className="profile-detail-row">
                      <span className="detail-lbl">Father's Name:</span>
                      <span className="detail-val">{selectedStudent?.father_name || ''}</span>
                    </div>
                    <div className="profile-detail-inline-grid">
                      <div>
                        <span className="detail-lbl">ID:</span> <span className="detail-val">{selectedStudent?.registration_no || selectedStudent?.id || ''}</span>
                      </div>
                      <div>
                        <span className="detail-lbl">Contact No.:</span> <span className="detail-val">{selectedStudent?.contact_no || selectedStudent?.father_contact || ''}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

            </div>

          </div>
        )}

        {/* Class Ledger tab: show only class selector in the header */}
        {activeTab === 'class-ledger' && (
          <div className="freezed-header-block" style={{ padding: '12px 20px' }}>
            <div className="statement-filter-bar">
              <div className="filter-item flex-1">
                <label className="filter-label">SELECT CLASS<span className="req">*</span></label>
                <SearchableSelect options={classOptions} value={classId} onChange={setClassId} placeholder="" />
              </div>
              <div className="filter-checkbox-item">
                <label className="checkbox-label">
                  <input type="checkbox" checked={showLeft} onChange={(e) => setShowLeft(e.target.checked)} />
                  <span>Show Left Student</span>
                </label>
              </div>
            </div>
          </div>
        )}

      </div>

      {/* SCROLLABLE PAGE CONTENT AREA */}
      <div className="statement-page-content" style={{ padding: '16px 20px 20px 20px' }}>
        {activeTab === 'ledger' && reportType === 'statement' && (
          <StudentLedgerTab
            studentId={ledgerStudentId}
          />
        )}
        {activeTab === 'ledger' && reportType === 'summary' && (
          <div className="student-statement-summary-view">
            <div className="summary-view-title">Student Fee Summary</div>
            {!ledgerStudentId ? (
              <div className="summary-view-empty">Please select a student above to view summary details.</div>
            ) : (
              <div className="summary-view-grid">
                <div><span>Opening Amount</span><strong>{summaryMetrics.openingAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}</strong></div>
                <div><span>Fee Amount</span><strong>{summaryMetrics.feeAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}</strong></div>
                <div><span>Discount Amount</span><strong>{summaryMetrics.discountAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}</strong></div>
                <div><span>Paid Amount</span><strong>{summaryMetrics.paidAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}</strong></div>
                <div><span>Balance Amount</span><strong>{summaryMetrics.balanceAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}</strong></div>
              </div>
            )}
          </div>
        )}
        {activeTab === 'voucher' && (
          <StudentVoucherTab
            studentId={voucherStudentId}
          />
        )}
        {activeTab === 'class-ledger' && (
          <ClassLedgerTab
            classId={classId}
            showLeft={showLeft}
            students={baseStudents}
          />
        )}
      </div>

    </div>
  );
};

export default StudentStatementPage;
