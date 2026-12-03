import React from "react";
import SearchableSelect from "../../../../../components/SearchableSelect";
import MultiSelectDropdown from "../../../../../components/MultiSelectDropdown";
import TableControls from "../../../../../components/TableControls";

const StudentListControls = ({
  classes,
  availableSections,
  filters,
  onClassChange,
  onSectionChange,
  onShowPhotoToggle,
  onSearchChange,
  onEntriesChange,
  sortedStudents,
  columns,
}) => {
  return (
    <div
      style={{
        position: "sticky",
        top: 40,
        zIndex: 30,
        background: "#fff",
        paddingTop: "5px",
        paddingBottom: "4px",
      }}
    >
      {/* Row 1: Labels */}
      <div style={{ display: "flex", gap: "10px", marginBottom: "4px" }}>
        <div
          style={{
            width: "220px",
            fontSize: "13px",
            fontWeight: "600",
            color: "#475569",
          }}
        >
          Class
        </div>
        <div
          style={{
            width: "220px",
            fontSize: "13px",
            fontWeight: "600",
            color: "#475569",
          }}
        >
          Section
        </div>
      </div>

      {/* Row 2: Dropdowns */}
      <div
        style={{
          display: "flex",
          gap: "10px",
          marginBottom: "0px",
          alignItems: "center",
        }}
      >
        <div style={{ width: "220px" }}>
          <SearchableSelect
            options={[
              { value: "", label: "Select Class" },
              ...classes.map((c) => ({
                value: c.id.toString(),
                label: c.name || c.class_name,
              })),
            ]}
            value={filters.classId}
            onChange={onClassChange}
            placeholder="Select Class"
          />
        </div>

        <div style={{ width: "220px" }}>
          <MultiSelectDropdown
            options={availableSections}
            value={filters.sectionIds}
            onChange={onSectionChange}
            placeholder="Select Section"
          />
        </div>

        <label
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            cursor: "pointer",
            userSelect: "none",
            marginLeft: "10px",
          }}
        >
          <input
            type="checkbox"
            checked={filters.showPhoto}
            onChange={onShowPhotoToggle}
            style={{ width: "16px", height: "16px", cursor: "pointer" }}
          />
          <span
            style={{
              fontSize: "13px",
              fontWeight: "600",
              color: "#475569",
            }}
          >
            Show Photo
          </span>
        </label>
      </div>

      {/* Row 3: Standard Table Controls */}
      <div style={{ marginBottom: "0px" }}>
        <TableControls
          searchValue={filters.search}
          onSearchChange={onSearchChange}
          showEntries={filters.entriesPerPage}
          onEntriesChange={onEntriesChange}
          hideAdd={true}
          data={sortedStudents}
          columns={columns}
          title="Student_List"
          onPrint={() => window.print()}
        />
      </div>
    </div>
  );
};

export default StudentListControls;
