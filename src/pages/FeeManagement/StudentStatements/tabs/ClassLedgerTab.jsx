import React, { useState, useEffect, useMemo } from 'react';
import { useSchedule } from '@/context/ScheduleContext';
import SearchableSelect from '@/components/SearchableSelect';
import apiClient from '@/utils/apiClient';

const NEPALI_MONTHS = [
  'Baishakh', 'Jestha', 'Ashadh', 'Shrawan',
  'Bhadau', 'Ashwin', 'Kartik', 'Mangsir',
  'Poush', 'Magh', 'Falgun', 'Chaitra'
];

const ClassLedgerTab = ({ classId, showLeft, students: studentsProp }) => {
  const { students: contextStudents, activeYear } = useSchedule();
  // Prefer the list passed down from StudentStatementPage (which already
  // resolves the left-students-inclusive fetch when showLeft is checked —
  // ScheduleContext's own `students` is always active-only). Fall back to
  // context directly so this tab still works if ever rendered standalone.
  const students = studentsProp || contextStudents;
  const [classStudents, setClassStudents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [studentLedgers, setStudentLedgers] = useState({});

  // ---- Month filter state (default = current Nepali month) ----
  const getCurrentNepaliMonth = () => {
    // Rough Gregorian→Nepali mapping: Baisakh starts ~mid-April
    // Month offsets: Jan=Poush(9), Feb=Magh(10), Mar=Falgun(11), Apr=Chaitra(12)/Baisakh(1),
    // May=Jestha(2), Jun=Ashadh(3), Jul=Shrawan(4), Aug=Bhadau(5), Sep=Ashwin(6),
    // Oct=Kartik(7), Nov=Mangsir(8), Dec=Poush(9)
    const gregorianMonth = new Date().getMonth(); // 0-based
    const mapping = [9, 10, 11, 0, 1, 2, 3, 4, 5, 6, 7, 8]; // Jan(0)→Poush(9) etc.
    return NEPALI_MONTHS[mapping[gregorianMonth]];
  };

  // Read URL params first, fall back to current Nepali month
  const getInitialMonth = (paramName) => {
    const params = new URLSearchParams(window.location.search);
    const val = params.get(paramName);
    if (val && NEPALI_MONTHS.includes(val)) return val;
    return getCurrentNepaliMonth();
  };

  const [fromMonth, setFromMonth] = useState(() => getInitialMonth('fromMonth'));
  const [toMonth, setToMonth] = useState(() => getInitialMonth('toMonth'));

  // Write month selections to URL query string for deep linking
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (fromMonth) params.set('fromMonth', fromMonth);
    else params.delete('fromMonth');
    if (toMonth) params.set('toMonth', toMonth);
    else params.delete('toMonth');
    window.history.replaceState(null, '', `${window.location.pathname}?${params}`);
  }, [fromMonth, toMonth]);

  // Filter students for the selected class, honoring "Show Left Student".
  useEffect(() => {
    let list = students || [];
    if (!showLeft) {
      list = list.filter(s => s.status !== 'left' && s.status !== 'passout');
    }
    if (classId && classId !== 'all') {
      list = list.filter(s => (s.class_id || '').toString() === classId);
    }
    setClassStudents(list);
  }, [classId, students, showLeft]);

  // Fetch ledger for each student in the class (to compute real financial data)
  useEffect(() => {
    if (classStudents.length === 0) {
      setStudentLedgers({});
      return;
    }

    const fetchAll = async () => {
      setLoading(true);
      const ledgers = {};
      const yearParam = activeYear ? `?academic_year=${encodeURIComponent(activeYear)}` : '';

      try {
        const promises = classStudents.map(async (s) => {
          try {
            const data = await apiClient.get(`/api/fee-ledger/${s.id}${yearParam}`);
            ledgers[s.id] = data;
          } catch (e) {
            // skip individual failures
          }
        });
        await Promise.all(promises);
      } catch (err) {
        console.error('Error fetching class ledgers:', err);
      }

      setStudentLedgers(ledgers);
      setLoading(false);
    };

    fetchAll();
  }, [classStudents, activeYear]);

  // Compute month range indices for filtering
  const fromIdx = NEPALI_MONTHS.indexOf(fromMonth); // 0-based
  const toIdx = NEPALI_MONTHS.indexOf(toMonth);

  // Build summary rows with real financial data, filtered by month range
  const summaryRows = useMemo(() => {
    return classStudents.map(s => {
      const ledger = studentLedgers[s.id];
      const displayName = s.name || `${s.first_name || ''} ${s.last_name || ''}`.trim();
      const nameWithStatus = (s.status === 'left' || s.status === 'passout') ? `${displayName} (L)` : displayName;

      if (!ledger) {
        return {
          id: s.id,
          rollNo: s.roll_no || '—',
          name: nameWithStatus,
          regdNo: s.registration_no || '—',
          opening: 0,
          feeAmount: 0,
          discount: 0,
          paidAmount: 0,
          balance: 0
        };
      }

      const opening = Number(ledger.openingBalance) || 0;

      const isInMonthRange = (monthValue) => {
        if (fromIdx < 0 || toIdx < 0) return true;
        const m = (Number(monthValue) || 0) - 1;
        if (fromIdx <= toIdx) return m >= fromIdx && m <= toIdx;
        return m >= fromIdx || m <= toIdx;
      };

      let totalFee = 0;
      let totalDiscount = 0;
      (ledger.debits || []).forEach(debit => {
        if (!isInMonthRange(debit.billing_month)) return;
        if (debit.type === 'debit') totalFee += Number(debit.amount) || 0;
        if (debit.type === 'credit') totalDiscount += Number(debit.amount) || 0;
      });

      const credits = (ledger.credits || []);
      let totalPaid = 0;
      credits.forEach(c => {
        const paymentMonth = c.date ? Number(String(c.date).split('-')[1]) : 0;
        if (paymentMonth && !isInMonthRange(paymentMonth)) return;
        if (c.particulars === 'Discount') totalDiscount += Number(c.amount) || 0;
        else totalPaid += Number(c.amount) || 0;
      });

      const balance = opening + totalFee - totalDiscount - totalPaid;

      return {
        id: s.id,
        rollNo: s.roll_no || '—',
        name: nameWithStatus,
        regdNo: s.registration_no || '—',
        opening,
        feeAmount: totalFee,
        discount: totalDiscount,
        paidAmount: totalPaid,
        balance
      };
    });
  }, [classStudents, studentLedgers, fromIdx, toIdx]);

  // Class-wide totals
  const classTotals = useMemo(() => {
    let opening = 0, fee = 0, discount = 0, paid = 0, balance = 0;
    summaryRows.forEach(r => {
      opening += r.opening;
      fee += r.feeAmount;
      discount += r.discount;
      paid += r.paidAmount;
      balance += r.balance;
    });
    return { opening, fee, discount, paid, balance };
  }, [summaryRows]);

  const monthOptions = NEPALI_MONTHS.map(m => ({ value: m, label: m }));

  const columns = [
    'S.No.', 'Roll', 'Student Name', 'Regd No.', 'Opening', 'Fee Amount', 'Discount', 'Paid Amount', 'Balance'
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>

      {/* ── FROZEN ROW 2: Month filter bar (does not scroll) ── */}
      <div
        className="statement-filter-bar"
        style={{
          flexShrink: 0,
          padding: '8px 0 10px 0',
          borderBottom: '1.5px solid #e2e8f0',
          marginBottom: '0',
          background: '#fff',
        }}
      >
        <div className="filter-item" style={{ minWidth: '160px' }}>
          <label className="filter-label">FROM MONTH<span className="req">*</span></label>
          <SearchableSelect
            options={monthOptions}
            value={fromMonth}
            onChange={setFromMonth}
            placeholder=""
          />
        </div>
        <div className="filter-item" style={{ minWidth: '160px' }}>
          <label className="filter-label">TO MONTH<span className="req">*</span></label>
          <SearchableSelect
            options={monthOptions}
            value={toMonth}
            onChange={setToMonth}
            placeholder=""
          />
        </div>
        <div style={{ display: 'flex', alignItems: 'flex-end', paddingBottom: '2px' }}>
          <span style={{ fontSize: '13px', color: '#475569', fontWeight: '500' }}>
            Showing summary for <strong style={{ color: '#0f172a' }}>{classStudents.length}</strong> student(s)
            {fromMonth && toMonth ? ` — ${fromMonth} to ${toMonth}` : ''}
          </span>
        </div>
      </div>

      {loading ? (
        <div style={{ padding: '30px', textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
          Loading class ledger data...
        </div>
      ) : (
        /* ── SCROLLABLE AREA: table with sticky thead ── */
        <div className="ledger-scroll-wrap" style={{ flex: 1, minHeight: 0, marginTop: '0' }}>
          <table className="exact-ledger-table">
            {/* ── FROZEN ROW 3: Table column headings ── */}
            <thead>
              <tr>
                {columns.map((col, idx) => (
                  <th
                    key={idx}
                    style={{
                      textAlign: ['Opening', 'Fee Amount', 'Discount', 'Paid Amount', 'Balance'].includes(col) ? 'right' : 'left',
                      whiteSpace: 'nowrap',
                      position: 'sticky',
                      top: 0,
                      zIndex: 5,
                      background: 'var(--gray-header, #f8fafc)',
                    }}
                  >
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {summaryRows.length === 0 ? (
                <tr>
                  <td colSpan={columns.length} style={{ textAlign: 'center', padding: '36px 20px', color: '#94a3b8', fontSize: '13px' }}>
                    No students found for the selected class filter.
                  </td>
                </tr>
              ) : (
                summaryRows.map((row, idx) => (
                  <tr key={row.id}>
                    <td style={{ textAlign: 'center', color: '#64748b' }}>{idx + 1}</td>
                    <td style={{ color: '#475569' }}>{row.rollNo}</td>
                    <td style={{ fontWeight: '600', color: '#1e293b' }}>{row.name}</td>
                    <td style={{ color: '#475569' }}>{row.regdNo}</td>
                    <td style={{ textAlign: 'right', color: '#475569' }}>{row.opening.toFixed(2)}</td>
                    <td style={{ textAlign: 'right', color: '#2563eb', fontWeight: '600' }}>{row.feeAmount.toFixed(2)}</td>
                    <td style={{ textAlign: 'right', color: '#059669' }}>{row.discount.toFixed(2)}</td>
                    <td style={{ textAlign: 'right', color: '#059669', fontWeight: '600' }}>{row.paidAmount.toFixed(2)}</td>
                    <td style={{ textAlign: 'right', fontWeight: '700', color: row.balance > 0 ? '#cc0000' : '#059669' }}>{row.balance.toFixed(2)}</td>
                  </tr>
                ))
              )}
            </tbody>
            {summaryRows.length > 0 && (
              <tfoot>
                <tr>
                  <th colSpan={4} style={{ textAlign: 'right', color: '#1e293b', fontSize: '12px' }}>TOTAL:</th>
                  <th style={{ textAlign: 'right', color: '#475569' }}>{classTotals.opening.toFixed(2)}</th>
                  <th style={{ textAlign: 'right', color: '#2563eb' }}>{classTotals.fee.toFixed(2)}</th>
                  <th style={{ textAlign: 'right', color: '#059669' }}>{classTotals.discount.toFixed(2)}</th>
                  <th style={{ textAlign: 'right', color: '#059669' }}>{classTotals.paid.toFixed(2)}</th>
                  <th style={{ textAlign: 'right', color: classTotals.balance > 0 ? '#cc0000' : '#059669', fontWeight: '700' }}>
                    {classTotals.balance.toFixed(2)}
                  </th>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      )}
    </div>
  );
};

export default ClassLedgerTab;
