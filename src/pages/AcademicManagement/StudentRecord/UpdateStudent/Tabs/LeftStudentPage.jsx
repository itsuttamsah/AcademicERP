import React, { useState, useEffect, useMemo } from "react";
import { useLocation } from "react-router-dom";
import { useSchedule } from "../../../../../context/ScheduleContext";
import TabNavigation from "../../../../../components/TabNavigation";
import SearchableSelect from "../../../../../components/SearchableSelect";
import TableControls from "../../../../../components/TableControls";
import API_URL from "../../../../../config/api";
import { Save } from "lucide-react";
import NepaliDatePicker from "../../../../../components/NepaliDatePicker";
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

const STATUS_OPTIONS = [
  "Passout",
  "Dropout",
  "Suspended",
  "Withdrawn",
  "Transferred",
];
const REMARKS_OPTIONS = [
  "Voluntary Dropout",
  "Academic Dropout",
  "Financial Dropout",
  "Transfer Dropout",
  "Disciplinary Dropout",
  "Health-Related Dropout",
  "Non-Attendance Dropout",
];

const statusOptionsMap = [
  { value: "", label: "**select status**" },
  ...STATUS_OPTIONS.map((opt) => ({ value: opt, label: opt })),
];

const remarksOptionsMap = [
  { value: "", label: "Remarks..." },
  ...REMARKS_OPTIONS.map((opt) => ({ value: opt, label: opt })),
];

