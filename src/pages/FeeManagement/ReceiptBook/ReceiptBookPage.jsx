import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Plus, Check, X, Search, User, Printer, Trash2, Eye } from 'lucide-react';
import AlertModal from '@/components/AlertModal';
import ConfirmModal from '@/components/ConfirmModal';
import NepaliDate from 'nepali-date-converter';
import { BS_MONTH_NAMES } from '@/utils/bsDateUtils';
import SearchableSelect from '@/components/SearchableSelect';
import NepaliDatePicker from '@/components/NepaliDatePicker';
import { useSchedule } from '@/context/ScheduleContext';
import { getDisplayName } from '@/utils/authUtils';
import { printFeeReceipt } from '@/utils/printReceipt';
import PrintPreviewModal from '@/components/PrintPreviewModal';
import { buildHTML as buildReceiptHTML } from '@/Templates/Receipt/StandardReceipt';
import ReceiptBookTab from './ReceiptBookTab';
import CollectionReportTab from './CollectionReportTab';
import Button from '@/components/ui/Button';
import DataTable from '@/components/DataTable';
import { Spinner } from '@/components/ui/Spinner';
import apiClient from '@/utils/apiClient';
import API_URL from '@/config/api';
import { confirmDialog, alertDialog } from '@/components/ConfirmDialog';

const CREDIT_PARTICULARS = ['Cash Received', 'Bank Cheque', 'Online Pay', 'Discount'];

