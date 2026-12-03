import React, { useMemo, useState, useEffect } from 'react';
import { useSchedule } from '@/context/ScheduleContext';
import apiClient from '@/utils/apiClient';
import { Spinner } from '@/components/ui/Spinner';

const StudentLedgerTab = ({ studentId }) => {
  const { activeYear } = useSchedule();
  const [ledgerData, setLedgerData] = useState(null);
  const [loading, setLoading] = useState(false);

  // Fetch ledger data locally whenever studentId changes
  useEffect(() => {
    const normalizedStudentId = String(studentId || '').trim();
    if (!/^\d+$/.test(normalizedStudentId)) {
      setLedgerData(null);
      return;
    }

    const fetchLedger = async () => {
      setLoading(true);
      try {
        const yearParam = activeYear ? `?academic_year=${encodeURIComponent(activeYear)}` : '';
        const data = await apiClient.get(`/api/fee-ledger/${encodeURIComponent(normalizedStudentId)}${yearParam}`);
        setLedgerData(data);
      } catch (err) {
        console.error('Error fetching ledger:', err);
        setLedgerData(null);
      } finally {
        setLoading(false);
      }
    };

    fetchLedger();
  }, [studentId, activeYear]);

  // Construct chronological transaction rows
  const ledgerRows = useMemo(() => {
    if (!ledgerData) return [];

    const rows = [];
    let runningBalance = 0;

    // 1. Opening Balance Row
    const opening = Number(ledgerData.openingBalance) || 0;
    if (opening > 0) {
      runningBalance += opening;
      rows.push({
        id: 'ob',
        particulars: 'Opening Balance',
        preDues: 0,
        debitDr: opening,
        disAmount: 0,
        creditPaid: 0,
        balance: runningBalance,
        refNo: 'OB-001',
        receiptNo: '-',
        recptDate: '-',
        remarks: 'Initial Opening Balance'
      });
    }

    // Combine per-item Debits (every fee item charged — Monthly Fee, Exam
    // Fee, ECA Fee, Fine, etc. — including advance-paid upcoming months that
    // don't have a real bill yet) & Credits (payments received).
    const transactions = [];

    (ledgerData.debits || []).forEach(d => {
      if (d.type === 'debit') {
        // A fresh charge — Monthly Fee (Shrawan), Exam Fee (Ashoj), Fine
        // Charge (Month), or an advance-paid upcoming-month item.
        transactions.push({
          type: 'bill',
          date: d.date || '',
          monthIdx: d.billing_month || 0,
          id: d.id,
          particulars: d.particulars,
          amount: Number(d.amount) || 0,
          discount: 0,
          paid: 0,
          refNo: d.refNo || '-',
          receiptNo: d.receiptNo || '-',
          remarks: d.isAdvance ? 'Advance payment' : ''
        });
      } else {
        // Bill-generation-time discount recorded against a specific month's bill.
        transactions.push({
          type: 'bill-discount',
          date: d.date || '',
          monthIdx: d.billing_month || 0,
          id: d.id,
          particulars: d.particulars,
          amount: 0,
          discount: Number(d.amount) || 0,
          paid: 0,
          refNo: d.refNo || '-',
          receiptNo: '-',
          remarks: ''
        });
      }
    });

    (ledgerData.credits || []).forEach(c => {
      if (c.particulars === 'Discount') {
        // A receipt-time discount entered directly on the Collect Payment
        // screen (not tied to bill generation).
        transactions.push({
          type: 'credit-discount',
          date: c.date || '',
          id: c.id,
          particulars: 'Discount',
          amount: 0,
          discount: Number(c.amount) || 0,
          paid: 0,
          refNo: `CREDIT-${c.id}`,
          receiptNo: c.receipt_no || `REC-${c.id}`,
          remarks: c.remarks || ''
        });
      } else {
        transactions.push({
          type: 'credit',
          date: c.date || '',
          id: c.id,
          particulars: c.particulars || 'Fee Payment Collection',
          amount: 0,
          discount: 0,
          paid: Number(c.amount) || 0,
          refNo: `CREDIT-${c.id}`,
          receiptNo: c.receipt_no || `REC-${c.id}`,
          remarks: c.remarks || ''
        });
      }
    });

    // Sort by date
    transactions.sort((a, b) => {
      if (a.date && b.date) return new Date(a.date) - new Date(b.date);
      if (a.monthIdx && b.monthIdx) return a.monthIdx - b.monthIdx;
      return 0;
    });

    transactions.forEach(t => {
      const preDues = runningBalance;
      if (t.type === 'bill') {
        runningBalance += t.amount;
        rows.push({
          id: `bill-${t.id}`,
          particulars: t.particulars,
          preDues,
          debitDr: t.amount,
          disAmount: 0,
          creditPaid: 0,
          balance: runningBalance,
          refNo: t.refNo,
          receiptNo: t.receiptNo,
          recptDate: t.date ? new Date(t.date).toLocaleDateString('en-GB') : '-',
          remarks: t.remarks
        });
      } else if (t.type === 'bill-discount' || t.type === 'credit-discount') {
        runningBalance -= t.discount;
        rows.push({
          id: `disc-${t.id}`,
          particulars: t.particulars,
          preDues,
          debitDr: 0,
          disAmount: t.discount,
          creditPaid: 0,
          balance: runningBalance,
          refNo: t.refNo,
          receiptNo: t.receiptNo,
          recptDate: t.date ? new Date(t.date).toLocaleDateString('en-GB') : '-',
          remarks: t.remarks
        });
      } else {
        runningBalance -= t.paid;
        rows.push({
          id: `credit-${t.id}`,
          particulars: t.particulars,
          preDues,
          debitDr: 0,
          disAmount: 0,
          creditPaid: t.paid,
          balance: runningBalance,
          refNo: t.refNo,
          receiptNo: t.receiptNo,
          recptDate: t.date ? new Date(t.date).toLocaleDateString('en-GB') : '-',
          remarks: t.remarks
        });
      }
    });

    return rows;
  }, [ledgerData]);

  // Overall totals
  const totals = useMemo(() => {
    let totalDebit = 0;
    let totalDis = 0;
    let totalCredit = 0;

    ledgerRows.forEach(r => {
      totalDebit += r.debitDr;
      totalDis += r.disAmount;
      totalCredit += r.creditPaid;
    });

    const finalBalance = ledgerRows.length > 0 ? ledgerRows[ledgerRows.length - 1].balance : 0;

    return { totalDebit, totalDis, totalCredit, finalBalance };
  }, [ledgerRows]);

  if (loading) {
    return <Spinner container text="Loading student ledger records..." />;
  }

  return (
    <div className="ledger-scroll-wrap">
      <table className="exact-ledger-table">
        <thead>
          <tr>
            <th style={{ width: '50px', textAlign: 'center' }}>S.No</th>
            <th style={{ minWidth: '180px' }}>Particulars</th>
            <th style={{ width: '100px', textAlign: 'right' }}>Pre. Due</th>
            <th style={{ width: '110px', textAlign: 'right' }}>Debit (Dr.)</th>
            <th style={{ width: '100px', textAlign: 'right' }}>Dis. Amount</th>
            <th style={{ width: '110px', textAlign: 'right' }}>Credit (Paid)</th>
            <th style={{ width: '110px', textAlign: 'right' }}>Balance</th>
            <th style={{ width: '100px' }}>Ref. No.</th>
            <th style={{ width: '110px' }}>Receipt No.</th>
            <th style={{ width: '110px' }}>Recpt. Date</th>
            <th style={{ width: '130px' }}>Remarks</th>
          </tr>
        </thead>

        <tbody>
          {!studentId ? (
            <tr>
              <td colSpan={11} style={{ textAlign: 'center', padding: '30px', color: '#94a3b8', fontSize: '13px' }}>
                Please select a student above to view statement details.
              </td>
            </tr>
          ) : ledgerRows.length === 0 ? (
            <tr>
              <td colSpan={11} style={{ textAlign: 'center', padding: '30px', color: '#94a3b8', fontSize: '13px' }}>
                No ledger transactions found for this student.
              </td>
            </tr>
          ) : (
            ledgerRows.map((row, idx) => (
              <tr key={row.id}>
                <td style={{ textAlign: 'center', color: '#475569' }}>{idx + 1}</td>
                <td style={{ fontWeight: '600', color: '#1e293b' }}>{row.particulars}</td>
                <td style={{ textAlign: 'right', color: '#475569' }}>{row.preDues.toFixed(2)}</td>
                <td style={{ textAlign: 'right', fontWeight: '600', color: '#0088cc' }}>
                  {row.debitDr > 0 ? row.debitDr.toFixed(2) : ''}
                </td>
                <td style={{ textAlign: 'right', color: '#0088cc' }}>
                  {row.disAmount > 0 ? row.disAmount.toFixed(2) : ''}
                </td>
                <td style={{ textAlign: 'right', fontWeight: '600', color: '#00aa55' }}>
                  {row.creditPaid > 0 ? row.creditPaid.toFixed(2) : ''}
                </td>
                <td style={{ textAlign: 'right', fontWeight: '700', color: row.balance > 0 ? '#cc0000' : '#00aa55' }}>
                  {row.balance.toFixed(2)}
                </td>
                <td style={{ color: '#475569', fontSize: '12px' }}>{row.refNo}</td>
                <td style={{ color: '#475569', fontSize: '12px' }}>{row.receiptNo}</td>
                <td style={{ color: '#475569', fontSize: '12px' }}>{row.recptDate}</td>
                <td style={{ color: '#475569', fontSize: '12px' }}>{row.remarks || ''}</td>
              </tr>
            ))
          )}
        </tbody>

        {ledgerRows.length > 0 && (
          <tfoot>
            <tr>
              <th colSpan={3} style={{ textAlign: 'right', color: '#1e293b', fontSize: '12px' }}>
                TOTAL:
              </th>
              <th style={{ textAlign: 'right', color: '#0088cc' }}>
                {totals.totalDebit.toFixed(2)}
              </th>
              <th style={{ textAlign: 'right', color: '#0088cc' }}>
                {totals.totalDis.toFixed(2)}
              </th>
              <th style={{ textAlign: 'right', color: '#00aa55' }}>
                {totals.totalCredit.toFixed(2)}
              </th>
              <th style={{ textAlign: 'right', color: totals.finalBalance > 0 ? '#cc0000' : '#00aa55' }}>
                {totals.finalBalance.toFixed(2)}
              </th>
              <th colSpan={4}></th>
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
};

export default StudentLedgerTab;
