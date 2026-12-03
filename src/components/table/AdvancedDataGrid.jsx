import React, {
  useState,
  useEffect,
  useMemo,
  useRef,
  useCallback,
} from 'react';
import {
  Search,
  ArrowUp,
  ArrowDown,
  ChevronDown,
  ChevronUp,
  Menu,
  Check,
  RotateCcw,
  SlidersHorizontal,
  FileSpreadsheet,
} from 'lucide-react';
import { exportToCSV, exportToExcel } from '../../utils/exportUtils';
import { exportToPDF } from '../../utils/pdfUtils';
import { printData } from '../../utils/printUtils';
import ExportMenu from '../ExportMenu';
import { SearchInput } from '../ui/SearchInput';
import { EntriesSelect } from '../ui/EntriesSelect';
import Pagination from '../Pagination';
import { TableSpinner } from '../ui/Spinner';
import './AdvancedDataGrid.css';

/**
 * AdvancedDataGrid — Tier 3 Excel-Grade Data Grid
 *
 * Features:
 * - Excel-style Draggable Column Width Resizing (persisted to localStorage)
 * - Dynamic Density settings (Compact / Normal / Relaxed)
 * - Column Pinning Left / Right with automatic sticky offsets
 * - Column Visibility / Hide-Show toggle dropdown
 * - Per-column Live Filtering + Global Search
 * - Multi-column / Single-column sorting
 * - Multi-row selection with bulk checkbox
 * - Export to CSV, Excel, PDF, and Print
 */
