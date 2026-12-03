import React, { useRef, useEffect } from 'react';
import ClassSetupTabs from '../../ClassSetupTabs';
import TableControls from '@/components/TableControls';
import DataTable from '@/components/DataTable';

const columns = [
  { key: 'order_no', label: 'ORDER NO.', align: 'center', width: 90 },
  { key: 'board_name', label: 'BOARD NAME' },
  { key: 'description', label: 'DESCRIPTION' },
  {
    key: 'is_active',
    label: 'STATUS',
    align: 'center',
    width: 130,
    render: row => (row.is_active ? 'Active' : 'Inactive'),
  },
];

/**
 * BoardTable component for listing and managing Academic Boards.
 */
const BoardTable = ({
  filteredBoards,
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
            addButtonLabel="+ Add Board"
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
            data={filteredBoards}
            columns={columns}
            title="Board_List"
          />
        </div>

        <DataTable
          columns={columns}
          rows={displayedRows}
          onEdit={onEdit}
          onDelete={onDelete}
          totalCount={filteredBoards.length}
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

export default BoardTable;
