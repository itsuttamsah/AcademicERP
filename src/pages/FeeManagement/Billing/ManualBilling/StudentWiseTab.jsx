import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Plus, Trash2, Eye, Printer } from 'lucide-react';
import SearchableSelect from '@/components/SearchableSelect';
import AlertModal from '@/components/AlertModal';
import ManualBillingViewModal from './ManualBillingViewModal';
import TableControls from '@/components/TableControls';
import DataTable from '@/components/DataTable';
import NepaliDatePicker from '@/components/NepaliDatePicker';
import { printData } from '@/utils/printUtils';
import NepaliDate from 'nepali-date-converter';
import { useSchedule } from '@/context/ScheduleContext';
import Button, { TableDeleteButton } from '@/components/ui/Button';
import { confirmDialog } from '@/components/ConfirmDialog';
import apiClient from '@/utils/apiClient';
import './ManualBilling.css';

const BILLING_TYPES = ['MEMO', 'SALESINVOICE', 'DEBITNOTE', 'CREDITNOTE'];
const SOURCE_OPTIONS = ['Others', 'Enquiry', 'Registration'];
const NEPALI_MONTHS = [
  'Baishakh', 'Jestha', 'Ashadh', 'Shrawan', 'Bhadra', 'Ashwin',
  'Kartik', 'Mangsir', 'Poush', 'Magh', 'Falgun', 'Chaitra'
];
const STUDENT_MODE_OPTIONS = [
  { value: 'All', label: 'All' },
  { value: 'Class Wise', label: 'Class Wise' }
];

const makeEmptyRow = () => ({
  id: Date.now() + Math.random(),
  fee_item_id: '', fee_name: '', qty: 1, rate: '', disPercent: 0, disAmt: 0, taxRate: 0, taxAmt: 0
});

const fmt = (n, decimals = 2) => {
  const d = typeof decimals === 'number' ? decimals : 2;
  return Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: d, maximumFractionDigits: d });
};

