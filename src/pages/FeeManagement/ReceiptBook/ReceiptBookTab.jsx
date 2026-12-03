import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Trash2, Info, User } from 'lucide-react';
import './ReceiptBookTab.css';
import '../Modal/FeeInfoModal.css';
import '../Modal/ProjectedItemsModal.css';
import SearchableSelect from '@/components/SearchableSelect';
import FeeInfoModal from '../Modal/FeeInfoModal';
import ProjectedItemsModal from '../Modal/ProjectedItemsModal';
import GroupFeeInfo from '../Modal/GroupFeeInfo';
import { getDisplayName } from '@/utils/authUtils';
import NepaliDate from 'nepali-date-converter';
import Button from '@/components/ui/Button';
import { confirmDialog, alertDialog } from '@/components/ConfirmDialog';
import apiClient from '@/utils/apiClient';
import API_URL from '@/config/api';

const ReceiptBookTab = ({
  studentOptions,
  employeeOptions,
  student,
  selectedEmployeeId,
  selectStudentId,
  setSearchText,
  setSelectedEmployeeId,
  nepaliTodayStr,
  activeYear,
  ledger,
  onSaveReceipt,
  onLoadLedger,
  showLeftStudent,
  setShowLeftStudent,
  workflowMode = 'student',
  feeSetupConfig,
  showAlert
}) => {
  const isFamilyWorkflow = workflowMode === 'family' || Boolean(ledger?.familyMode);

  const [showPrevReceipts, setShowPrevReceipts] = useState(true);
  const [showFeeInfoModal, setShowFeeInfoModal] = useState(false);
  const [showGroupFeeInfoModal, setShowGroupFeeInfoModal] = useState(false);

  const [receiptNo, setReceiptNo] = useState('');
  const [referenceNo, setReferenceNo] = useState('');
  const [ledgerPanaNo, setLedgerPanaNo] = useState('');

  const [rows, setRows] = useState([]);
  const [paidUptoMonth, setPaidUptoMonth] = useState('');

  const [projectedInfo, setProjectedInfo] = useState({ lastBilledMonth: 0, items: [], total: 0 });
  const [loadingProjection, setLoadingProjection] = useState(false);

  const [showItemsModal, setShowItemsModal] = useState(false);
  const [modalItems, setModalItems] = useState([]);
  const [modalRevertValue, setModalRevertValue] = useState('');
  // Family mode: per-member projected items from backend
  const [byMember, setByMember] = useState([]); // [{ studentId, name, class_name, section_name, itemsByMonth:[{month,month_name,isFuture,items:[{item_name,amount,checked}]}] }]

  const [distPercent, setDistPercent] = useState(0);
  const [distAmount, setDistAmount] = useState('');
  const [tenderAmount, setTenderAmount] = useState('');
  const [remarks, setRemarks] = useState('');
  const [totalReceiveInput, setTotalReceiveInput] = useState('');

  const todayFormatted = new NepaliDate().format('YYYY-MM-DD');

  const MONTH_MAP = {
    'Baishakh': 1, 'Jestha': 2, 'Ashadh': 3, 'Shrawan': 4,
    'Bhadau': 5, 'Ashwin': 6, 'Kartik': 7, 'Mangsir': 8,
    'Poush': 9, 'Magh': 10, 'Falgun': 11, 'Chaitra': 12
  };

  const monthNamesList = Object.keys(MONTH_MAP);
  const yearSuffix = activeYear ? activeYear.substring(2) : '83';

  const getLatestBilledMonthIndex = (ldgr) => {
    const bills = ldgr?.bills || [];
    if (bills.length === 0) return 0;
    return bills.reduce((max, b) => Math.max(max, Number(b.billing_month) || 0), 0);
  };

  const currentMonthIndex = ledger?.currentMonth ?? null;
  const latestBilledMonthIdx = getLatestBilledMonthIndex(ledger);

  const monthOptionsWithStatus = monthNamesList.map((m, i) => {
    const idx = i + 1;
    const value = `${m.toUpperCase()}-${yearSuffix}`;
    let status = 'billed';
    let suffix = '';

    if (idx > latestBilledMonthIdx) {
      if (currentMonthIndex != null && idx === currentMonthIndex) {
        status = 'current';
        suffix = ' (Current)';
      } else if (currentMonthIndex != null && idx > currentMonthIndex) {
        status = 'advance';
        suffix = ' (Advance)';
      } else {
        status = 'unbilled';
        suffix = ' (Unbilled)';
      }
    }

    return { value, label: `${m.toUpperCase()}-${yearSuffix}${suffix}`, idx, status };
  });

  const fetchNextReceiptNo = useCallback(async () => {
    if (feeSetupConfig?.numbering_method === 'Manual') {
      setReceiptNo('');
      return;
    }
    try {
      const prefixParam = feeSetupConfig?.numbering_method === 'Prefix + Auto Number' && feeSetupConfig?.prefix
        ? `&prefix=${encodeURIComponent(feeSetupConfig.prefix)}`
        : '';
      const data = await apiClient.get(`/api/fee-ledger/next-receipt-no?academic_year=${activeYear || '2083'}${prefixParam}`);
      setReceiptNo(data.receipt_no);
    } catch (err) {
      console.error('Failed to fetch next receipt number:', err);
    }
  }, [activeYear, feeSetupConfig]);

  const clearProjectedRows = (latestBilledMonthIndex) => {
    setProjectedInfo({ lastBilledMonth: latestBilledMonthIndex, items: [], total: 0 });
    setRows(prev => prev
      .filter(r => !r.isProjected)
      .map(r => ({ ...r, projected_dues: 0, isAdvance: false }))
    );
  };

  const fetchProjectedDues = useCallback(async (studentId, selectedMonthIndex, revertToValue) => {
    if (!studentId || !selectedMonthIndex) return;
    setLoadingProjection(true);
    try {
      const familyModeQuery = isFamilyWorkflow ? '&flow=family' : '';
      const data = await apiClient.get(
        `/api/fee-ledger/${studentId}/projected-dues?academic_year=${activeYear || '2083'}&upto_month=${selectedMonthIndex}${familyModeQuery}`
      );
      setProjectedInfo(data);

      if (isFamilyWorkflow && data.byMember && data.byMember.length > 0) {
        // Family mode: store per-member breakdown with checked:true defaults
        setByMember(data.byMember.map(member => ({
          ...member,
          itemsByMonth: member.itemsByMonth.map(mg => ({
            ...mg,
            items: mg.items.map(item => ({ ...item, checked: true }))
          }))
        })));
        setModalItems([]);
        setModalRevertValue(revertToValue || '');
        setShowItemsModal(true);
      } else {
        // Individual mode: flat items
        const monthItems = data.itemsByMonth || [];
        if (monthItems.length > 0) {
          setByMember([]);
          setModalItems(monthItems.map((it, idx) => ({
            key: `${it.item_name}__${it.month}__${idx}`,
            item_name: it.item_name,
            month: it.month,
            month_name: it.month_name,
            amount: it.amount,
            isFuture: it.isFuture,
            checked: true
          })));
          setModalRevertValue(revertToValue || '');
          setShowItemsModal(true);
        }
      }
    } catch (err) {
      console.error('Failed to fetch projected dues:', err);
    } finally {
      setLoadingProjection(false);
    }
  }, [activeYear, isFamilyWorkflow]);

  const handleConfirmItemsModal = () => {
    let newRows = [];

    if (isFamilyWorkflow && byMember.length > 0) {
      // Family mode: one projected row per checked item across all members
      byMember.forEach(member => {
        member.itemsByMonth.forEach(mg => {
          mg.items.filter(i => i.checked !== false).forEach((item, idx) => {
            newRows.push({
              id: `proj-${member.studentId}-${mg.month}-${idx}-${Date.now()}`,
              item_name: `${item.item_name} — ${member.name} (${mg.month_name})`,
              previous_dues: 0,
              current_dues: 0,
              projected_dues: item.amount,
              total_dues: item.amount,
              discount_percent: 0,
              discount_amount: 0,
              receive_amount: 0,
              isProjected: true,
              isAdvance: !!mg.isFuture,
              billing_month: mg.month,
              student_id: member.studentId
            });
          });
        });
      });
    } else {
      // Individual mode
      const checkedItems = modalItems.filter(i => i.checked);
      newRows = checkedItems.map((it, idx) => ({
        id: `proj-${it.month}-${idx}-${Date.now()}`,
        item_name: `${it.item_name} (${it.month_name})`,
        previous_dues: 0,
        current_dues: 0,
        projected_dues: it.amount,
        total_dues: it.amount,
        discount_percent: 0,
        discount_amount: 0,
        receive_amount: 0,
        isProjected: true,
        isAdvance: !!it.isFuture,
        billing_month: it.month
      }));
    }

    setRows(prevRows => {
      const base = prevRows
        .filter(r => !r.isProjected)
        .map(r => ({ ...r, projected_dues: 0, isAdvance: false }));
      return [...base, ...newRows];
    });
    setShowItemsModal(false);
  };

  const handleCancelItemsModal = () => {
    setShowItemsModal(false);
    setByMember([]);
    const latestBilledMonthIndex = getLatestBilledMonthIndex(ledger);
    if (modalRevertValue) {
      setPaidUptoMonth(modalRevertValue);
    }
    clearProjectedRows(latestBilledMonthIndex);
  };

  // Toggle a single item's checked state in family mode
  const toggleMemberItem = (studentId, month, itemName) => {
    setByMember(prev => prev.map(member => {
      if (Number(member.studentId) !== Number(studentId)) return member;
      return {
        ...member,
        itemsByMonth: member.itemsByMonth.map(mg => {
          if (mg.month !== month) return mg;
          return {
            ...mg,
            items: mg.items.map(item =>
              item.item_name === itemName ? { ...item, checked: !item.checked } : item
            )
          };
        })
      };
    }));
  };

  // Toggle a single item's checked state in individual mode
  const toggleModalItem = (key) => {
    setModalItems(prev => prev.map(it => it.key === key ? { ...it, checked: !it.checked } : it));
  };

  const modalItemsByMonth = useMemo(() => {
    const groups = [];
    const seen = {};
    modalItems.forEach(it => {
      if (!seen[it.month]) {
        seen[it.month] = { month: it.month, month_name: it.month_name, isFuture: it.isFuture, items: [] };
        groups.push(seen[it.month]);
      }
      seen[it.month].items.push(it);
    });
    return groups.sort((a, b) => a.month - b.month);
  }, [modalItems]);

  const modalCheckedTotal = modalItems.filter(i => i.checked).reduce((s, i) => s + Number(i.amount || 0), 0);
  const memberCheckedTotal = byMember.reduce((total, member) =>
    total + member.itemsByMonth.reduce((mTotal, mg) =>
      mTotal + mg.items.filter(i => i.checked !== false).reduce((s, i) => s + Number(i.amount || 0), 0)
    , 0)
  , 0);

  useEffect(() => {
    if (ledger && ledger.outstandingItems) {
      const debits = ledger.debits || [];
      const latestBilledMonthIndex = getLatestBilledMonthIndex(ledger);
      const maxMonthIndex = latestBilledMonthIndex || 0;

      const latestMonthName = monthNamesList[Math.max(0, maxMonthIndex - 1)] || 'Jestha';
      setPaidUptoMonth(`${latestMonthName.toUpperCase()}-${yearSuffix}`);

      const initialRows = ledger.outstandingItems.map((item, index) => {
        let currentDebitsSum = 0;

        debits.forEach(d => {
          if (d.type === 'debit' && d.particulars.startsWith(item.item_name)) {
            const match = d.particulars.match(/\(([^)]+)\)/);
            const mIndex = match ? MONTH_MAP[match[1]] : null;
            if (mIndex === maxMonthIndex) {
              currentDebitsSum += Number(d.amount || 0);
            }
          }
        });

        const totalOutstanding = Number(item.amount || 0);
        let currentDues = 0;
        let previousDues = 0;

        if (item.item_name === 'Opening Balance') {
          previousDues = totalOutstanding;
          currentDues = 0;
        } else {
          currentDues = Math.min(totalOutstanding, currentDebitsSum);
          previousDues = Math.max(0, totalOutstanding - currentDues);
        }

        return {
          id: Date.now() + index,
          item_name: item.item_name,
          previous_dues: previousDues,
          current_dues: currentDues,
          projected_dues: 0,
          total_dues: totalOutstanding,
          discount_percent: 0,
          discount_amount: 0,
          receive_amount: 0
        };
      });

      setRows(initialRows);
      setLedgerPanaNo(ledger.student?.ledger_pana_no || '');
      setProjectedInfo({ lastBilledMonth: latestBilledMonthIndex, items: [], total: 0 });
      fetchNextReceiptNo();
      setTenderAmount('');
      setDistPercent(0);
      setDistAmount(0);
      setRemarks('');
    } else {
      setRows([]);
      setPaidUptoMonth(`JESTHA-${yearSuffix}`);
      setProjectedInfo({ lastBilledMonth: 0, items: [], total: 0 });
    }
  }, [ledger, activeYear]);

  const handlePaidUptoMonthChange = async (value) => {
    const monthName = value.split('-')[0];
    const canonicalName = monthNamesList.find(m => m.toUpperCase() === monthName);
    const selectedIndex = canonicalName ? MONTH_MAP[canonicalName] : null;
    const latestBilledMonthIndex = getLatestBilledMonthIndex(ledger);

    if (selectedIndex && currentMonthIndex != null && selectedIndex > currentMonthIndex) {
      const monthsAhead = selectedIndex - currentMonthIndex;
      const ok = await confirmDialog(
        `${canonicalName} is ${monthsAhead} month${monthsAhead > 1 ? 's' : ''} ahead of the current month (${monthNamesList[currentMonthIndex - 1]}). This will collect an advance payment for a future month. Continue?`
      );
      if (!ok) return;
    }

    const previousValue = paidUptoMonth;
    setPaidUptoMonth(value);

    if (selectedIndex && selectedIndex > latestBilledMonthIndex && student?.id) {
      fetchProjectedDues(student.id, selectedIndex, previousValue);
    } else if (selectedIndex) {
      clearProjectedRows(latestBilledMonthIndex);
    }
  };

  const roundMoney = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

  const totalPrevious = rows.reduce((sum, r) => sum + Number(r.previous_dues || 0), 0);
  const totalCurrent = rows.reduce((sum, r) => sum + Number(r.current_dues || 0) + Number(r.projected_dues || 0), 0);

  const overallDiscount = rows.reduce((sum, r) => sum + Number(r.discount_amount || 0), 0);
  const totalPaid = roundMoney(rows.reduce((sum, r) => sum + Number(r.receive_amount || 0), 0));
  const totalBalance = (totalPrevious + totalCurrent) - overallDiscount - totalPaid;

  // How much the student has ALREADY paid historically (all past receipts from fee_ledger_credits)
  const totalHistoricalPaid = roundMoney(
    (ledger?.credits || []).reduce((sum, c) => {
      // Only sum actual cash/bank receipts, not fee returns or discounts
      const p = (c.particulars || '').toLowerCase();
      if (p === 'fee return') return sum; // exclude returns
      return sum + Number(c.amount || 0);
    }, 0)
  );

  // The outstanding balance the student still owes = all dues - what they've already paid
  const bannerBalance = roundMoney(Math.max(0, (totalPrevious + totalCurrent) - overallDiscount - totalHistoricalPaid));

  const totalReceivable = (totalPrevious + totalCurrent) + rows.reduce((sum, r) => r.isCustom ? Number(r.receive_amount || 0) : 0, 0) - overallDiscount;

  useEffect(() => {
    if (Number(totalReceiveInput) !== totalPaid) {
      setTotalReceiveInput(totalPaid > 0 ? totalPaid.toString() : '');
    }
  }, [totalPaid]);

  const finalReceivable = Math.max(0, totalReceivable - Number(distAmount || 0));
  const rawReturnAmount = Number(tenderAmount || 0) - totalPaid;
  const returnAmount = Math.max(0, rawReturnAmount);

  const handleDistPercentChange = (value) => {
    const pct = value === '' ? '' : Math.min(100, Math.max(0, Number(value) || 0));
    setDistPercent(pct);
    if (value !== '' && !isNaN(pct) && totalReceivable > 0) {
      setDistAmount(Number(((pct / 100) * totalReceivable).toFixed(2)));
    } else {
      setDistAmount(0);
    }
  };

  const handleDistAmountChange = (value) => {
    const amt = value === '' ? '' : Math.min(Math.max(0, Number(value) || 0), Math.max(0, totalReceivable));
    setDistAmount(amt);
    if (value !== '' && !isNaN(amt) && totalReceivable > 0) {
      setDistPercent(Number(((amt / totalReceivable) * 100).toFixed(2)));
    } else {
      setDistPercent(0);
    }
  };

  const handleRowChange = (id, field, value) => {
    setRows(prev => prev.map(row => {
      if (row.id !== id) return row;
      const updated = { ...row, [field]: value };

      const prevDues = Number(updated.previous_dues || 0);
      const currDues = Number(updated.current_dues || 0) + Number(updated.projected_dues || 0);
      const rowTotalDues = prevDues + currDues;

      if (field === 'discount_percent') {
        const val = value === '' ? '' : Math.min(100, Math.max(0, Number(value) || 0));
        updated.discount_percent = val;
        if (val !== '') {
          updated.discount_amount = Number(((val / 100) * rowTotalDues).toFixed(2));
        } else {
          updated.discount_amount = 0;
        }
      }
      if (field === 'discount_amount') {
        const discountAmount = value === '' ? '' : Math.min(Math.max(0, Number(value) || 0), Math.max(0, rowTotalDues));
        updated.discount_amount = discountAmount;
        updated.discount_percent = discountAmount === '' || rowTotalDues <= 0
          ? 0
          : Number(((discountAmount / rowTotalDues) * 100).toFixed(2));
      }

      if (!updated.isCustom) {
        const discAmt = Number(updated.discount_amount || 0);
        const receivable = Math.max(0, rowTotalDues - discAmt);
        if (Number(updated.receive_amount || 0) > receivable) {
          updated.receive_amount = receivable;
        }
      }

      return updated;
    }));
  };

  const handleTotalReceiveChange = (value) => {
    setTotalReceiveInput(value);
    const totalPaisa = Math.round((Number(value) || 0) * 100);

    const ceilingsPaisa = rows.map(row => {
      if (row.isCustom) return Infinity;
      const prevDues = Number(row.previous_dues || 0);
      const currDues = Number(row.current_dues || 0) + Number(row.projected_dues || 0);
      const totalDues = prevDues + currDues;
      const discAmt = Number(row.discount_amount || 0);
      return Math.round(Math.max(0, totalDues - discAmt) * 100);
    });

    const allocationsPaisa = new Array(rows.length).fill(0);
    let remaining = totalPaisa;
    let activeIndices = rows.map((_, i) => i).filter(i => ceilingsPaisa[i] > 0);

    while (remaining > 0 && activeIndices.length > 0) {
      const baseShare = Math.floor(remaining / activeIndices.length);
      const leftoverPaisa = remaining - baseShare * activeIndices.length;
      let anyCapped = false;
      const stillActive = [];

      activeIndices.forEach((i, pos) => {
        const share = baseShare + (pos < leftoverPaisa ? 1 : 0);
        const room = ceilingsPaisa[i] - allocationsPaisa[i];
        if (share >= room) {
          allocationsPaisa[i] += room;
          remaining -= room;
          anyCapped = true;
        } else {
          allocationsPaisa[i] += share;
          remaining -= share;
          stillActive.push(i);
        }
      });

      activeIndices = stillActive;
      if (!anyCapped) break;
    }

    setRows(prev => prev.map((row, i) => ({
      ...row,
      receive_amount: allocationsPaisa[i] / 100
    })));
  };

  const handleTableKeyDown = (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const table = e.target.closest('table');
    if (!table) return;
    const focusable = Array.from(table.querySelectorAll('input:not([disabled]), select'));
    const idx = focusable.indexOf(e.target);
    if (idx > -1 && idx < focusable.length - 1) {
      focusable[idx + 1].focus();
    }
  };

  const addRow = () => {
    setRows(prev => [
      ...prev,
      {
        id: Date.now(),
        item_name: '',
        previous_dues: 0,
        current_dues: 0,
        total_dues: 0,
        discount_percent: 0,
        discount_amount: 0,
        receive_amount: 0,
        isCustom: true
      }
    ]);
  };

  const removeRow = (id) => {
    setRows(prev => prev.filter(r => r.id !== id));
  };

  const performReset = () => {
    if (ledger && ledger.outstandingItems) {
      const debits = ledger.debits || [];
      const latestBilledMonthIndex = getLatestBilledMonthIndex(ledger);
      const maxMonthIndex = latestBilledMonthIndex || 2;

      const initialRows = ledger.outstandingItems.map((item, index) => {
        let currentDebitsSum = 0;

        debits.forEach(d => {
          if (d.type === 'debit' && d.particulars.startsWith(item.item_name)) {
            const match = d.particulars.match(/\(([^)]+)\)/);
            const mIndex = match ? MONTH_MAP[match[1]] : null;
            if (mIndex === maxMonthIndex) {
              currentDebitsSum += Number(d.amount || 0);
            }
          }
        });

        const totalOutstanding = Number(item.amount || 0);
        let currentDues = 0;
        let previousDues = 0;

        if (item.item_name === 'Opening Balance') {
          previousDues = totalOutstanding;
          currentDues = 0;
        } else {
          currentDues = Math.min(totalOutstanding, currentDebitsSum);
          previousDues = Math.max(0, totalOutstanding - currentDues);
        }

        return {
          id: Date.now() + index,
          item_name: item.item_name,
          previous_dues: previousDues,
          current_dues: currentDues,
          projected_dues: 0,
          total_dues: totalOutstanding,
          discount_percent: 0,
          discount_amount: 0,
          receive_amount: 0
        };
      });

      setRows(initialRows);
      setProjectedInfo({ lastBilledMonth: latestBilledMonthIndex, items: [], total: 0 });
      const latestMonthName = monthNamesList[maxMonthIndex - 1] || 'Jestha';
      setPaidUptoMonth(`${latestMonthName.toUpperCase()}-${yearSuffix}`);
      setTenderAmount('');
      setDistPercent(0);
      setDistAmount(0);
      setRemarks('');
    }
  };

  const handleReset = async () => {
    if (await confirmDialog('Reset will clear all entered amounts, discounts, and remarks for this receipt. Continue?')) {
      performReset();
    }
  };

  const handleSave = () => {
    if (!ledger) return showAlert('danger', 'Error', 'No student ledger loaded.');
    if (!isFamilyWorkflow && ledger?.restricted_family_account) return showAlert('danger', 'Error', 'This student has siblings. Payment must be collected in the Group Receipt flow.');
    if (totalPaid <= 0 && overallDiscount <= 0) {
      return showAlert('danger', 'Error', 'Total Receive Amount or Discount must be greater than zero.');
    }
    if (feeSetupConfig?.allow_partial_payment === false && totalBalance > 0) {
      return showAlert('danger', 'Error', 'Partial payments are disabled. The full amount must be paid.');
    }
    if (typeof onSaveReceipt === 'function') {
      onSaveReceipt({
        receiptNo,
        referenceNo,
        ledgerPanaNo,
        rows,
        tenderAmount,
        returnAmount,
        distPercent,
        distAmount,
        remarks,
        paidUptoMonth
      });
    }
  };

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSave();
      } else if (e.key === 'Escape') {
        handleReset();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const sibs = ledger?.siblings || [];
  const stu = ledger?.student || {};

  const filterReceiptCredits = (arr) => (arr || []).filter(c => {
    if (!c) return false;
    const p = (c.particulars || '').toLowerCase().trim();
    return p !== 'discount' && p !== 'fee return';
  });

  const familyCashReceipts = isFamilyWorkflow && (ledger?.familyContext?.cashReceipts || ledger?.familyContext?.groupReceipts)
    ? filterReceiptCredits(ledger.familyContext.cashReceipts || ledger.familyContext.groupReceipts)
    : [];

  const selectedCashReceipts = filterReceiptCredits(ledger?.credits);
  const allCashReceipts = familyCashReceipts.length > 0 ? familyCashReceipts : selectedCashReceipts;

  const pastReceipts = [...allCashReceipts].slice(-10).reverse() || [];

  const latestBilledIdx = getLatestBilledMonthIndex(ledger);
  const latestBill = ledger?.bills && ledger.bills.length > 0
    ? ledger.bills.find(b => Number(b.billing_month) === latestBilledIdx) || null
    : null;
  const billNo = latestBill ? latestBill.bill_no : null;
  const latestBilledMonthName = latestBilledIdx ? monthNamesList[latestBilledIdx - 1] : null;

  const usernameLabel = getDisplayName();

  const totalOutstandingAll = (ledger?.outstandingItems || []).reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const totalPaidTillDate = allCashReceipts.reduce((sum, r) => sum + Number(r.amount || 0), 0);

  const allBills = [...(ledger?.bills || [])].sort((a, b) => Number(a.billing_month) - Number(b.billing_month));

  const allCharges = (ledger?.debits || [])
    .filter(d => d.type === 'debit')
    .slice()
    .sort((a, b) => new Date(a.date) - new Date(b.date));

  const allDiscounts = (ledger?.debits || [])
    .filter(d => d.type === 'credit' && d.particulars && d.particulars.startsWith('Discount'))
    .slice()
    .sort((a, b) => new Date(a.date) - new Date(b.date));

  const allReceiptsFull = [...allCashReceipts].sort((a, b) => new Date(a.date) - new Date(b.date));

  return (
    <div className="receipt-book-container">

      <div className="receipt-left-col">
        {/* TOP HEADER */}
        <div className="receipt-header-row">
          <div className="receipt-header-left">
            <div className="student-search-group">
              <label className="select-student-label">Select Student:</label>
              <div className="receipt-header-search">
                <SearchableSelect
                  options={studentOptions}
                  value={student?.id || ''}
                  onChange={selectStudentId}
                  onSearchChange={setSearchText}
                  placeholder="Search by Name, ID, Father's Name, Class or Section..."
                  searchPlaceholder="Search by Name, ID, Father's Name, Class or Section..."
                />
              </div>
            </div>
            <label className="checkbox-label">
              <input type="checkbox" checked={showLeftStudent} onChange={e => setShowLeftStudent(e.target.checked)} />
              Show Left Student
            </label>
          </div>
          <div className="receipt-header-right">
            <div><strong>USER:</strong> {usernameLabel}</div>
            <div><strong>DATE:</strong> {todayFormatted}</div>
          </div>
        </div>

        {/* INPUTS ROW */}
        <div className="receipt-inputs-row">
          <div className="receipt-input-col receipt-input-inline">
            <label className="receipt-input-label">Receipt No. :</label>
            <input 
              type="text" 
              value={receiptNo} 
              onChange={e => feeSetupConfig?.numbering_method === 'Manual' ? setReceiptNo(e.target.value) : null}
              readOnly={feeSetupConfig?.numbering_method !== 'Manual'} 
              disabled={feeSetupConfig?.numbering_method !== 'Manual'} 
              className="receipt-input-control" 
              title={feeSetupConfig?.numbering_method === 'Manual' ? "Enter receipt number manually" : "Auto-generated sequentially — not editable"} 
            />
          </div>
          <div className="receipt-input-col receipt-input-inline wide">
            <label className="receipt-input-label">Reference No. :</label>
            <input type="text" className="receipt-input-control" value={referenceNo} onChange={e => setReferenceNo(e.target.value)} />
          </div>
          <div className="receipt-input-col receipt-input-inline wide">
            <label className="receipt-input-label">Ledger Pana No. :</label>
            <input type="text" className="receipt-input-control" value={ledgerPanaNo} readOnly placeholder="—" />
          </div>
        </div>

        {/* SUMMARY METRICS BANNER */}
        <div className="receipt-summary-banner">
          <div className="summary-section summary-section-month">
            <div className="month-select-wrapper" style={{ width: '100%' }}>
              <label className="summary-card-title">Paid Upto Month</label>
              <div style={{ width: '100%', marginTop: 4 }}>
                <SearchableSelect
                  options={monthOptionsWithStatus}
                  value={paidUptoMonth}
                  onChange={(val) => handlePaidUptoMonthChange(val)}
                  disabled={loadingProjection}
                  hideSearch={true}
                  placeholder="Select Month"
                />
              </div>
              <div className="month-select-footer">
                {currentMonthIndex != null && (
                  <span className="current-month-badge">Now: {monthNamesList[currentMonthIndex - 1]}</span>
                )}
                {loadingProjection && <span className="calculating-tag">calculating…</span>}
              </div>
            </div>
          </div>

          <div className="summary-section summary-section-payment">
            <div className="payment-summary-grid">
              <div className="payment-stat stat-orange">
                <div className="stat-label">Previous Dues</div>
                <div className="stat-value val-orange">{totalPrevious.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
              </div>
              <div className="payment-stat stat-blue">
                <div className="stat-label">Current Dues</div>
                <div className="stat-value val-blue">{totalCurrent.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
              </div>
              <div className="payment-stat stat-green">
                <div className="stat-label">Paid Amount</div>
                <div className="stat-value val-green" title="Total amount paid by student (all past receipts)">{totalHistoricalPaid.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
              </div>
              <div className="payment-stat stat-red">
                <div className="stat-label">Balance Amount</div>
                <div className="stat-value val-red">{bannerBalance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
              </div>
            </div>
          </div>

          <div className="summary-section summary-section-bill">
            <div className="summary-card-title">Bill Generated upto</div>
            <div className="bill-title">{latestBilledMonthName ? `${latestBilledMonthName}-${yearSuffix}` : 'Not yet generated'}</div>
            <div className="bill-no-pill">
              Bill No: <span className="bill-no-val">{billNo || '—'}</span>
            </div>
          </div>
        </div>

        {/* FEE ITEMS TABLE */}
        <div className="receipt-table-wrapper">
          <table className="receipt-table">
            <thead>
              <tr>
                <th>S.No</th>
                <th>Fee Item</th>
                <th>Previous<br />Dues</th>
                <th>Current<br />Dues</th>
                <th>Total<br />Dues</th>
                <>
                  <th>Discount<br />%</th>
                  <th>Discount<br />Amount</th>
                </>
                <th>Receivable<br />Amount</th>
                <th>Receive<br />Amount</th>
                <th>Dues After<br />Receive</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, idx) => {
                const prev = Number(row.previous_dues || 0);
                const curr = Number(row.current_dues || 0) + Number(row.projected_dues || 0);
                const total = prev + curr;
                const discAmt = Number(row.discount_amount || 0);
                const recvbl = Math.max(0, total - discAmt);
                const recvd = Number(row.receive_amount || 0);
                const duesAfter = row.isCustom ? recvd : Math.max(0, recvbl - recvd);

                return (
                  <tr key={row.id}>
                    <td className="col-sno">
                      {row.isCustom ? `N-${idx - rows.filter(r => !r.isCustom).length + 1}` : idx + 1}
                    </td>
                    <td className="col-item">
                      {row.isCustom ? (
                        <div className="custom-row-item-select">
                          <Trash2 size={15} className="trash-icon" onClick={() => removeRow(row.id)} title="Delete row" />
                          <select className="inline-select" value={row.item_name} onChange={e => handleRowChange(row.id, 'item_name', e.target.value)} onKeyDown={handleTableKeyDown}>
                            <option value="">Select Item</option>
                            {ledger?.mappedFeeItems?.map(item => (
                              <option key={item.id} value={item.name}>{item.name}</option>
                            ))}
                          </select>
                        </div>
                      ) : (
                        <>
                          {row.item_name}
                          {Number(row.projected_dues || 0) > 0 && (
                            <span
                              title={row.isAdvance
                                ? "Not yet billed — this is an advance payment for a future month"
                                : "Not yet billed — projected for the current month"}
                              className={`projected-badge${row.isAdvance ? ' advance-badge' : ''}`}
                            >
                              {row.isAdvance ? 'advance' : 'projected'}
                            </span>
                          )}
                        </>
                      )}
                    </td>
                    <td className="col-num">{row.isCustom ? '' : prev.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    <td className="col-num">{row.isCustom ? '' : curr.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    <td className="col-num">{row.isCustom ? '' : total.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    <>
                      <td className="col-input">
                        <input className="inline-input" type="number" value={row.discount_percent ?? ''} onChange={e => handleRowChange(row.id, 'discount_percent', e.target.value)} onKeyDown={handleTableKeyDown} onWheel={e => e.target.blur()} />
                      </td>
                      <td className="col-input">
                        <input className="inline-input" type="number" value={row.discount_amount ?? ''} onChange={e => handleRowChange(row.id, 'discount_amount', e.target.value)} onKeyDown={handleTableKeyDown} onWheel={e => e.target.blur()} />
                      </td>
                    </>
                    <td className="col-num">{row.isCustom ? '' : recvbl.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    <td className="col-input">
                      <input className="inline-input" type="number" value={row.receive_amount} max={row.isCustom ? undefined : recvbl} onChange={e => handleRowChange(row.id, 'receive_amount', e.target.value)} onKeyDown={handleTableKeyDown} onWheel={e => e.target.blur()} />
                    </td>
                    <td className="col-num">{duesAfter.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="receipt-actions">
          <button className="btn-teal" onClick={addRow}>+ Add Row</button>
        </div>
      </div>

      <div className="receipt-right-col">
        {/* STUDENT PROFILE */}
        <div className="side-card profile-side-card">
          <div className="side-card-header profile-header">
            <span>{isFamilyWorkflow ? 'Family / Student Profile' : 'Student Profile'}</span>
            {isFamilyWorkflow ? (
              <div className="info-icon-badge" title="View group fee-related details" onClick={() => setShowGroupFeeInfoModal(true)} role="button" tabIndex={0}>
                <Info size={14} />
              </div>
            ) : (
              <div className="info-icon-badge" title="View fee-related details" onClick={() => setShowFeeInfoModal(true)} role="button" tabIndex={0}>
                <Info size={14} />
              </div>
            )}
          </div>
          <div className="side-card-body profile-card-body">
            <div className="profile-layout-wrap">
              <div className="profile-left-col">
                <div className="profile-img-wrap">
                  {stu.photo ? (
                    <img
                      src={stu.photo.startsWith('http') ? stu.photo : `${API_URL}${stu.photo}`}
                      alt="Student"
                      onError={(e) => { e.target.style.display = 'none'; if (e.target.nextSibling) e.target.nextSibling.style.display = 'flex'; }}
                    />
                  ) : null}
                  <div className="default-avatar-placeholder" style={{ display: stu.photo ? 'none' : 'flex' }}>
                    <User size={30} color="#fff" />
                  </div>
                </div>
                <div className="profile-regd-box">
                  <span className="profile-gray-label">Regd. No.:</span>
                  <span className="profile-black-val">{stu.registration_no || stu.id || 'N/A'}</span>
                </div>
              </div>
              <div className="profile-right-col">
                <div className="profile-row">
                  <span className="profile-gray-label">Name:</span>
                  <span className="profile-black-val">{stu.first_name || 'N/A'} {stu.last_name || ''}</span>
                </div>
                <div className="profile-row">
                  <span className="profile-gray-label">Class-Sec:</span>
                  <span className="profile-black-val">{stu.class_name || 'N/A'}{stu.section_name ? `-${stu.section_name}` : ''}</span>
                </div>
                <div className="profile-row father-row">
                  <span className="profile-gray-label">Father's Name:</span>
                  <span className="profile-black-val block-val">{stu.father_name || 'N/A'}</span>
                </div>
                <div className="profile-contact-address-row">
                  <div className="profile-sub-col">
                    <span className="profile-gray-label">Contact No.:</span>
                    <span className="profile-black-val">{stu.contact_no || 'N/A'}</span>
                  </div>
                  <div className="profile-sub-col">
                    <span className="profile-gray-label">Address:</span>
                    <span className="profile-black-val">{stu.address || 'N/A'}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* PREVIOUS RECEIPTS */}
        <div className="side-card prev-receipts-side-card">
          <div className="side-card-header yellow-header" onClick={() => setShowPrevReceipts(v => !v)}>
            <span>Previous Receipt Details</span>
            <span className={`accordion-arrow ${showPrevReceipts ? 'open' : ''}`}>▼</span>
          </div>
          {showPrevReceipts && (
            <div className="side-card-body">
              <div className="prev-receipt-scroll">
                <table className="prev-receipt-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Recp. No</th>
                      <th>Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pastReceipts.length > 0 ? pastReceipts.map(r => (
                      <tr key={r.id}>
                        <td>{r.date}</td>
                        <td>{r.receipt_no || `R-${r.id}`}</td>
                        <td>{Number(r.amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                      </tr>
                    )) : (
                      <tr><td colSpan="3" className="no-records-td">No previous receipt found.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* CURRENT STATUS */}
        <div className="side-card status-side-card">
          <div className="side-card-header yellow-header">
            <span>Current Status</span>
          </div>
          {(!isFamilyWorkflow && ledger?.restricted_family_account) && (
            <div style={{ margin: '12px 15px 0', padding: '10px', fontSize: '13px', background: '#fef2f2', color: '#dc2626', border: '1px solid #fca5a5', borderRadius: '4px' }}>
              <strong>Payment Restricted:</strong> This student has siblings in the school. Please switch to the <em>Group Receipt Records</em> mode to process their payments collectively.
            </div>
          )}
          <div className="side-card-body status-card-body">
            {feeSetupConfig?.allow_discount !== false && (
              <div className="status-grid">
                <div className="status-input-group">
                  <label>Distt. %</label>
                  <input type="number" value={distPercent} onChange={e => handleDistPercentChange(e.target.value)} placeholder="0" onWheel={e => e.target.blur()} />
                </div>
                <div className="status-input-group">
                  <label>Dist. Amunt</label>
                  <input type="number" value={distAmount} onChange={e => handleDistAmountChange(e.target.value)} placeholder="0" onWheel={e => e.target.blur()} />
                </div>
              </div>
            )}

            <div className="status-stat-pill red-pill">
              <span className="stat-pill-label">Total Receivable Amount</span>
              <span className="stat-pill-val">{finalReceivable.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </div>

            <div className="status-row">
              <label>Receive Amount</label>
              <input type="number" value={totalReceiveInput} onChange={e => handleTotalReceiveChange(e.target.value)} className="receive-amount-input" placeholder="0.00" title="Enter a total — it will be divided equally across all fee items automatically" onWheel={e => e.target.blur()} />
            </div>

            <div className="status-row">
              <label>Tender Amount</label>
              <input type="number" value={tenderAmount} onChange={e => setTenderAmount(e.target.value)} placeholder="0.00" onWheel={e => e.target.blur()} />
            </div>

            <div className="status-stat-pill pink-pill">
              <span className="stat-pill-label">Return Amount</span>
              {tenderAmount === '' ? (
                <span className="stat-pill-val">00.00</span>
              ) : rawReturnAmount < 0 ? (
                <span className="stat-pill-val val-error">Tender is less than Receive Amount</span>
              ) : (
                <span className="stat-pill-val">
                  {rawReturnAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              )}
            </div>

            <div className="status-row status-row-remarks">
              <label>Remarks</label>
              <textarea rows={2} value={remarks} onChange={e => setRemarks(e.target.value)} placeholder="e.g. Paid via Cash / Cheque No..." />
            </div>
            <div className="status-actions-bar">
              <Button variant="outline" onClick={handleReset}>Reset</Button>
              <button className="btn-teal-save" onClick={handleSave} disabled={(!isFamilyWorkflow && ledger?.restricted_family_account) || (totalPaid <= 0 && overallDiscount <= 0)}>Save</button>
            </div>
          </div>
        </div>

        {/* SIBLINGS */}
        {sibs.length > 0 && (
          <div className="side-card sibling-side-card">
            <div className="side-card-header yellow-header">
              <span>{isFamilyWorkflow ? 'Family Members' : 'Sibling'}</span>
            </div>
            <div className="side-card-body">
              <div className="sibling-list">
                {sibs.map(sib => (
                  <div key={sib.id} className="sibling-item" onClick={() => selectStudentId(sib.id)}>
                    <div className="profile-img-wrap sibling-avatar">
                      {sib.photo ? (
                        <img
                          src={sib.photo.startsWith('http') ? sib.photo : `${API_URL}${sib.photo}`}
                          alt="Sib"
                          onError={(e) => { e.target.style.display = 'none'; if (e.target.nextSibling) e.target.nextSibling.style.display = 'flex'; }}
                        />
                      ) : null}
                      <div className="default-avatar-placeholder" style={{ display: sib.photo ? 'none' : 'flex' }}>
                        <User size={16} color="#fff" />
                      </div>
                    </div>
                    <div>
                      <p className="sibling-name">S:{sib.registration_no || sib.id} | {sib.name}</p>
                      <p className="sibling-class">{sib.class_name}-{sib.section_name}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

      </div>

      {/* FEE DETAILS POPUP */}
      {!isFamilyWorkflow && showFeeInfoModal && (
        <FeeInfoModal
          student={stu}
          totalOutstandingAll={totalOutstandingAll}
          totalPaidTillDate={totalPaidTillDate}
          allBills={allBills}
          allCharges={allCharges}
          allDiscounts={allDiscounts}
          allReceiptsFull={allReceiptsFull}
          monthNamesList={monthNamesList}
          rows={rows}
          sibs={sibs}
          familyMode={Boolean(ledger?.familyMode)}
          familyContext={ledger?.familyContext || null}
          onClose={() => setShowFeeInfoModal(false)}
        />
      )}

      {showItemsModal && (
        <ProjectedItemsModal
          modalItemsByMonth={modalItemsByMonth}
          modalCheckedTotal={modalCheckedTotal}
          toggleModalItem={toggleModalItem}
          handleCancelItemsModal={handleCancelItemsModal}
          handleConfirmItemsModal={handleConfirmItemsModal}
          byMember={byMember}
          toggleMemberItem={toggleMemberItem}
          memberCheckedTotal={memberCheckedTotal}
        />
      )}

      {isFamilyWorkflow && showGroupFeeInfoModal && (
        <GroupFeeInfo
          student={stu}
          familyMembers={ledger?.familyContext?.familyMembers || sibs || []}
          familyContext={ledger?.familyContext || null}
          totalOutstandingAll={totalOutstandingAll}
          totalPaidTillDate={totalPaidTillDate}
          allBills={allBills}
          allReceiptsFull={allReceiptsFull}
          allCharges={allCharges}
          allDiscounts={allDiscounts}
          monthNamesList={monthNamesList}
          rows={rows}
          academicYear={activeYear}
          onClose={() => setShowGroupFeeInfoModal(false)}
        />
      )}
    </div>
  );
};

export default ReceiptBookTab;