export const AdvancedDataGrid = ({
  columns = [],
  data = [],
  loading = false,
  prefKey = 'adv_grid_pref',
  rowKey = 'id',
  title = 'Data_Export',
  enableColumnResizing = true,
  enableColumnPinning = true,
  enableColumnHiding = true,
  enableFiltering = true,
  enableSorting = true,
  enableExport = true,
  enableSelection = true,
  enableGlobalSearch = false,
  enablePagination = false,
  onRowClick,
  selectedIds: controlledSelectedIds,
  onSelectionChange,
  extraToolbarLeft,
  extraToolbarRight,
  initialEntriesPerPage = 999999,
}) => {
  // ── 1. Column Preferences & Resizing State ──────────────────────
  const [hiddenCols, setHiddenCols] = useState(new Set());
  const [pinLeft, setPinLeft] = useState([]);
  const [pinRight, setPinRight] = useState([]);
  const [colWidths, setColWidths] = useState({});
  const [density, setDensity] = useState('normal'); // 'compact' | 'normal' | 'relaxed'

  // Load preferences from localStorage on mount
  useEffect(() => {
    if (!prefKey) return;
    try {
      const saved = localStorage.getItem(prefKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed.hidden)) setHiddenCols(new Set(parsed.hidden));
        if (Array.isArray(parsed.pinLeft)) setPinLeft(parsed.pinLeft);
        if (Array.isArray(parsed.pinRight)) setPinRight(parsed.pinRight);
        if (parsed.widths && typeof parsed.widths === 'object') setColWidths(parsed.widths);
        if (parsed.density) setDensity(parsed.density);
      }
    } catch (e) {
      console.error('Failed to load AdvancedDataGrid preferences', e);
    }
  }, [prefKey]);

  // Persist preferences to localStorage
  const savePreferences = useCallback(
    (newHidden, newPinL, newPinR, newWidths, newDensity) => {
      if (!prefKey) return;
      try {
        localStorage.setItem(
          prefKey,
          JSON.stringify({
            hidden: Array.from(newHidden ?? hiddenCols),
            pinLeft: newPinL ?? pinLeft,
            pinRight: newPinR ?? pinRight,
            widths: newWidths ?? colWidths,
            density: newDensity ?? density,
          })
        );
      } catch (e) {
        console.error('Failed to save grid preferences', e);
      }
    },
    [prefKey, hiddenCols, pinLeft, pinRight, colWidths, density]
  );

  // ── 2. Interactive Column Resizing ──────────────────────────────
  const resizingRef = useRef(null);

  const startResizing = useCallback(
    (colKey, startWidth, e) => {
      e.preventDefault();
      e.stopPropagation();

      const startX = e.clientX;
      resizingRef.current = { colKey, startX, startWidth };

      let animId = null;

      const onPointerMove = (moveEvent) => {
        if (!resizingRef.current) return;
        const deltaX = moveEvent.clientX - resizingRef.current.startX;
        const newW = Math.max(60, resizingRef.current.startWidth + deltaX);

        if (animId) cancelAnimationFrame(animId);
        animId = requestAnimationFrame(() => {
          setColWidths((prev) => {
            const next = { ...prev, [colKey]: newW };
            return next;
          });
        });
      };

      const onPointerUp = () => {
        if (animId) cancelAnimationFrame(animId);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);

        // Commit to localStorage
        setColWidths((latest) => {
          savePreferences(undefined, undefined, undefined, latest, undefined);
          return latest;
        });
        resizingRef.current = null;
      };

      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
    },
    [savePreferences]
  );

  // ── 3. Filters, Sorting & Pagination State ──────────────────────
  const [globalSearch, setGlobalSearch] = useState('');
  const [colFilters, setColFilters] = useState({});
  const [sortConfig, setSortConfig] = useState({ key: '', dir: 'asc' });
  const [entriesPerPage, setEntriesPerPage] = useState(initialEntriesPerPage);
  const [currentPage, setCurrentPage] = useState(1);
  const [activeColMenu, setActiveColMenu] = useState(null);
  const [showConfigMenu, setShowConfigMenu] = useState(false);
  const configMenuRef = useRef(null);

  // Internal row selection
  const [internalSelected, setInternalSelected] = useState(new Set());
  const selectedIds = controlledSelectedIds
    ? (controlledSelectedIds instanceof Set ? controlledSelectedIds : new Set(controlledSelectedIds))
    : internalSelected;

  const getRowId = useCallback(
    (row, idx) => {
      if (typeof rowKey === 'function') return rowKey(row, idx);
      return row[rowKey] ?? idx;
    },
    [rowKey]
  );

  // Close menus on outside click
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (configMenuRef.current && !configMenuRef.current.contains(e.target)) {
        setShowConfigMenu(false);
      }
      if (!e.target.closest('[data-adg-colmenu]')) {
        setActiveColMenu(null);
      }
    };
    window.addEventListener('mousedown', handleOutsideClick);
    return () => window.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  // ── 4. Process Columns (Ordering, Pinned offsets, Widths) ────────
  const processedColumns = useMemo(() => {
    const visible = columns.filter((c) => !hiddenCols.has(c.key));

    const left = [];
    const middle = [];
    const right = [];

    visible.forEach((col) => {
      if (pinLeft.includes(col.key)) left.push(col);
      else if (pinRight.includes(col.key)) right.push(col);
      else middle.push(col);
    });

    // Calculate left sticky offsets (reserve 44px for checkbox if enabled)
    let leftOffset = enableSelection ? 44 : 0;
    const computedLeft = left.map((col) => {
      const width = colWidths[col.key] || col.width || 140;
      const res = { ...col, width, stickyLeft: leftOffset };
      leftOffset += width;
      return res;
    });

    // Calculate right sticky offsets
    let rightOffset = 0;
    const computedRight = [...right]
      .reverse()
      .map((col) => {
        const width = colWidths[col.key] || col.width || 140;
        const res = { ...col, width, stickyRight: rightOffset };
        rightOffset += width;
        return res;
      })
      .reverse();

    const computedMiddle = middle.map((col) => ({
      ...col,
      width: colWidths[col.key] || col.width || 140,
    }));

    return [...computedLeft, ...computedMiddle, ...computedRight];
  }, [columns, hiddenCols, pinLeft, pinRight, colWidths, enableSelection]);

  // Helper to extract raw or formatted cell text
  const getCellRawValue = useCallback((row, key) => {
    const val = row[key];
    if (val === null || val === undefined) return '';
    return String(val);
  }, []);

  // ── 5. Data Filtering & Sorting ─────────────────────────────────
  const filteredData = useMemo(() => {
    let result = Array.isArray(data) ? data : [];

    // Global search
    if (globalSearch.trim()) {
      const q = globalSearch.toLowerCase().trim();
      result = result.filter((row) =>
        Object.values(row).some((val) => val && String(val).toLowerCase().includes(q))
      );
    }

    // Per-column filter
    const activeFilters = Object.entries(colFilters).filter(([, v]) => v && v.trim());
    if (activeFilters.length > 0) {
      result = result.filter((row) =>
        activeFilters.every(([key, filterVal]) => {
          const cellVal = getCellRawValue(row, key).toLowerCase();
          return cellVal.includes(filterVal.toLowerCase().trim());
        })
      );
    }

    // Sorting
    if (sortConfig.key) {
      const { key, dir } = sortConfig;
      result = [...result].sort((a, b) => {
        const valA = a[key];
        const valB = b[key];

        if (valA === valB) return 0;
        if (valA === null || valA === undefined) return 1;
        if (valB === null || valB === undefined) return -1;

        if (typeof valA === 'number' && typeof valB === 'number') {
          return dir === 'asc' ? valA - valB : valB - valA;
        }
        return dir === 'asc'
          ? String(valA).localeCompare(String(valB))
          : String(valB).localeCompare(String(valA));
      });
    }

    return result;
  }, [data, globalSearch, colFilters, sortConfig, getCellRawValue]);

  // ── 6. Pagination ───────────────────────────────────────────────
  const totalEntries = filteredData.length;
  const isAllEntries = entriesPerPage === 999999;
  const totalPages = isAllEntries ? 1 : Math.max(1, Math.ceil(totalEntries / entriesPerPage));

  const pagedData = useMemo(() => {
    if (isAllEntries) return filteredData;
    const start = (currentPage - 1) * entriesPerPage;
    return filteredData.slice(start, start + entriesPerPage);
  }, [filteredData, isAllEntries, currentPage, entriesPerPage]);

  // Handle Selection
  const toggleSelectAll = () => {
    const next = new Set(selectedIds);
    const currentPageIds = pagedData.map(getRowId);
    const allSelected = currentPageIds.length > 0 && currentPageIds.every((id) => next.has(id));

    if (allSelected) {
      currentPageIds.forEach((id) => next.delete(id));
    } else {
      currentPageIds.forEach((id) => next.add(id));
    }

    if (onSelectionChange) onSelectionChange(next);
    else setInternalSelected(next);
  };

  const toggleSelectRow = (id, e) => {
    e.stopPropagation();
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);

    if (onSelectionChange) onSelectionChange(next);
    else setInternalSelected(next);
  };

  // Reset page when search changes
  const handleGlobalSearch = (e) => {
    setGlobalSearch(e.target.value);
    setCurrentPage(1);
  };

  const handleColFilterChange = (key, val) => {
    setColFilters((prev) => ({ ...prev, [key]: val }));
    setCurrentPage(1);
  };

  const handleSort = (key) => {
    if (!enableSorting) return;
    setSortConfig((prev) => {
      if (prev.key === key) {
        if (prev.dir === 'asc') return { key, dir: 'desc' };
        return { key: '', dir: 'asc' };
      }
      return { key, dir: 'asc' };
    });
  };

  // ── 7. Column Pinning & Visibility Actions ──────────────────────
  const togglePinLeft = (key) => {
    setPinRight((prev) => prev.filter((k) => k !== key));
    setPinLeft((prev) => {
      const next = prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key];
      savePreferences(undefined, next, pinRight.filter((k) => k !== key), undefined, undefined);
      return next;
    });
    setActiveColMenu(null);
  };

  const togglePinRight = (key) => {
    setPinLeft((prev) => prev.filter((k) => k !== key));
    setPinRight((prev) => {
      const next = prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key];
      savePreferences(undefined, pinLeft.filter((k) => k !== key), next, undefined, undefined);
      return next;
    });
    setActiveColMenu(null);
  };

  const toggleHideCol = (key) => {
    setHiddenCols((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      savePreferences(next, undefined, undefined, undefined, undefined);
      return next;
    });
  };

  const resetAllColumns = () => {
    setHiddenCols(new Set());
    setPinLeft([]);
    setPinRight([]);
    setColWidths({});
    setColFilters({});
    setSortConfig({ key: '', dir: 'asc' });
    setGlobalSearch('');
    if (prefKey) localStorage.removeItem(prefKey);
    setShowConfigMenu(false);
  };

  // ── 8. Export Helpers ───────────────────────────────────────────
  const exportFields = useMemo(
    () =>
      processedColumns.map((col) => ({
        label: col.label,
        getValue: (row) => {
          if (col.renderText) return col.renderText(row);
          return getCellRawValue(row, col.key);
        },
      })),
    [processedColumns, getCellRawValue]
  );

  return (
    <div className={`adg-root adg-density-${density}`}>
      {/* ── Toolbar ─────────────────────────────────────────────── */}
      <div className="adg-toolbar">
        <div className="adg-toolbar-left">
          {enableGlobalSearch && (
            <SearchInput
              value={globalSearch}
              onChange={(val) => {
                setGlobalSearch(val);
                setCurrentPage(1);
              }}
              placeholder="Search table..."
              width={220}
              size="sm"
            />
          )}

          {enablePagination && (
            <EntriesSelect
              value={entriesPerPage}
              onChange={(n) => {
                setEntriesPerPage(n);
                setCurrentPage(1);
              }}
              size="sm"
            />
          )}

          {extraToolbarLeft}
        </div>

        <div className="adg-toolbar-right">
          {extraToolbarRight}

          {/* Density Switcher */}
          <div style={{ display: 'flex', border: '1px solid #cbd5e1', borderRadius: '4px', overflow: 'hidden' }}>
            {['compact', 'normal', 'relaxed'].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => {
                  setDensity(d);
                  savePreferences(undefined, undefined, undefined, undefined, d);
                }}
                title={`${d.charAt(0).toUpperCase() + d.slice(1)} row height`}
                style={{
                  height: '30px',
                  padding: '0 8px',
                  background: density === d ? '#0583ad' : '#ffffff',
                  color: density === d ? '#ffffff' : '#475569',
                  border: 'none',
                  fontSize: '11.5px',
                  fontWeight: '600',
                  cursor: 'pointer',
                  textTransform: 'capitalize',
                }}
              >
                {d}
              </button>
            ))}
          </div>

          {/* Export Menu */}
          {enableExport && (
            <ExportMenu
              onCSV={() => exportToCSV(filteredData, exportFields, title)}
              onExcel={() => exportToExcel(filteredData, exportFields, title)}
              onPDF={() => exportToPDF(filteredData, exportFields, title)}
              onPrint={() => printData(filteredData, exportFields, title)}
            />
          )}

          {/* Columns & Reset Settings Menu */}
          <div ref={configMenuRef} style={{ position: 'relative' }}>
            <button
              type="button"
              onClick={() => setShowConfigMenu((prev) => !prev)}
              title="Columns & View Settings"
              style={{
                height: '32px',
                padding: '0 10px',
                background: '#ffffff',
                border: '1px solid #cbd5e1',
                borderRadius: '4px',
                color: '#334155',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                cursor: 'pointer',
                fontSize: '13px',
              }}
            >
              <SlidersHorizontal size={15} />
              <span>Columns</span>
            </button>

            {showConfigMenu && (
              <div
                style={{
                  position: 'absolute',
                  top: '100%',
                  right: 0,
                  marginTop: '4px',
                  background: '#ffffff',
                  border: '1px solid #cbd5e1',
                  borderRadius: '6px',
                  boxShadow: '0 10px 25px -5px rgba(0,0,0,0.15)',
                  width: '230px',
                  maxHeight: '400px',
                  overflowY: 'auto',
                  zIndex: 1000,
                  padding: '6px 0',
                }}
              >
                <button
                  type="button"
                  onClick={resetAllColumns}
                  className="adg-col-menu-item"
                  style={{ color: '#ef4444', borderBottom: '1px solid #f1f5f9', paddingBottom: '8px' }}
                >
                  <RotateCcw size={14} />
                  Reset all view settings
                </button>

                <div
                  style={{
                    padding: '8px 12px 4px',
                    fontSize: '11px',
                    fontWeight: '700',
                    color: '#64748b',
                    textTransform: 'uppercase',
                  }}
                >
                  Visible Columns:
                </div>

                {columns.map((col) => {
                  const isVisible = !hiddenCols.has(col.key);
                  return (
                    <div
                      key={col.key}
                      onClick={() => toggleHideCol(col.key)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        padding: '6px 12px',
                        cursor: 'pointer',
                        fontSize: '12.5px',
                        color: isVisible ? '#1e293b' : '#94a3b8',
                        background: 'transparent',
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = '#f8fafc')}
                      onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                    >
                      <div
                        style={{
                          width: '15px',
                          height: '15px',
                          borderRadius: '3px',
                          border: `1px solid ${isVisible ? '#0583ad' : '#cbd5e1'}`,
                          background: isVisible ? '#0583ad' : '#ffffff',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        {isVisible && <Check size={11} color="#ffffff" />}
                      </div>
                      <span>{col.label}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── Table Container ───────────────────────────────────────── */}
      <div className="adg-table-wrap">
        <div className="adg-table-container">
          <table className="adg-table">
            <colgroup>
              {enableSelection && <col style={{ width: '44px' }} />}
              {processedColumns.map((col) => (
                <col key={col.key} style={{ width: `${col.width}px` }} />
              ))}
            </colgroup>

            <thead style={{ position: 'sticky', top: 0, zIndex: 30 }}>
              {/* Header Titles Row */}
              <tr>
                {enableSelection && (
                  <th
                    className="adg-th adg-sticky-left"
                    style={{ left: 0, width: '44px', textAlign: 'center', verticalAlign: 'middle' }}
                  >
                    <input
                      type="checkbox"
                      checked={
                        pagedData.length > 0 &&
                        pagedData.every((r, idx) => selectedIds.has(getRowId(r, idx)))
                      }
                      onChange={toggleSelectAll}
                      style={{ accentColor: 'var(--primary, #0583ad)', cursor: 'pointer' }}
                    />
                  </th>
                )}

                {processedColumns.map((col) => {
                  const isLeftPinned = pinLeft.includes(col.key);
                  const isRightPinned = pinRight.includes(col.key);
                  const isPinned = isLeftPinned || isRightPinned;

                  const stickyStyle = isLeftPinned
                    ? { left: col.stickyLeft }
                    : isRightPinned
                    ? { right: col.stickyRight }
                    : {};

                  return (
                    <th
                      key={col.key}
                      data-adg-colmenu
                      className={`adg-th ${isLeftPinned ? 'adg-sticky-left' : ''} ${
                        isRightPinned ? 'adg-sticky-right' : ''
                      }`}
                      style={{
                        textAlign: col.align || 'left',
                        ...stickyStyle,
                      }}
                    >
                      <div
                        className="adg-th-inner"
                        onClick={() => handleSort(col.key)}
                      >
                        <span className="adg-th-title">
                          {col.label}
                          {sortConfig.key === col.key && (
                            sortConfig.dir === 'asc' ? (
                              <ArrowUp size={12} color="var(--primary, #0583ad)" />
                            ) : (
                              <ArrowDown size={12} color="var(--primary, #0583ad)" />
                            )
                          )}
                          {isLeftPinned && <span style={{ fontSize: '10px', color: '#0583ad' }}>◀</span>}
                          {isRightPinned && <span style={{ fontSize: '10px', color: '#0583ad' }}>▶</span>}
                        </span>

                        {/* Column menu trigger */}
                        <span
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveColMenu((prev) => (prev === col.key ? null : col.key));
                          }}
                          style={{ color: '#94a3b8', padding: '2px', borderRadius: '3px' }}
                        >
                          <ChevronDown size={13} />
                        </span>
                      </div>

                      {/* Dropdown Menu for Sort / Pin / Hide */}
                      {activeColMenu === col.key && (
                        <div className="adg-col-menu">
                          <button
                            type="button"
                            className="adg-col-menu-item"
                            onClick={() => {
                              setSortConfig({ key: col.key, dir: 'asc' });
                              setActiveColMenu(null);
                            }}
                          >
                            <ArrowUp size={13} /> Sort Ascending
                          </button>
                          <button
                            type="button"
                            className="adg-col-menu-item"
                            onClick={() => {
                              setSortConfig({ key: col.key, dir: 'desc' });
                              setActiveColMenu(null);
                            }}
                          >
                            <ArrowDown size={13} /> Sort Descending
                          </button>
                          {enableColumnPinning && (
                            <>
                              <button
                                type="button"
                                className={`adg-col-menu-item ${isLeftPinned ? 'active' : ''}`}
                                onClick={() => togglePinLeft(col.key)}
                              >
                                ◀ {isLeftPinned ? 'Unpin Left' : 'Pin Left'}
                              </button>
                              <button
                                type="button"
                                className={`adg-col-menu-item ${isRightPinned ? 'active' : ''}`}
                                onClick={() => togglePinRight(col.key)}
                              >
                                ▶ {isRightPinned ? 'Unpin Right' : 'Pin Right'}
                              </button>
                            </>
                          )}
                          {enableColumnHiding && (
                            <button
                              type="button"
                              className="adg-col-menu-item"
                              onClick={() => {
                                toggleHideCol(col.key);
                                setActiveColMenu(null);
                              }}
                            >
                              ✕ Hide Column
                            </button>
                          )}
                        </div>
                      )}

                      {/* Excel Draggable Column Resize Handle */}
                      {enableColumnResizing && (
                        <div
                          className="adg-resize-handle"
                          onPointerDown={(e) => startResizing(col.key, col.width, e)}
                        />
                      )}
                    </th>
                  );
                })}
              </tr>

              {/* Per-Column Filter Input Row */}
              {enableFiltering && (
                <tr>
                  {enableSelection && (
                    <th className="adg-filter-th adg-sticky-left" style={{ left: 0 }} />
                  )}
                  {processedColumns.map((col) => {
                    const isLeftPinned = pinLeft.includes(col.key);
                    const isRightPinned = pinRight.includes(col.key);
                    const stickyStyle = isLeftPinned
                      ? { left: col.stickyLeft }
                      : isRightPinned
                      ? { right: col.stickyRight }
                      : {};

                    return (
                      <th
                        key={`${col.key}-filter`}
                        className={`adg-filter-th ${isLeftPinned ? 'adg-sticky-left' : ''} ${
                          isRightPinned ? 'adg-sticky-right' : ''
                        }`}
                        style={stickyStyle}
                      >
                        <input
                          type="text"
                          placeholder="Filter..."
                          value={colFilters[col.key] || ''}
                          onChange={(e) => handleColFilterChange(col.key, e.target.value)}
                          className="adg-col-filter-input"
                        />
                      </th>
                    );
                  })}
                </tr>
              )}
            </thead>

            {/* ── Table Body ────────────────────────────────────────── */}
            <tbody>
              {loading ? (
                <TableSpinner
                  colSpan={processedColumns.length + (enableSelection ? 1 : 0)}
                  text="Loading records..."
                  size="md"
                />
              ) : pagedData.length === 0 ? (
                <tr>
                  <td
                    colSpan={processedColumns.length + (enableSelection ? 1 : 0)}
                    style={{ textAlign: 'center', padding: '50px 0', color: '#94a3b8' }}
                  >
                    No matching records found.
                  </td>
                </tr>
              ) : (
                pagedData.map((row, idx) => {
                  const id = getRowId(row, idx);
                  const isSelected = selectedIds.has(id);
                  const rowBg = idx % 2 === 0 ? '#ffffff' : '#fcfdfd';

                  return (
                    <tr
                      key={id}
                      className={`adg-row ${isSelected ? 'adg-row-selected' : ''}`}
                      onClick={() => onRowClick && onRowClick(row, idx)}
                      style={{ cursor: onRowClick ? 'pointer' : 'default', background: rowBg }}
                    >
                      {enableSelection && (
                        <td
                          className="adg-td adg-sticky-left"
                          style={{
                            left: 0,
                            textAlign: 'center',
                            background: isSelected ? '#e0f2fe' : rowBg,
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={(e) => toggleSelectRow(id, e)}
                            style={{ accentColor: 'var(--primary, #0583ad)', cursor: 'pointer' }}
                          />
                        </td>
                      )}

                      {processedColumns.map((col) => {
                        const isLeftPinned = pinLeft.includes(col.key);
                        const isRightPinned = pinRight.includes(col.key);
                        const stickyStyle = isLeftPinned
                          ? { left: col.stickyLeft }
                          : isRightPinned
                          ? { right: col.stickyRight }
                          : {};

                        return (
                          <td
                            key={col.key}
                            className={`adg-td ${isLeftPinned ? 'adg-sticky-left' : ''} ${
                              isRightPinned ? 'adg-sticky-right' : ''
                            }`}
                            style={{
                              textAlign: col.align || 'left',
                              background: isSelected ? '#e0f2fe' : (isLeftPinned || isRightPinned ? rowBg : undefined),
                              ...stickyStyle,
                            }}
                          >
                            {col.render ? col.render(row, idx) : getCellRawValue(row, col.key)}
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

      {/* ── Footer / Pagination ─────────────────────────────────── */}
      <div className="adg-footer">
        <div>
          {enablePagination ? (
            `Showing ${totalEntries === 0 ? 0 : (currentPage - 1) * entriesPerPage + 1} to ${Math.min(
              currentPage * entriesPerPage,
              totalEntries
            )} of ${totalEntries} entries`
          ) : (
            `Total: ${totalEntries} records`
          )}
          {selectedIds.size > 0 && ` (${selectedIds.size} selected)`}
        </div>

        {enablePagination && (
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={setCurrentPage}
            showJump={true}
          />
        )}
      </div>
    </div>
  );
};

export default AdvancedDataGrid;
