import React from "react";
import { Edit, Trash2, Mail } from "lucide-react";
import DataTableFooter from "./DataTableFooter";
import { TableEditButton, TableDeleteButton } from "./ui/Button";
import { TableSpinner } from "./ui/Spinner";

/**
 * Reusable DataTable
 * columns: [{ key, label, render?, align?, width? }]
 * rows: array of objects
 * onEdit(row), onDelete(row)
 * canEdit(row) / canDelete(row): optional per-row permission checks. Default
 * to always-true so every existing caller that doesn't pass them keeps
 * today's behavior unchanged.
 * selectable: opt-in row-selection checkbox column, rendered first. Off by
 * default so every existing caller is unaffected.
 * selectedRowKeys: array of currently-selected row keys (controlled by caller)
 * onSelectionChange(nextSelectedKeys): called with the full next array on any change
 * rowKey(row, idx): returns a unique key for a row. Defaults to row.id ?? idx.
 * showFooter: bool
 * pagination: { current, total, perPage, onChange }
 */
const DataTable = ({
  columns = [],
  rows = [],
  onEdit,
  onReply,
  onDelete,
  canEdit = () => true,
  canDelete = () => true,
  showActions = true,
  showFooter = true,
  pagination = null,
  totalCount = null,
  selectable = false,
  selectedRowKeys = [],
  onSelectionChange,
  rowKey = (row, idx) => row?.id ?? idx,
  stickyHeader = false,
  stickyTop = 0,
  maxHeight,
  loading = false,
  emptyMessage = "No entries found",
  className = "",
}) => {
  const getRowKey = (row, idx) =>
    typeof rowKey === "function" ? rowKey(row, idx) : row?.[rowKey] ?? idx;
  const total = totalCount ?? rows.length;
  const selectedSet = new Set(selectedRowKeys);
  const visibleKeys = rows.map((row, idx) => getRowKey(row, idx));
  const allVisibleSelected =
    visibleKeys.length > 0 && visibleKeys.every((k) => selectedSet.has(k));
  const someVisibleSelected = visibleKeys.some((k) => selectedSet.has(k));
  const headerCheckboxRef = React.useRef(null);

  React.useEffect(() => {
    if (headerCheckboxRef.current) {
      headerCheckboxRef.current.indeterminate =
        someVisibleSelected && !allVisibleSelected;
    }
  }, [someVisibleSelected, allVisibleSelected]);

  const toggleRow = (key) => {
    if (!onSelectionChange) return;
    const next = new Set(selectedRowKeys);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    onSelectionChange(Array.from(next));
  };

  const toggleAllVisible = () => {
    if (!onSelectionChange) return;
    const next = new Set(selectedRowKeys);
    if (allVisibleSelected) {
      visibleKeys.forEach((k) => next.delete(k));
    } else {
      visibleKeys.forEach((k) => next.add(k));
    }
    onSelectionChange(Array.from(next));
  };

  // ── Why this isn't a plain `position: sticky` + page-scroll setup ────────
  // `.data-table-wrap` / `.data-table-container` both set `overflow-x: auto`
  // with `overflow-y: visible`. Per the CSS Overflow spec, when one axis is
  // non-visible and the other is visible, the visible axis is silently
  // upgraded to `auto` too — every major browser implements this, and it
  // happens even though `overflow-y: visible` is written explicitly. That
  // turns `.data-table-container` into a real (if invisibly-so) scroll
  // container, which becomes the reference frame for any `position: sticky`
  // descendant — NOT the page viewport. Since this container has no fixed
  // height, its own top edge sits right where the table starts (just below
  // the toolbar row), so a `top` offset meant to clear the fixed app
  // header/tabs/toolbar instead gets applied from *there*, dropping the
  // header a few rows into the table — visible even with zero scrolling.
  //
  // Fix: stop fighting the forced-auto upgrade. Give the container a real
  // bounded height and let it be a genuine internal scroll box (exactly the
  // pattern already used by `.receipt-record-table-container` elsewhere in
  // this codebase), then stick the header at `top: 0` *within that box*
  // instead of trying to offset it from the viewport from inside a nested
  // overflow-x:auto ancestor.
  const containerStyle = stickyHeader
    ? {
        maxHeight: maxHeight ?? `calc(100vh - (${stickyTop}) - 16px)`,
        overflowY: "auto",
      }
    : undefined;

  const stickyThStyle = stickyHeader
    ? {
        position: "sticky",
        top: 0,
        zIndex: 20,
        background: "#f8fafc",
      }
    : undefined;

  return (
    <>
      <div className={`data-table-wrap ${className}`.trim()}>
        <div className="data-table-container" style={containerStyle}>
          <table className="data-table">
            <thead>
              <tr>
                {selectable && (
                  <th
                    style={{
                      textAlign: "center",
                      width: 40,
                      ...stickyThStyle,
                    }}
                  >
                    <input
                      ref={headerCheckboxRef}
                      type="checkbox"
                      checked={allVisibleSelected}
                      onChange={toggleAllVisible}
                      aria-label="Select all rows"
                    />
                  </th>
                )}
                {columns.map((col, i) => (
                  <th
                    key={i}
                    style={{
                      textAlign: col.align || "left",
                      width: col.width,
                      ...stickyThStyle,
                    }}
                  >
                    {col.label}
                  </th>
                ))}
                {showActions && (
                  <th
                    style={{
                      textAlign: "center",
                      width: 100,
                      ...stickyThStyle,
                    }}
                  >
                    ACTION
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <TableSpinner
                  colSpan={
                    columns.length +
                    (showActions ? 1 : 0) +
                    (selectable ? 1 : 0)
                  }
                  text="Loading data..."
                />
              ) : rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={
                      columns.length +
                      (showActions ? 1 : 0) +
                      (selectable ? 1 : 0)
                    }
                    style={{
                      textAlign: "center",
                      padding: "28px",
                      color: "#999",
                    }}
                  >
                    {emptyMessage}
                  </td>
                </tr>
              ) : (
                rows.map((row, idx) => {
                  const rowCanEdit = onReply ? true : canEdit(row, idx);
                  const rowCanDelete = canDelete(row, idx);
                  const key = getRowKey(row, idx);
                  const isSelected = selectedSet.has(key);
                  return (
                    <tr
                      key={idx}
                      style={
                        selectable && isSelected
                          ? { background: "#eff6ff" }
                          : undefined
                      }
                    >
                      {selectable && (
                        <td style={{ textAlign: "center" }}>
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleRow(key)}
                            aria-label="Select row"
                          />
                        </td>
                      )}
                      {columns.map((col, ci) => (
                        <td key={ci} style={{ textAlign: col.align || "left" }}>
                          {col.render ? col.render(row, idx) : row[col.key]}
                        </td>
                      ))}
                      {showActions && (
                        <td style={{ textAlign: "center" }}>
                          <div
                            className="tbl-action-btns"
                            style={{ justifyContent: "center" }}
                          >
                            {onReply ? (
                              <TableEditButton
                                icon={Mail}
                                onClick={() => onReply(row, idx)}
                                title="Reply by Email"
                                style={{ color: "#0583ad" }}
                              />
                            ) : rowCanEdit ? (
                              <TableEditButton
                                icon={Edit}
                                onClick={() => onEdit && onEdit(row, idx)}
                                title="Edit"
                              />
                            ) : null}
                            {rowCanDelete && (
                              <TableDeleteButton
                                icon={Trash2}
                                onClick={() => onDelete && onDelete(row, idx)}
                                title="Delete"
                              />
                            )}
                            {!rowCanEdit && !rowCanDelete && !onReply && (
                              <span
                                style={{ color: "#cbd5e1", fontSize: "12px" }}
                              >
                                —
                              </span>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showFooter && (
        <DataTableFooter
          pagination={pagination}
          total={total}
          rowsCount={rows.length}
        />
      )}
    </>
  );
};

export default DataTable;