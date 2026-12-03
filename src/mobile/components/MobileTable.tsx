import React, { useState } from 'react';
import { ChevronDown, ChevronUp, ChevronLeft, ChevronRight, Inbox } from 'lucide-react';
import { Spinner } from '../../components/ui/Spinner';

export interface MobileColumn<T> {
  key: string;
  header: string;
  render?: (row: T, index: number) => React.ReactNode;
  sortable?: boolean;
  align?: 'left' | 'center' | 'right';
  width?: string;
  hiddenOnMobile?: boolean; // Hide secondary columns in compact view
}

interface MobileTableProps<T> {
  columns: MobileColumn<T>[];
  data: T[];
  keyExtractor: (row: T, index: number) => string | number;
  loading?: boolean;
  emptyMessage?: string;
  onRowClick?: (row: T) => void;
  renderExpandedRow?: (row: T) => React.ReactNode; // Optional expand drawer for extra details
  selectable?: boolean;
  selectedKeys?: (string | number)[];
  onSelectionChange?: (selectedKeys: (string | number)[]) => void;
  pageSize?: number;
}

export function MobileTable<T extends Record<string, any>>({
  columns,
  data,
  keyExtractor,
  loading = false,
  emptyMessage = 'No data available',
  onRowClick,
  renderExpandedRow,
  selectable = false,
  selectedKeys = [],
  onSelectionChange,
  pageSize = 10,
}: MobileTableProps<T>) {
  const [currentPage, setCurrentPage] = useState(1);
  const [expandedKeys, setExpandedKeys] = useState<Record<string | number, boolean>>({});

  const totalPages = Math.ceil(data.length / pageSize) || 1;
  const paginatedData = data.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const toggleExpand = (key: string | number, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!onSelectionChange) return;
    if (e.target.checked) {
      const allKeys = data.map(keyExtractor);
      onSelectionChange(allKeys);
    } else {
      onSelectionChange([]);
    }
  };

  const handleSelectRow = (key: string | number, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!onSelectionChange) return;
    if (selectedKeys.includes(key)) {
      onSelectionChange(selectedKeys.filter((k) => k !== key));
    } else {
      onSelectionChange([...selectedKeys, key]);
    }
  };

  if (loading) {
    return <Spinner text="Loading records..." container />;
  }

  if (data.length === 0) {
    return (
      <div
        style={{
          background: '#ffffff',
          borderRadius: '14px',
          border: '1.5px dashed #cbd5e1',
          padding: '36px 20px',
          textAlign: 'center',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '8px',
        }}
      >
        <Inbox size={32} color="#94a3b8" />
        <p style={{ margin: 0, fontSize: '14px', fontWeight: '600', color: '#334155' }}>{emptyMessage}</p>
        <p style={{ margin: 0, fontSize: '12px', color: '#94a3b8' }}>Try adjusting your filters or search query.</p>
      </div>
    );
  }

  const visibleColumns = columns.filter((c) => !c.hiddenOnMobile);

  return (
    <div
      style={{
        background: '#ffffff',
        borderRadius: '14px',
        border: '1px solid #e2e8f0',
        overflow: 'hidden',
        boxShadow: '0 1px 3px rgba(0,0,0,0.03)',
      }}
    >
      {/* Table Content */}
      <div style={{ overflowX: 'auto', overflowY: 'auto', maxHeight: '65vh' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
          <thead style={{ position: 'sticky', top: 0, zIndex: 5 }}>
            <tr style={{ background: '#f8fafc', borderBottom: '1.5px solid #e2e8f0' }}>
              {selectable && (
                <th style={{ width: '40px', padding: '10px 12px', textAlign: 'center' }}>
                  <input
                    type="checkbox"
                    checked={data.length > 0 && selectedKeys.length === data.length}
                    onChange={handleSelectAll}
                    style={{ width: '16px', height: '16px', borderRadius: '4px', cursor: 'pointer' }}
                  />
                </th>
              )}

              {visibleColumns.map((col) => (
                <th
                  key={col.key}
                  style={{
                    padding: '10px 12px',
                    fontSize: '11.5px',
                    fontWeight: '700',
                    color: '#475569',
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                    width: col.width || 'auto',
                    textAlign: col.align || 'left',
                  }}
                >
                  {col.header}
                </th>
              ))}

              {renderExpandedRow && <th style={{ width: '36px', padding: '10px 12px' }} />}
            </tr>
          </thead>

          <tbody>
            {paginatedData.map((row, idx) => {
              const key = keyExtractor(row, idx);
              const isSelected = selectedKeys.includes(key);
              const isExpanded = !!expandedKeys[key];

              return (
                <React.Fragment key={key}>
                  <tr
                    onClick={() => onRowClick && onRowClick(row)}
                    style={{
                      borderBottom: '1px solid #f1f5f9',
                      background: isSelected ? '#eff6ff' : 'transparent',
                      cursor: onRowClick ? 'pointer' : 'default',
                      transition: 'background 0.15s ease',
                    }}
                  >
                    {selectable && (
                      <td style={{ padding: '12px', textAlign: 'center' }}>
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={(e) => handleSelectRow(key, e as any)}
                          style={{ width: '16px', height: '16px', borderRadius: '4px', cursor: 'pointer' }}
                        />
                      </td>
                    )}

                    {visibleColumns.map((col) => (
                      <td
                        key={col.key}
                        style={{
                          padding: '12px',
                          fontSize: '13px',
                          color: '#1e293b',
                          textAlign: col.align || 'left',
                        }}
                      >
                        {col.render ? col.render(row, idx) : row[col.key] ?? '—'}
                      </td>
                    ))}

                    {renderExpandedRow && (
                      <td style={{ padding: '12px', textAlign: 'center' }}>
                        <button
                          type="button"
                          onClick={(e) => toggleExpand(key, e)}
                          style={{
                            background: '#f1f5f9',
                            border: 'none',
                            borderRadius: '50%',
                            width: '24px',
                            height: '24px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: '#64748b',
                            cursor: 'pointer',
                          }}
                        >
                          {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                        </button>
                      </td>
                    )}
                  </tr>

                  {/* Expanded Detail Drawer */}
                  {renderExpandedRow && isExpanded && (
                    <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                      <td colSpan={visibleColumns.length + (selectable ? 1 : 0) + 1} style={{ padding: '12px 16px' }}>
                        {renderExpandedRow(row)}
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      {totalPages > 1 && (
        <div
          style={{
            padding: '10px 16px',
            background: '#f8fafc',
            borderTop: '1px solid #e2e8f0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <span style={{ fontSize: '12px', color: '#64748b', fontWeight: '500' }}>
            Page {currentPage} of {totalPages} ({data.length} total)
          </span>

          <div style={{ display: 'flex', gap: '6px' }}>
            <button
              type="button"
              disabled={currentPage === 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              style={{
                background: '#ffffff',
                border: '1px solid #cbd5e1',
                borderRadius: '6px',
                padding: '4px 8px',
                cursor: currentPage === 1 ? 'not-allowed' : 'pointer',
                opacity: currentPage === 1 ? 0.5 : 1,
                display: 'flex',
                alignItems: 'center',
                color: '#334155',
              }}
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              disabled={currentPage === totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              style={{
                background: '#ffffff',
                border: '1px solid #cbd5e1',
                borderRadius: '6px',
                padding: '4px 8px',
                cursor: currentPage === totalPages ? 'not-allowed' : 'pointer',
                opacity: currentPage === totalPages ? 0.5 : 1,
                display: 'flex',
                alignItems: 'center',
                color: '#334155',
              }}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default MobileTable;
