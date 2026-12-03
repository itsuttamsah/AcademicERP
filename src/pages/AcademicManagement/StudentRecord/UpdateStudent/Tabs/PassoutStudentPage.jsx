import React, { useState, useEffect, useMemo } from "react";
import { useLocation } from "react-router-dom";
import { useSchedule } from "../../../../../context/ScheduleContext";
import TabNavigation from "../../../../../components/TabNavigation";
import SearchableSelect from "../../../../../components/SearchableSelect";
import TableControls from "../../../../../components/TableControls";
import API_URL from "../../../../../config/api";
import { Save } from "lucide-react";
import AlertModal from "../../../../../components/AlertModal";
import { TableSpinner } from "../../../../../components/ui/Spinner";
import Button from "../../../../../components/ui/Button";
import DataTableFooter from "../../../../../components/DataTableFooter";

const TABS = [
  { label: "UPDATE STUDENT", path: "/student/update" },
  { label: "LEFT STUDENT", path: "/student/update-left" },
  { label: "PASSOUT STUDENTS", path: "/student/update-passout" },
  { label: "BOARD REGD No", path: "/student/update-board" },
  { label: "LEDGER PANA", path: "/student/update-ledger-pana" },
];

const PassoutStudentPage = () => {
  const { sections, activeYear } = useSchedule();

  const [allStudents, setAllStudents] = useState([]); // all passout students fetched once
  const [loading, setLoading] = useState(false);
  const [editableStudents, setEditableStudents] = useState({});
  const [saving, setSaving] = useState(false);
  const [alertConfig, setAlertConfig] = useState({
    show: false,
    title: "",
    message: "",
    type: "success",
  });

  const [filters, setFilters] = useState({
    academicYear: "",
    classLabel: "",
    sectionId: "",
    search: "",
    entriesPerPage: 10,
    currentPage: 1,
  });

  // ── Fetch all passout students once ──────────────────────────────────────
  useEffect(() => {
    const fetchPassout = async () => {
      try {
        setLoading(true);
        const token = localStorage.getItem("erp_token");
        // Fetch passout students belonging to the active navbar year
        // (their academic_year was set to toYear during year closing)
        const yearParam = activeYear
          ? `&academic_year=${encodeURIComponent(activeYear)}`
          : "";
        const res = await fetch(
          `${API_URL}/api/students?status=passout${yearParam}`,
          {
            headers: { Authorization: `Bearer ${token}` },
          },
        );
        if (res.ok) {
          window.dispatchEvent(new Event("erp_data_changed"));
          const data = await res.json();
          setAllStudents(Array.isArray(data) ? data : []);
        }
      } catch (err) {
        console.error("Failed to fetch passout students", err);
      } finally {
        setLoading(false);
      }
    };
    fetchPassout();
  }, [activeYear]);

  // ── Derive unique Academic Year options from passout_class field ──────────
  // passout_class is stored as "ClassName_Passout_AcademicYear" e.g. "Class 10_Passout_2079"
  const parsePassoutClass = (passoutClass) => {
    if (!passoutClass) return { className: "", year: "" };
    // Format: "Class 10_Passout_2079"
    const parts = passoutClass.split("_Passout_");
    if (parts.length === 2)
      return { className: parts[0].trim(), year: parts[1].trim() };
    // Fallback: old format "Class 10_2079"
    const lastUnder = passoutClass.lastIndexOf("_");
    if (lastUnder > 0)
      return {
        className: passoutClass.slice(0, lastUnder).trim(),
        year: passoutClass.slice(lastUnder + 1).trim(),
      };
    return { className: passoutClass, year: "" };
  };

  const academicYearOptions = useMemo(() => {
    const years = [
      ...new Set(
        allStudents
          .map((s) => parsePassoutClass(s.passout_class).year)
          .filter(Boolean),
      ),
    ].sort((a, b) => b.localeCompare(a));
    return [
      { value: "", label: "Select Academic Year" },
      ...years.map((y) => ({ value: y, label: y })),
    ];
  }, [allStudents]);

  const classOptions = useMemo(() => {
    if (!filters.academicYear) return [{ value: "", label: "Select Class" }];
    const classes = [
      ...new Set(
        allStudents
          .filter(
            (s) =>
              parsePassoutClass(s.passout_class).year === filters.academicYear,
          )
          .map((s) => parsePassoutClass(s.passout_class).className)
          .filter(Boolean),
      ),
    ].sort();
    return [
      { value: "", label: "Select Class" },
      ...classes.map((c) => ({ value: c, label: c })),
    ];
  }, [allStudents, filters.academicYear]);

  // Section options derived from students matching current year+class filter
  const sectionOptions = useMemo(() => {
    if (!filters.academicYear || !filters.classLabel)
      return [{ value: "", label: "Select Section" }];
    const usedIds = [
      ...new Set(
        allStudents
          .filter((s) => {
            const p = parsePassoutClass(s.passout_class);
            return (
              p.year === filters.academicYear &&
              p.className === filters.classLabel &&
              s.section_id &&
              s.section_id !== "0"
            );
          })
          .map((s) => s.section_id?.toString()),
      ),
    ];
    return [
      { value: "", label: "All Sections" },
      ...(sections || [])
        .filter((s) => usedIds.includes(s.id?.toString()))
        .map((s) => ({
          value: s.id.toString(),
          label: s.section_name || s.name || "Unnamed",
        }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    ];
  }, [allStudents, filters.academicYear, filters.classLabel, sections]);

  // ── Filter students by selected Year + Class + Section ───────────────────
  const filteredStudents = useMemo(() => {
    return allStudents.filter((s) => {
      const p = parsePassoutClass(s.passout_class);
      if (filters.academicYear && p.year !== filters.academicYear) return false;
      if (filters.classLabel && p.className !== filters.classLabel)
        return false;
      if (filters.sectionId && s.section_id?.toString() !== filters.sectionId)
        return false;
      if (filters.search) {
        const srch = filters.search.toLowerCase();
        return (
          `${s.first_name || ""} ${s.last_name || ""}`
            .toLowerCase()
            .includes(srch) ||
          (s.registration_no || "").toString().toLowerCase().includes(srch)
        );
      }
      return true;
    });
  }, [allStudents, filters]);

  const paginatedStudents = useMemo(() => {
    const start = (filters.currentPage - 1) * filters.entriesPerPage;
    return filteredStudents.slice(start, start + filters.entriesPerPage);
  }, [filteredStudents, filters.currentPage, filters.entriesPerPage]);

  const totalPages = Math.ceil(
    filteredStudents.length / filters.entriesPerPage,
  );

  const handleFieldChange = (studentId, field, value) => {
    setEditableStudents((prev) => ({
      ...prev,
      [studentId]: { ...prev[studentId], [field]: value },
    }));
  };

  const getVal = (s, field) => {
    if (editableStudents[s.id] && editableStudents[s.id][field] !== undefined)
      return editableStudents[s.id][field];
    return s[field] || "";
  };

  const handleBulkUpdate = async () => {
    const updatedIds = Object.keys(editableStudents);
    if (updatedIds.length === 0) {
      setAlertConfig({
        show: true,
        title: "No Changes",
        message: "Please edit at least one field before updating.",
        type: "primary",
      });
      return;
    }
    try {
      setSaving(true);
      const token = localStorage.getItem("erp_token");
      await Promise.all(
        updatedIds.map((id) =>
          fetch(`${API_URL}/api/students/${id}`, {
            method: "PUT",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify(editableStudents[id]),
          }),
        ),
      );
      setAlertConfig({
        show: true,
        title: "Success",
        message: "Passout graduation data updated successfully.",
        type: "success",
      });
      setEditableStudents({});
    } catch {
      setAlertConfig({
        show: true,
        title: "Error",
        message: "Failed to update graduation data.",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    { key: "registration_no", label: "ADM. NO." },
    { key: "first_name", label: "NAME" },
    { key: "roll_no", label: "ROLL NO." },
    { key: "board_reg_no", label: "BOARD REGD NO." },
    { key: "passout_symbol_no", label: "SYMBOL NO" },
    { key: "passout_gpa", label: "GPA" },
    { key: "passout_grade", label: "GRADE" },
    { key: "passout_remarks", label: "REMARKS" },
  ];

  return (
    <div className="module-container">
      <TabNavigation tabs={TABS} />

      <div className="sub-tab-content" style={{ padding: "5px 20px 0 20px" }}>
        {/* Filter row */}
        <div
          style={{
            display: "flex",
            gap: 10,
            marginBottom: 0,
            flexWrap: "wrap",
            alignItems: "flex-end",
          }}
        >
          {/* Academic Year filter — auto-built from passout_class labels */}
          <div style={{ minWidth: 180 }}>
            <span
              style={{
                fontSize: 13,
                fontWeight: 600,
                color: "#475569",
                display: "block",
                marginBottom: 4,
              }}
            >
              Academic Year
            </span>
            <SearchableSelect
              options={academicYearOptions}
              value={filters.academicYear}
              onChange={(val) =>
                setFilters((prev) => ({
                  ...prev,
                  academicYear: val,
                  classLabel: "",
                  sectionId: "",
                  currentPage: 1,
                }))
              }
              placeholder="Select Year"
              width="100%"
            />
          </div>
          {/* Class filter — derived from year */}
          <div style={{ minWidth: 180 }}>
            <span
              style={{
                fontSize: 13,
                fontWeight: 600,
                color: "#475569",
                display: "block",
                marginBottom: 4,
              }}
            >
              Class
            </span>
            <SearchableSelect
              options={classOptions}
              value={filters.classLabel}
              onChange={(val) =>
                setFilters((prev) => ({
                  ...prev,
                  classLabel: val,
                  sectionId: "",
                  currentPage: 1,
                }))
              }
              placeholder="Select Class"
              width="100%"
              disabled={!filters.academicYear}
            />
          </div>
          {/* Section filter */}
          <div style={{ minWidth: 160 }}>
            <span
              style={{
                fontSize: 13,
                fontWeight: 600,
                color: "#475569",
                display: "block",
                marginBottom: 4,
              }}
            >
              Section
            </span>
            <SearchableSelect
              options={sectionOptions}
              value={filters.sectionId}
              onChange={(val) =>
                setFilters((prev) => ({
                  ...prev,
                  sectionId: val,
                  currentPage: 1,
                }))
              }
              placeholder="All Sections"
              width="100%"
              disabled={!filters.classLabel}
            />
          </div>

          {/* Student count pill */}
          <div
            style={{
              padding: "7px 14px",
              background: "#ede9fe",
              borderRadius: 6,
              fontSize: 13,
              fontWeight: 600,
              color: "#6d28d9",
              whiteSpace: "nowrap",
            }}
          >
            Passout Students: {filteredStudents.length}
          </div>
        </div>

        {/* Row 2: Table Controls */}
        <div style={{ marginBottom: 0 }}>
          <TableControls
            searchValue={filters.search}
            onSearchChange={(val) =>
              setFilters((prev) => ({ ...prev, search: val, currentPage: 1 }))
            }
            showEntries={filters.entriesPerPage}
            onEntriesChange={(val) =>
              setFilters((prev) => ({
                ...prev,
                entriesPerPage: Number(val),
                currentPage: 1,
              }))
            }
            hideAdd={true}
            data={filteredStudents}
            columns={columns}
            title="Passout_Student_List"
            onPrint={() => window.print()}
            rightControls={
              <Button
                variant="primary"
                onClick={handleBulkUpdate}
                disabled={saving}
                style={{
                  height: 34,
                  borderRadius: 0,
                  padding: "0 24px",
                  fontSize: 13,
                  fontWeight: 700,
                }}
              >
                <Save size={13} style={{ marginRight: 5 }} />
                {saving ? "Updating..." : "Update"}
              </Button>
            }
          />
        </div>

        {/* Table */}
        <div className="data-table-wrap">
          <div
            className="data-table-container"
            style={{
              maxHeight: "calc(106vh - 330px)",
              overflowY: "auto",
            }}
          >
            <table className="data-table">
              <thead>
                <tr>
                  {[
                    { label: "ADM. NO.", w: "100px", align: "center" },
                    { label: "NAME" },
                    { label: "ROLL NO.", w: "90px", align: "center" },
                    { label: "PASSED OUT FROM", w: "200px" },
                    { label: "BOARD REGD NO.", w: "160px" },
                    { label: "SYMBOL NO", w: "130px" },
                    { label: "GPA", w: "80px" },
                    { label: "GRADE", w: "80px" },
                    { label: "REMARKS" },
                  ].map((col) => (
                    <th
                      key={col.label}
                      style={{
                        width: col.w,
                        textAlign: col.align || "left",
                        position: "sticky",
                        top: 0,
                        zIndex: 5,
                        background: "#f8fafc",
                        fontSize: 12,
                        fontWeight: 700,
                        textTransform: "uppercase",
                        color: "#475569",
                        borderBottom: "1px solid #e5e7eb",
                      }}
                    >
                      {col.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <TableSpinner colSpan={9} text="Loading passout students..." />
                ) : !filters.academicYear ? (
                  <tr>
                    <td
                      colSpan={9}
                      style={{
                        textAlign: "center",
                        padding: 60,
                        color: "#64748b",
                      }}
                    >
                      Please select an Academic Year to view passout students.
                    </td>
                  </tr>
                ) : filteredStudents.length === 0 ? (
                  <tr>
                    <td
                      colSpan={9}
                      style={{
                        textAlign: "center",
                        padding: 60,
                        color: "#64748b",
                      }}
                    >
                      No passout students found for the selected filters.
                    </td>
                  </tr>
                ) : (
                  paginatedStudents.map((s, idx) => (
                    <tr key={s.id || `row-${idx}`}>
                      <td style={{ textAlign: "center", fontSize: 14 }}>
                        {s.registration_no}
                      </td>
                      <td
                        style={{ fontSize: 14 }}
                      >{`${s.first_name || ""} ${s.last_name || ""}`}</td>
                      <td style={{ textAlign: "center", fontSize: 14 }}>
                        {s.roll_no}
                      </td>
                      <td
                        style={{
                          fontSize: 13,
                          color: "#7c3aed",
                          fontWeight: 600,
                        }}
                      >
                        🎓 {s.passout_class || "—"}
                      </td>
                      <td style={{ padding: 4 }}>
                        <input
                          type="text"
                          className="grid-input"
                          style={{
                            height: 30,
                            border: "1px solid #cbd5e1",
                            padding: "0 8px",
                            fontSize: 14,
                            width: "100%",
                            outline: "none",
                          }}
                          value={getVal(s, "board_reg_no")}
                          onChange={(e) =>
                            handleFieldChange(
                              s.id,
                              "board_reg_no",
                              e.target.value,
                            )
                          }
                        />
                      </td>
                      <td style={{ padding: 4 }}>
                        <input
                          type="text"
                          className="grid-input"
                          style={{
                            height: 30,
                            border: "1px solid #cbd5e1",
                            padding: "0 8px",
                            fontSize: 14,
                            width: "100%",
                            outline: "none",
                          }}
                          value={getVal(s, "passout_symbol_no")}
                          onChange={(e) =>
                            handleFieldChange(
                              s.id,
                              "passout_symbol_no",
                              e.target.value,
                            )
                          }
                        />
                      </td>
                      <td style={{ padding: 4 }}>
                        <input
                          type="text"
                          className="grid-input"
                          style={{
                            height: 30,
                            border: "1px solid #cbd5e1",
                            padding: "0 4px",
                            fontSize: 14,
                            width: "100%",
                            outline: "none",
                            textAlign: "center",
                          }}
                          value={getVal(s, "passout_gpa")}
                          onChange={(e) =>
                            handleFieldChange(
                              s.id,
                              "passout_gpa",
                              e.target.value,
                            )
                          }
                        />
                      </td>
                      <td style={{ padding: 4 }}>
                        <input
                          type="text"
                          className="grid-input"
                          style={{
                            height: 30,
                            border: "1px solid #cbd5e1",
                            padding: "0 4px",
                            fontSize: 14,
                            width: "100%",
                            outline: "none",
                            textAlign: "center",
                          }}
                          value={getVal(s, "passout_grade")}
                          onChange={(e) =>
                            handleFieldChange(
                              s.id,
                              "passout_grade",
                              e.target.value,
                            )
                          }
                        />
                      </td>
                      <td style={{ padding: 4 }}>
                        <textarea
                          className="grid-input"
                          style={{
                            height: 30,
                            border: "1px solid #cbd5e1",
                            padding: "4px 8px",
                            fontSize: 14,
                            width: "100%",
                            outline: "none",
                            resize: "vertical",
                            minHeight: 30,
                          }}
                          value={getVal(s, "passout_remarks")}
                          onChange={(e) =>
                            handleFieldChange(
                              s.id,
                              "passout_remarks",
                              e.target.value,
                            )
                          }
                        />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Pagination */}
        <DataTableFooter
          pagination={
            filteredStudents.length > 0
              ? {
                  current: filters.currentPage,
                  total: totalPages,
                  perPage: filters.entriesPerPage,
                  onChange: (page) =>
                    setFilters((prev) => ({ ...prev, currentPage: page })),
                }
              : null
          }
          total={filteredStudents.length}
          rowsCount={paginatedStudents.length}
        />
      </div>

      <AlertModal
        show={alertConfig.show}
        title={alertConfig.title}
        message={alertConfig.message}
        type={alertConfig.type}
        onClose={() => setAlertConfig((prev) => ({ ...prev, show: false }))}
      />
    </div>
  );
};

export default PassoutStudentPage;
