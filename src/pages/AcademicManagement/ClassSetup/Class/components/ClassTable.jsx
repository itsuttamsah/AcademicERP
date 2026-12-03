import React, { useRef, useEffect } from "react";
import ClassSetupTabs from "../../ClassSetupTabs";
import TableControls from "@/components/TableControls";
import DataTable from "@/components/DataTable";

const columns = [
  { key: "order_no", label: "ORDER NO.", align: "center", width: 90 },
  { key: "name", label: "NAME", align: "left", width: 200 },
  { key: "start_month", label: "START MONTH", width: 120 },
  { key: "end_month", label: "END MONTH", width: 120 },
  { key: "academic_year_name", label: "ACADEMIC YEAR", width: 150 },
  {
    key: "active_fee_mapping",
    label: "ACTIVE FEE MAPPING MONTH",
    align: "center",
    width: 100,
    render: (row) => (row.active_fee_mapping ? "Yes" : "No"),
  },
  {
    key: "is_passout",
    label: "IS PASSOUT",
    align: "center",
    render: (row) => (row.is_passout ? "Yes" : "No"),
  },
  {
    key: "is_active",
    label: "IS ACTIVE",
    align: "center",
    width: 100,
    render: (row) => (
      <span className={`status-badge ${row.is_active ? "active" : "inactive"}`}>
        {row.is_active ? "Active" : "Inactive"}
      </span>
    ),
  },
  { key: "board_name", label: "BOARD", width: 150 },
];

/**
 * ClassTable component for listing, filtering, and paging Academic Classes.
 */
const ClassTable = ({
  filteredClasses,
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
        "--classsetup-controls-height",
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
            addButtonLabel="+ Add Class"
            onAddClick={onAddClick}
            searchValue={search}
            onSearchChange={(val) => {
              setSearch(val);
              setCurrentPage(1);
            }}
            showEntries={entries}
            onEntriesChange={(val) => {
              setEntries(val);
              setCurrentPage(1);
            }}
            data={filteredClasses}
            columns={columns}
            title="Class_List"
          />
        </div>

        <DataTable
          columns={columns}
          rows={displayedRows}
          onEdit={onEdit}
          onDelete={onDelete}
          totalCount={filteredClasses.length}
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

export default ClassTable;
