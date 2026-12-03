import React, { useMemo, useState, useEffect, useRef } from 'react';
import { useSchedule } from '@/context/ScheduleContext';
import { ArrowUp, ArrowDown, ChevronDown, ChevronUp, Menu, Check } from 'lucide-react';
import apiClient from '@/utils/apiClient';
import { Spinner } from '@/components/ui/Spinner';

const VOUCHER_COLUMNS = [
  { key: 'action',       label: 'Action',         width: 70 },
  { key: 'date',         label: 'Date',           width: 100 },
  { key: 'voucherType',  label: 'Voucher Type',   width: 130 },
  { key: 'voucherNo',    label: 'Voucher No',     width: 120 },
  { key: 'particulars',  label: 'Particulars',    width: 200 },
  { key: 'amount',       label: 'Amount',         width: 110, align: 'right' },
  { key: 'discount',     label: 'Discount',       width: 100, align: 'right' },
  { key: 'debitAmount',  label: 'Debit Amount',   width: 120, align: 'right' },
  { key: 'creditAmount', label: 'Credit Amount',  width: 120, align: 'right' },
  { key: 'balance',      label: 'Balance Amount', width: 130, align: 'right' },
  { key: 'remarks',      label: 'Remarks',        width: 140 },
  { key: 'refVoucherNo', label: 'Ref.Voucher No', width: 130 },
  { key: 'source',       label: 'Source',         width: 100 },
];

