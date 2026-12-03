import React, { useRef, useEffect } from 'react';
import ClassSetupTabs from '../../ClassSetupTabs';
import TableControls from '@/components/TableControls';
import DataTable from '@/components/DataTable';

/**
 * AcademicYearTable component for listing, filtering, and activating Academic Sessions.
 */
const AcademicYearTable = ({
  filteredYears,
  displayedRows,
  search,
  setSearch,
  entries,
  setEntries,
  currentPage,
  setCurrentPage,
  totalPages,
  isReadOnly,
  onAddClick,
  onEdit,
  onDelete,
  onActivate,
}) => {
  const controlsRowRef = useRef(null);

  useEffect(() => {
    const el = controlsRowRef.current;
    if (!el) return;
    const updateHeight = () => {
      document.documentElement.style.setProperty(
        '--classsetup-controls-height',
        `${el.offsetHeight}px`
      );
    };
    updateHeight();
    const observer = new ResizeObserver(updateHeight);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const columns = [
    { key: 'order_no', label: 'ORDER NO.', align: 'center', width: 90 },
    { key: 'year_name', label: 'ACADEMIC YEAR' },
    { key: 'fiscal_year', label: 'FISCAL YEAR' },
    { key: 'start_date', label: 'START DATE' },
    { key: 'end_date', label: 'END DATE' },
    {
      key: 'is_active',
      label: 'Status / Running',
      align: 'center',
      width: 160,
      render: row => (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
          {row.is_closed ? (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '3px 8px',
                background: '#f1f5f9',
                color: '#64748b',
                borderRadius: '4px',
                fontSize: '11px',
                fontWeight: '600',
                border: '1px solid #cbd5e1',
              }}
            >
              🔒 Closed
            </span>
          ) : row.is_active ? (
            <span
              style={{
                padding: '3px 8px',
                background: '#ecfdf5',
                color: '#059669',
                borderRadius: '4px',
                fontSize: '11px',
                fontWeight: '600',
                border: '1px solid #a7f3d0',
              }}
            >
              ● Running
            </span>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ color: '#94a3b8', fontSize: '12px' }}>Inactive</span>
              <button
                type="button"
                className="btn-text"
                onClick={e => {
                  e.stopPropagation();
                  onActivate(row);
                }}
                style={{
                  color: '#0583ad',
                  fontSize: '11px',
                  fontWeight: '600',
                  textDecoration: 'underline',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                }}
              >
                Activate
              </button>
            </div>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="module-container">
      <ClassSetupTabs />
      {isReadOnly && (
        <div
          style={{
            background: '#fef3cd',
            border: '1px solid #ffeaa7',
            borderRadius: '4px',
            padding: '12px 16px',
            margin: '12px 20px 0 20px',
            color: '#856404',
            fontSize: '13px',
          }}
        >
          <strong>Read-Only Mode:</strong> You are viewing a previous academic year. No changes can be made.
        </div>
      )}
      <div className="sub-tab-content">
        <div ref={controlsRowRef} className="class-setup-controls-sticky">
          <TableControls
            addButtonLabel="+ Add Academic Year"
            addButtonDisabled={isReadOnly}
            onAddClick={onAddClick}
            searchValue={search}
            onSearchChange={val => {
              setSearch(val);
              setCurrentPage(1);
            }}
            showEntries={entries}
            onEntriesChange={val => {
              setEntries(val);
              setCurrentPage(1);
            }}
            data={filteredYears}
            columns={columns}
            title="Academic_Year_List"
          />
        </div>
        <DataTable
          columns={columns}
          rows={displayedRows}
          onEdit={onEdit}
          onDelete={onDelete}
          totalCount={filteredYears.length}
          pagination={{
            current: currentPage,
            total: totalPages,
            perPage: entries,
            onChange: setCurrentPage,
          }}
          stickyHeader={true}
          stickyTop="calc(40px + var(--classsetup-controls-height))"
        />
      </div>
    </div>
  );
};

export default AcademicYearTable;
