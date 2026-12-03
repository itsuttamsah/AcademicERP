import React, { useState, useEffect } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import AlertModal from '@/components/AlertModal';
import SearchableSelect from '@/components/SearchableSelect';
import TableControls from '@/components/TableControls';
import NepaliDatePicker from '@/components/NepaliDatePicker';
import NepaliDate from 'nepali-date-converter';
import { getDaysInBSMonth } from '@/utils/bsDateUtils';
import GenerateDuesTab from './GenerateDuesTab';
import GroupBillGenerateTab from './GroupBillGenerateTab';
import { useSchedule } from '@/context/ScheduleContext';
import Button from '@/components/ui/Button';
import { TableSpinner } from '@/components/ui/Spinner';
import apiClient from '@/utils/apiClient';
import './BillGenerate.css';

const CLASS_ORDER = [
  'Play Group', 'PG', 'Nursery', 'N.K.G', 'NKG', 'L.K.G', 'LKG', 'U.K.G', 'UKG',
  '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12',
  'Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5', 'Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10', 'Class 11', 'Class 12'
];

const getClassIndex = (name) => {
  if (!name) return 99;
  const cleanName = String(name).trim();
  const idx = CLASS_ORDER.findIndex(o => o.toLowerCase() === cleanName.toLowerCase());
  if (idx !== -1) return idx;
  const num = parseInt(cleanName.replace(/\D/g, ''), 10);
  return isNaN(num) ? 99 : 50 + num;
};

const NEPALI_MONTHS = [
  { value: 1, label: 'Baishakh' },
  { value: 2, label: 'Jestha' },
  { value: 3, label: 'Ashadh' },
  { value: 4, label: 'Shrawan' },
  { value: 5, label: 'Bhadra' },
  { value: 6, label: 'Ashoj' },
  { value: 7, label: 'Kartik' },
  { value: 8, label: 'Mangsir' },
  { value: 9, label: 'Poush' },
  { value: 10, label: 'Magh' },
  { value: 11, label: 'Falgun' },
  { value: 12, label: 'Chaitra' },
];

/**
 * Map the item code from the fee service to a human-readable Type label.
 */
function getItemTypeLabel(item, monthLabel) {
  switch (item.code) {
    case 'OPENING':  return 'OPENING (Previous Balance)';
    case 'PREV_BAL': return 'DUE (Unpaid Previous Bill)';
    case 'FEE':
      if (item.one_time) return 'Charge (One Time)';
      return `FEE (${monthLabel})`;
    case 'DISC':     return 'Discount';
    case 'WAIVER':   return 'Waiver';
    case 'FINE':     return 'FINE';
    default:         return item.code;
  }
}

