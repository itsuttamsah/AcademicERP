import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Plus, Trash2, Eye, Printer } from 'lucide-react';
import SearchableSelect from '@/components/SearchableSelect';
import AlertModal from '@/components/AlertModal';
import TableControls from '@/components/TableControls';
import DataTable from '@/components/DataTable';
import NepaliDatePicker from '@/components/NepaliDatePicker';
import { printData } from '@/utils/printUtils';
import NepaliDate from 'nepali-date-converter';
import { useSchedule } from '@/context/ScheduleContext';
import Button, { TableDeleteButton } from '@/components/ui/Button';
import { confirmDialog } from '@/components/ConfirmDialog';
import apiClient from '@/utils/apiClient';
import ManualBillingViewModal from './ManualBillingViewModal';
import './ManualBilling.css';

const BILLING_TYPES = ['MEMO', 'SALESINVOICE', 'DEBITNOTE', 'CREDITNOTE'];
const NEPALI_MONTHS = [
  'Baishakh', 'Jestha', 'Ashadh', 'Shrawan', 'Bhadra', 'Ashwin',
  'Kartik', 'Mangsir', 'Poush', 'Magh', 'Falgun', 'Chaitra'
];

const makeEmptyRow = () => ({
  id: Date.now() + Math.random(), fee_item_id: '', fee_name: '', qty: 1, rate: '', disPercent: 0, disAmt: 0, taxRate: 0, taxAmt: 0
});

const fmt = (n, decimals = 2) => {
  const d = typeof decimals === 'number' ? decimals : 2;
  return Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: d, maximumFractionDigits: d });
};