function ordinal(n) {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

function formatBSDate(bsDateStr) {
  if (!bsDateStr) return '—';
  const [y, m, d] = bsDateStr.split('-').map(Number);
  const monthName = BS_MONTH_NAMES[m - 1] || '';
  return `${ordinal(d)} ${monthName}, ${y}`;
}

function todayBS() {
  try {
    return new NepaliDate().format('YYYY-MM-DD');
  } catch {
    return '2083-01-01';
  }
}

// BS dates don't support plain arithmetic (month lengths vary by year in the
// Nepali calendar), so we round-trip through the AD calendar: convert to a
// JS Date, shift by N days, convert back. Used to default the Receipt
// Records date filter to "the last 7 days".
function bsDateDaysAgo(days) {
  try {
    const ad = new NepaliDate().toJsDate();
    ad.setDate(ad.getDate() - days);
    const nd = NepaliDate.fromAD(ad);
    const mm = String(nd.getMonth() + 1).padStart(2, '0');
    const dd = String(nd.getDate()).padStart(2, '0');
    return `${nd.getYear()}-${mm}-${dd}`;
  } catch {
    return todayBS();
  }
}

const ReceiptBookPage = ({ pageMode = 'receipt' }) => {
  const { activeYear, isReadOnly, schoolInfo, feeSetupConfig } = useSchedule();
  const [activeTab, setActiveTab] = useState('ledger'); // 'ledger' | 'receipt-record' | 'reports'

  // Individual vs Group/Family flow — driven entirely by which route/menu item
  // the user navigated to (pageMode prop). No in-page toggle needed.
  const isFamilyFlow = pageMode === 'family';

  // ── Accountant & Student selection ─────────────────────────────────────────
  const [employees, setEmployees] = useState([]);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState('');
  const [searchText, setSearchText] = useState('');
  const [showLeftStudent, setShowLeftStudent] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const searchTimer = useRef(null);

  // ── Loaded ledger ──────────────────────────────────────────────────────────
  const [studentId, setStudentId] = useState(null);
  const [ledger, setLedger] = useState(null); // { student, openingBalance, siblings, credits, debits, mappedFeeItems }
  const student = ledger?.student;
  const [loading, setLoading] = useState(false);
  const ledgerShellRef = useRef(null);

  // ── Credit add-row / edit-row state ────────────────────────────────────────
  const [isEditingNew, setIsEditingNew] = useState(false);
  const [editingCreditId, setEditingCreditId] = useState(null);
  const [creditForm, setCreditForm] = useState({ particulars: 'Cash Receive', amount: '', remarks: '', entry_date: todayBS() });
  const [saving, setSaving] = useState(false);

  // ── Payment Allocation Modal ──────────────────────────────────────────────
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentAllocations, setPaymentAllocations] = useState([]); // [{ item_name, outstanding, allocated }]
  const [paymentTotal, setPaymentTotal] = useState('');
  const [paymentParticulars, setPaymentParticulars] = useState('Cash Receive');
  const [paymentRemarks, setPaymentRemarks] = useState('');
  const [paymentDate, setPaymentDate] = useState(todayBS());
  const [referenceNo, setReferenceNo] = useState('');
  const [cashBankLedger, setCashBankLedger] = useState('CASH');
  const [tenderAmount, setTenderAmount] = useState('');

  const CASH_BANK_OPTIONS = ['CASH', 'Bank Cheque Deposit', 'Online / Mobile Banking'];

  // ── Modals ─────────────────────────────────────────────────────────────────
  const [alertModal, setAlertModal] = useState({ show: false, type: 'success', title: '', message: '' });
  const showAlert = (type, title, message) => setAlertModal({ show: true, type, title, message });
  const closeAlert = () => setAlertModal(p => ({ ...p, show: false }));

  const [confirmModal, setConfirmModal] = useState({ show: false, onConfirm: null });

  // ── Global Receipt Record list ─────────────────────────────────────────────
  const [receiptRecords, setReceiptRecords] = useState([]);
  const [loadingReceipts, setLoadingReceipts] = useState(false);

  // Receipt Records tab filters — default range is the last 7 days.
  const [recordDateFrom, setRecordDateFrom] = useState(() => bsDateDaysAgo(6));
  const [recordDateTo, setRecordDateTo] = useState(() => todayBS());
  const [recordAccountantFilter, setRecordAccountantFilter] = useState('');
  const [showReceiptPreview, setShowReceiptPreview] = useState(false);
  const [receiptPreviewHtml, setReceiptPreviewHtml] = useState('');
  const [receiptPreviewTitle, setReceiptPreviewTitle] = useState('Receipt Preview');

  const isDirty = isEditingNew && (creditForm.amount);
  const isDirtyRef = useRef(isDirty);
  isDirtyRef.current = isDirty;

  const cancelEditRow = () => {
    setIsEditingNew(false);
    setEditingCreditId(null);
    setCreditForm({ particulars: 'Cash Receive', amount: '', remarks: '', entry_date: todayBS() });
    setShowPaymentModal(false);
    setPaymentAllocations([]);
    setPaymentTotal('');
    setPaymentParticulars('Cash Receive');
    setPaymentRemarks('');
    setPaymentDate(todayBS());
    setReferenceNo('');
    setCashBankLedger('CASH');
    setTenderAmount('');
  };

  // Open the Payment Modal and preload outstanding items
  const openPaymentModal = () => {
    const outstanding = (ledger?.outstandingItems || []).map(item => ({
      item_name: item.item_name,
      outstanding: Number(item.amount),
      allocated: 0,
    }));
    setPaymentAllocations(outstanding);
    setPaymentTotal('');
    setPaymentDate(todayBS());
    setReferenceNo('');
    setCashBankLedger('CASH');
    setTenderAmount('');
    setShowPaymentModal(true);
  };

  // Return Amount = Tender Amount − Payment Total (never negative — short tender isn't a "return")
  const returnAmount = Math.max(0, Number(tenderAmount || 0) - Number(paymentTotal || 0));

  // Auto-distribute total across items (oldest/listed first)
  const distributePayment = (total) => {
    const amt = Number(total);
    if (!amt || amt <= 0) {
      setPaymentAllocations(prev => prev.map(a => ({ ...a, allocated: 0 })));
      return;
    }
    let remaining = amt;
    const updated = paymentAllocations.map(item => {
      const give = Math.min(item.outstanding, remaining);
      remaining = Math.max(0, remaining - give);
      return { ...item, allocated: Math.round(give * 100) / 100 };
    });
    setPaymentAllocations(updated);
  };

  // ── Fetch active employees ─────────────────────────────────────────────────
  useEffect(() => {
    apiClient.get('/api/teachers?status=active')
      .then(data => setEmployees(data))
      .catch(err => console.error('Failed to load employees:', err));
  }, []);

  // ── Load a student's ledger ────────────────────────────────────────────────
  const loadLedger = useCallback(async (id) => {
    if (!id || id === 'undefined' || id === 'null') return;
    try {
      if (ledgerShellRef.current) {
        const h = ledgerShellRef.current.getBoundingClientRect().height;
        ledgerShellRef.current.style.minHeight = `${Math.ceil(h)}px`;
      }
    } catch (e) { /* ignore */ }
    setLoading(true);
    try {
      const year = activeYear || '2083';
      const flowParam = isFamilyFlow ? '&flow=family' : '';
      const data = await apiClient.get(`/api/fee-ledger/${id}?academic_year=${year}${flowParam}`);
      setLedger(data);
      setStudentId(id);
    } catch (err) {
      console.error('Failed to save receipt:', err);
      showAlert('danger', 'Save Failed', err?.message || 'Could not reach the server.');
    } finally {
      setLoading(false);
      setTimeout(() => {
        try {
          if (ledgerShellRef.current) ledgerShellRef.current.style.minHeight = '';
        } catch (e) { /* ignore */ }
      }, 220);
    }
  }, [activeYear, isFamilyFlow]);

  // ── Load global receipt records ────────────────────────────────────────────
  const fetchReceiptRecords = useCallback(async () => {
    setLoadingReceipts(true);
    try {
      const data = await apiClient.get('/api/fee-ledger/all-receipts');
      setReceiptRecords(data || []);
    } catch (err) {
      console.error('Failed to fetch receipts:', err);
    } finally {
      setLoadingReceipts(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'receipt-record') {
      fetchReceiptRecords();
    }
  }, [activeTab, fetchReceiptRecords]);

  // ── Guarded switch (search select / sibling click) ─────────────────────────
  const guardedSwitch = (id) => {
    if (id === studentId) return;
    if (isDirty) {
      setConfirmModal({
        show: true,
        onConfirm: () => { cancelEditRow(); loadLedger(id); },
      });
    } else {
      loadLedger(id);
    }
  };

  // ── Search-as-you-type ──────────────────────────────────────────────────────
  useEffect(() => {
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(async () => {
      try {
        const results = await apiClient.get(`/api/fee-ledger/search?q=${encodeURIComponent(searchText)}&showLeft=${showLeftStudent}`);
        setSearchResults(results);
        setShowDropdown(true);
      } catch { /* silent */ }
    }, 300);
    return () => clearTimeout(searchTimer.current);
  }, [searchText, showLeftStudent]);

  const selectStudentId = (id) => {
    if (!id) {
      setStudentId(null);
      setLedger(null);
      setSearchText('');
      setSearchResults([]);
      cancelEditRow();
      return;
    }
    if (student && student.id === id) return;
    const s = searchResults.find(r => r.id === id);
    setSearchText('');
    if (s) {
      guardedSwitch(s.id);
      return;
    }
    guardedSwitch(id);
  };

  const studentOptions = useMemo(() => {
    const opts = [];
    const buildLabel = (name, regNo, className, sectionName, fatherName, status) => {
      let displayName = name;
      if (status === 'left') displayName += ' (L)';
      return `${displayName} - ${regNo || '—'} - ${className || '—'} - ${sectionName || '—'} - ${fatherName || '—'}`;
    };

    if (student) {
      opts.push({
        value: student.id,
        label: buildLabel(
          `${student.first_name} ${student.last_name || ''}`.trim(),
          student.registration_no || student.id,
          student.class_name,
          student.section_name,
          student.father_name,
          student.status
        )
      });
    }
    searchResults.forEach(s => {
      if (!student || s.id !== student.id) {
        opts.push({
          value: s.id,
          label: buildLabel(s.name, s.registration_no || s.id, s.class_name, s.section_name, s.father_name, s.status)
        });
      }
    });
    return opts;
  }, [student, searchResults]);

  // ── Unsaved-changes protection: refresh / close tab ────────────────────────
  useEffect(() => {
    const handler = (e) => {
      if (!isDirtyRef.current) return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, []);

  // ── Save credit entry from Payment Modal ─────────────────────────────────
  const handleSaveReceiptBook = async (payload) => {
    setSaving(true);
    try {
      // 1. Post Discount if any
      const discountRows = payload.rows.filter(r => Number(r.discount_amount) > 0);
      let receiptNumToUse = payload.receiptNo;

      if (discountRows.length > 0) {
        const discountAllocations = discountRows.map(r => ({
          item_name: r.item_name,
          amount: Number(r.discount_amount),
          billing_month: r.billing_month || null
        }));
        const discountTotal = discountAllocations.reduce((s, a) => s + a.amount, 0);

        await apiClient.post(`/api/fee-ledger/${studentId}/credits${isFamilyFlow ? '?flow=family' : ''}`, {
          particulars: 'Discount',
          amount: discountTotal,
          remarks: payload.remarks || '',
          entry_date: todayBS(),
          allocations: discountAllocations,
          reference_no: payload.referenceNo || '',
          cash_bank_ledger: '',
          tender_amount: 0,
          return_amount: 0,
          academic_year: activeYear || '2083',
          receipt_no: receiptNumToUse ? `${receiptNumToUse}-DISC` : undefined
        });
      }

      // 2. Post Cash Receive if any
      const receiveRows = payload.rows.filter(r => Number(r.receive_amount) > 0);
      if (receiveRows.length > 0) {
        const receiveAllocations = receiveRows.map(r => ({
          item_name: r.item_name,
          amount: Number(r.receive_amount),
          billing_month: r.billing_month || null
        }));
        const receiveTotal = receiveAllocations.reduce((s, a) => s + a.amount, 0);

        await apiClient.post(`/api/fee-ledger/${studentId}/credits${isFamilyFlow ? '?flow=family' : ''}`, {
          particulars: 'Cash Receive',
          amount: receiveTotal,
          remarks: payload.remarks || '',
          entry_date: todayBS(),
          allocations: receiveAllocations,
          reference_no: payload.referenceNo || '',
          cash_bank_ledger: 'CASH',
          tender_amount: Number(payload.tenderAmount) || receiveTotal,
          return_amount: payload.returnAmount,
          academic_year: activeYear || '2083',
          receipt_no: receiptNumToUse
        });
      }

      // ── Print a receipt immediately ─────────────────────────────────────
      // Build it from what was actually just saved (not from the live
      // `rows` state, which may keep changing) so the printed slip always
      // matches the transaction that was recorded.
      const receiptItems = receiveRows.map(r => ({ name: r.item_name, amount: Number(r.receive_amount) }));
      const receiptDiscountItems = discountRows.map(r => ({ name: r.item_name, amount: Number(r.discount_amount) }));
      const totalPaid = receiptItems.reduce((s, i) => s + i.amount, 0);
      const totalDiscount = receiptDiscountItems.reduce((s, i) => s + i.amount, 0);
      const grossTotal = totalPaid + totalDiscount;

      if (totalPaid > 0 || totalDiscount > 0) {
        const formattedSchoolInfo = {
          name: schoolInfo?.name || schoolInfo?.school_name || schoolInfo?.displayName || '',
          address: schoolInfo?.address || '',
          phone: schoolInfo?.phone || schoolInfo?.contact || '',
          email: schoolInfo?.email || '',
          panNo: schoolInfo?.pan_vat || schoolInfo?.pan_number || schoolInfo?.panNo || '',
          logo: schoolInfo?.document_logo || schoolInfo?.logo || '',
          baseUrl: API_URL
        };

        // Outstanding balance right before this transaction (opening balance +
        // every debit/credit posted so far), taken from the running-balance
        // ledger rows already computed for the Ledger tab. Subtracting what
        // was just paid/discounted gives the balance still owed afterwards.
        const balanceBeforeTxn = combinedRows.length
          ? combinedRows[combinedRows.length - 1].balance
          : (ledger?.openingBalance || 0);
        const dueAfterTxn = balanceBeforeTxn - totalPaid - totalDiscount;

        const receiptForPrint = {
          receipt_no: receiptNumToUse,
          date: formatBSDate(todayBS()),
          academic_year: activeYear || '2083',
          bill_upto: payload.paidUptoMonth || '',
          items: receiptItems,
          discount_items: receiptDiscountItems,
          total_amount: grossTotal,
          total_discount: totalDiscount,
          total_paid: totalPaid,
          due_amount: dueAfterTxn,
          tender_amount: payload.tenderAmount !== '' && payload.tenderAmount != null
            ? Number(payload.tenderAmount)
            : totalPaid,
          return_amount: Number(payload.returnAmount) || 0,
          remarks: payload.remarks || '',
          reference_no: payload.referenceNo || '',
          received_by: getDisplayName(),
          student: (() => {
            // Group/family receipts print under the elder family member,
            // even if a younger sibling's ledger was the one open when the
            // payment was collected — matches where the payment was
            // actually recorded (see the flow=family credit write above).
            const elderMember = isFamilyFlow
              ? (ledger?.familyContext?.familyMembers || []).find(m => m.isElder)
              : null;
            const receiptStudent = elderMember?.student || student;
            return {
              name: receiptStudent?.name || `${receiptStudent?.first_name || ''} ${receiptStudent?.last_name || ''}`.trim(),
              class_name: receiptStudent?.class_name,
              section_name: receiptStudent?.section_name,
              father_name: receiptStudent?.father_name,
              registration_no: receiptStudent?.registration_no,
              ledger_pana_no: payload.ledgerPanaNo || receiptStudent?.ledger_pana_no || '',
              id: receiptStudent?.id
            };
          })()
        };

        printFeeReceipt(receiptForPrint, formattedSchoolInfo);
      }

      // Reload entire ledger
      await loadLedger(studentId);
      showAlert('success', 'Payment Saved', `Receipt recorded successfully.`);
    } catch {
      showAlert('danger', 'Network Error', 'Could not reach the server.');
    } finally {
      setSaving(false);
    }
  };

  // ── Edit existing credit (simple form, no modal) ──────────────────────────
  const handleSaveCreditEdit = async () => {
    const amt = Number(creditForm.amount);
    if (!amt || amt <= 0) {
      showAlert('danger', 'Validation Error', 'Please enter a valid amount.');
      return;
    }
    setSaving(true);
    try {
      await apiClient.put(`/api/fee-ledger/${studentId}/credits/${editingCreditId}`, {
        particulars: creditForm.particulars,
        amount: amt,
        remarks: creditForm.remarks || ''
      });
      setLedger(prev => ({
        ...prev,
        credits: prev.credits.map(c => c.id === editingCreditId ? { ...c, particulars: creditForm.particulars, amount: amt, remarks: creditForm.remarks } : c)
      }));
      showAlert('success', 'Success', 'Payment updated.');
      cancelEditRow();
    } catch (err) {
      showAlert('danger', 'Error', err.message || 'Failed to update.');
    } finally {
      setSaving(false);
    }
  };

  const startEditCredit = (creditRow) => {
    setEditingCreditId(creditRow.id);
    setIsEditingNew(false);
    setCreditForm({
      particulars: creditRow.particulars,
      amount: creditRow.amount,
      remarks: creditRow.remarks || ''
    });
  };

  // ── Delete transaction ─────────────────────────────────────────────────────
  const handleDeleteCredit = async (creditId) => {
    if (!await confirmDialog('Are you sure you want to delete this transaction?')) return;
    try {
      await apiClient.delete(`/api/fee-ledger/credits/${creditId}`);
      setLedger(prev => ({
        ...prev,
        credits: prev.credits.filter(c => c.id !== creditId)
      }));
      if (activeTab === 'receipt-record') {
        fetchReceiptRecords();
      }
      showAlert('success', 'Deleted', 'Transaction deleted successfully.');
    } catch (err) {
      showAlert('danger', 'Error', err.message || 'Failed to delete transaction.');
    }
  };

  // ── Build combined ledger rows with running balance ────────────────────────
  const combinedRows = useMemo(() => {
    if (!ledger) return [];

    // Debit rows from bills
    const debitRows = (ledger.debits || []).map((d, index) => ({
      key: `debit-${index}`,
      date: d.date,
      particulars: d.particulars,
      amount: d.amount,
      type: d.type // 'debit' or 'credit'
    }));

    // Credit rows from manual entry
    const creditRows = (ledger.credits || []).map(c => ({
      key: `credit-${c.id}`,
      id: c.id,
      date: c.date || c.entry_date,
      entry_date: c.date || c.entry_date, // for receipt print
      particulars: c.particulars,
      amount: Number(c.amount),
      remarks: c.remarks,
      created_by: c.created_by,
      receipt_no: c.receipt_no,
      reference_no: c.reference_no,
      cash_bank_ledger: c.cash_bank_ledger,
      type: 'credit',
      saved: true
    }));

    // Add initial opening balance if present
    const rows = [];
    if (ledger.openingBalance > 0) {
      rows.push({
        key: 'opening',
        date: debitRows[0]?.date || todayBS(),
        particulars: 'Opening Balance (Previous Due)',
        amount: ledger.openingBalance,
        type: 'debit'
      });
    }

    rows.push(...debitRows, ...creditRows);

    // Sort chronologically. If dates match, debit rows (charges) usually come before credits (payments)
    rows.sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      if (a.type !== b.type) return a.type === 'debit' ? -1 : 1;
      return 0;
    });

    // Compute running balance
    let bal = 0;
    return rows.map(r => {
      bal += r.type === 'debit' ? r.amount : -r.amount;
      return { ...r, balance: bal };
    });
  }, [ledger]);

  // Compute unpaid balance per fee item to show in placeholder
  const unpaidAmounts = useMemo(() => {
    const map = {};
    if (!ledger) return map;

    // Add all debit charges
    (ledger.debits || []).forEach(d => {
      if (d.type === 'debit') {
        // Strip month e.g., "Tuition Fee (Baishakh)" -> "Tuition Fee"
        const cleanName = d.particulars.replace(/\s*\(.*\)$/, '').trim();
        map[cleanName] = (map[cleanName] || 0) + d.amount;
      }
    });

    // Subtract all credit payments
    (ledger.credits || []).forEach(c => {
      const cleanName = c.particulars.trim();
      map[cleanName] = (map[cleanName] || 0) - Number(c.amount);
    });

    return map;
  }, [ledger]);

  const employeeOptions = useMemo(() => {
    return employees.map(e => ({
      value: String(e.id),
      label: `${e.first_name} ${e.last_name || ''}-Ep:${e.id}`
    }));
  }, [employees]);

  const sortedReceiptRecords = useMemo(() => {
    return [...receiptRecords].sort((a, b) => {
      const aDate = a.date || a.entry_date || a.created_at || '';
      const bDate = b.date || b.entry_date || b.created_at || '';
      if (aDate !== bDate) return bDate.localeCompare(aDate);
      return Number(b.id || 0) - Number(a.id || 0);
    });
  }, [receiptRecords]);

  // One "Collect Payment" save can post two rows under the hood — a "Cash
  // Receive" credit and, if a discount was applied, a second "Discount"
  // credit saved with receipt_no suffixed "-DISC" (to dodge a unique
  // constraint on receipt_no). For Receipt Records we want one row per
  // receipt actually handed to the parent, so both get folded back together
  // here under their shared base receipt number.
  const groupedReceiptRecords = useMemo(() => {
    const groups = {};
    const order = [];
    sortedReceiptRecords.forEach(c => {
      const baseReceiptNo = (c.receipt_no || `credit-${c.id}`).replace(/-DISC$/, '');
      if (!groups[baseReceiptNo]) {
        groups[baseReceiptNo] = {
          receipt_no: baseReceiptNo,
          date: c.date || c.entry_date,
          reference_no: c.reference_no,
          cash_bank_ledger: c.cash_bank_ledger,
          remarks: c.remarks,
          created_by: c.created_by,
          student_id: c.student_id,
          student_name: c.student_name,
          class_name: c.class_name,
          section_name: c.section_name,
          registration_no: c.registration_no,
          ledger_pana_no: c.ledger_pana_no,
          bill_upto: c.bill_upto || '',
          paid_amount: 0,
          discount_amount: 0,
          paidItems: [],
          discountItems: [],
          creditIds: []
        };
        order.push(baseReceiptNo);
      }
      const g = groups[baseReceiptNo];
      g.creditIds.push(c.id);
      if (c.particulars === 'Discount') {
        g.discount_amount += Number(c.amount);
        g.discountItems.push(...(c.allocations?.length ? c.allocations.map(a => ({ name: a.item_name, amount: a.amount })) : [{ name: c.particulars, amount: Number(c.amount) }]));
      } else {
        g.paid_amount += Number(c.amount);
        g.paidItems.push(...(c.allocations?.length ? c.allocations.map(a => ({ name: a.item_name, amount: a.amount })) : [{ name: c.particulars, amount: Number(c.amount) }]));
        // Prefer the payment row's own reference/mode/remarks over the discount row's.
        g.reference_no = c.reference_no || g.reference_no;
        g.cash_bank_ledger = c.cash_bank_ledger || g.cash_bank_ledger;
        g.remarks = c.remarks || g.remarks;
        g.created_by = c.created_by || g.created_by;
      }
    });
    return order.map(k => groups[k]);
  }, [sortedReceiptRecords]);

  // Distinct accountant names actually present in this student's receipts —
  // built from the data itself (created_by is a plain display-name string),
  // so the filter only ever lists people who've actually taken a payment
  // rather than every active employee.
  const recordAccountantOptions = useMemo(() => {
    const names = Array.from(new Set(groupedReceiptRecords.map(g => g.created_by).filter(Boolean))).sort();
    return [{ value: '', label: 'All' }, ...names.map(n => ({ value: n, label: n }))];
  }, [groupedReceiptRecords]);

  const filteredReceiptRecords = useMemo(() => {
    return groupedReceiptRecords.filter(g => {
      const d = g.date || '';
      if (recordDateFrom && d < recordDateFrom) return false;
      if (recordDateTo && d > recordDateTo) return false;
      if (recordAccountantFilter && g.created_by !== recordAccountantFilter) return false;
      return true;
    });
  }, [groupedReceiptRecords, recordDateFrom, recordDateTo, recordAccountantFilter]);

  const reprintReceipt = (group) => {
    const formattedSchoolInfo = {
      name: schoolInfo?.name || schoolInfo?.school_name || schoolInfo?.displayName || '',
      address: schoolInfo?.address || '',
      phone: schoolInfo?.phone || schoolInfo?.contact || '',
      email: schoolInfo?.email || '',
      panNo: schoolInfo?.pan_vat || schoolInfo?.pan_number || schoolInfo?.panNo || '',
      logo: schoolInfo?.document_logo || schoolInfo?.logo || '',
      baseUrl: API_URL
    };

    // due_amount is not stored on the credit row; we cannot recompute the exact
    // running balance at the time of that payment without re-fetching the full
    // ledger. So we leave it at 0 (shows "Due: 0.00") which is clearly marked
    // on reprints. The accountant can check the ledger for the live balance.
    const reprintDue = 0;

    const receiptHtml = buildReceiptHTML({
      receipt: {
        receipt_no: group.receipt_no,
        date: formatBSDate(group.date),
        reprint_date: formatBSDate(todayBS()),
        academic_year: activeYear || '2083',
        items: group.paidItems,
        discount_items: group.discountItems,
        total_amount: group.paid_amount + group.discount_amount,
        total_discount: group.discount_amount,
        total_paid: group.paid_amount,
        due_amount: reprintDue,
        remarks: group.remarks || '',
        reference_no: group.reference_no || '',
        received_by: group.created_by || 'Admin',
        bill_upto: group.bill_upto || '',
        student: {
          name: group.student_name || '',
          class_name: group.class_name || '',
          section_name: group.section_name || '',
          registration_no: group.registration_no || '',
          ledger_pana_no: group.ledger_pana_no || '',
          id: group.student_id
        }
      },
      schoolInfo: formattedSchoolInfo
    });

    setReceiptPreviewHtml(receiptHtml);
    setReceiptPreviewTitle(`Receipt ${group.receipt_no || ''}`);
    setShowReceiptPreview(true);
  };

  // Format today Nepalese Date
  const nepaliTodayStr = useMemo(() => {
    const today = new NepaliDate();
    return `${ordinal(today.getDate())} ${BS_MONTH_NAMES[today.getMonth()]}, ${today.getYear()}`;
  }, []);

  const collectPaymentLabel = isFamilyFlow ? 'COLLECT GROUP PAYMENT' : 'COLLECT PAYMENT';
  const receiptRecordsLabel = isFamilyFlow ? 'GROUP RECEIPT RECORDS' : 'RECEIPT RECORDS';
  const reportsLabel = isFamilyFlow ? 'GROUP REPORTS' : 'REPORTS';

  const handlePrintReceipt = (receipt) => {
    // Print styling for a simple receipt
    const printContent = `
      <div style="padding: 20px; font-family: sans-serif; text-align: center; border: 2px dashed #000; width: 400px; margin: auto;">
        <h2>${schoolInfo?.name || 'School Name'}</h2>
        <p>${schoolInfo?.address || ''}</p>
        <hr/>
        <h3>FEES RECEIPT</h3>
        <table style="width:100%; text-align:left; font-size:14px; margin-bottom: 15px;">
          <tr><td><strong>Receipt No:</strong></td><td>${receipt.receipt_no || `REC-${receipt.id}`}</td></tr>
          <tr><td><strong>Date:</strong></td><td>${formatBSDate(receipt.date || receipt.entry_date)}</td></tr>
          ${receipt.reference_no ? `<tr><td><strong>Reference No:</strong></td><td>${receipt.reference_no}</td></tr>` : ''}
          <tr><td><strong>Student:</strong></td><td>${student ? `${student.first_name} ${student.last_name || ''}` : '—'}</td></tr>
          <tr><td><strong>Class:</strong></td><td>${student ? `${student.class_name || '—'}` : '—'}</td></tr>
          <tr><td><strong>Particulars:</strong></td><td>${receipt.particulars}</td></tr>
          <tr><td><strong>Amount Received:</strong></td><td>Rs. ${Number(receipt.amount).toLocaleString()}</td></tr>
          ${receipt.cash_bank_ledger ? `<tr><td><strong>Paid Via:</strong></td><td>${receipt.cash_bank_ledger}</td></tr>` : ''}
          <tr><td><strong>Received By:</strong></td><td>${receipt.created_by || 'System'}</td></tr>
        </table>
        <hr/>
        <p style="font-size: 12px; font-style: italic;">Thank you for your payment!</p>
      </div>
    `;
    const win = window.open('', '_blank');
    win.document.write(printContent);
    win.document.close();
    win.print();
  };

  const handlePrintLedger = () => {
    if (!ledger) return;
    const printContent = `
      <div style="padding: 30px; font-family: Arial, sans-serif; color: #334155;">
        <div style="text-align: center; margin-bottom: 20px;">
          <h2 style="margin: 0; color: #1e3a8a;">${schoolInfo?.name || 'School Name'}</h2>
          <p style="margin: 5px 0 0 0;">${schoolInfo?.address || ''}</p>
          <h3 style="margin: 15px 0 0 0; text-decoration: underline;">STUDENT LEDGER SHEET (${activeYear || '2083'})</h3>
        </div>
        <table style="width: 100%; font-size: 13px; margin-bottom: 20px; border-collapse: collapse;">
          <tr>
            <td style="padding: 5px 0;"><strong>Student Name:</strong> ${student.first_name} ${student.last_name || ''}</td>
            <td style="padding: 5px 0;"><strong>Student ID:</strong> ${student.registration_no || student.id}</td>
          </tr>
          <tr>
            <td style="padding: 5px 0;"><strong>Class - Section:</strong> ${student.class_name || ''}${student.section_name ? '-' + student.section_name : ''}</td>
            <td style="padding: 5px 0;"><strong>Parent's Name:</strong> ${student.father_name || student.guardian_name || '—'}</td>
          </tr>
        </table>
        <table style="width: 100%; border-collapse: collapse; font-size: 12.5px;">
          <thead>
            <tr style="background: #f1f5f9; border-bottom: 2px solid #cbd5e1;">
              <th style="padding: 8px 10px; text-align: left; border: 1px solid #cbd5e1;">Date</th>
              <th style="padding: 8px 10px; text-align: left; border: 1px solid #cbd5e1;">Particulars/Transactions</th>
              <th style="padding: 8px 10px; text-align: right; border: 1px solid #cbd5e1;">Debit (Dr.)</th>
              <th style="padding: 8px 10px; text-align: right; border: 1px solid #cbd5e1;">Credit (Cr.)</th>
              <th style="padding: 8px 10px; text-align: right; border: 1px solid #cbd5e1;">Balance</th>
            </tr>
          </thead>
          <tbody>
            ${combinedRows.map(r => `
              <tr style="border-bottom: 1px solid #e2e8f0;">
                <td style="padding: 8px 10px; border: 1px solid #cbd5e1;">${formatBSDate(r.date)}</td>
                <td style="padding: 8px 10px; border: 1px solid #cbd5e1;">${r.particulars}</td>
                <td style="padding: 8px 10px; text-align: right; border: 1px solid #cbd5e1;">${r.type === 'debit' ? r.amount.toLocaleString() : '—'}</td>
                <td style="padding: 8px 10px; text-align: right; border: 1px solid #cbd5e1;">${r.type === 'credit' ? r.amount.toLocaleString() : '—'}</td>
                <td style="padding: 8px 10px; text-align: right; border: 1px solid #cbd5e1; font-weight: bold;">${r.balance.toLocaleString()}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
    const win = window.open('', '_blank');
    win.document.write(printContent);
    win.document.close();
    win.print();
  };

  return (
    <div className="module-container fee-ledger-page">
      <AlertModal show={alertModal.show} type={alertModal.type} title={alertModal.title} message={alertModal.message} onClose={closeAlert} />
      <ConfirmModal
        isOpen={confirmModal.show}
        title="Unsaved Changes"
        message={"You have unsaved changes in this ledger.\nIf you leave this page, your changes will be lost."}
        confirmLabel="Continue Without Saving"
        cancelLabel="Stay Here"
        onConfirm={() => { setConfirmModal({ show: false, onConfirm: null }); if (confirmModal.onConfirm) confirmModal.onConfirm(); }}
        onCancel={() => setConfirmModal({ show: false, onConfirm: null })}
      />

      {/* Primary Tab Headers */}
      <div className="tab-nav" style={{ marginBottom: '0' }}>
        <button className={`tab-nav-link${activeTab === 'ledger' ? ' active' : ''}`} onClick={() => setActiveTab('ledger')}>{collectPaymentLabel}</button>
        <button className={`tab-nav-link${activeTab === 'receipt-record' ? ' active' : ''}`} onClick={() => setActiveTab('receipt-record')}>{receiptRecordsLabel}</button>
        <button className={`tab-nav-link${activeTab === 'reports' ? ' active' : ''}`} onClick={() => setActiveTab('reports')}>{reportsLabel}</button>
      </div>

      {activeTab === 'reports' && (
        <CollectionReportTab employeeOptions={employeeOptions} />
      )}

      {activeTab === 'receipt-record' && (
        <div className="sub-tab-content" style={{ padding: '16px 20px 0 20px' }}>
          {/* Filter row — From Date / To Date / Accountant */}
          <div style={{ display: 'flex', gap: '16px', alignItems: 'flex-end', flexWrap: 'wrap' }}>
            <div>
              <label style={{ display: 'block', fontSize: '13px', color: '#475569', marginBottom: '4px', fontWeight: 500 }}>From Date</label>
              <NepaliDatePicker value={recordDateFrom} onChange={setRecordDateFrom} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '13px', color: '#475569', marginBottom: '4px', fontWeight: 500 }}>To Date</label>
              <NepaliDatePicker value={recordDateTo} onChange={setRecordDateTo} />
            </div>
            <div style={{ width: '220px' }}>
              <label style={{ display: 'block', fontSize: '13px', color: '#475569', marginBottom: '4px', fontWeight: 500 }}>Accountant</label>
              <SearchableSelect
                options={recordAccountantOptions}
                value={recordAccountantFilter}
                onChange={setRecordAccountantFilter}
                placeholder="All"
              />
            </div>
          </div>

          <DataTable
            className="receipt-record-table-container"
            columns={[
              { key: 'date', label: 'Date', width: 100, render: row => formatBSDate(row.date) },
              { key: 'created_by', label: 'Accountant', width: 140, render: row => row.created_by || '—' },
              { key: 'cash_bank_ledger', label: 'Payment Method', width: 110, render: row => row.cash_bank_ledger || '—' },
              { key: 'receipt_no', label: 'Receipt No.', width: 100, render: row => <strong>{row.receipt_no}</strong> },
              {
                key: 'discount_amount',
                label: 'Discount',
                width: 110,
                align: 'right',
                render: row => row.discount_amount ? row.discount_amount.toLocaleString('en-US', { minimumFractionDigits: 2 }) : '—',
              },
              {
                key: 'paid_amount',
                label: 'Amount Collected',
                width: 130,
                align: 'right',
                render: row => row.paid_amount.toLocaleString('en-US', { minimumFractionDigits: 2 }),
              },
              {
                key: 'action',
                label: 'Action',
                width: 70,
                align: 'center',
                render: row => (
                  <Button
                    type="button"
                    variant="edit"
                    size="icon"
                    icon={Eye}
                    title="View receipt"
                    onClick={() => reprintReceipt(row)}
                    style={{ color: '#0583ad' }}
                  />
                ),
              },
            ]}
            rows={filteredReceiptRecords}
            rowKey="receipt_no"
            showActions={false}
            showFooter={false}
            stickyHeader
            maxHeight="calc(100vh - 330px)"
            loading={loadingReceipts}
            emptyMessage="No receipts found in this range."
          />
          {filteredReceiptRecords.length > 0 && (
            <div className="receipt-record-total">
              <strong>Total</strong>
              <strong>
                {filteredReceiptRecords.reduce((s, g) => s + g.paid_amount, 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </strong>
            </div>
          )}
        </div>
      )}


      {activeTab === 'ledger' && (
        <div className="ledger-tab-shell">
          {loading && (
            <div className="ledger-loading-overlay">
              <Spinner size="md" text="Loading Receipt Book…" />
            </div>
          )}
          <ReceiptBookTab
            feeSetupConfig={feeSetupConfig}
            studentOptions={studentOptions}
            employeeOptions={employeeOptions}
            student={student}
            selectedEmployeeId={selectedEmployeeId}
            selectStudentId={selectStudentId}
            setSearchText={setSearchText}
            setSelectedEmployeeId={setSelectedEmployeeId}
            showLeftStudent={showLeftStudent}
            setShowLeftStudent={setShowLeftStudent}
            nepaliTodayStr={nepaliTodayStr}
            activeYear={activeYear}
            ledger={ledger}
            workflowMode={isFamilyFlow ? 'family' : 'student'}
            showAlert={showAlert}
            onSaveReceipt={handleSaveReceiptBook}
            onLoadLedger={(id) => loadLedger(id || student?.id)}
          />
        </div>
      )}
      <PrintPreviewModal
        isOpen={showReceiptPreview}
        onClose={() => setShowReceiptPreview(false)}
        htmlContent={receiptPreviewHtml}
        title={receiptPreviewTitle}
      />
    </div>
  );
};

export default ReceiptBookPage;