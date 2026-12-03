import React, { useRef, useEffect } from 'react';
import ClassSetupTabs from '../../ClassSetupTabs';
import TableControls from '@/components/TableControls';
import DataTable from '@/components/DataTable';

const columns = [
  {
    key: 'orderNo',
    label: 'ORDER NO.',
    align: 'center',
    width: 110,
    render: row => row.orderNo ?? row.order_no ?? '—',
  },
  { key: 'name', label: 'SECTION' },
  { key: 'description', label: 'DESCRIPTION' },
  {
    key: 'isRunning',
    label: 'STATUS',
    align: 'center',
    width: 130,
    render: row => {
      const active =
        row.isRunning !== undefined
          ? row.isRunning
          : row.is_active === 1 || row.is_active === true;
      return (
        <span className={`status-badge ${active ? 'active' : 'inactive'}`}>
          {active ? 'Active' : 'Inactive'}
        </span>
      );
    },
  },
];

/**
 * SectionTable component for rendering Section listings and actions.
 */
const SectionTable = ({
  filteredSections,
  displayedRows,
  search,
  setSearch,
  entries,
  setEntries,
  currentPage,
  setCurrentPage,
  totalPages,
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
      <div className="sub-tab-content">
        <div ref={controlsRowRef} className="class-setup-controls-sticky">
          <TableControls
            addButtonLabel="+ Add Section"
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
            data={filteredSections}
            columns={columns}
            title="Section_List"
          />
        </div>

        <DataTable
          columns={columns}
          rows={displayedRows}
          onEdit={onEdit}
          onDelete={onDelete}
          totalCount={filteredSections.length}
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

export default SectionTable;