const BillGeneratePage = () => {
  const navigate = useNavigate();
  const { activeYear: scheduleYear, selectedYearObj } = useSchedule();
  const [activeTab, setActiveTab] = useState('generate'); // 'generate' | 'report' | 'group' | 'group-report'
  const [reportData, setReportData] = useState([]);
  const [reportLoading, setReportLoading] = useState(false);
  const activeYear = scheduleYear || selectedYearObj?.year_name || localStorage.getItem('academic_year') || '2083';

  const [classSections, setClassSections] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [selectedMonth, setSelectedMonth] = useState('');
  const [billDate, setBillDate] = useState(new NepaliDate().format('YYYY-MM-DD'));
  const [dueDate, setDueDate] = useState('');
  const [billConfig, setBillConfig] = useState(null);

  // Group bill state (placeholders)
  const [groupPreviewData, setGroupPreviewData] = useState([]);
  const [groupSelectedStudents, setGroupSelectedStudents] = useState({});
  const [groupSelectedClassId, setGroupSelectedClassId] = useState('');
  const [groupSelectedMonth, setGroupSelectedMonth] = useState('');
  const [groupBillDate, setGroupBillDate] = useState(new NepaliDate().format('YYYY-MM-DD'));
  const [groupDueDate, setGroupDueDate] = useState('');
  const [groupReportData, setGroupReportData] = useState([]);
  const [groupReportLoading, setGroupReportLoading] = useState(false);
  const fetchGroupReport = async () => {};
  const groupFilteredData = [];
  const groupExportData = [];
  const groupMonthLabel = '';

  // Fetch bill config on mount
  useEffect(() => {
    apiClient.get('/api/bill-setup-config')
      .then(data => setBillConfig(data))
      .catch(err => console.error('Failed to load bill config', err));
  }, []);

  const canShowGenerateDue = billConfig?.enable_generate_due_bill_generation !== false;
  const canShowGroupGeneration = false;

  useEffect(() => {
    if (!billConfig) return;

    const allowedGenerate = billConfig.enable_generate_due_bill_generation !== false;

    if (activeTab === 'generate' && !allowedGenerate) {
      setActiveTab('report');
    }
  }, [activeTab, billConfig]);

  // Auto-set Due Date based on billConfig and billDate
  useEffect(() => {
    if (!billConfig || !billDate) return;
    const { due_date_rule_type, due_date_offset_days, fixed_due_day_of_month } = billConfig;
    try {
      const npDate = new NepaliDate(billDate);
      if (due_date_rule_type === 'Fixed Day of Month') {
        const day = Number(fixed_due_day_of_month) || 10;
        npDate.setDate(day);
      } else {
        const offset = Number(due_date_offset_days) || 7;
        npDate.setDate(npDate.getDate() + offset);
      }
      setDueDate(npDate.format('YYYY-MM-DD'));
    } catch (e) {
      console.error('Error calculating due date', e);
    }
  }, [billDate, billConfig]);

  const [generatePreviewData, setGeneratePreviewData] = useState([]);
  const [generateSelectedStudents, setGenerateSelectedStudents] = useState({});
  const [expandedRows, setExpandedRows] = useState({});
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);

  const [entries, setEntries] = useState(10);
  const [searchText, setSearchText] = useState('');
  
  const [alertModal, setAlertModal] = useState({ show: false, type: 'success', title: '', message: '' });

  const switchActiveTab = (nextTab) => {
    setActiveTab(nextTab);
  };

  const showAlert = (type, title, message) => setAlertModal({ show: true, type, title, message });
  const closeAlert = () => setAlertModal(p => ({ ...p, show: false }));

  const monthLabel = NEPALI_MONTHS.find(m => m.value === Number(selectedMonth))?.label || '';

  const formatDec = (n) => Number(n || 0).toFixed(billConfig?.no_of_decimals ?? 2);

  const fetchReport = async () => {
    setReportLoading(true);
    try {
      const data = await apiClient.get(`/api/billing/generation-report?academic_year=${encodeURIComponent(activeYear)}`);
      setReportData(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Failed to load report', err);
    } finally {
      setReportLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'report') {
      fetchReport();
    }
  }, [activeTab, activeYear]);

  function formatNepaliDateLabel(dateStr) {
    if (!dateStr) return '';
    const parts = dateStr.split('-');
    if (parts.length < 3) return dateStr;
    const year = parts[0];
    const monthNum = parseInt(parts[1], 10);
    const day = parseInt(parts[2], 10);
    const monthName = NEPALI_MONTHS.find(m => m.value === monthNum)?.label || parts[1];
    return `${day} ${monthName}, ${year}`;
  }

  useEffect(() => {
    const loadClasses = async () => {
      try {
        const [classesArr, sectionsArr] = await Promise.all([
          apiClient.get('/api/classes').catch(() => []),
          apiClient.get('/api/sections/assignments').catch(() => [])
        ]);

        const sorted = (Array.isArray(classesArr) ? classesArr : []).sort((a, b) => {
          return getClassIndex(a.name) - getClassIndex(b.name);
        });
        const combined = [];
        sorted.forEach(c => {
          const secs = (Array.isArray(sectionsArr) ? sectionsArr : []).filter(sa => sa.class_id === c.id);
          if (secs.length > 0) secs.forEach(sa => combined.push({ value: `${c.id}_${sa.section_id}`, label: `${c.name} - ${sa.section_name}` }));
          else combined.push({ value: `${c.id}_`, label: c.name });
        });
        setClassSections(combined);
      } catch (err) {
        console.error('Failed to load classes', err);
      }
    };
    loadClasses();
  }, []);

  const handleGeneratePreview = async (isGroup = false, explicitClassValue = null) => {
    const scopeClassValue = explicitClassValue || (isGroup ? groupSelectedClassId : selectedClassId);
    const scopeMonth = isGroup ? groupSelectedMonth : selectedMonth;
    const scopeBillDate = isGroup ? groupBillDate : billDate;
    const scopeDueDate = isGroup ? groupDueDate : dueDate;

    if (!scopeClassValue || !scopeMonth || !scopeBillDate || !scopeDueDate) {
      showAlert('danger', 'Validation Error', 'Please select Class, Month, Bill Date, and Due Date.');
      return;
    }

    setLoading(true);
    const [cId, sId] = scopeClassValue.split('_');
    let url = `/api/billing/generate-preview?class_id=${cId}&billing_month=${scopeMonth}&academic_year=${encodeURIComponent(activeYear)}`;
    if (sId && sId !== 'null') url += `&section_id=${sId}`;
    if (isGroup) url += `&group=1`;

    try {
      const data = await apiClient.get(url);
      if (Array.isArray(data)) {
        if (isGroup) {
          setGroupPreviewData(data);
        } else {
          setGeneratePreviewData(data);
        }

        // Select all students by default for the active preview contract.
        const initialSelection = {};
        data.forEach(s => { initialSelection[s.student_id] = true; });
        if (isGroup) {
          setGroupSelectedStudents(initialSelection);
        } else {
          setGenerateSelectedStudents(initialSelection);
        }
        setExpandedRows({});
      } else {
        if (isGroup) {
          setGroupPreviewData([]);
        } else {
          setGeneratePreviewData([]);
        }
        showAlert('danger', 'Error', 'Failed to fetch bill preview.');
      }
    } catch (err) {
      if (isGroup) {
        setGroupPreviewData([]);
      } else {
        setGeneratePreviewData([]);
      }
      showAlert('danger', 'Network Error', 'Could not reach the server.');
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateBills = async () => {
    const activePreviewData = activeTab === 'group' ? groupPreviewData : generatePreviewData;

    let billsToGenerate = activePreviewData;
    if (activeTab !== 'group') {
      billsToGenerate = activePreviewData.filter(s => generateSelectedStudents[s.student_id]);
    } else {
      billsToGenerate = activePreviewData;
    }

    if (billsToGenerate.length === 0) {
      const modeLabel = activeTab === 'group' ? 'Group Bill Generate' : 'Generate Due';
      showAlert('warning', 'No Students Selected', `Please preview ${modeLabel} rows before generating bills.`);
      return;
    }

    setGenerating(true);

    try {
      const payload = {
        academic_year: activeYear,
        billing_month: activeTab === 'group' ? groupSelectedMonth : selectedMonth,
        bill_date: activeTab === 'group' ? groupBillDate : billDate,
        due_date: activeTab === 'group' ? groupDueDate : dueDate,
        bills: billsToGenerate,
        group: activeTab === 'group'
      };

      const data = await apiClient.post('/api/billing/generate', payload);

      showAlert('success', 'Success', `Successfully generated ${data?.count || 0} bills!`);
      if (activeTab === 'group') {
        handleGeneratePreview(true, groupSelectedClassId);
      } else {
        handleGeneratePreview(false, selectedClassId);
      }
    } catch (err) {
      showAlert('danger', 'Error', err.message || 'Failed to generate bills.');
    } finally {
      setGenerating(false);
    }
  };

  const generateFilteredData = generatePreviewData.filter(s => {
    if (!searchText) return true;
    const q = searchText.toLowerCase();
    return (s.student_name || '').toLowerCase().includes(q) ||
           (s.registration_no || '').toLowerCase().includes(q);
  }).sort((a, b) => {
    const rA = parseInt(a.roll_no) || 99999;
    const rB = parseInt(b.roll_no) || 99999;
    return rA - rB;
  });

  const handleSelectAll = (e) => {
    const isChecked = e.target.checked;
    const newSelection = {};
    generateFilteredData.forEach(s => { newSelection[s.student_id] = isChecked; });
    setGenerateSelectedStudents(prev => ({ ...prev, ...newSelection }));
  };

  const toggleRowExpanded = (studentId) => {
    setExpandedRows(prev => ({
      ...prev,
      [studentId]: !prev[studentId]
    }));
  };

  const exportColumns = ['S.No.', 'Regd. No.', 'Roll No.', 'Ledger Pana No.', 'Student Name', 'Previous Balance', 'Current Fee', 'Discount', 'Fine', 'Net Payable', 'Status'];
  const generateExportData = generateFilteredData.map((s, i) => ({
    'S.No.': i + 1,
    'Regd. No.': s.registration_no,
    'Roll No.': s.roll_no || '-',
    'Ledger Pana No.': s.ledger_pana_no || '-',
    'Student Name': s.student_name,
    'Previous Balance': s.previous_balance,
    'Current Fee': s.current_fee,
    'Discount': s.discount_amount,
    'Fine': s.fine_amount,
    'Net Payable': s.net_payable,
    'Status': s.already_billed ? 'Already Billed' : 'Pending'
  }));

  const allSelected = generateFilteredData.length > 0 && generateFilteredData.every(s => generateSelectedStudents[s.student_id]);

  return (
    <div className="module-container bill-generate-page">
      <AlertModal show={alertModal.show} type={alertModal.type} title={alertModal.title} message={alertModal.message} onClose={closeAlert} />

      {/* Tabs Selector */}
      <div className="tab-nav bill-generate-page__tabs" style={{ marginBottom: '2px' }}>
        {canShowGenerateDue && (
          <button
            type="button"
            className={`tab-nav-link${activeTab === 'generate' ? ' active' : ''}`}
            onClick={() => switchActiveTab('generate')}
          >
            GENERATE DUES
          </button>
        )}
        <button
          type="button"
          className={`tab-nav-link${activeTab === 'report' ? ' active' : ''}`}
          onClick={() => switchActiveTab('report')}
        >
          REPORT
        </button>
      </div>

      {activeTab === 'generate' && canShowGenerateDue && (
        <GenerateDuesTab
          classSections={classSections}
          selectedClassId={selectedClassId}
          setSelectedClassId={setSelectedClassId}
          selectedMonth={selectedMonth}
          setSelectedMonth={setSelectedMonth}
          billDate={billDate}
          setBillDate={setBillDate}
          dueDate={dueDate}
          setDueDate={setDueDate}
          loading={loading}
          handleGeneratePreview={handleGeneratePreview}
          previewData={generatePreviewData}
          entries={entries}
          setEntries={setEntries}
          searchText={searchText}
          setSearchText={setSearchText}
          exportData={generateExportData}
          exportColumns={exportColumns}
          generating={generating}
          handleGenerateBills={handleGenerateBills}
          filteredData={generateFilteredData}
          selectedStudents={generateSelectedStudents}
          setSelectedStudents={setGenerateSelectedStudents}
          allSelected={allSelected}
          handleSelectAll={handleSelectAll}
          toggleRowExpanded={toggleRowExpanded}
          expandedRows={expandedRows}
          formatDec={formatDec}
          monthLabel={monthLabel}
        />
      )}

      {activeTab === 'group' && canShowGroupGeneration && (
        <GroupBillGenerateTab
          classSections={classSections}
          selectedClassId={groupSelectedClassId}
          setSelectedClassId={setGroupSelectedClassId}
          selectedMonth={groupSelectedMonth}
          setSelectedMonth={setGroupSelectedMonth}
          billDate={groupBillDate}
          setBillDate={setGroupBillDate}
          dueDate={groupDueDate}
          setDueDate={setGroupDueDate}
          loading={loading}
          handleGeneratePreview={handleGeneratePreview}
          previewData={groupPreviewData}
          entries={entries}
          setEntries={setEntries}
          searchText={searchText}
          setSearchText={setSearchText}
          exportData={groupExportData}
          exportColumns={exportColumns}
          generating={generating}
          handleGenerateBills={handleGenerateBills}
          filteredData={groupFilteredData}
          expandedRows={expandedRows}
          toggleRowExpanded={toggleRowExpanded}
          formatDec={formatDec}
          monthLabel={groupMonthLabel}
        />
      )}

      {activeTab === 'report' && (
        <div className="bill-generate-page__report" style={{ padding: '20px', borderRadius: '8px', background: '#fff', border: '1px solid #e2e8f0', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
            <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: 'var(--primary-dark)' }}>Bill Generation Tracking Report ({activeYear})</h3>
            <Button type="button" variant="outline" onClick={fetchReport} disabled={reportLoading} style={{ display: 'flex', alignItems: 'center', gap: '6px', height: '36px' }}>
              {reportLoading ? 'Refreshing...' : 'Refresh'}
            </Button>
          </div>

          <div style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: '6px' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ background: '#f8fafc', borderBottom: '2px solid #cbd5e1' }}>
                  <th style={{ padding: '12px 16px', textAlign: 'left', fontWeight: 700, color: '#334155', borderRight: '1px solid #e2e8f0', minWidth: '160px', background: '#f8fafc', position: 'sticky', left: 0, zIndex: 10 }}>Class-Section</th>
                  {NEPALI_MONTHS.map(m => (
                    <th key={m.value} style={{ padding: '12px 16px', textAlign: 'center', fontWeight: 700, color: '#334155', borderRight: '1px solid #e2e8f0', minWidth: '130px' }}>{m.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {reportLoading && reportData.length === 0 ? (
                  <TableSpinner colSpan={13} text="Loading report tracking data..." />
                ) : classSections.length === 0 ? (
                  <tr>
                    <td colSpan={13} style={{ textAlign: 'center', padding: '40px', color: '#64748b' }}>No class-sections found.</td>
                  </tr>
                ) : (
                  classSections.map(cs => {
                    const [cId, sId] = cs.value.split('_');
                    return (
                      <tr key={cs.value} style={{ borderBottom: '1px solid #e2e8f0' }}>
                        <td style={{ padding: '12px 16px', fontWeight: 600, color: 'var(--primary)', borderRight: '1px solid #e2e8f0', position: 'sticky', left: 0, background: '#fff', zIndex: 5, boxShadow: '2px 0 5px rgba(0,0,0,0.02)' }}>{cs.label}</td>
                        {NEPALI_MONTHS.map(m => {
                          const match = reportData.find(r => 
                            Number(r.class_id) === Number(cId) && 
                            (sId ? Number(r.section_id) === Number(sId) : (!r.section_id || r.section_id === null)) && 
                            Number(r.billing_month) === m.value
                          );
                          return (
                            <td key={m.value} style={{ padding: '10px 12px', textAlign: 'center', borderRight: '1px solid #e2e8f0', verticalAlign: 'middle' }}>
                              {match ? (
                                <div style={{ 
                                  display: 'inline-flex', 
                                  flexDirection: 'column', 
                                  alignItems: 'center',
                                  background: '#ecfdf5', 
                                  color: '#047857', 
                                  padding: '6px 10px', 
                                  borderRadius: '6px', 
                                  fontSize: '11px', 
                                  fontWeight: 600,
                                  border: '1px solid #a7f3d0',
                                  width: '95%'
                                }}>
                                  <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>✓ Generated</span>
                                  <span style={{ fontSize: '9.5px', color: '#065f46', fontWeight: 500, marginTop: '2px' }}>{formatNepaliDateLabel(match.latest_bill_date)}</span>
                                </div>
                              ) : (
                                <span style={{ color: '#94a3b8' }}>—</span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'group-report' && canShowGroupGeneration && (
        <div className="bill-generate-page__report" style={{ padding: '20px', borderRadius: '8px', background: '#fff', border: '1px solid #e2e8f0', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
            <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: 'var(--primary-dark)' }}>Group Bill Generation Tracking Report ({activeYear})</h3>
            <Button type="button" variant="outline" onClick={fetchGroupReport} disabled={groupReportLoading} style={{ display: 'flex', alignItems: 'center', gap: '6px', height: '36px' }}>
              {groupReportLoading ? 'Refreshing...' : 'Refresh'}
            </Button>
          </div>

          <div style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: '6px' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ background: '#f8fafc', borderBottom: '2px solid #cbd5e1' }}>
                  <th style={{ padding: '12px 16px', textAlign: 'left', fontWeight: 700, color: '#334155', borderRight: '1px solid #e2e8f0', minWidth: '160px', background: '#f8fafc', position: 'sticky', left: 0, zIndex: 10 }}>Class-Section</th>
                  {NEPALI_MONTHS.map(m => (
                    <th key={m.value} style={{ padding: '12px 16px', textAlign: 'center', fontWeight: 700, color: '#334155', borderRight: '1px solid #e2e8f0', minWidth: '130px' }}>{m.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {groupReportLoading && groupReportData.length === 0 ? (
                  <TableSpinner colSpan={13} text="Loading group report tracking data..." />
                ) : classSections.length === 0 ? (
                  <tr>
                    <td colSpan={13} style={{ textAlign: 'center', padding: '40px', color: '#64748b' }}>No class-sections found.</td>
                  </tr>
                ) : (
                  classSections.map(cs => {
                    const [cId, sId] = cs.value.split('_');
                    return (
                      <tr key={cs.value} style={{ borderBottom: '1px solid #e2e8f0' }}>
                        <td style={{ padding: '12px 16px', fontWeight: 600, color: 'var(--primary)', borderRight: '1px solid #e2e8f0', position: 'sticky', left: 0, background: '#fff', zIndex: 5, boxShadow: '2px 0 5px rgba(0,0,0,0.02)' }}>{cs.label}</td>
                        {NEPALI_MONTHS.map(m => {
                          const match = groupReportData.find(r => 
                            Number(r.class_id) === Number(cId) && 
                            (sId ? Number(r.section_id) === Number(sId) : (!r.section_id || r.section_id === null)) && 
                            Number(r.billing_month) === m.value
                          );
                          return (
                            <td key={m.value} style={{ padding: '10px 12px', textAlign: 'center', borderRight: '1px solid #e2e8f0', verticalAlign: 'middle' }}>
                              {match ? (
                                <div style={{ 
                                  display: 'inline-flex', 
                                  flexDirection: 'column', 
                                  alignItems: 'center',
                                  background: '#ecfdf5', 
                                  color: '#047857', 
                                  padding: '6px 10px', 
                                  borderRadius: '6px', 
                                  fontSize: '11px', 
                                  fontWeight: 600,
                                  border: '1px solid #a7f3d0',
                                  width: '95%'
                                }}>
                                  <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>✓ Generated</span>
                                  <span style={{ fontSize: '9.5px', color: '#065f46', fontWeight: 500, marginTop: '2px' }}>{formatNepaliDateLabel(match.latest_bill_date)}</span>
                                </div>
                              ) : (
                                <span style={{ color: '#94a3b8' }}>—</span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default BillGeneratePage;