const ClassWiseTab = () => {
  const { activeYear: scheduleYear, selectedYearObj } = useSchedule();
  const activeYear = scheduleYear || selectedYearObj?.year_name || localStorage.getItem('academic_year') || '2083';

  // ── Master data ───────────────────────────────────────────────────────────
  const [feeItems, setFeeItems] = useState([]);
  const [classSections, setClassSections] = useState([]);
  const [classFeeMappings, setClassFeeMappings] = useState({});
  const [billConfig, setBillConfig] = useState(null);

  // ── List vs Form ──────────────────────────────────────────────────────────
  const [view, setView] = useState('list');
  const [bills, setBills] = useState([]);
  const [loadingBills, setLoadingBills] = useState(false);
  const [viewingBill, setViewingBill] = useState(null);
  const [listSearch, setListSearch] = useState('');
  const [entries, setEntries] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  // ── Form state ────────────────────────────────────────────────────────────
  const [billNo, setBillNo] = useState('');
  const [selectedClassId, setSelectedClassId] = useState('');
  const [date, setDate] = useState(new NepaliDate().format('YYYY-MM-DD'));
  const [billingType, setBillingType] = useState('MEMO');
  const [forMonth, setForMonth] = useState('');
  const [cashBank, setCashBank] = useState('');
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
        const [fiArr, clsArr, , cfgData] = await Promise.all([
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
          combined.push({ value: c.id, label: c.name });
        });
        setClassSections(combined);

        const mappingsData = await apiClient.get(`/api/fee-mappings/class-rules?academic_year=${activeYear}`).catch(() => ({}));
        if (mappingsData?.mappings) setClassFeeMappings(mappingsData.mappings);
      } catch (err) {
        console.error('[ManualBilling] load master data error:', err);
      }
    };
    load();
    fetchBills();
    fetchNextBillNo();
  }, []);

  const fetchBills = useCallback(async () => {
    setLoadingBills(true);
    try {
      const data = await apiClient.get(`/api/manual-billing?academic_year=${activeYear}&type=classwise`);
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

  // ── Row math ──────────────────────────────────────────────────────────────
  const recalcRow = (row, field, value) => {
    const updated = { ...row, [field]: value };
    
    if (field === 'fee_item_id') {
      const found = feeItems.find(f => f.value === value);
      updated.fee_name = found ? found.label : '';
      
      if (selectedClassId && classFeeMappings[selectedClassId]) {
        const rate = classFeeMappings[selectedClassId][value];
        if (rate !== undefined) {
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
    setRows([makeEmptyRow()]); setRemarks(''); setForMonth(''); setCashBank('');
    setBillingType('MEMO'); setSelectedClassId('');
    fetchNextBillNo();
  };

  const handleAddNew = () => { resetFormFields(); setView('form'); };

  const handleReset = () => setAlertModal({
    show: true, type: 'danger', title: 'Reset This Bill?',
    message: 'All entered fee items and remarks will be cleared. This cannot be undone.',
    showCancel: true, confirmText: 'Reset', cancelText: 'Cancel',
    onConfirm: resetFormFields
  });

  const handleSave = async () => {
    if (!date) return showAlert('warning', 'Validation', 'Please select a date.');
    if (!billingType) return showAlert('warning', 'Validation', 'Please select a billing type.');
    if (billConfig?.numbering_method === 'Manual' && !billNo.trim()) return showAlert('warning', 'Validation', 'Please enter a bill number.');
    if (!selectedClassId) return showAlert('warning', 'Validation', 'Please select a class.');
    const validRows = rows.filter(r => r.fee_item_id && Number(r.rate) > 0);
    if (validRows.length === 0) return showAlert('warning', 'Validation', 'Please add at least one fee item with a rate.');

    setSaving(true);
    try {
      const payload = {
        bill_no: billNo,
        bill_date: date,
        billing_type: billingType,
        for_month: showForMonth ? forMonth : null,
        for_class_id: selectedClassId,
        student_id: null,
        is_other: false,
        cash_bank_ledger: showCashBank ? (cashBank || null) : null,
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
        message: `Class-wise bill ${data?.bill_no || ''} created successfully!`,
        showCancel: false, confirmText: 'Okay',
        onConfirm: () => { fetchBills(); setView('list'); }
      });
    } catch (err) {
      showAlert('danger', 'Error', err.message || 'Failed to save class-wise bill.');
    } finally {
      setSaving(false);
    }
  };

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
            onClick={() => printData([row], columns.filter(c => c.key !== 'action'), `Class Bill ${row.bill_no}`)}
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
    { key: 'class_name', label: 'Class', width: 200, align: 'left', render: r => r.class_name || '—' },
    { key: 'bill_no', label: 'Bill No.', width: 130, align: 'left' },
    { key: 'bill_date', label: 'Date', width: 120, align: 'left' },
    { key: 'for_month', label: 'For Month', width: 120, align: 'left', render: r => r.for_month || '—' },
    { key: 'total_amount', label: 'Receivable Amt.', width: 140, align: 'right', render: r => fmt(r.total_amount, billConfig?.no_of_decimals) },
    { key: 'remarks', label: 'Remarks', width: 220, align: 'left', render: r => r.remarks || '—' },
  ], [billConfig, fetchBills]);

  const filteredBills = useMemo(() => {
    if (!listSearch.trim()) return bills;
    const q = listSearch.toLowerCase();
    return bills.filter(b =>
      (b.class_name && b.class_name.toLowerCase().includes(q)) ||
      (b.bill_no && b.bill_no.toLowerCase().includes(q)) ||
      (b.remarks && b.remarks.toLowerCase().includes(q))
    );
  }, [bills, listSearch]);

  const paginatedBills = useMemo(() => {
    if (entries === 'All') return filteredBills;
    const start = (currentPage - 1) * Number(entries);
    return filteredBills.slice(start, start + Number(entries));
  }, [filteredBills, currentPage, entries]);

  // ── Render: List View ─────────────────────────────────────────────────────
  if (view === 'list') {
    return (
      <div className="mb-tab mb-list-view">
        <TableControls
          showEntries={entries}
          onEntriesChange={e => { setEntries(e); setCurrentPage(1); }}
          searchValue={listSearch}
          onSearchChange={setListSearch}
          onAddNew={handleAddNew}
          addNewText="Add New"
          data={filteredBills}
          columns={columns.filter(c => c.key !== 'action')}
          title="Manual_ClassWise_Bills"
        />

        <DataTable
          columns={columns}
          rows={paginatedBills}
          rowKey="id"
          loading={loadingBills}
          emptyMessage="No class-wise manual bills found."
          showActions={false}
          showFooter={true}
          totalEntries={filteredBills.length}
          currentPage={currentPage}
          entriesPerPage={entries}
          onPageChange={setCurrentPage}
        />

        {viewingBill && (
          <ManualBillingViewModal
            bill={viewingBill}
            onClose={() => setViewingBill(null)}
          />
        )}

        <AlertModal
          show={alertModal.show} type={alertModal.type} title={alertModal.title} message={alertModal.message}
          showCancel={alertModal.showCancel} confirmText={alertModal.confirmText} cancelText={alertModal.cancelText}
          onConfirm={alertModal.onConfirm} onClose={closeAlertModal}
        />
      </div>
    );
  }

  // ── Render: Form View ─────────────────────────────────────────────────────
  return (
    <div className="mb-tab mb-form-view">
      <div className="mb-form-topbar">
        <div className="mb-form-topbar-fields">
          <div className="mb-field-group">
            <label>Bill No</label>
            <input
              type="text"
              value={billNo}
              readOnly={billConfig?.numbering_method !== 'Manual'}
              onChange={e => setBillNo(e.target.value)}
              className={billConfig?.numbering_method !== 'Manual' ? 'mb-readonly' : ''}
              style={{ width: 130 }}
            />
          </div>

          <div className="mb-field-group">
            <label>Class</label>
            <SearchableSelect
              options={classSections}
              value={selectedClassId}
              onChange={setSelectedClassId}
              placeholder="Select Class..."
              style={{ minWidth: 200 }}
            />
          </div>

          <div className="mb-field-group">
            <label>Date</label>
            <NepaliDatePicker value={date} onChange={setDate} />
          </div>

          <div className="mb-field-group">
            <label>Billing Type</label>
            <SearchableSelect
              options={BILLING_TYPES.map(t => ({ value: t, label: t }))}
              value={billingType}
              onChange={setBillingType}
              hideSearch={true}
              style={{ minWidth: 140 }}
            />
          </div>

          {showForMonth && (
            <div className="mb-field-group">
              <label>For Month</label>
              <SearchableSelect
                options={NEPALI_MONTHS.map(m => ({ value: m, label: m }))}
                value={forMonth}
                onChange={setForMonth}
                placeholder="--Select Month--"
                hideSearch={true}
                style={{ minWidth: 150 }}
              />
            </div>
          )}

          {showCashBank && (
            <div className="mb-field-group">
              <label>Cash / Bank</label>
              <input
                type="text"
                value={cashBank}
                onChange={e => setCashBank(e.target.value)}
                placeholder="e.g. CASH ACCOUNT"
                style={{ minWidth: 160 }}
              />
            </div>
          )}
        </div>
      </div>

      <div className="mb-table-wrapper">
        <table className="mb-table">
          <thead>
            <tr>
              <th style={{ width: 50 }}>S.NO</th>
              <th>FEE ITEM</th>
              <th style={{ width: 70 }}>QTY.</th>
              <th style={{ width: 90 }}>RATE</th>
              <th style={{ width: 80 }}>DIS. %</th>
              <th style={{ width: 100 }}>DIS.AMT.</th>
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
                  <SearchableSelect options={feeItems} value={row.fee_item_id} onChange={val => handleRowChange(row.id, 'fee_item_id', val)} placeholder="**select fee item**" size="small" />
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
              <td></td>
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

      <div className="mb-remarks-group">
        <label>Remarks</label>
        <input type="text" value={remarks} onChange={e => setRemarks(e.target.value)} />
      </div>

      <div className="mb-bottom-actions">
        <button className="btn btn-success" onClick={() => setView('list')}>Back to List</button>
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

export default ClassWiseTab;
