import React, { useRef, useCallback } from 'react';
import { Trash2, Plus } from 'lucide-react';
import { TableSpinner } from '../ui/Spinner';
import './EditableTable.css';

/**
 * EditableTable — Tier 2 Spreadsheet-Style Inline Editable Table
 *
 * @param {Array} columns - Column configurations
 * @param {Array} data - Data rows
 * @param {string|function} rowKey - ID getter
 * @param {function} onCellChange - (rowId, colKey, newValue, row) => void
 * @param {function} onRowDelete - (rowId, row, idx) => void
 * @param {function} onRowAdd - () => void
 * @param {boolean} loading
 * @param {string} emptyMessage
 */
export const EditableTable = ({
  columns = [],
  data = [],
  rowKey = 'id',
  onCellChange,
  onRowDelete,
  onRowAdd,
  loading = false,
  emptyMessage = 'No records available.',
  className = '',
}) => {
  const tableRef = useRef(null);

  const getRowId = useCallback(
    (row, idx) => {
      if (typeof rowKey === 'function') return rowKey(row, idx);
      return row[rowKey] ?? idx;
    },
    [rowKey]
  );

  // Keyboard navigation between cells (Enter / ArrowDown goes down, ArrowUp goes up)
  const handleKeyDown = (e, rowIdx, colIdx) => {
    if (!tableRef.current) return;

    if (e.key === 'Enter' || e.key === 'ArrowDown') {
      e.preventDefault();
      const nextInput = tableRef.current.querySelector(
        `[data-row-idx="${rowIdx + 1}"][data-col-idx="${colIdx}"]`
      );
      if (nextInput) nextInput.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const prevInput = tableRef.current.querySelector(
        `[data-row-idx="${rowIdx - 1}"][data-col-idx="${colIdx}"]`
      );
      if (prevInput) prevInput.focus();
    }
  };

  const handleInputChange = (row, col, value) => {
    let finalValue = value;
    if (col.type === 'number') {
      if (value === '') {
        finalValue = '';
      } else {
        const num = Number(value);
        finalValue = isNaN(num) ? value : num;
      }
    }
    if (onCellChange) {
      onCellChange(getRowId(row), col.key, finalValue, row);
    }
  };

  return (
    <div className={`edit-table-wrap ${className}`}>
      <table className="edit-table" ref={tableRef}>
        <thead>
          <tr>
            <th className="edit-table-th" style={{ width: '50px', textAlign: 'center' }}>
              #
            </th>
            {columns.map((col) => (
              <th
                key={col.key}
                className="edit-table-th"
                style={{
                  width: col.width ? `${col.width}px` : undefined,
                  textAlign: col.align || 'left',
                }}
              >
                {col.label}
              </th>
            ))}
            {onRowDelete && (
              <th className="edit-table-th" style={{ width: '60px', textAlign: 'center' }}>
                Action
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {loading ? (
            <TableSpinner colSpan={columns.length + 1 + (onRowDelete ? 1 : 0)} text="Loading data..." />
          ) : data.length === 0 ? (
            <tr>
              <td
                colSpan={columns.length + 1 + (onRowDelete ? 1 : 0)}
                style={{ textAlign: 'center', padding: '30px', color: '#94a3b8' }}
              >
                {emptyMessage}
              </td>
            </tr>
          ) : (
            data.map((row, rowIdx) => {
              const id = getRowId(row, rowIdx);

              return (
                <tr key={id} className="edit-table-row">
                  <td className="edit-table-td" style={{ textAlign: 'center', color: '#64748b' }}>
                    {rowIdx + 1}
                  </td>

                  {columns.map((col, colIdx) => {
                    const isEditable =
                      typeof col.editable === 'function' ? col.editable(row) : Boolean(col.editable);
                    const rawVal = row[col.key] ?? '';

                    return (
                      <td
                        key={col.key}
                        className="edit-table-td"
                        style={{ textAlign: col.align || 'left' }}
                      >
                        {!isEditable ? (
                          col.render ? (
                            col.render(row, rowIdx)
                          ) : (
                            <span style={{ padding: '0 4px' }}>{String(rawVal)}</span>
                          )
                        ) : col.type === 'select' ? (
                          <select
                            className="edit-cell-select"
                            value={rawVal}
                            data-row-idx={rowIdx}
                            data-col-idx={colIdx}
                            onChange={(e) => handleInputChange(row, col, e.target.value)}
                          >
                            {col.placeholder && (
                              <option value="">{col.placeholder}</option>
                            )}
                            {(col.options || []).map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type={col.type === 'number' ? 'number' : 'text'}
                            className="edit-cell-input"
                            value={rawVal}
                            min={col.min}
                            max={col.max}
                            step={col.step || (col.type === 'number' ? 'any' : undefined)}
                            placeholder={col.placeholder}
                            data-row-idx={rowIdx}
                            data-col-idx={colIdx}
                            onChange={(e) => handleInputChange(row, col, e.target.value)}
                            onKeyDown={(e) => handleKeyDown(e, rowIdx, colIdx)}
                          />
                        )}
                      </td>
                    );
                  })}

                  {onRowDelete && (
                    <td className="edit-table-td" style={{ textAlign: 'center' }}>
                      <button
                        type="button"
                        onClick={() => onRowDelete(id, row, rowIdx)}
                        title="Delete row"
                        style={{
                          background: 'none',
                          border: 'none',
                          cursor: 'pointer',
                          color: '#ef4444',
                          padding: '3px',
                          borderRadius: '3px',
                        }}
                      >
                        <Trash2 size={15} />
                      </button>
                    </td>
                  )}
                </tr>
              );
            })
          )}
        </tbody>
      </table>

      {onRowAdd && (
        <div style={{ padding: '8px 12px', background: '#f8fafc', borderTop: '1px solid #e2e8f0' }}>
          <button
            type="button"
            onClick={onRowAdd}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 14px',
              background: '#ffffff',
              border: '1px solid #cbd5e1',
              borderRadius: '4px',
              color: '#0583ad',
              fontSize: '12.5px',
              fontWeight: '600',
              cursor: 'pointer',
            }}
          >
            <Plus size={14} />
            <span>Add Row</span>
          </button>
        </div>
      )}
    </div>
  );
};

export default EditableTable;