const LeftStudentPage = () => {
  const location = useLocation();
  const { classes, sections, assignedSections, activeYear } = useSchedule();

  const [students, setStudents] = useState([]);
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
    classId: "",
    sectionId: "",
    search: "",
    entriesPerPage: 10,
    currentPage: 1,
  });

  const classSectionOptions = useMemo(() => {
    const options = [];
    (assignedSections || []).forEach((as) => {
      const cls = (classes || []).find(
        (c) => c.id?.toString() === as.class_id?.toString(),
      );
      const sec = (sections || []).find(
        (s) => s.id?.toString() === as.section_id?.toString(),
      );
      if (cls && sec) {
        const clsName = cls.class_name || cls.name || "Unnamed Class";
        const secName = sec.section_name || sec.name || "Unnamed Section";
        options.push({
          value: `${cls.id}-${sec.id}`,
          label: `${clsName}-${secName}`,
        });
      }
    });
    (classes || []).forEach((cls) => {
      const hasSection = (assignedSections || []).some(
        (as) => as.class_id?.toString() === cls.id?.toString(),
      );
      if (!hasSection) {
        options.push({
          value: `${cls.id}-0`,
          label: cls.class_name || cls.name || "Unnamed Class",
        });
      }
    });
    return options.sort((a, b) => (a.label || "").localeCompare(b.label || ""));
  }, [classes, sections, assignedSections]);

  const selectedValue = useMemo(() => {
    if (!filters.classId) return "";
    return `${filters.classId}-${filters.sectionId || "0"}`;
  }, [filters.classId, filters.sectionId]);

  const handleClassSectionChange = (val) => {
    if (!val) {
      setFilters((prev) => ({
        ...prev,
        classId: "",
        sectionId: "",
        currentPage: 1,
      }));
      return;
    }
    const [cId, sId] = val.split("-");
    setFilters((prev) => ({
      ...prev,
      classId: cId,
      sectionId: sId === "0" ? "" : sId,
      currentPage: 1,
    }));
  };

  const fetchStudents = async () => {
    if (!filters.classId) return;
    try {
      setLoading(true);
      const token = localStorage.getItem("erp_token");
      // Include academic_year so historical year shows left students from that year
      const yearParam = activeYear
        ? `&academic_year=${encodeURIComponent(activeYear)}`
        : "";
      const res = await fetch(
        `${API_URL}/api/students?status=all${yearParam}`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      if (res.ok) {
        window.dispatchEvent(new Event("erp_data_changed"));
        const data = await res.json();
        const filtered = data
          .filter((s) => {
            // Use hist_class_id for historical year view, class_id for current
            const effectiveClassId = s.hist_class_id ?? s.class_id;
            const effectiveSectionId = s.hist_section_id ?? s.section_id;
            const classMatch =
              effectiveClassId?.toString() === filters.classId.toString();
            const sectionMatch =
              !filters.sectionId ||
              effectiveSectionId?.toString() === filters.sectionId.toString();
            return classMatch && sectionMatch;
          })
          .sort((a, b) => {
            const rollA = parseInt(a.roll_no) || 0;
            const rollB = parseInt(b.roll_no) || 0;
            return rollA - rollB;
          });
        setStudents(filtered);
        setEditableStudents({});
      }
    } catch (err) {
      console.error("Failed to fetch students", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStudents();
  }, [filters.classId, filters.sectionId, activeYear]); // eslint-disable-line react-hooks/exhaustive-deps

  const stats = useMemo(() => {
    const current = students.filter((s) => s.status === "active").length;
    const left = students.filter((s) => s.status !== "active").length;
    return { total: students.length, left, current };
  }, [students]);

  const filteredStudents = useMemo(() => {
    return students.filter((s) => {
      if (filters.search) {
        const srch = filters.search.toLowerCase();
        return (
          `${s.first_name} ${s.last_name}`.toLowerCase().includes(srch) ||
          (s.registration_no || "").toString().toLowerCase().includes(srch)
        );
      }
      return true;
    });
  }, [students, filters.search]);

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
    if (editableStudents[s.id] && editableStudents[s.id][field] !== undefined) {
      return editableStudents[s.id][field];
    }
    if (s.status !== "active") {
      if (field === "status") return s.left_reason || "";
      if (field === "date") return s.left_date || "";
      if (field === "remarks") return s.passout_remarks || "";
    }
    return "";
  };

  const handleBulkSave = async () => {
    const updatedIds = Object.keys(editableStudents);
    if (updatedIds.length === 0) {
      setAlertConfig({
        show: true,
        title: "Information",
        message: "No changes made.",
        type: "primary",
      });
      return;
    }
    try {
      setSaving(true);
      const token = localStorage.getItem("erp_token");
      const updates = updatedIds.map(async (id) => {
        const data = editableStudents[id];
        const student = students.find((s) => s.id.toString() === id);
        if (!student) return;

        let newStatus =
          data.status !== undefined
            ? data.status
            : student.status !== "active"
              ? student.left_reason
              : "";
        let newDate =
          data.date !== undefined
            ? data.date
            : student.status !== "active"
              ? student.left_date || ""
              : "";
        let newRemarks =
          data.remarks !== undefined
            ? data.remarks
            : student.status !== "active"
              ? student.passout_remarks || ""
              : "";

        const finalStatus = newStatus ? "left" : "active";

        if (finalStatus === "active") {
          newDate = "";
          newRemarks = "";
        }

        return fetch(`${API_URL}/api/students/${id}`, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            status: finalStatus,
            left_reason: newStatus,
            left_date: newDate,
            passout_remarks: newRemarks,
          }),
        });
      });
      await Promise.all(updates);
      setAlertConfig({
        show: true,
        title: "Success",
        message: "Student status updated successfully.",
        type: "success",
      });
      fetchStudents();
    } catch (err) {
      setAlertConfig({
        show: true,
        title: "Error",
        message: "Failed to update student status.",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    { key: "id", label: "ID" },
    { key: "registration_no", label: "ADM. NO." },
    { key: "first_name", label: "NAME" },
    { key: "roll_no", label: "ROLL NO." },
  ];

  return (
    <div className="module-container">
      <TabNavigation tabs={TABS} />

      <div className="sub-tab-content" style={{ padding: "5px 20px 0 20px" }}>
        {/* Row 1: Labels */}
        <div style={{ marginBottom: "4px" }}>
          <span
            style={{ fontSize: "13px", fontWeight: "600", color: "#475569" }}
          >
            Class
          </span>
        </div>

        {/* Row 2: Dropdown & Stats */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "20px",
            marginBottom: "0px",
          }}
        >
          <div style={{ width: "280px" }}>
            <SearchableSelect
              options={classSectionOptions}
              value={selectedValue}
              onChange={handleClassSectionChange}
              placeholder="Select Class-Section"
              width="100%"
            />
          </div>
          <div
            style={{
              display: "flex",
              gap: "20px",
              fontSize: "13px",
              color: "#475569",
              fontWeight: "600",
            }}
          >
            <span>Total : {stats.total}</span>
            <span>Left : {stats.left}</span>
            <span>Current : {stats.current}</span>
          </div>
        </div>

        {/* Row 3: Table Controls */}
        <div style={{ marginBottom: "0px" }}>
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
            title="Left_Student_List"
            onPrint={() => window.print()}
            rightControls={
              <Button
                variant="primary"
                onClick={handleBulkSave}
                disabled={saving}
                style={{
                  height: "34px",
                  borderRadius: "0",
                  padding: "0 24px",
                  fontSize: "13px",
                  fontWeight: "700",
                }}
              >
                {saving ? "Saving..." : "Save"}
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
                  <th
                    style={{
                      width: "60px",
                      textAlign: "center",
                      position: "sticky",
                      top: 0,
                      zIndex: 5,
                      background: "#f8fafc",
                    }}
                  >
                    ID
                  </th>
                  <th
                    style={{
                      width: "110px",
                      textAlign: "center",
                      position: "sticky",
                      top: 0,
                      zIndex: 5,
                      background: "#f8fafc",
                    }}
                  >
                    ADM. NO.
                  </th>
                  <th
                    style={{
                      position: "sticky",
                      top: 0,
                      zIndex: 5,
                      background: "#f8fafc",
                    }}
                  >
                    NAME
                  </th>
                  <th
                    style={{
                      width: "100px",
                      textAlign: "center",
                      position: "sticky",
                      top: 0,
                      zIndex: 5,
                      background: "#f8fafc",
                    }}
                  >
                    ROLL NO.
                  </th>
                  <th
                    style={{
                      width: "180px",
                      textAlign: "center",
                      position: "sticky",
                      top: 0,
                      zIndex: 5,
                      background: "#f8fafc",
                    }}
                  >
                    STATUS
                  </th>
                  <th
                    style={{
                      width: "180px",
                      textAlign: "center",
                      position: "sticky",
                      top: 0,
                      zIndex: 5,
                      background: "#f8fafc",
                    }}
                  >
                    DATE
                  </th>
                  <th
                    style={{
                      position: "sticky",
                      top: 0,
                      zIndex: 5,
                      background: "#f8fafc",
                    }}
                  >
                    REMARKS
                  </th>
                  <th
                    style={{
                      width: "160px",
                      textAlign: "center",
                      position: "sticky",
                      top: 0,
                      zIndex: 5,
                      background: "#f8fafc",
                    }}
                  >
                    SEND
                  </th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <TableSpinner colSpan={8} text="Loading left students..." />
                ) : !filters.classId ? (
                  <tr>
                    <td
                      colSpan={8}
                      style={{
                        textAlign: "center",
                        padding: "60px",
                        color: "#64748b",
                      }}
                    >
                      Please select a Class-Section to manage status.
                    </td>
                  </tr>
                ) : paginatedStudents.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      style={{
                        textAlign: "center",
                        padding: "60px",
                        color: "#64748b",
                      }}
                    >
                      No students found.
                    </td>
                  </tr>
                ) : (
                  paginatedStudents.map((s, idx) => (
                    <tr key={s.id || `row-${idx}`}>
                      <td
                        style={{
                          textAlign: "center",
                          fontSize: "14px",
                          height: "48px",
                        }}
                      >
                        {s.id}
                      </td>
                      <td style={{ textAlign: "center", fontSize: "14px" }}>
                        {s.registration_no}
                      </td>
                      <td
                        style={{ fontSize: "14px", paddingLeft: "12px" }}
                      >{`${s.first_name} ${s.last_name}`}</td>
                      <td style={{ textAlign: "center", fontSize: "14px" }}>
                        {s.roll_no}
                      </td>
                      <td style={{ padding: "4px" }}>
                        <div style={{ width: "80%", margin: "0 auto" }}>
                          <SearchableSelect
                            options={statusOptionsMap}
                            value={getVal(s, "status")}
                            onChange={(val) =>
                              handleFieldChange(s.id, "status", val)
                            }
                            placeholder="**select status**"
                            menuPortalTarget={document.body}
                          />
                        </div>
                      </td>
                      <td style={{ padding: "4px" }}>
                        <div style={{ width: "80%", margin: "0 auto" }}>
                          <NepaliDatePicker
                            className="grid-input"
                            value={getVal(s, "date")}
                            onChange={(val) =>
                              handleFieldChange(s.id, "date", val)
                            }
                            usePortal={true}
                            style={{
                              height: "28px",
                              border: "1px solid #e2e8f0",
                              width: "100%",
                              fontSize: "14px",
                              textAlign: "center",
                              borderRadius: "4px",
                            }}
                          />
                        </div>
                      </td>
                      <td style={{ padding: "4px" }}>
                        <div style={{ width: "80%", margin: "0 auto" }}>
                          <SearchableSelect
                            options={remarksOptionsMap}
                            value={getVal(s, "remarks")}
                            onChange={(val) =>
                              handleFieldChange(s.id, "remarks", val)
                            }
                            placeholder={
                              !getVal(s, "status") ? "" : "Remarks..."
                            }
                            disabled={!getVal(s, "status")}
                            menuPortalTarget={document.body}
                          />
                        </div>
                      </td>
                      <td style={{ padding: "4px" }}>
                        <div
                          style={{
                            display: "flex",
                            gap: "12px",
                            fontSize: "13px",
                            color: "#64748b",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <label
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: "4px",
                              cursor: "pointer",
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={getVal(s, "send_sms")}
                              onChange={(e) =>
                                handleFieldChange(
                                  s.id,
                                  "send_sms",
                                  e.target.checked,
                                )
                              }
                            />{" "}
                            SMS
                          </label>
                          <label
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: "4px",
                              cursor: "pointer",
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={getVal(s, "send_notification")}
                              onChange={(e) =>
                                handleFieldChange(
                                  s.id,
                                  "send_notification",
                                  e.target.checked,
                                )
                              }
                            />{" "}
                            Notification
                          </label>
                        </div>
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

export default LeftStudentPage;
