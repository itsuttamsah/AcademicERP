import React, { useState, useMemo, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { RefreshCw, ChevronDown, ChevronUp, Menu, Ban, ArrowUp, ArrowDown, Check, Printer } from 'lucide-react';
import AlertModal from '@/components/AlertModal';
import NepaliDatePicker from '@/components/NepaliDatePicker';
import ExportMenu from '@/components/ExportMenu';
import { exportToCSV, exportToExcel } from '@/utils/exportUtils';
import { exportToPDF } from '@/utils/pdfUtils';
import { printData } from '@/utils/printUtils';
import apiClient from '@/utils/apiClient';
import { TableSpinner } from '@/components/ui/Spinner';
import './FeeReturnsCollectionTab.css';

const ALL_COLUMNS = [
  { key: 'sno', label: 'S.No', width: 55 },
  { key: 'date', label: 'Date', width: 100 },
  { key: 'paidUptoMonth', label: 'PaidUpToMonth', width: 120 },
  { key: 'regdNo', label: 'Regd No', width: 90 },
  { key: 'name', label: 'Name', width: 170 },
  { key: 'rollNo', label: 'Roll No', width: 80 },
  { key: 'class', label: 'Class', width: 100 },
  { key: 'section', label: 'Section', width: 90 },
  { key: 'refNo', label: 'Ref.No', width: 100 },
  { key: 'recNo', label: 'Rec.No', width: 120 },
  { key: 'amount', label: 'Amount', width: 100, numeric: true },
  { key: 'discountAmt', label: 'Discount Amt.', width: 110, numeric: true },
  { key: 'fineAmt', label: 'Fine Amt.', width: 100, numeric: true },
  { key: 'fatherName', label: 'Father Name', width: 160 },
  { key: 'contactNo', label: 'Contact No', width: 140 },
  { key: 'address', label: 'Address', width: 140 },
  { key: 'dob', label: 'DOB(B.S.)', width: 100 },
  { key: 'user', label: 'User', width: 110 },
  { key: 'narration', label: 'Narration', width: 220 },
  { key: 'receiptAs', label: 'Receipt As', width: 120 },
  { key: 'cancelRemarks', label: 'Cancel Remarks', width: 180 },
  { key: 'cancelDateTime', label: 'Cancel DateTime', width: 150 },
  { key: 'cancelBy', label: 'Cancel By', width: 110 },
  { key: 'academicYear', label: 'Academic Year', width: 110 },
  { key: 'logDateTime', label: 'LogDateTime', width: 150 },
  { key: 'isNewStudent', label: 'Is New Student', width: 120 },
  { key: 'ledgerPanaNo', label: 'Ledger PanaNo', width: 120 }
];

const PREF_KEY = 'frc_grid_prefs';

const FeeReturnsCollectionTab = () => {
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [recNoFrom, setRecNoFrom] = useState('');
  const [recNoTo, setRecNoTo] = useState('');
  const [showCancelOnly, setShowCancelOnly] = useState(false);

  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState([]);
  const [alertModal, setAlertModal] = useState({ show: false, type: 'success', title: '', message: '', onConfirm: null, showCancel: false, confirmText: 'Okay', cancelText: 'Cancel' });
  const closeAlertModal = () => setAlertModal(prev => ({ ...prev, show: false }));

  // Grid state
  const [hidden, setHidden] = useState(new Set());
  const [pinL, setPinL] = useState(['sno', 'date', 'name']);
  const [pinR, setPinR] = useState([]);
  const [colSearch, setColSearch] = useState({});
  const [sort, setSort] = useState({ key: '', dir: 'asc' });
  const [selIds, setSelIds] = useState(new Set());
  const [showMenu, setShowMenu] = useState(false);
  const [menuPosition, setMenuPosition] = useState({ top: 0, left: 0 });
  const [colMenu, setColMenu] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');

  const menuRef = useRef(null);
  const menuButtonRef = useRef(null);
  const menuPopupRef = useRef(null);

  // Load preferences
  useEffect(() => {
    const saved = localStorage.getItem(PREF_KEY);
    if (saved) {
      try {
        const { hidden: h, pinL: l, pinR: r } = JSON.parse(saved);
        if (h) setHidden(new Set(h));
        if (l) setPinL(l);
        if (r) setPinR(r);
      } catch (e) { /* ignore */ }
    }
  }, []);

  // Click-outside handler
  useEffect(() => {
    const h = (e) => {
      if (
        menuRef.current &&
        !menuRef.current.contains(e.target) &&
        !menuPopupRef.current?.contains(e.target)
      ) setShowMenu(false);
      if (!e.target.closest('[data-colmenu]')) setColMenu(null);
    };
    window.addEventListener('mousedown', h);
    return () => window.removeEventListener('mousedown', h);
  }, []);

  const toggleConfigMenu = () => {
    if (showMenu) {
      setShowMenu(false);
      return;
    }
    const rect = menuButtonRef.current?.getBoundingClientRect();
    if (rect) {
      const menuWidth = 240;
      const viewportPadding = 8;
      setMenuPosition({
        top: rect.bottom + 4,
        left: Math.max(viewportPadding, Math.min(
          rect.right - menuWidth,
          window.innerWidth - menuWidth - viewportPadding
        )),
      });
    }
    setShowMenu(true);
  };

  // Visible columns with sticky offsets
  const visCols = useMemo(() => {
    const base = ALL_COLUMNS.filter(c => !hidden.has(c.key));
    let left = [], right = [], mid = [];
    base.forEach(c => {
      if (pinL.includes(c.key)) left.push(c);
      else if (pinR.includes(c.key)) right.push(c);
      else mid.push(c);
    });
    let curL = 40;
    left = left.map(c => { const r = { ...c, sl: curL }; curL += (c.width || 150); return r; });
    let curR = 40;
    right = [...right].reverse().map(c => { const r = { ...c, sr: curR }; curR += (c.width || 150); return r; }).reverse();
    return [...left, ...mid, ...right];
  }, [hidden, pinL, pinR]);

  const handleLoad = () => {
    setLoading(true);
    const params = {};
    if (fromDate) params.from = fromDate;
    if (toDate) params.to = toDate;
    if (recNoFrom) params.recNoFrom = recNoFrom;
    if (recNoTo) params.recNoTo = recNoTo;
    if (showCancelOnly) params.cancelOnly = 'true';

    apiClient.get('/api/fee-returns', { params })
      .then(data => {
        const withSno = (data.rows || []).map((r, idx) => ({ ...r, sno: idx + 1 }));
        setRows(withSno);
        setLoaded(true);
        setSelIds(new Set());
      })
      .catch(() => {
        setAlertModal({ show: true, type: 'danger', title: 'Load Failed', message: 'Could not load fee return collection records.', showCancel: false, confirmText: 'Okay', onConfirm: null });
      })
      .finally(() => setLoading(false));
  };

  const handleCancelSelected = () => {
    const targets = rows.filter(r => selIds.has(r.id) && !r.isCancelled);
    if (targets.length === 0) {
      setAlertModal({ show: true, type: 'danger', title: 'Nothing to Cancel', message: 'Select at least one non-cancelled return first.', showCancel: false, confirmText: 'Okay', onConfirm: null });
      return;
    }
    setAlertModal({
      show: true, type: 'danger',
      title: `Cancel ${targets.length} Return${targets.length > 1 ? 's' : ''}?`,
      message: 'This restores the returned amount back onto the student\'s balance. This cannot be undone.',
      showCancel: true, confirmText: 'Cancel Return', cancelText: 'Back',
      onConfirm: async () => {
        for (const row of targets) {
          try {
            await apiClient.put(`/api/fee-returns/${row.id}/cancel`, {
              cancel_remarks: 'Cancelled from Fee Return Collection'
            });
          } catch (e) { /* continue */ }
        }
        handleLoad();
      }
    });
  };

  const colMenuAction = (action, key) => {
    if (action === 'sort-asc') setSort({ key, dir: 'asc' });
    else if (action === 'sort-desc') setSort({ key, dir: 'desc' });
    else if (action === 'hide') setHidden(p => new Set(p).add(key));
    else if (action === 'pin-left') { setPinR(p => p.filter(k => k !== key)); setPinL(p => p.includes(key) ? p.filter(k => k !== key) : [...p, key]); }
    else if (action === 'pin-right') { setPinL(p => p.filter(k => k !== key)); setPinR(p => p.includes(key) ? p.filter(k => k !== key) : [...p, key]); }
    setColMenu(null);
  };

  const clearFilters = () => {
    setColSearch({});
    setSort({ key: '', dir: 'asc' });
    setSearchTerm('');
    setShowMenu(false);
  };

  const savePrefs = () => {
    localStorage.setItem(PREF_KEY, JSON.stringify({ hidden: Array.from(hidden), pinL, pinR }));
    setAlertModal({ show: true, type: 'success', title: 'Saved', message: 'Column preferences saved!', showCancel: false, confirmText: 'Okay', onConfirm: null });
    setShowMenu(false);
  };

  // Filtering + sorting (all data visible at once)
  const filtered = useMemo(() => {
    let result = [...rows];
    // Global search
    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      result = result.filter(r => Object.values(r).some(v => String(v || '').toLowerCase().includes(q)));
    }
    // Per-column filters
    Object.entries(colSearch).forEach(([key, val]) => {
      if (!val) return;
      result = result.filter(r => String(r[key] ?? '').toLowerCase().includes(val.toLowerCase()));
    });
    // Sort
    if (sort.key) {
      const col = ALL_COLUMNS.find(c => c.key === sort.key);
      result.sort((a, b) => {
        const av = a[sort.key], bv = b[sort.key];
        let cmp;
        if (col?.numeric) cmp = Number(av || 0) - Number(bv || 0);
        else cmp = String(av ?? '').localeCompare(String(bv ?? ''));
        return sort.dir === 'asc' ? cmp : -cmp;
      });
    }
    return result;
  }, [rows, searchTerm, colSearch, sort]);

  const toggleAll = () => {
    if (selIds.size === filtered.length && filtered.length > 0) setSelIds(new Set());
    else setSelIds(new Set(filtered.map(s => s.id)));
  };
  const toggleOne = (id) => { const n = new Set(selIds); n.has(id) ? n.delete(id) : n.add(id); setSelIds(n); };
  const setCol = (k, v) => { setColSearch(p => ({ ...p, [k]: v })); };

  const fmt = (n) => Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  // Export helpers
  const exportCols = visCols.map(c => ({ label: c.label, key: c.key, getValue: (r) => r[c.key] || '' }));
  const handleExportCSV = (data, title) => exportToCSV(data, exportCols, title);
  const handleExportExcel = (data, title) => exportToExcel(data, exportCols, title);
  const handleExportPDF = (data, title) => exportToPDF(data, exportCols, title);
  const handlePrint = (data, title) => printData(data, exportCols, title);

  const iconBtn = { background: '#fff', border: '1px solid #cbd5e1', borderRadius: '4px', cursor: 'pointer', padding: '7px', display: 'flex', alignItems: 'center', justifyContent: 'center' };
  const thStyle = (c, extra = {}) => ({
    padding: 0, borderRight: '1.5px solid #c8c8d9', borderBottom: '1.5px solid #c8c8d9',
    background: 'var(--gray-header, #f1f5f9)', fontSize: '12px', fontWeight: '700', color: '#475569',
    width: `${c.width || 150}px`, minWidth: `${c.width || 150}px`,
    zIndex: extra.position === 'sticky' ? 25 : 10, textTransform: 'uppercase',
    fontFamily: '"IBM Plex Sans", sans-serif', ...extra,
    ...(pinL.includes(c.key) ? { position: 'sticky', left: c.sl } : {}),
    ...(pinR.includes(c.key) ? { position: 'sticky', right: c.sr } : {})
  });
  const tdStyle = (c, bg, extra = {}) => ({
    padding: '12px 16px', borderRight: '1.5px solid #c8c8d9', borderBottom: '1.5px solid #c8c8d9',
    fontSize: '14px', color: '#2D3333', background: bg,
    width: `${c.width || 150}px`, minWidth: `${c.width || 150}px`,
    zIndex: extra.position === 'sticky' ? 15 : 1,
    fontFamily: '"IBM Plex Sans", sans-serif', ...extra,
    ...(pinL.includes(c.key) ? { position: 'sticky', left: c.sl } : {}),
    ...(pinR.includes(c.key) ? { position: 'sticky', right: c.sr } : {}),
    ...(c.numeric ? { textAlign: 'right' } : {})
  });

  // Calculate style for filter row columns to completely avoid overlapping/bleeding
  const getFilterThStyle = (col) => {
    const isPinned = pinL.includes(col.key) || pinR.includes(col.key);
    return {
      padding: '4px',
      borderBottom: '2px solid #cbd5e1',
      borderRight: '1px solid #cbd5e1',
      background: isPinned ? '#f8fafc' : '#fff',
      position: isPinned ? 'sticky' : 'relative',
      zIndex: isPinned ? 22 : 5,
      ...(pinL.includes(col.key) ? { left: col.sl } : {}),
      ...(pinR.includes(col.key) ? { right: col.sr } : {})
    };
  };

  return (
    <div className="sub-tab-content" style={{ padding: '16px 20px 0 20px', fontFamily: '"IBM Plex Sans", sans-serif', background: '#fff', minHeight: 'calc(100vh - 200px)' }}>
      <AlertModal {...alertModal} onClose={closeAlertModal} />

      {/* ══════════════ FILTER BAR ══════════════ */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap', paddingBottom: '14px', borderBottom: '1px solid #e2e8f0', marginBottom: '10px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <label style={{ fontSize: '13px', fontWeight: 600, color: '#475569', whiteSpace: 'nowrap' }}>From:</label>
          <div style={{ width: '135px' }}><NepaliDatePicker value={fromDate} onChange={setFromDate} placeholder="YYYY-MM-DD" /></div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <label style={{ fontSize: '13px', fontWeight: 600, color: '#475569', whiteSpace: 'nowrap' }}>To:</label>
          <div style={{ width: '135px' }}><NepaliDatePicker value={toDate} onChange={setToDate} placeholder="YYYY-MM-DD" /></div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <label style={{ fontSize: '13px', fontWeight: 600, color: '#475569', whiteSpace: 'nowrap' }}>Rec. No From:</label>
          <input type="text" value={recNoFrom} onChange={e => setRecNoFrom(e.target.value)} placeholder="From..." style={{ height: '32px', border: '1px solid #cbd5e1', borderRadius: '4px', padding: '0 8px', fontSize: '13px', width: '100px' }} />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <label style={{ fontSize: '13px', fontWeight: 600, color: '#475569', whiteSpace: 'nowrap' }}>To:</label>
          <input type="text" value={recNoTo} onChange={e => setRecNoTo(e.target.value)} placeholder="To..." style={{ height: '32px', border: '1px solid #cbd5e1', borderRadius: '4px', padding: '0 8px', fontSize: '13px', width: '100px' }} />
        </div>
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 500, cursor: 'pointer', whiteSpace: 'nowrap' }}>
          <input type="checkbox" checked={showCancelOnly} onChange={e => setShowCancelOnly(e.target.checked)} style={{ accentColor: 'var(--primary)', width: '15px', height: '15px' }} />
          Show Cancel only
        </label>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginLeft: 'auto' }}>
          <button style={iconBtn} title="Cancel selected" onClick={handleCancelSelected} disabled={selIds.size === 0}><Ban size={16} /></button>
          <button className="btn btn-success" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }} onClick={handleLoad} disabled={loading}>
            <RefreshCw size={14} className={loading ? 'spin-anim' : ''} /> {loading ? 'Loading...' : 'Load'}
          </button>
        </div>
      </div>

      {/* ══════════════ CONTROLS ROW (Without showentries segmented dropdown) ══════════════ */}
      <div className="tbl-controls" style={{ marginBottom: '0px', padding: '10px 0', background: '#fff' }}>
        <div className="tbl-controls-left" style={{ display: 'flex', gap: '15px', alignItems: 'center' }}>
          <div className="tbl-search" style={{ height: '32px' }}>
            <input type="text" placeholder="Search" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
            <div className="tbl-search-icon">
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
            </div>
          </div>
        </div>
        <div className="tbl-controls-right" style={{ display: 'flex', gap: '8px' }}>
          <ExportMenu
            onCSV={() => handleExportCSV(filtered, 'Fee_Returns')}
            onExcel={() => handleExportExcel(filtered, 'Fee_Returns')}
            onPDF={() => handleExportPDF(filtered, 'Fee_Returns')}
          />
          <button style={iconBtn} title="Print" onClick={() => handlePrint(filtered, 'Fee_Returns')}><Printer size={16} /></button>
        </div>
      </div>

      {/* ══════════════ DATA GRID ══════════════ */}
      <div className="data-table-wrap">
        <div className="data-table-container" style={{ overflowX: 'auto', maxHeight: 'calc(100vh - 300px)', minHeight: '300px', overflowY: 'auto', overscrollBehavior: 'contain' }}>
          <table className="data-table" style={{ tableLayout: 'fixed', borderCollapse: 'separate', borderSpacing: 0, width: 'max-content' }}>
            <thead style={{ position: 'sticky', top: 0, zIndex: 80 }}>
              <tr style={{ background: '#f1f5f9' }}>
                <th style={{ position: 'sticky', left: 0, width: '40px', textAlign: 'center', background: '#f1f5f9', zIndex: 81, borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', padding: '10px 0' }}>
                  <input type="checkbox" style={{ accentColor: 'var(--primary)' }} checked={selIds.size === filtered.length && filtered.length > 0} onChange={toggleAll} />
                </th>
                {visCols.map(col => (
                  <th key={col.key} data-colmenu style={thStyle(col, { position: pinL.includes(col.key) || pinR.includes(col.key) ? 'sticky' : 'relative' })}>
                    <div onClick={() => setColMenu(p => p === col.key ? null : col.key)} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '7px 8px', cursor: 'pointer' }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                        {sort.key === col.key && (sort.dir === 'asc' ? <ArrowUp size={11} color="var(--primary)" /> : <ArrowDown size={11} color="var(--primary)" />)}
                        {col.label}
                        {pinL.includes(col.key) && <span style={{ fontSize: '10px', color: 'var(--primary)' }}>◀</span>}
                        {pinR.includes(col.key) && <span style={{ fontSize: '10px', color: 'var(--primary)' }}>▶</span>}
                      </span>
                      {colMenu === col.key ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                    </div>
                    {colMenu === col.key && (
                      <div style={{ position: 'absolute', top: '100%', left: 0, background: '#fff', border: '1px solid #e2e8f0', borderRadius: '4px', boxShadow: '0 6px 20px rgba(0,0,0,0.12)', minWidth: '170px', zIndex: 999, overflow: 'hidden' }}>
                        {[['↑', 'Sort Ascending', 'sort-asc'], ['↓', 'Sort Descending', 'sort-desc'], ['✕', 'Hide Column', 'hide'], ['◀', 'Pin Left', 'pin-left'], ['▶', 'Pin Right', 'pin-right']].map(([ic, lb, ac]) => (
                          <button key={ac} onClick={() => colMenuAction(ac, col.key)} style={{ background: 'transparent', border: 'none', cursor: 'pointer', width: '100%', padding: '8px 12px', textAlign: 'left', fontSize: '13px', color: '#334155', display: 'flex', alignItems: 'center', gap: '8px' }} onMouseEnter={e => e.currentTarget.style.background = '#f0f9ff'} onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                            <span style={{ width: '16px', textAlign: 'center', color: 'var(--primary)', fontWeight: '700' }}>{ic}</span>{lb}
                          </button>
                        ))}
                      </div>
                    )}
                  </th>
                ))}
                <th rowSpan={2} style={{ position: 'sticky', right: 0, width: '40px', background: '#f8fafc', borderBottom: '2px solid #cbd5e1', borderLeft: '1px solid #cbd5e1', zIndex: 30, padding: 0 }}>
                  <div ref={menuRef} style={{ position: 'relative' }}>
                    <button ref={menuButtonRef} onClick={toggleConfigMenu} style={{ background: 'transparent', border: 'none', cursor: 'pointer', width: '40px', height: '100%', minHeight: '34px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#475569' }}><Menu size={18} /></button>
                    {showMenu && createPortal(
                      <div ref={menuPopupRef} style={{ position: 'fixed', top: menuPosition.top, left: menuPosition.left, background: '#fff', border: '1px solid #a1a1aa', borderRadius: '4px', boxShadow: '2px 2px 8px rgba(0,0,0,0.15)', width: '240px', maxHeight: '420px', overflowY: 'auto', zIndex: 9999 }}>
                        <button onClick={clearFilters} style={{ background: 'transparent', border: 'none', cursor: 'pointer', width: '100%', padding: '8px 12px', textAlign: 'left', fontSize: '13px', color: '#334155', display: 'flex', alignItems: 'center', gap: '8px' }} onMouseEnter={e => e.currentTarget.style.background = '#f0f9ff'} onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>Clear all filters</button>
                        <div style={{ borderTop: '1px solid #e2e8f0' }}>
                          <button onClick={() => { handleExportCSV(rows, 'All_Returns'); setShowMenu(false); }} style={{ background: 'transparent', border: 'none', cursor: 'pointer', width: '100%', padding: '8px 12px', textAlign: 'left', fontSize: '13px', color: '#334155', display: 'flex', alignItems: 'center', gap: '8px' }} onMouseEnter={e => e.currentTarget.style.background = '#f0f9ff'} onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>Export all data as csv</button>
                          <button onClick={() => { handleExportCSV(filtered, 'Visible_Returns'); setShowMenu(false); }} style={{ background: 'transparent', border: 'none', cursor: 'pointer', width: '100%', padding: '8px 12px', textAlign: 'left', fontSize: '13px', color: '#334155', display: 'flex', alignItems: 'center', gap: '8px' }} onMouseEnter={e => e.currentTarget.style.background = '#f0f9ff'} onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>Export visible data as csv</button>
                          <button onClick={() => { handleExportExcel(rows, 'All_Returns'); setShowMenu(false); }} style={{ background: 'transparent', border: 'none', cursor: 'pointer', width: '100%', padding: '8px 12px', textAlign: 'left', fontSize: '13px', color: '#334155', display: 'flex', alignItems: 'center', gap: '8px' }} onMouseEnter={e => e.currentTarget.style.background = '#f0f9ff'} onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>Export all data as excel</button>
                          <button onClick={() => { handleExportExcel(filtered, 'Visible_Returns'); setShowMenu(false); }} style={{ background: 'transparent', border: 'none', cursor: 'pointer', width: '100%', padding: '8px 12px', textAlign: 'left', fontSize: '13px', color: '#334155', display: 'flex', alignItems: 'center', gap: '8px' }} onMouseEnter={e => e.currentTarget.style.background = '#f0f9ff'} onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>Export visible data as excel</button>
                          <button onClick={() => { handleExportPDF(rows, 'All_Returns'); setShowMenu(false); }} style={{ background: 'transparent', border: 'none', cursor: 'pointer', width: '100%', padding: '8px 12px', textAlign: 'left', fontSize: '13px', color: '#334155', display: 'flex', alignItems: 'center', gap: '8px' }} onMouseEnter={e => e.currentTarget.style.background = '#f0f9ff'} onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>Export all data as pdf</button>
                          <button onClick={() => { handleExportPDF(filtered, 'Visible_Returns'); setShowMenu(false); }} style={{ background: 'transparent', border: 'none', cursor: 'pointer', width: '100%', padding: '8px 12px', textAlign: 'left', fontSize: '13px', color: '#334155', display: 'flex', alignItems: 'center', gap: '8px' }} onMouseEnter={e => e.currentTarget.style.background = '#f0f9ff'} onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>Export visible data as pdf</button>
                        </div>
                        <div style={{ padding: '8px 12px', fontSize: '11px', fontWeight: '700', color: '#64748b', textTransform: 'uppercase', borderBottom: '1px solid #e2e8f0', background: '#f8fafc', borderTop: '1px solid #e2e8f0' }}>Columns:</div>
                        {ALL_COLUMNS.map(col => (
                          <button key={col.key} style={{ background: 'transparent', border: 'none', cursor: 'pointer', width: '100%', padding: '8px 12px', textAlign: 'left', fontSize: '13px', color: hidden.has(col.key) ? '#94a3b8' : '#1e293b', borderBottom: '1px solid #f1f5f9', display: 'flex', alignItems: 'center', gap: '8px' }}
                            onClick={() => setHidden(p => { const n = new Set(p); n.has(col.key) ? n.delete(col.key) : n.add(col.key); return n; })}
                            onMouseEnter={e => e.currentTarget.style.background = '#f0f9ff'} onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                            <div style={{ width: '15px', height: '15px', border: '1px solid #cbd5e1', borderRadius: '3px', display: 'flex', alignItems: 'center', justifyContent: 'center', background: hidden.has(col.key) ? '#f1f5f9' : 'var(--primary)', borderColor: hidden.has(col.key) ? '#cbd5e1' : 'var(--primary)', flexShrink: 0 }}>
                              {!hidden.has(col.key) && <Check size={10} color="#fff" />}
                            </div>
                            {col.label}
                          </button>
                        ))}
                        <button onClick={savePrefs} style={{ background: 'transparent', border: 'none', cursor: 'pointer', width: '100%', padding: '8px 12px', textAlign: 'left', fontSize: '13px', fontWeight: 700, color: 'var(--primary)', borderTop: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', gap: '8px' }} onMouseEnter={e => e.currentTarget.style.background = '#f0f9ff'} onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                          Save Preferences
                        </button>
                      </div>,
                      document.body
                    )}
                  </div>
                </th>
              </tr>
              {/* Per-column filter row with robust z-index and opacity structure */}
              <tr style={{ background: '#f8fafc' }}>
                <th style={{ position: 'sticky', left: 0, width: '40px', background: '#f8fafc', zIndex: 23, borderRight: '1px solid #cbd5e1', borderBottom: '2px solid #cbd5e1' }}></th>
                {visCols.map(col => (
                  <th key={col.key + '-s'} style={getFilterThStyle(col)}>
                    <input type="text" value={colSearch[col.key] || ''} onChange={e => setCol(col.key, e.target.value)} placeholder="" style={{ width: '100%', height: '24px', border: '1px solid #cbd5e1', borderRadius: '2px', padding: '0 4px', fontSize: '13px', fontFamily: '"IBM Plex Sans", sans-serif', outline: 'none', boxSizing: 'border-box' }} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {!loaded ? (
                <tr><td colSpan={visCols.length + 2} style={{ textAlign: 'center', padding: '80px', color: '#64748b', fontSize: '15px' }}>Set your date range above and click <strong>Load</strong> to fetch records.</td></tr>
              ) : loading ? (
                <TableSpinner colSpan={visCols.length + 2} text="Loading return records..." />
              ) : filtered.length === 0 ? (
                <tr><td colSpan={visCols.length + 2} style={{ textAlign: 'center', padding: '50px', color: '#94a3b8' }}>No records match the current filters.</td></tr>
              ) : filtered.map((row, idx) => {
                const sel = selIds.has(row.id);
                const bg = row.isCancelled ? '#fef2f2' : sel ? '#e0f2fe' : (idx % 2 === 0 ? '#fff' : '#f9fafb');
                return (
                  <tr key={row.id} style={{ background: bg }}>
                    <td style={{ position: 'sticky', left: 0, width: '40px', textAlign: 'center', borderRight: '1px solid #e2e8f0', background: bg, zIndex: 10 }}>
                      <input type="checkbox" style={{ accentColor: 'var(--primary)' }} checked={sel} onChange={() => toggleOne(row.id)} disabled={row.isCancelled} />
                    </td>
                    {visCols.map(c => (
                      <td key={c.key} style={tdStyle(c, bg, pinL.includes(c.key) || pinR.includes(c.key) ? { position: 'sticky' } : {})}>
                        {c.numeric ? fmt(row[c.key]) : (row[c.key] || '—')}
                      </td>
                    ))}
                    <td style={{ position: 'sticky', right: 0, width: '40px', borderLeft: '1px solid #e2e8f0', background: bg, zIndex: 10 }}></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default FeeReturnsCollectionTab;