const StudentWiseTab = () => {
  const { activeYear: scheduleYear, selectedYearObj } = useSchedule();
  const activeYear = scheduleYear || selectedYearObj?.year_name || localStorage.getItem('academic_year') || '2083';

  // ── Master data ───────────────────────────────────────────────────────────
  const [feeItems, setFeeItems] = useState([]);
  const [classSections, setClassSections] = useState([]);
  const [students, setStudents] = useState([]);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [billConfig, setBillConfig] = useState(null);

  // ── List vs Form ──────────────────────────────────────────────────────────
  const [view, setView] = useState('list');
  const [bills, setBills] = useState([]);
  const [loadingBills, setLoadingBills] = useState(false);
  const [viewingBill, setViewingBill] = useState(null);
  const [listSearch, setListSearch] = useState('');
  const [entries, setEntries] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  // ── Form state ────────────────────────────────────────────────────
  const [billNo, setBillNo] = useState('');
  const [billMode, setBillMode] = useState('student');
  const [studentFilterMode, setStudentFilterMode] = useState('All');
  const [selectedClassId, setSelectedClassId] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [studentFeeMappings, setStudentFeeMappings] = useState([]);
  const [showLeftStudents, setShowLeftStudents] = useState(false);
  const [rateAsFeeMapping, setRateAsFeeMapping] = useState(true);

  const [source, setSource] = useState('Others');
  const [otherName, setOtherName] = useState('');
  const [otherAddress, setOtherAddress] = useState('');
  const [otherClassSection, setOtherClassSection] = useState('');

  const [date, setDate] = useState(new NepaliDate().format('YYYY-MM-DD'));
  const [billingType, setBillingType] = useState('SALESINVOICE');
  const [forMonth, setForMonth] = useState('');
  const [cashBank, setCashBank] = useState('');
  const [refNo, setRefNo] = useState('');
  const [remarks, setRemarks] = useState('');
  const [rows, setRows] = useState([makeEmptyRow()]);
  const [saving, setSaving] = useState(false);

  const [alertModal, setAlertModal] = useState({ show: false, type: 'success', title: '', message: '', onConfirm: null, showCancel: false });
  const closeAlertModal = () => setAlertModal(prev => ({ ...prev, show: false }));
  const showAlert = (type, title, message) => setAlertModal({ show: true, type, title, message, onConfirm: null, showCancel: false });

  // ── Fetch master data on mount ─────────────────────────────────────────────
  useEffect(() => {
    const load = async () => {
      try {
        const [fiArr, clsArr, secArr, cfgData] = await Promise.all([
          apiClient.get('/api/fee-items').catch(() => []),
          apiClient.get('/api/classes').catch(() => []),
          apiClient.get('/api/sections/assignments').catch(() => []),
          apiClient.get('/api/bill-setup-config').catch(() => null),
        ]);

        setBillConfig(cfgData);

        setFeeItems(
          (Array.isArray(fiArr) ? fiArr : [])
            .filter(f => f.is_active)
            .sort((a, b) => (a.order_no || 0) - (b.order_no || 0))
            .map(f => ({ value: f.id, label: f.fee_head_name }))
        );

        const combined = [];
        (Array.isArray(clsArr) ? clsArr : []).forEach(c => {
          const secs = (Array.isArray(secArr) ? secArr : []).filter(sa => sa.class_id === c.id);
          if (secs.length > 0) secs.forEach(sa => combined.push({ value: `${c.id}_${sa.section_id}`, label: `${c.name} - ${sa.section_name}` }));
          else combined.push({ value: `${c.id}_`, label: c.name });
        });
        setClassSections(combined);
      } catch (err) {
        console.error('[ManualBilling] load master data error:', err);
      }
    };
    load();
    fetchBills();
    fetchNextBillNo();
  }, []);

  // ── Fetch students when class/mode changes ─────────────────────────────────
  useEffect(() => {
    if (studentFilterMode === 'All') {
      setStudents([]);
      setSelectedStudentId('');
      setSelectedClassId('');
      return;
    }
  }, [studentFilterMode]);

  useEffect(() => {
    if (studentFilterMode !== 'Class Wise' || !selectedClassId) return;
    const fetchStudents = async () => {
      setLoadingStudents(true);
      const [cId, sId] = selectedClassId.split('_');
      let url = `/api/students?class_id=${cId}&status=${showLeftStudents ? 'left' : 'active'}`;
      if (sId && sId !== 'null') url += `&section_id=${sId}`;
      try {
        const data = await apiClient.get(url);
        const arr = Array.isArray(data) ? data : (Array.isArray(data?.data) ? data.data : (Array.isArray(data?.students) ? data.students : []));
        setStudents(arr.map(s => ({
          value: s.id,
          label: `${s.first_name} ${s.last_name || ''} - ${s.registration_no || ''} - ${s.roll_no || ''}`.trim()
        })));
      } catch (err) {
        console.error('[ManualBilling] fetch students error:', err);
      } finally {
        setLoadingStudents(false);
      }
    };
    fetchStudents();
  }, [selectedClassId, showLeftStudents, studentFilterMode]);

  const fetchBills = useCallback(async () => {
    setLoadingBills(true);
    try {
      const data = await apiClient.get(`/api/manual-billing?academic_year=${activeYear}&type=studentwise`);
      setBills(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('[ManualBilling] fetchBills error:', err);
    } finally {
      setLoadingBills(false);
    }
  }, [activeYear]);

  const handleDeleteBill = async (billId, bNo) => {
    if (!await confirmDialog(`Are you sure you want to cancel/delete Bill No: ${bNo}?`)) return;
    try {
      await apiClient.delete(`/api/manual-billing/${billId}`);
      showAlert('success', 'Deleted', `Bill ${bNo} has been cancelled successfully.`);
      fetchBills();
    } catch (err) {
      console.error('Delete error:', err);
      showAlert('danger', 'Delete Failed', err.message || 'Failed to delete bill');
    }
  };

  const fetchNextBillNo = async () => {
    try {
      const data = await apiClient.get(`/api/manual-billing/bill-no?year=${activeYear}`);
      setBillNo(data?.bill_no || '');
    } catch { /* ignore */ }
  };

  useEffect(() => {
    if (!selectedStudentId) {
      setStudentFeeMappings([]);
      return;
    }
    const fetchMappings = async () => {
      try {
        const data = await apiClient.get(`/api/fee-mappings/individual/${selectedStudentId}?academic_year=${activeYear}`);
        if (data && data.feeItems) setStudentFeeMappings(data.feeItems);
      } catch (err) {
        console.error('[ManualBilling] fetch student mappings error:', err);
      }
    };
    fetchMappings();
  }, [selectedStudentId, activeYear]);

  // ── Row math ──────────────────────────────────────────────────────────────
  const recalcRow = (row, field, value) => {
    const updated = { ...row, [field]: value };
    
    // auto-fill fee name and rate when fee_item_id changes
    if (field === 'fee_item_id') {
      const found = feeItems.find(f => f.value === value);
      updated.fee_name = found ? found.label : '';
      
      if (rateAsFeeMapping && billMode === 'student') {
        const mapping = studentFeeMappings.find(m => Number(m.fee_item_id) === Number(value));
        if (mapping) {
           const rate = mapping.override ? mapping.override.amount : mapping.class_amount;
           updated.rate = rate;
        }
      }
    }

    const qty = Number(updated.qty || 0);
    const rate = Number(updated.rate || 0);
    const amount = qty * rate;

    if (field === 'disPercent') {
      updated.disAmt = Number(((Number(value || 0) / 100) * amount).toFixed(2));
    } else if (field === 'disAmt') {
      updated.disPercent = amount > 0 ? Number(((Number(value || 0) / amount) * 100).toFixed(2)) : 0;
    } else if (['qty', 'rate', 'fee_item_id'].includes(field)) {
      updated.disAmt = Number(((Number(updated.disPercent || 0) / 100) * amount).toFixed(2));
    }
    const afterDiscount = amount - Number(updated.disAmt || 0);
    if (field === 'taxRate') {
      updated.taxAmt = Number(((Number(value || 0) / 100) * afterDiscount).toFixed(2));
    } else if (field === 'taxAmt') {
      updated.taxRate = afterDiscount > 0 ? Number(((Number(value || 0) / afterDiscount) * 100).toFixed(2)) : 0;
    } else {
      updated.taxAmt = Number(((Number(updated.taxRate || 0) / 100) * afterDiscount).toFixed(2));
    }
    return updated;
  };

  const handleRowChange = (id, field, value) => {
    setRows(prev => prev.map(row => (row.id === id ? recalcRow(row, field, value) : row)));
  };
  const addRowBelow = (id) => {
    setRows(prev => {
      const idx = prev.findIndex(r => r.id === id);
      const next = [...prev];
      next.splice(idx + 1, 0, makeEmptyRow());
      return next;
    });
  };
  const removeRow = (id) => setRows(prev => (prev.length > 1 ? prev.filter(r => r.id !== id) : prev));
  const getReceivable = (row) => {
    const amount = Number(row.qty || 0) * Number(row.rate || 0);
    const tax = billConfig?.active_tax_on_manual_billing !== false ? Number(row.taxAmt || 0) : 0;
    return amount - Number(row.disAmt || 0) + tax;
  };

  const totals = useMemo(() => ({
    qty: rows.reduce((s, r) => s + Number(r.qty || 0), 0),
    disAmt: rows.reduce((s, r) => s + Number(r.disAmt || 0), 0),
    receivable: rows.reduce((s, r) => s + getReceivable(r), 0)
  }), [rows, billConfig]);

  const showForMonth = billingType === 'MEMO';
  const showCashBank = billingType === 'SALESINVOICE';

  // ── Navigation / actions ──────────────────────────────────────────────────
  const resetFormFields = () => {
    setRows([makeEmptyRow()]); setRemarks(''); setRefNo(''); setForMonth('');
    setCashBank(''); setBillingType('SALESINVOICE'); setBillMode('student');
    setSelectedStudentId(''); setOtherName(''); setOtherAddress(''); setOtherClassSection('');
    fetchNextBillNo();
  };

  const handleAddNew = () => { resetFormFields(); setView('form'); };
  const handleBackToList = () => setView('list');

  const handleReset = () => setAlertModal({
    show: true, type: 'danger', title: 'Reset This Bill?',
    message: 'All entered fee items, amounts, and remarks will be cleared.',
    showCancel: true, confirmText: 'Reset', cancelText: 'Cancel',
    onConfirm: resetFormFields
  });

  const handleSave = async () => {
    if (!date) return showAlert('warning', 'Validation', 'Please select a date.');
    if (!billingType) return showAlert('warning', 'Validation', 'Please select a billing type.');
    if (billConfig?.numbering_method === 'Manual' && !billNo.trim()) return showAlert('warning', 'Validation', 'Please enter a bill number.');
    if (billMode === 'student' && !selectedStudentId) return showAlert('warning', 'Validation', 'Please select a student.');
    if (billMode === 'other' && !otherName.trim()) return showAlert('warning', 'Validation', 'Please enter a name for Other billing.');
    const validRows = rows.filter(r => r.fee_item_id && Number(r.rate) > 0);
    if (validRows.length === 0) return showAlert('warning', 'Validation', 'Please add at least one fee item with a rate.');

    setSaving(true);
    try {
      const payload = {
        bill_no: billNo,
        bill_date: date,
        billing_type: billingType,
        for_month: showForMonth ? forMonth : null,
        student_id: billMode === 'student' ? selectedStudentId : null,
        is_other: billMode === 'other',
        other_name: billMode === 'other' ? otherName : null,
        other_address: billMode === 'other' ? otherAddress : null,
        other_class_sec: billMode === 'other' ? otherClassSection : null,
        source: billMode === 'other' ? source : null,
        cash_bank_ledger: showCashBank ? (cashBank || null) : null,
        ref_no: refNo || null,
        remarks: remarks || null,
        total_amount: totals.receivable,
        academic_year: activeYear,
        items: validRows.map(r => ({
          fee_item_id: r.fee_item_id,
          fee_name: r.fee_name,
          qty: r.qty,
          rate: r.rate,
          dis_percent: r.disPercent,
          dis_amt: r.disAmt,
          tax_rate: billConfig?.active_tax_on_manual_billing !== false ? r.taxRate : 0,
          tax_amt: billConfig?.active_tax_on_manual_billing !== false ? r.taxAmt : 0,
          receivable: getReceivable(r)
        }))
      };

      const data = await apiClient.post('/api/manual-billing', payload);

      setAlertModal({
        show: true, type: 'success', title: 'Bill Saved',
        message: `Manual bill ${data?.bill_no || ''} created successfully!`,
        showCancel: false, confirmText: 'Okay',
        onConfirm: () => { fetchBills(); setView('list'); }
      });
    } catch (err) {
      showAlert('danger', 'Error', err.message || 'Failed to save manual bill.');
    } finally {
      setSaving(false);
    }
  };

  // ── All-students search: fetch from all classes ────────────────────────────
  const [allStudents, setAllStudents] = useState([]);
  useEffect(() => {
    if (studentFilterMode !== 'All') return;
    const fetchAll = async () => {
      try {
        const data = await apiClient.get(`/api/students?status=${showLeftStudents ? 'left' : 'active'}`);
        const arr = Array.isArray(data) ? data : (Array.isArray(data?.data) ? data.data : (Array.isArray(data?.students) ? data.students : []));
        setAllStudents(arr.map(s => ({
          value: s.id,
          label: `${s.first_name} ${s.last_name || ''} - ${s.registration_no || ''}`.trim()
        })));
      } catch { setAllStudents([]); }
    };
    fetchAll();
  }, [studentFilterMode, showLeftStudents]);

  const studentOptions = studentFilterMode === 'All' ? allStudents : students;

  // ── List columns ──────────────────────────────────────────────────────────
  const columns = useMemo(() => [
    {
      key: 'action', label: 'Action', align: 'center', width: 80,
      render: (row) => (
        <div className="tbl-action-btns" style={{ justifyContent: 'center' }}>
          <Button
            type="button"
            variant="edit"
            size="icon"
            icon={Eye}
            title="View"
            onClick={() => setViewingBill(row)}
            style={{ color: '#0583ad' }}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            icon={Printer}
            title="Print"
            onClick={() => printData([row], columns.filter(c => c.key !== 'action'), `Manual Bill ${row.bill_no}`)}
            style={{ color: '#475569' }}
          />
          {billConfig?.allow_bill_delete !== false && (
            <TableDeleteButton
              title="Delete"
              onClick={() => handleDeleteBill(row.id, row.bill_no)}
            />
          )}
        </div>
      )
    },
    { key: 'registration_no', label: 'Redg.No.', width: 90, render: r => r.registration_no || r.other_name?.substring(0, 8) || '—' },
    { key: 'name', label: 'Name', width: 190, align: 'left' },
    { key: 'roll_no', label: 'Roll No.', width: 85, align: 'center', render: r => r.roll_no || '—' },
    { key: 'class_name', label: 'Class/Sec', width: 130, render: r => r.class_name ? `${r.class_name}${r.section_name ? '-' + r.section_name : ''}` : '—' },
    { key: 'bill_date', label: 'Date', width: 100 },
    { key: 'bill_no', label: 'Bill No', width: 110 },
    { key: 'total_amount', label: 'Amount', width: 110, align: 'right', render: r => fmt(r.total_amount, billConfig?.no_of_decimals) },
    { key: 'billing_type', label: 'Bill Type', width: 130, render: r => r.billing_type + (r.for_month ? `(${r.for_month})` : '') },
    { key: 'ref_no', label: 'Ref.No.', width: 100, render: r => r.ref_no || '—' },
    { key: 'remarks', label: 'Remarks', width: 160, align: 'left', render: r => r.remarks || '—' },
    { key: 'created_by_name', label: 'C.By', width: 120, render: r => r.created_by_name || '—' },
    { key: 'created_at', label: 'C.Miti', width: 160, render: r => r.created_at ? new Date(r.created_at).toLocaleString() : '—' }
  ], [billConfig]);

  const filteredBills = bills.filter(b =>
    !listSearch ||
    (b.name || '').toLowerCase().includes(listSearch.toLowerCase()) ||
    (b.bill_no || '').toLowerCase().includes(listSearch.toLowerCase()) ||
    (b.registration_no || '').toLowerCase().includes(listSearch.toLowerCase())
  );
  const totalPages = Math.max(1, Math.ceil(filteredBills.length / entries));
  const displayedBills = filteredBills.slice((currentPage - 1) * entries, currentPage * entries);

  const exportData = filteredBills.map(r => ({
    'Redg.No.': r.registration_no || r.other_name || '',
    'Name': r.name,
    'Roll No.': r.roll_no || '',
    'Class/Sec': r.class_name || '',
    'Date': r.bill_date,
    'Bill No': r.bill_no,
    'Amount': r.total_amount,
    'Bill Type': r.billing_type,
    'Ref.No.': r.ref_no || '',
    'Remarks': r.remarks || ''
  }));

  // ══════════════════════════════════════════════════════════════════════
  // LIST VIEW
  // ══════════════════════════════════════════════════════════════════════
  if (view === 'list') {
    return (
      <div className="mb-tab">
        <div className="sub-tab-content" style={{ padding: 0 }}>
          <TableControls
            addButtonLabel="+ Add Manual Billing"
            onAddClick={handleAddNew}
            searchValue={listSearch}
            onSearchChange={(val) => { setListSearch(val); setCurrentPage(1); }}
            showEntries={entries}
            onEntriesChange={(val) => { setEntries(val); setCurrentPage(1); }}
            data={exportData}
            columns={columns}
            title="Manual_Billing_Student_Wise"
          />
          <DataTable
            columns={columns}
            rows={displayedBills}
            showActions={false}
            totalCount={filteredBills.length}
            loading={loadingBills}
            pagination={{ current: currentPage, total: totalPages, perPage: entries, onChange: setCurrentPage }}
          />
        </div>

        <ManualBillingViewModal bill={viewingBill} onClose={() => setViewingBill(null)} />
        <AlertModal
          show={alertModal.show} type={alertModal.type} title={alertModal.title} message={alertModal.message}
          showCancel={alertModal.showCancel} confirmText={alertModal.confirmText} cancelText={alertModal.cancelText}
          onConfirm={alertModal.onConfirm} onClose={closeAlertModal}
        />
      </div>
    );
  }

  // ══════════════════════════════════════════════════════════════════════
  // FORM VIEW
  // ══════════════════════════════════════════════════════════════════════
  return (
    <div className="mb-tab">

      {/* ══════════════ TOP ROW ══════════════ */}
      <div className="mb-top-row">
        <div className="mb-field-group mb-sno-group">
          <label>Bill No.</label>
          <input
            type="text"
            className={billConfig?.numbering_method === 'Manual' ? 'mb-inline-input' : 'mb-readonly'}
            value={billNo}
            onChange={billConfig?.numbering_method === 'Manual' ? (e => setBillNo(e.target.value)) : undefined}
            readOnly={billConfig?.numbering_method !== 'Manual'}
            placeholder={billConfig?.numbering_method === 'Manual' ? 'Enter Bill No.' : '—'}
          />
        </div>

        <div className="mb-radio-group">
          <label className="mb-radio-label">
            <input type="radio" checked={billMode === 'student'} onChange={() => setBillMode('student')} />
            Student
          </label>
          <label className="mb-radio-label">
            <input type="radio" checked={billMode === 'other'} onChange={() => setBillMode('other')} />
            Other
          </label>
        </div>

        {billMode === 'student' ? (
          <div className="mb-field-group mb-student-select-group">
            <label>Select Student</label>
            <div className="mb-student-select-row">
              <div className="mb-mode-select-wrap">
                <SearchableSelect
                  options={STUDENT_MODE_OPTIONS}
                  value={studentFilterMode}
                  onChange={(val) => { setStudentFilterMode(val); setSelectedStudentId(''); setSelectedClassId(''); }}
                  hideSearch
                />
              </div>
              {studentFilterMode === 'Class Wise' && (
                <div style={{ width: 200 }}>
                  <SearchableSelect
                    options={classSections}
                    value={selectedClassId}
                    onChange={setSelectedClassId}
                    placeholder="Select class..."
                  />
                </div>
              )}
              <div className="mb-student-search">
                <SearchableSelect
                  options={studentOptions}
                  value={selectedStudentId}
                  onChange={setSelectedStudentId}
                  placeholder={loadingStudents ? 'Loading...' : 'Search student...'}
                />
              </div>
            </div>
          </div>
        ) : (
          <>
            <div className="mb-field-group">
              <label>Source</label>
              <div className="mb-source-select-wrap">
                <SearchableSelect options={SOURCE_OPTIONS} value={source} onChange={setSource} hideSearch />
              </div>
            </div>
            <div className="mb-field-group">
              <label>Name</label>
              <input type="text" value={otherName} onChange={e => setOtherName(e.target.value)} />
            </div>
            <div className="mb-field-group">
              <label>Address</label>
              <input type="text" value={otherAddress} onChange={e => setOtherAddress(e.target.value)} />
            </div>
            <div className="mb-field-group">
              <label>Class/Section</label>
              <input type="text" value={otherClassSection} onChange={e => setOtherClassSection(e.target.value)} />
            </div>
          </>
        )}

        {billMode === 'student' && (
          <label className="mb-checkbox-label mb-show-left">
            <input type="checkbox" checked={showLeftStudents} onChange={e => setShowLeftStudents(e.target.checked)} />
            Show Left Students
          </label>
        )}

        <div className="mb-field-group mb-date-group">
          <label>Date</label>
          <NepaliDatePicker value={date} onChange={setDate} />
        </div>
      </div>

      {/* ══════════════ SECOND ROW ══════════════ */}
      <div className="mb-second-row">
        {billMode === 'student' && (
          <label className="mb-checkbox-label">
            <input type="checkbox" checked={rateAsFeeMapping} onChange={e => setRateAsFeeMapping(e.target.checked)} />
            Rate As FeeMapping
          </label>
        )}

        <div className="mb-field-group">
          <label>Billing Type</label>
          <div className="mb-billing-type-select-wrap">
            <SearchableSelect options={BILLING_TYPES} value={billingType} onChange={setBillingType} hideSearch />
          </div>
        </div>

        {showForMonth && (
          <div className="mb-field-group mb-formonth-group">
            <label>For Month</label>
            <div className="mb-formonth-select-wrap">
              <SearchableSelect options={NEPALI_MONTHS} value={forMonth} onChange={setForMonth} placeholder="** Select Month **" hideSearch />
            </div>
          </div>
        )}

        {showCashBank && (
          <div className="mb-field-group mb-cashbank-group">
            <label>Cash/Bank<span className="mb-required">*</span></label>
            <div className="mb-cashbank-select">
              <input
                type="text"
                value={cashBank}
                onChange={e => setCashBank(e.target.value)}
                placeholder="Cash/Bank ledger (coming soon)"
                className="mb-readonly"
                readOnly
              />
            </div>
          </div>
        )}

        <div className="mb-field-group">
          <label>Ref. No.</label>
          <input type="text" value={refNo} onChange={e => setRefNo(e.target.value)} />
        </div>
      </div>

      {/* ══════════════ FEE ITEMS TABLE ══════════════ */}
      <div className="mb-table-wrapper">
        <table className="mb-table">
          <thead>
            <tr>
              <th style={{ width: 50 }}>S.NO</th>
              <th>FEE ITEM</th>
              <th style={{ width: 70 }}>QTY.</th>
              <th style={{ width: 90 }}>RATE</th>
              <th style={{ width: 80 }}>DIS. %</th>
              <th style={{ width: 100 }}>DIS. AMT.</th>
              {billConfig?.active_tax_on_manual_billing !== false && (
                <>
                  <th style={{ width: 90 }}>TAX RATE</th>
                  <th style={{ width: 100 }}>TAX AMT.</th>
                </>
              )}
              <th style={{ width: 130 }}>RECEIVABLE AMOUNT</th>
              <th style={{ width: 70 }}>ACTION</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, idx) => (
              <tr key={row.id}>
                <td className="mb-td-center">{idx + 1}</td>
                <td>
                  <SearchableSelect
                    options={feeItems}
                    value={row.fee_item_id}
                    onChange={val => handleRowChange(row.id, 'fee_item_id', val)}
                    placeholder="**select fee item**"
                    size="small"
                  />
                </td>
                <td><input type="number" className="mb-inline-input" value={row.qty} onChange={e => handleRowChange(row.id, 'qty', e.target.value)} onFocus={e => e.target.select()} onWheel={e => e.target.blur()} /></td>
                <td><input type="number" className="mb-inline-input" value={row.rate} onChange={e => handleRowChange(row.id, 'rate', e.target.value)} onFocus={e => e.target.select()} onWheel={e => e.target.blur()} /></td>
                <td><input type="number" className="mb-inline-input" value={row.disPercent} onChange={e => handleRowChange(row.id, 'disPercent', e.target.value)} onFocus={e => e.target.select()} onWheel={e => e.target.blur()} /></td>
                <td><input type="number" className="mb-inline-input" value={row.disAmt} onChange={e => handleRowChange(row.id, 'disAmt', e.target.value)} onFocus={e => e.target.select()} onWheel={e => e.target.blur()} /></td>
                {billConfig?.active_tax_on_manual_billing !== false && (
                  <>
                    <td><input type="number" className="mb-inline-input" value={row.taxRate} onChange={e => handleRowChange(row.id, 'taxRate', e.target.value)} onFocus={e => e.target.select()} onWheel={e => e.target.blur()} /></td>
                    <td><input type="number" className="mb-inline-input" value={row.taxAmt} onChange={e => handleRowChange(row.id, 'taxAmt', e.target.value)} onFocus={e => e.target.select()} onWheel={e => e.target.blur()} /></td>
                  </>
                )}
                <td className="mb-td-right mb-receivable-cell">{fmt(getReceivable(row), billConfig?.no_of_decimals)}</td>
                <td className="mb-action-cell">
                  <button className="mb-row-add-btn" title="Add row below" onClick={() => addRowBelow(row.id)}><Plus size={16} /></button>
                  <button className="mb-row-del-btn" title="Delete row" onClick={() => removeRow(row.id)}><Trash2 size={16} /></button>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={2} className="mb-total-label">TOTAL :-</td>
              <td className="mb-td-center mb-total-val">{fmt(totals.qty, 0)}</td>
              <td></td><td></td>
              <td className="mb-td-right mb-total-val">{fmt(totals.disAmt, billConfig?.no_of_decimals)}</td>
              {billConfig?.active_tax_on_manual_billing !== false && (
                <>
                  <td></td>
                  <td></td>
                </>
              )}
              <td className="mb-td-right mb-total-val">{fmt(totals.receivable, billConfig?.no_of_decimals)}</td>
              <td></td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* ══════════════ REMARKS ══════════════ */}
      <div className="mb-remarks-group">
        <label>Remarks</label>
        <input type="text" value={remarks} onChange={e => setRemarks(e.target.value)} />
      </div>

      {/* ══════════════ BOTTOM ACTIONS ══════════════ */}
      <div className="mb-bottom-actions">
        <button className="btn btn-success" onClick={handleBackToList}>Back to List</button>
        <Button variant="outline" onClick={handleReset}>Reset</Button>
        <Button variant="primary" onClick={handleSave} disabled={saving}>
          {saving ? 'Saving...' : 'Save'}
        </Button>
      </div>

      <AlertModal
        show={alertModal.show} type={alertModal.type} title={alertModal.title} message={alertModal.message}
        showCancel={alertModal.showCancel} confirmText={alertModal.confirmText} cancelText={alertModal.cancelText}
        onConfirm={alertModal.onConfirm} onClose={closeAlertModal}
      />
    </div>
  );
};

export default StudentWiseTab;