const StudentVoucherTab = ({ studentId }) => {
  const { activeYear } = useSchedule();
  const [ledgerData, setLedgerData] = useState(null);
  const [loading, setLoading] = useState(false);

  // Grid state
  const [colSearch, setColSearch] = useState({});
  const [sort, setSort] = useState({ key: '', dir: 'asc' });
  const [colMenu, setColMenu] = useState(null);
  const [showMenu, setShowMenu] = useState(false);
  const [hidden, setHidden] = useState(new Set());
  const [selIds, setSelIds] = useState(new Set());
  const menuRef = useRef(null);

  // Close menus on outside click
  useEffect(() => {
    const handler = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setShowMenu(false);
      if (!e.target.closest('[data-colmenu]')) setColMenu(null);
    };
    window.addEventListener('mousedown', handler);
    return () => window.removeEventListener('mousedown', handler);
  }, []);

  // Fetch voucher data locally whenever studentId changes
  useEffect(() => {
    const normalizedStudentId = String(studentId || '').trim();
    if (!/^\d+$/.test(normalizedStudentId)) {
      setLedgerData(null);
      return;
    }

    const fetchVoucher = async () => {
      setLoading(true);
      try {
        const yearParam = activeYear ? `?academic_year=${encodeURIComponent(activeYear)}` : '';
        const data = await apiClient.get(`/api/fee-ledger/${encodeURIComponent(normalizedStudentId)}${yearParam}`);
        setLedgerData(data);
      } catch (err) {
        console.error('Error fetching voucher:', err);
        setLedgerData(null);
      } finally {
        setLoading(false);
      }
    };

    fetchVoucher();
  }, [studentId, activeYear]);

  // Build flat voucher rows from ledger data
  const voucherRows = useMemo(() => {
    if (!ledgerData) return [];

    const rows = [];
    let runningBalance = 0;

    // Opening Balance
    const opening = Number(ledgerData.openingBalance) || 0;
    if (opening > 0) {
      runningBalance += opening;
      rows.push({
        id: 'ob',
        action: '',
        date: '-',
        voucherType: 'Opening Balance',
        voucherNo: 'OB-001',
        particulars: 'Initial Opening Balance',
        amount: opening,
        discount: 0,
        debitAmount: opening,
        creditAmount: 0,
        balance: runningBalance,
        remarks: 'Opening Balance',
        refVoucherNo: '-',
        source: 'System'
      });
    }

    // Bills & Credits combined
    const transactions = [];

    (ledgerData.bills || []).forEach(b => {
      const grossFee = (Number(b.current_fee) || 0) + (Number(b.fine_amount) || 0);
      transactions.push({
        type: 'Bill Voucher',
        date: b.bill_date || '',
        id: b.id,
        voucherNo: b.bill_no || `BILL-${b.id}`,
        particulars: `Student Monthly Bill (Month ${b.billing_month || ''})`,
        amount: grossFee,
        discount: Number(b.discount_amount) || 0,
        debit: grossFee,
        credit: 0,
        refVoucherNo: b.bill_no || `BILL-${b.id}`,
        remarks: '',
        source: 'Billing'
      });
    });

    (ledgerData.credits || []).forEach(c => {
      transactions.push({
        type: 'Receipt Voucher',
        date: c.date || '',
        id: c.id,
        voucherNo: c.receipt_no || `REC-${c.id}`,
        particulars: c.particulars || 'Fee Payment Collection',
        amount: Number(c.amount) || 0,
        discount: 0,
        debit: 0,
        credit: Number(c.amount) || 0,
        refVoucherNo: `REC-${c.id}`,
        remarks: c.remarks || '',
        source: 'Receipt'
      });
    });

    // Sort by date
    transactions.sort((a, b) => {
      if (a.date && b.date) return new Date(a.date) - new Date(b.date);
      return 0;
    });

    transactions.forEach(t => {
      const netDebit = t.debit - t.discount;
      if (netDebit > 0) {
        runningBalance += netDebit;
      } else {
        runningBalance -= t.credit;
      }

      rows.push({
        id: t.id,
        action: '',
        date: t.date ? new Date(t.date).toLocaleDateString('en-GB') : '-',
        voucherType: t.type,
        voucherNo: t.voucherNo,
        particulars: t.particulars,
        amount: t.amount,
        discount: t.discount,
        debitAmount: t.debit,
        creditAmount: t.credit,
        balance: runningBalance,
        remarks: t.remarks || '',
        refVoucherNo: t.refVoucherNo,
        source: t.source
      });
    });

    return rows;
  }, [ledgerData]);

  // Column filtering
  const filteredRows = useMemo(() => {
    return voucherRows.filter(row => {
      for (const key of Object.keys(colSearch)) {
        const q = (colSearch[key] || '').toLowerCase();
        if (!q) continue;
        const val = (row[key] ?? '').toString().toLowerCase();
        if (!val.includes(q)) return false;
      }
      return true;
    });
  }, [voucherRows, colSearch]);

  // Sorting
  const sortedRows = useMemo(() => {
    if (!sort.key) return filteredRows;
    return [...filteredRows].sort((a, b) => {
      const vA = a[sort.key] ?? '';
      const vB = b[sort.key] ?? '';
      if (vA < vB) return sort.dir === 'asc' ? -1 : 1;
      if (vA > vB) return sort.dir === 'asc' ? 1 : -1;
      return 0;
    });
  }, [filteredRows, sort]);

  // Visible columns
  const visCols = useMemo(() => {
    return VOUCHER_COLUMNS.filter(c => !hidden.has(c.key));
  }, [hidden]);

  // Overall totals
  const totals = useMemo(() => {
    let amount = 0, discount = 0, debit = 0, credit = 0;
    sortedRows.forEach(r => {
      amount += r.amount || 0;
      discount += r.discount || 0;
      debit += r.debitAmount || 0;
      credit += r.creditAmount || 0;
    });
    const finalBalance = sortedRows.length > 0 ? sortedRows[sortedRows.length - 1].balance : 0;
    return { amount, discount, debit, credit, finalBalance };
  }, [sortedRows]);

  const colMenuAction = (action, key) => {
    if (action === 'sort-asc') setSort({ key, dir: 'asc' });
    else if (action === 'sort-desc') setSort({ key, dir: 'desc' });
    else if (action === 'hide') setHidden(p => new Set(p).add(key));
    setColMenu(null);
  };

  const clearFilters = () => {
    setColSearch({});
    setSort({ key: '', dir: 'asc' });
    setShowMenu(false);
  };

  const toggleAll = () => {
    if (selIds.size === sortedRows.length && sortedRows.length > 0) setSelIds(new Set());
    else setSelIds(new Set(sortedRows.map(r => r.id)));
  };

  const toggleOne = (id) => {
    const n = new Set(selIds);
    n.has(id) ? n.delete(id) : n.add(id);
    setSelIds(n);
  };

  const btnStyle = { background: 'transparent', border: 'none', cursor: 'pointer', width: '100%', padding: '8px 12px', textAlign: 'left', fontSize: '13px', color: '#334155', display: 'flex', alignItems: 'center', gap: '8px' };

  const thStyle = (c) => ({
    padding: 0,
    borderRight: '1.5px solid #c8c8d9',
    borderBottom: '1.5px solid #c8c8d9',
    background: 'var(--gray-header, #f1f5f9)',
    fontSize: '12px',
    fontWeight: '700',
    color: '#475569',
    width: `${c.width}px`,
    minWidth: `${c.width}px`,
    textTransform: 'uppercase',
    fontFamily: '"IBM Plex Sans", sans-serif',
    position: 'relative'
  });

  const tdStyle = (c, bg) => ({
    padding: '10px 12px',
    borderRight: '1.5px solid #c8c8d9',
    borderBottom: '1.5px solid #c8c8d9',
    fontSize: '13px',
    color: '#2D3333',
    background: bg,
    width: `${c.width}px`,
    minWidth: `${c.width}px`,
    fontFamily: '"IBM Plex Sans", sans-serif',
    textAlign: c.align || 'left'
  });

  const formatNum = (v) => {
    if (v === undefined || v === null || v === 0) return '';
    return Number(v).toFixed(2);
  };

  const getCellVal = (row, key) => {
    const val = row[key];
    if (['amount', 'discount', 'debitAmount', 'creditAmount', 'balance'].includes(key)) {
      return formatNum(val);
    }
    return val ?? '';
  };

  if (loading) {
    return <Spinner container text="Loading student voucher transactions..." />;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      <div className="data-table-wrap" style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
        <div className="data-table-container" style={{ flex: 1, overflowX: 'auto', overflowY: 'auto', overscrollBehavior: 'contain', background: '#fff', border: '1.5px solid #cbd5e1', borderRadius: '4px' }}>
          <table className="data-table" style={{ tableLayout: 'fixed', borderCollapse: 'separate', borderSpacing: 0, width: 'max-content' }}>
            <thead style={{ position: 'sticky', top: 0, zIndex: 80 }}>
              {/* Header row 1: column labels with sort chevrons */}
              <tr style={{ background: '#f1f5f9' }}>
                <th style={{
                  position: 'sticky', left: 0, width: '40px', textAlign: 'center',
                  background: '#f1f5f9', zIndex: 81,
                  borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', padding: '10px 0'
                }}>
                  <input
                    type="checkbox"
                    style={{ accentColor: 'var(--primary)' }}
                    checked={selIds.size === sortedRows.length && sortedRows.length > 0}
                    onChange={toggleAll}
                  />
                </th>
                {visCols.map(col => (
                  <th key={col.key} data-colmenu style={thStyle(col)}>
                    <div
                      onClick={() => setColMenu(p => p === col.key ? null : col.key)}
                      style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '7px 8px', cursor: 'pointer' }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                        {sort.key === col.key && (sort.dir === 'asc' ? <ArrowUp size={11} color="var(--primary)" /> : <ArrowDown size={11} color="var(--primary)" />)}
                        {col.label}
                      </span>
                      {colMenu === col.key ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                    </div>
                    {colMenu === col.key && (
                      <div style={{
                        position: 'absolute', top: '100%', left: 0,
                        background: '#fff', border: '1px solid #e2e8f0', borderRadius: '4px',
                        boxShadow: '0 6px 20px rgba(0,0,0,0.12)', minWidth: '170px', zIndex: 999, overflow: 'hidden'
                      }}>
                        {[['↑', 'Sort Ascending', 'sort-asc'], ['↓', 'Sort Descending', 'sort-desc'], ['✕', 'Hide Column', 'hide']].map(([ic, lb, ac]) => (
                          <button
                            key={ac}
                            onClick={() => colMenuAction(ac, col.key)}
                            style={btnStyle}
                            onMouseEnter={e => e.currentTarget.style.background = '#f0f9ff'}
                            onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                          >
                            <span style={{ width: '16px', textAlign: 'center', color: 'var(--primary)', fontWeight: '700' }}>{ic}</span>{lb}
                          </button>
                        ))}
                      </div>
                    )}
                  </th>
                ))}
                {/* Hamburger menu column */}
                <th rowSpan={2} style={{
                  position: 'sticky', right: 0, width: '40px',
                  background: '#f8fafc', borderBottom: '2px solid #cbd5e1',
                  borderLeft: '1px solid #cbd5e1', zIndex: 30, padding: 0
                }}>
                  <div ref={menuRef} style={{ position: 'relative' }}>
                    <button
                      onClick={() => setShowMenu(p => !p)}
                      style={{
                        background: 'transparent', border: 'none', cursor: 'pointer',
                        width: '40px', height: '100%', minHeight: '34px',
                        display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#475569'
                      }}
                    >
                      <Menu size={18} />
                    </button>
                    {showMenu && (
                      <div style={{
                        position: 'absolute', top: '100%', right: 0,
                        background: '#fff', border: '1px solid #a1a1aa', borderRadius: '4px',
                        boxShadow: '2px 2px 8px rgba(0,0,0,0.15)',
                        width: '240px', maxHeight: '420px', overflowY: 'auto', zIndex: 999
                      }}>
                        <button
                          onClick={clearFilters}
                          style={btnStyle}
                          onMouseEnter={e => e.currentTarget.style.background = '#f0f9ff'}
                          onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                        >Clear all filters</button>
                        <div style={{
                          padding: '8px 12px', fontSize: '11px', fontWeight: '700',
                          color: '#64748b', textTransform: 'uppercase',
                          borderBottom: '1px solid #e2e8f0', background: '#f8fafc', borderTop: '1px solid #e2e8f0'
                        }}>Columns:</div>
                        {VOUCHER_COLUMNS.map(col => (
                          <button
                            key={col.key}
                            style={{ ...btnStyle, color: hidden.has(col.key) ? '#94a3b8' : '#1e293b', borderBottom: '1px solid #f1f5f9' }}
                            onClick={() => setHidden(p => { const n = new Set(p); n.has(col.key) ? n.delete(col.key) : n.add(col.key); return n; })}
                            onMouseEnter={e => e.currentTarget.style.background = '#f0f9ff'}
                            onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                          >
                            <div style={{
                              width: '15px', height: '15px',
                              border: '1px solid #cbd5e1', borderRadius: '3px',
                              display: 'flex', alignItems: 'center', justifyContent: 'center',
                              background: hidden.has(col.key) ? '#f1f5f9' : 'var(--primary)',
                              borderColor: hidden.has(col.key) ? '#cbd5e1' : 'var(--primary)', flexShrink: 0
                            }}>
                              {!hidden.has(col.key) && <Check size={10} color="#fff" />}
                            </div>
                            {col.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </th>
              </tr>

              {/* Header row 2: per-column filter inputs */}
              <tr style={{ background: '#f8fafc' }}>
                <th style={{
                  position: 'sticky', left: 0, width: '40px', background: '#f8fafc', zIndex: 21,
                  borderRight: '1px solid #cbd5e1', borderBottom: '2px solid #cbd5e1'
                }}></th>
                {visCols.map(col => (
                  <th key={col.key + '-s'} style={{
                    padding: '4px',
                    borderBottom: '2px solid #cbd5e1',
                    borderRight: '1px solid #cbd5e1'
                  }}>
                    <input
                      type="text"
                      value={colSearch[col.key] || ''}
                      onChange={e => setColSearch(p => ({ ...p, [col.key]: e.target.value }))}
                      style={{
                        width: '100%', height: '24px',
                        border: '1px solid #cbd5e1', borderRadius: '2px',
                        padding: '0 4px', fontSize: '13px',
                        fontFamily: '"IBM Plex Sans", sans-serif', outline: 'none'
                      }}
                    />
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {!studentId ? (
                <tr>
                  <td colSpan={visCols.length + 2} style={{ textAlign: 'center', padding: '50px', color: '#94a3b8', fontSize: '13px' }}>
                    Please select a student above to view voucher details.
                  </td>
                </tr>
              ) : sortedRows.length === 0 ? (
                <tr>
                  <td colSpan={visCols.length + 2} style={{ textAlign: 'center', padding: '50px', color: '#94a3b8', fontSize: '13px' }}>
                    No voucher transactions found for this student.
                  </td>
                </tr>
              ) : (
                sortedRows.map((row, idx) => {
                  const sel = selIds.has(row.id);
                  const bg = sel ? '#e0f2fe' : (idx % 2 === 0 ? '#fff' : '#f9fafb');
                  return (
                    <tr key={row.id} style={{ background: bg }}>
                      <td style={{
                        position: 'sticky', left: 0, width: '40px', textAlign: 'center',
                        borderRight: '1px solid #e2e8f0', background: bg, zIndex: 10
                      }}>
                        <input
                          type="checkbox"
                          style={{ accentColor: 'var(--primary)' }}
                          checked={sel}
                          onChange={() => toggleOne(row.id)}
                        />
                      </td>
                      {visCols.map(c => (
                        <td key={c.key} style={tdStyle(c, bg)}>
                          {c.key === 'balance' ? (
                            <span style={{ fontWeight: '700', color: row.balance > 0 ? '#cc0000' : '#00aa55' }}>
                              {getCellVal(row, c.key)}
                            </span>
                          ) : c.key === 'debitAmount' ? (
                            <span style={{ fontWeight: '600', color: '#0088cc' }}>
                              {getCellVal(row, c.key)}
                            </span>
                          ) : c.key === 'creditAmount' ? (
                            <span style={{ fontWeight: '600', color: '#00aa55' }}>
                              {getCellVal(row, c.key)}
                            </span>
                          ) : c.key === 'discount' ? (
                            <span style={{ color: '#0088cc' }}>
                              {getCellVal(row, c.key)}
                            </span>
                          ) : (
                            getCellVal(row, c.key)
                          )}
                        </td>
                      ))}
                      <td style={{
                        position: 'sticky', right: 0, width: '40px',
                        borderLeft: '1px solid #e2e8f0', background: bg, zIndex: 10
                      }}></td>
                    </tr>
                  );
                })
              )}
            </tbody>

            {sortedRows.length > 0 && (
              <tfoot style={{ position: 'sticky', bottom: 0, zIndex: 80 }}>
                <tr style={{ background: 'var(--gray-header, #f1f5f9)' }}>
                  <th style={{
                    position: 'sticky', left: 0, width: '40px',
                    background: 'var(--gray-header, #f1f5f9)', zIndex: 81,
                    borderRight: '1px solid #cbd5e1', borderTop: '2px solid #cbd5e1'
                  }}></th>
                  {visCols.map(c => (
                    <th key={c.key + '-t'} style={{
                      padding: '10px 12px',
                      borderRight: '1px solid #cbd5e1', borderTop: '2px solid #cbd5e1',
                      textAlign: c.align || 'left',
                      fontSize: '13px', fontWeight: '700',
                      background: 'var(--gray-header, #f1f5f9)',
                      color: c.key === 'balance' ? (totals.finalBalance > 0 ? '#cc0000' : '#00aa55')
                           : c.key === 'debitAmount' ? '#0088cc'
                           : c.key === 'creditAmount' ? '#00aa55'
                           : c.key === 'discount' ? '#0088cc'
                           : c.key === 'amount' ? '#0088cc'
                           : '#1e293b'
                    }}>
                      {c.key === 'particulars' ? 'TOTAL:' : ''}
                      {c.key === 'amount' ? totals.amount.toFixed(2) : ''}
                      {c.key === 'discount' ? totals.discount.toFixed(2) : ''}
                      {c.key === 'debitAmount' ? totals.debit.toFixed(2) : ''}
                      {c.key === 'creditAmount' ? totals.credit.toFixed(2) : ''}
                      {c.key === 'balance' ? totals.finalBalance.toFixed(2) : ''}
                    </th>
                  ))}
                  <th style={{
                    position: 'sticky', right: 0, width: '40px',
                    background: 'var(--gray-header, #f1f5f9)',
                    borderLeft: '1px solid #cbd5e1', borderTop: '2px solid #cbd5e1'
                  }}></th>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      {/* Footer: Total Items */}
      <div style={{
        padding: '8px 16px', fontSize: '13px', color: '#475569',
        borderTop: '1px solid #e2e8f0', background: '#f8fafc',
        fontFamily: '"IBM Plex Sans", sans-serif', fontWeight: '500'
      }}>
        Total Items: {sortedRows.length}
      </div>
    </div>
  );
};

export default StudentVoucherTab;