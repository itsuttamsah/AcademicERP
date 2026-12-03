import React, { useState, useEffect, useMemo } from 'react';
import { ChevronUp, ChevronDown, Plus, Trash2, User, Search, RefreshCw, AlertCircle } from 'lucide-react';
import NepaliDate from 'nepali-date-converter';
import SearchableSelect from '@/components/SearchableSelect';
import AlertModal from '@/components/AlertModal';
import { useSchedule } from '@/context/ScheduleContext';
import { getDisplayName } from '@/utils/authUtils';
import apiClient from '@/utils/apiClient';
import API_URL from '@/config/api';
import { printFeeReceipt } from '@/utils/printReceipt';
import './FeeReturnsTab.css';
import Button from '@/components/ui/Button';

function todayBS() {
  try {
    return new NepaliDate().format('YYYY-MM-DD');
  } catch {
    return '2083-01-01';
  }
}

const MONTH_NAMES = [
  'Baishakh', 'Jestha', 'Ashadh', 'Shrawan', 'Bhadra', 'Ashwin',
  'Kartik', 'Mangsir', 'Poush', 'Magh', 'Falgun', 'Chaitra'
];

const femaleGenderValues = ['female', 'f', 'girl', 'girls', 'woman', 'women'];

const FeeReturnsTab = () => {
  const { activeYear, schoolInfo } = useSchedule();
  const yearSuffix = (activeYear || '2083').slice(-2);
  const monthOptions = MONTH_NAMES.map(m => `${m}-${yearSuffix}`);

  const [receiptNo, setReceiptNo] = useState('');
  const [referenceNo, setReferenceNo] = useState('');
  const [returnDate, setReturnDate] = useState(todayBS());
  const [studentFilterMode, setStudentFilterMode] = useState('All');
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [showLeftStudents, setShowLeftStudents] = useState(false);
  const [paidUptoMonth, setPaidUptoMonth] = useState(`${MONTH_NAMES[0]}-${yearSuffix}`);
  const [cashBank, setCashBank] = useState('CASH');
  const [cashBankOptions, setCashBankOptions] = useState([{ value: 'CASH', label: 'CASH' }]);
  const [reason, setReason] = useState('');
  const [totalReturnInput, setTotalReturnInput] = useState('');
  const [rows, setRows] = useState([]);
  const [saving, setSaving] = useState(false);

  const [showProfile, setShowProfile] = useState(true);
  const [showPrevReceipts, setShowPrevReceipts] = useState(true);
  const [alertModal, setAlertModal] = useState({ show: false, type: 'success', title: '', message: '', onConfirm: null, showCancel: false, confirmText: 'Okay', cancelText: 'Cancel' });

  const closeAlertModal = () => setAlertModal(prev => ({ ...prev, show: false }));

  // Load Cash/Bank Ledgers
  useEffect(() => {
    apiClient.get('/api/ledgers')
      .then(ledgers => {
        const paymentLedgers = (Array.isArray(ledgers) ? ledgers : []).filter(ledger => {
          const text = `${ledger.name || ''} ${ledger.group_name || ''} ${ledger.group_type || ''}`.toLowerCase();
          return text.includes('cash') || text.includes('bank');
        });
        const options = paymentLedgers.map(ledger => ({ value: ledger.name, label: ledger.name }));
        setCashBankOptions(options.length ? options : [{ value: 'CASH', label: 'CASH' }]);
        setCashBank(current => options.some(option => option.value === current) ? current : (options[0]?.value || 'CASH'));
      })
      .catch(() => setCashBankOptions([{ value: 'CASH', label: 'CASH' }]));
  }, []);

  // Live student search (mirrors Receipt Book)
  const [searchText, setSearchText] = useState('');
  const [studentResults, setStudentResults] = useState([]);
  useEffect(() => {
    const controller = new AbortController();
    apiClient.get(`/api/fee-ledger/search?q=${encodeURIComponent(searchText)}&showLeft=${showLeftStudents}`, { signal: controller.signal })
      .then(setStudentResults)
      .catch(() => {});
    return () => controller.abort();
  }, [searchText, showLeftStudents]);

  const studentOptions = studentResults.map(s => ({
    value: s.id,
    label: `${s.name} - ${s.registration_no || ''} - ${s.class_name || 'No Class'} - ${s.section_name || ''} - ${s.father_name || ''}`
  }));

  // Left/passout students with computed dues, for the quick-pick panel
  const [leftStudents, setLeftStudents] = useState([]);
  useEffect(() => {
    if (!(showLeftStudents || studentFilterMode === 'All')) return;
    apiClient.get(`/api/fee-returns/left-students?academic_year=${encodeURIComponent(activeYear || '2083')}`)
      .then(setLeftStudents)
      .catch(() => setLeftStudents([]));
  }, [showLeftStudents, studentFilterMode, activeYear]);

  // Next receipt number
  const fetchNextReceiptNo = () => {
    apiClient.get(`/api/fee-returns/next-receipt-no?academic_year=${encodeURIComponent(activeYear || '2083')}`)
      .then(data => { if (data) setReceiptNo(data.receipt_no); })
      .catch(() => {});
  };
  useEffect(() => { fetchNextReceiptNo(); }, [activeYear]);

  // Selected student details summary
  const [summary, setSummary] = useState(null);
  const [allFeeItemNames, setAllFeeItemNames] = useState([]);
  const handleSelectStudent = (id) => {
    setSelectedStudentId(id);
    if (!id) {
      setSummary(null);
      setRows([]);
      setTotalReturnInput('');
      return;
    }
    apiClient.get(`/api/fee-returns/${id}/summary?academic_year=${encodeURIComponent(activeYear || '2083')}`)
      .then(data => {
        setSummary(data);
        setAllFeeItemNames(data.allFeeItemNames || []);
        setRows((data.feeItems || []).map((item, idx) => ({
          id: idx + 1,
          item_name: item.item_name,
          total_received: item.total_received,
          return_amount: 0
        })));
        setTotalReturnInput('');
      })
      .catch(() => {
        setSummary(null);
        setRows([]);
      });
  };

  const handleRowReturnChange = (id, value) => {
    setRows(prev => prev.map(row => {
      if (row.id !== id) return row;
      const val = Number(value);
      const clamped = value === '' ? '' : Math.min(Math.max(val, 0), row.total_received);
      return { ...row, return_amount: clamped };
    }));
  };

  // Splitting total return amount equally across items
  const handleDistributeEqual = (value) => {
    if (value !== '' && !/^\d*(\.\d{0,2})?$/.test(value)) return;
    setTotalReturnInput(value);

    const total = Number(value) || 0;
    if (rows.length === 0) return;
    const perRow = total / rows.length;
    setRows(prev => prev.map(row => {
      const cap = Number(row.total_received || 0);
      const alloc = Math.min(perRow, cap);
      return { ...row, return_amount: Number(alloc.toFixed(2)) };
    }));
  };

  const addRow = () => {
    setRows(prev => [
      ...prev,
      { id: Date.now(), item_name: '', total_received: 0, return_amount: 0, isCustom: true }
    ]);
  };

  const removeRow = (id) => {
    setRows(prev => prev.filter(r => r.id !== id));
  };

  // Derived totals
  const totalReceived = rows.reduce((sum, r) => sum + Number(r.total_received || 0), 0);
  const totalReturn = rows.reduce((sum, r) => sum + Number(r.return_amount || 0), 0);
  const previousReceived = 0;
  const currentReceived = totalReceived;

  const profile = summary?.student || null;
  const previousReceipts = summary?.previousReceipts || [];

  const placeholderUrl = femaleGenderValues.includes((profile?.gender || '').toLowerCase().trim())
    ? '/assets/Student-Girl-Icon.png'
    : '/assets/Student-Boy-Icon.png';

  const photoUrl = profile?.photo
    ? (profile.photo.startsWith('http') ? profile.photo : `${API_URL}${profile.photo.startsWith('/') ? '' : '/'}${profile.photo}`)
    : placeholderUrl;

  const handleReset = () => {
    setAlertModal({
      show: true,
      type: 'danger',
      title: 'Reset Return Entry?',
      message: 'This will clear all entered return amounts and the reason field for this receipt. This cannot be undone.',
      showCancel: true,
      confirmText: 'Reset',
      cancelText: 'Cancel',
      onConfirm: () => {
        setRows(prev => prev.map(r => ({ ...r, return_amount: 0 })));
        setTotalReturnInput('');
        setReason('');
        setReferenceNo('');
      }
    });
  };

  const handleSave = () => {
    if (!selectedStudentId) {
      setAlertModal({ show: true, type: 'danger', title: 'Select a Student', message: 'Please select a student before saving a return.', showCancel: false, confirmText: 'Okay', onConfirm: null });
      return;
    }
    const items = rows.filter(r => Number(r.return_amount) > 0).map(r => ({ item_name: r.item_name, amount: Number(r.return_amount) }));
    if (items.length === 0) {
      setAlertModal({ show: true, type: 'danger', title: 'Nothing to Return', message: 'Enter at least one return amount before saving.', showCancel: false, confirmText: 'Okay', onConfirm: null });
      return;
    }

    setSaving(true);
    apiClient.post('/api/fee-returns', {
      student_id: selectedStudentId,
      return_date: returnDate,
      reference_no: referenceNo,
      cash_bank_ledger: cashBank,
      reason,
      paid_upto_month: paidUptoMonth,
      academic_year: activeYear || '2083',
      items
    })
      .then(data => {
        // Trigger print receipt for fee return
        try {
          const totalReturned = items.reduce((s, i) => s + Number(i.amount), 0);
          const formattedSchoolInfo = {
            name: schoolInfo?.name || schoolInfo?.school_name || schoolInfo?.displayName || '',
            address: schoolInfo?.address || '',
            phone: schoolInfo?.phone || schoolInfo?.contact || '',
            email: schoolInfo?.email || '',
            panNo: schoolInfo?.pan_vat || schoolInfo?.pan_number || schoolInfo?.panNo || '',
            logo: schoolInfo?.document_logo || schoolInfo?.logo || '',
            baseUrl: API_URL
          };

          const receiptForPrint = {
            receipt_no: data.receipt_no || receiptNo,
            date: returnDate,
            academic_year: activeYear || '2083',
            bill_upto: paidUptoMonth || '',
            items: items.map(i => ({ name: `Fee Return: ${i.item_name}`, amount: Number(i.amount) })),
            discount_items: [],
            total_amount: totalReturned,
            total_discount: 0,
            total_paid: totalReturned,
            due_amount: 0,
            tender_amount: totalReturned,
            return_amount: 0,
            remarks: reason ? `Fee Return: ${reason}` : 'Fee Return',
            reference_no: referenceNo || '',
            received_by: getDisplayName() || 'Admin',
            student: {
              name: profile?.name || '',
              class_name: profile?.class_name || '',
              section_name: profile?.section_name || '',
              father_name: profile?.father_name || '',
              registration_no: profile?.registration_no || '',
              ledger_pana_no: profile?.ledger_pana_no || '',
              id: profile?.id || selectedStudentId
            }
          };

          printFeeReceipt(receiptForPrint, formattedSchoolInfo);
        } catch (printErr) {
          console.error('Failed to trigger fee return receipt print:', printErr);
        }

        setAlertModal({
          show: true, type: 'success', title: 'Return Saved',
          message: `Fee return receipt ${data.receipt_no} has been saved successfully.`,
          showCancel: false, confirmText: 'Okay', onConfirm: null
        });
        handleSelectStudent(selectedStudentId);
        setReason('');
        setReferenceNo('');
        fetchNextReceiptNo();
      })
      .catch(err => {
        setAlertModal({ show: true, type: 'danger', title: 'Save Failed', message: err.message, showCancel: false, confirmText: 'Okay', onConfirm: null });
      })
      .finally(() => setSaving(false));
  };

  return (
    <div className="fee-return-container">
      {/* ══════════════ LEFT COLUMN (~73%) ══════════════ */}
      <div className="fee-return-left-col">

        {/* ── TOP HEADER SEARCH ROW ── */}
        <div className="fee-return-header-row">
          <div className="fee-return-header-left">
            <div className="fr-search-group">
              <span className="fr-select-label">Select Student</span>
              <select
                className="fr-mode-select"
                value={studentFilterMode}
                onChange={e => setStudentFilterMode(e.target.value)}
              >
                <option value="All">All</option>
                <option value="Class Wise">Class Wise</option>
              </select>
              <div className="fr-student-search">
                <SearchableSelect
                  options={studentOptions}
                  value={selectedStudentId}
                  onChange={handleSelectStudent}
                  onSearchChange={setSearchText}
                  placeholder="Search by name, ID, class, section or father's name..."
                  searchPlaceholder="Type name or roll no..."
                />
              </div>
            </div>

            <label className="fr-checkbox-label">
              <input
                type="checkbox"
                checked={showLeftStudents}
                onChange={e => setShowLeftStudents(e.target.checked)}
              />
              Show Left Students
            </label>
          </div>

          <div className="fee-return-header-right">
            <span>Date: <strong>{returnDate}</strong></span>
          </div>
        </div>

        {/* ── INPUT FIELDS ROW ── */}
        <div className="fee-return-inputs-row">
          <div className="fr-input-col">
            <label className="fr-input-label">Receipt No.</label>
            <input type="text" className="fr-input-control fr-readonly" value={receiptNo} readOnly placeholder="Auto-generated" />
          </div>
          <div className="fr-input-col">
            <label className="fr-input-label">Reference No.</label>
            <input type="text" className="fr-input-control" value={referenceNo} onChange={e => setReferenceNo(e.target.value)} placeholder="Ref no." />
          </div>
          <div className="fr-input-col">
            <label className="fr-input-label">Return Date</label>
            <input type="text" className="fr-input-control" value={returnDate} onChange={e => setReturnDate(e.target.value)} />
          </div>
        </div>

        {/* ── SUMMARY RIBBON / STAT CARDS ── */}
        <div className="fr-summary-ribbon">
          <div className="fr-ribbon-tab">
            <span>Bill Generated Upto Month</span>
          </div>

          <div className="fr-ribbon-stat stat-orange">
            <span className="fr-ribbon-label">Previous Received</span>
            <span className="fr-ribbon-val val-orange">
              {previousReceived.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>

          <div className="fr-ribbon-stat stat-blue">
            <span className="fr-ribbon-label">Current Received</span>
            <span className="fr-ribbon-val val-blue">
              {currentReceived.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>

          <div className="fr-ribbon-stat stat-green">
            <span className="fr-ribbon-label">Total Received</span>
            <span className="fr-ribbon-val val-green">
              {totalReceived.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>

          <div className="fr-ribbon-month">
            <span className="fr-ribbon-label">Paid Upto Month</span>
            <SearchableSelect
              options={monthOptions.map(opt => ({ value: opt, label: opt }))}
              value={paidUptoMonth}
              onChange={setPaidUptoMonth}
              hideSearch
              placeholder="Select Month"
            />
          </div>
        </div>

        {/* ── FEE ITEMS TABLE ── */}
        <div className="fr-table-container">
          <table className="fr-table">
            <thead>
              <tr>
                <th style={{ width: '60px', textAlign: 'center' }}>S.No</th>
                <th style={{ textAlign: 'left' }}>Fees Item</th>
                <th style={{ textAlign: 'right', width: '160px' }}>Total Received</th>
                <th style={{ textAlign: 'right', width: '160px' }}>Return Amount</th>
                <th style={{ textAlign: 'right', width: '160px' }}>Paid After Return</th>
              </tr>
            </thead>
            <tbody>
              {rows.length > 0 ? (
                <>
                  {rows.map((row, idx) => {
                    const totalRecvd = Number(row.total_received || 0);
                    const returnAmt = Number(row.return_amount || 0);
                    const paidAfter = Math.max(0, totalRecvd - returnAmt);
                    return (
                      <tr key={row.id}>
                        <td className="fr-td-center">{idx + 1}</td>
                        <td className="fr-td-left">
                          {row.isCustom ? (
                            <div className="fr-custom-row-item">
                              <Trash2 size={15} color="#dc2626" style={{ cursor: 'pointer', flexShrink: 0 }} onClick={() => removeRow(row.id)} title="Remove custom row" />
                              <div style={{ flex: 1, minWidth: '180px' }}>
                                <SearchableSelect
                                  options={allFeeItemNames.map(name => ({ value: name, label: name }))}
                                  value={row.item_name}
                                  onChange={val => setRows(prev => prev.map(r => r.id === row.id ? { ...r, item_name: val } : r))}
                                  placeholder="-- Select Fee Item --"
                                  hideSearch
                                />
                              </div>
                            </div>
                          ) : (
                            <span style={{ fontWeight: 600, color: '#1e293b' }}>{row.item_name}</span>
                          )}
                        </td>
                        <td className="fr-td-right">{totalRecvd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                        <td className="fr-td-input">
                          <input
                            type="number"
                            className="fr-inline-input"
                            max={totalRecvd}
                            value={row.return_amount}
                            onChange={e => handleRowReturnChange(row.id, e.target.value)}
                            onFocus={e => e.target.select()}
                            onWheel={e => e.target.blur()}
                            placeholder="0.00"
                          />
                        </td>
                        <td className="fr-td-right" style={{ fontWeight: 600, color: '#0f766e' }}>
                          {paidAfter.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                      </tr>
                    );
                  })}
                  {/* Table Total Summary Row */}
                  <tr className="fr-total-row">
                    <td colSpan={2} style={{ textAlign: 'left', fontWeight: 700, paddingLeft: '16px' }}>
                      TOTAL
                    </td>
                    <td className="fr-td-right" style={{ fontWeight: 700, color: '#1e293b' }}>
                      {totalReceived.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td className="fr-td-right" style={{ fontWeight: 700, color: '#dc2626' }}>
                      {totalReturn.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td className="fr-td-right" style={{ fontWeight: 700, color: '#0d9488' }}>
                      {Math.max(0, totalReceived - totalReturn).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                  </tr>
                </>
              ) : (
                <tr>
                  <td colSpan={5} className="fr-no-data">
                    {selectedStudentId ? 'No fee items available to return for this student.' : 'Select a student above to load fee return details.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* ── CASH/BANK + ADD ROW BAR ── */}
        <div className="fr-cashbank-row">
          <div className="fr-cashbank-group">
            <label className="fr-input-label">Select Cash/Bank</label>
            <div className="fr-cashbank-select">
              <SearchableSelect
                options={cashBankOptions}
                value={cashBank}
                onChange={setCashBank}
                hideSearch
              />
            </div>
          </div>
          <Button variant="primary" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }} onClick={addRow}>
            <Plus size={15} /> Add Row
          </Button>
        </div>

        {/* ── LEFT STUDENTS QUICK-PICK TABLE ── */}
        {(showLeftStudents || studentFilterMode === 'All') && (
          <div className="fr-table-container fr-left-students-wrapper">
            <div className="fr-panel-title">Left / Passout Students Dues Quick-Pick</div>
            <table className="fr-table fr-left-students-table">
              <thead>
                <tr>
                  <th style={{ width: '110px' }}>Class/Sec</th>
                  <th style={{ width: '100px' }}>Regd No.</th>
                  <th style={{ textAlign: 'left' }}>Name</th>
                  <th style={{ width: '80px', textAlign: 'center' }}>Roll No</th>
                  <th style={{ textAlign: 'right', width: '120px' }}>Dues Amount</th>
                </tr>
              </thead>
              <tbody>
                {leftStudents.length > 0 ? leftStudents.map(s => (
                  <tr key={s.id} className="fr-clickable-row" onClick={() => handleSelectStudent(s.id)}>
                    <td className="fr-td-center">{s.class_sec}</td>
                    <td className="fr-td-center">{s.regd_no}</td>
                    <td className="fr-td-left" style={{ fontWeight: 500 }}>{s.name}</td>
                    <td className="fr-td-center">{s.roll_no}</td>
                    <td className="fr-td-right" style={{ color: '#dc2626', fontWeight: 600 }}>
                      {Number(s.dues_amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                  </tr>
                )) : (
                  <tr><td colSpan={5} className="fr-no-data">No left students found.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* ── BOTTOM ACTIONS ── */}
        <div className="fr-bottom-actions">
          <Button variant="outline" onClick={handleReset}>Reset</Button>
          <Button variant="primary" onClick={handleSave} disabled={totalReturn <= 0 || saving}>
            {saving ? 'Saving...' : 'Save Return'}
          </Button>
        </div>

      </div>

      {/* ══════════════ RIGHT SIDEBAR (~27%) ══════════════ */}
      <div className="fee-return-right-col">

        {/* ── STUDENT PROFILE CARD ── */}
        <div className="fr-side-card">
          <div className="fr-side-card-header profile-header" onClick={() => setShowProfile(v => !v)}>
            <span>Student Profile</span>
            {showProfile ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </div>
          {showProfile && (
            <div className="fr-side-card-body">
              <div className="fr-profile-layout">
                <div className="fr-profile-photo-wrap">
                  <img
                    src={photoUrl}
                    alt={profile ? profile.name : 'Student'}
                    onError={(e) => { e.currentTarget.src = placeholderUrl; }}
                  />
                </div>
                <div className="fr-profile-info">
                  <div className="fr-profile-name">{profile ? profile.name : 'No Student Selected'}</div>
                  <div className="fr-profile-class">
                    Class: <strong>{profile ? `${profile.class_name || ''} ${profile.section_name || ''}`.trim() : '—'}</strong>
                  </div>
                </div>
              </div>
              <div className="fr-profile-grid">
                <div><span className="fr-gray-label">Regd. No.:</span> <strong>{profile?.registration_no || '—'}</strong></div>
                <div><span className="fr-gray-label">Roll No.:</span> <strong>{profile?.roll_no || '—'}</strong></div>
                <div><span className="fr-gray-label">Father Name:</span> <strong>{profile?.father_name || '—'}</strong></div>
                <div><span className="fr-gray-label">Contact:</span> <strong>{profile?.contact_no || '—'}</strong></div>
                <div className="fr-profile-full"><span className="fr-gray-label">Address:</span> <strong>{profile?.address || '—'}</strong></div>
              </div>
            </div>
          )}
        </div>

        {/* ── PREVIOUS RECEIPT DETAILS ── */}
        <div className="fr-side-card">
          <div className="fr-side-card-header yellow-header" onClick={() => setShowPrevReceipts(v => !v)}>
            <span>Previous Receipt Details</span>
            {showPrevReceipts ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </div>
          {showPrevReceipts && (
            <div className="fr-side-card-body fr-no-pad">
              <table className="fr-prev-receipt-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Rec.No.</th>
                    <th style={{ textAlign: 'right' }}>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedStudentId ? (
                    previousReceipts.length > 0 ? (
                      <>
                        {previousReceipts.map(r => (
                          <tr key={r.id}>
                            <td>{r.date}</td>
                            <td>{r.recNo}</td>
                            <td style={{ textAlign: 'right' }}>
                              {Number(r.amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </td>
                          </tr>
                        ))}
                        <tr className="fr-total-row">
                          <td colSpan={2} style={{ fontWeight: 700 }}>Total</td>
                          <td style={{ textAlign: 'right', fontWeight: 700 }}>
                            {previousReceipts.reduce((s, r) => s + Number(r.amount), 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </td>
                        </tr>
                      </>
                    ) : (
                      <tr><td colSpan={3} className="fr-no-data">No previous receipts found.</td></tr>
                    )
                  ) : (
                    <tr><td colSpan={3} className="fr-no-data">Select a student to view receipts.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* ── RETURN DETAILS / DUES SUMMARY ── */}
        <div className="fr-side-card">
          <div className="fr-side-card-header yellow-header fr-header-static">
            <span>Return Details</span>
          </div>
          <div className="fr-side-card-body">
            <div className="fr-received-line">
              Total Received Amount: <strong>{totalReceived.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
            </div>
            <div className="fr-return-amount-row">
              <label className="fr-input-label">Total Return Amount</label>
              <input
                type="number"
                className="fr-return-amount-display"
                type="text"
                inputMode="decimal"
                value={totalReturnInput}
                onChange={e => handleDistributeEqual(e.target.value)}
                onFocus={e => e.target.select()}
                onWheel={e => e.target.blur()}
                placeholder="0.00"
                title="Type an amount to distribute equally across fee items"
              />
            </div>
            <div className="fr-reason-row">
              <label className="fr-input-label">Return Reason / Note</label>
              <textarea rows={3} value={reason} onChange={e => setReason(e.target.value)} placeholder="Reason for fee return..." />
            </div>
          </div>
        </div>

      </div>

      <AlertModal
        show={alertModal.show}
        type={alertModal.type}
        title={alertModal.title}
        message={alertModal.message}
        showCancel={alertModal.showCancel}
        confirmText={alertModal.confirmText}
        cancelText={alertModal.cancelText}
        onConfirm={alertModal.onConfirm}
        onClose={closeAlertModal}
      />
    </div>
  );
};

export default FeeReturnsTab;
