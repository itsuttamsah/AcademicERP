import React from 'react';
import TableControls from '@/components/TableControls';
import DataTable from '@/components/DataTable';

const columns = [
  { key: 'subject_name', label: 'SUBJECT NAME' },
  { key: 'subject_code', label: 'SUBJECT CODE' },
  { key: 'code_th', label: 'CODE TH' },
  { key: 'code_pr', label: 'CODE PR' },
  {
    key: 'is_eca',
    label: 'IS ECA SUBJECT',
    render: row => (row.is_eca ? 'Yes' : 'No'),
  },
];

/**
 * SubjectTable component for listing, filtering, and paging Subjects.
 */
const SubjectTable = ({
  filteredSubjects,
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
  return (
    <div className="module-container">
      <div className="sub-tab-content" style={{ padding: '10px 20px 0 20px' }}>
        <TableControls
          addButtonLabel="+ Add Subject"
          onAddClick={onAddClick}
          searchValue={search}
          onSearchChange={v => {
            setSearch(v);
            setCurrentPage(1);
          }}
          showEntries={entries}
          onEntriesChange={n => {
            setEntries(n);
            setCurrentPage(1);
          }}
          data={filteredSubjects}
          columns={columns}
          title="Subject_List"
        />
        <DataTable
          columns={columns}
          rows={displayedRows}
          onEdit={onEdit}
          onDelete={onDelete}
          stickyHeader
          stickyTop="0px"
          maxHeight="calc(93vh - 40px - var(--classsetup-controls-height) - 16px)"
          totalCount={filteredSubjects.length}
          pagination={{
            current: currentPage,
            total: totalPages,
            perPage: entries,
            onChange: setCurrentPage,
          }}
        />
      </div>
    </div>
  );
};

export default SubjectTable;
