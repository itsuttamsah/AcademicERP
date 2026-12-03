import React from 'react';
import Pagination from './Pagination';

/**
 * DataTableFooter — Reusable table footer showing record counts
 * and smart pagination that automatically hides when there's only 1 page.
 */
const DataTableFooter = ({ pagination, total = 0, rowsCount = 0 }) => {
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: '12px 4px',
        color: '#64748b',
        fontSize: '13px',
        flexWrap: 'wrap',
        gap: '10px',
      }}
    >
      <div>
        {total === 0
          ? 'Showing 0 to 0 of 0 Entries'
          : pagination
          ? `Showing ${(pagination.current - 1) * pagination.perPage + 1} to ${Math.min(
              pagination.current * pagination.perPage,
              total
            )} of ${total} Entries`
          : `Showing ${rowsCount} of ${total} Entries`}
      </div>

      {pagination && (
        <Pagination
          currentPage={pagination.current}
          totalPages={pagination.total}
          onPageChange={pagination.onChange}
          showJump={true}
        />
      )}
    </div>
  );
};

export default DataTableFooter;
