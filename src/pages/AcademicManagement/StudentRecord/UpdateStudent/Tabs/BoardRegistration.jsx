import React, { useState, useEffect, useMemo } from "react";
import { useSchedule } from "../../../../../context/ScheduleContext";
import TabNavigation from "../../../../../components/TabNavigation";
import SearchableSelect from "../../../../../components/SearchableSelect";
import TableControls from "../../../../../components/TableControls";
import API_URL from "../../../../../config/api";
import { Save, RotateCcw } from "lucide-react";
import AlertModal from "../../../../../components/AlertModal";
import DataTableFooter from "../../../../../components/DataTableFooter";
import Button from "../../../../../components/ui/Button";

const TABS = [
  { label: "UPDATE STUDENT", path: "/student/update" },
  { label: "LEFT STUDENT", path: "/student/update-left" },
  { label: "PASSOUT STUDENTS", path: "/student/update-passout" },
  { label: "BOARD REGD No", path: "/student/update-board" },
  { label: "LEDGER PANA", path: "/student/update-ledger-pana" },
];

const BoardRegistration = () => {
  const { classes, sections, assignedSections } = useSchedule();

  const [students, setStudents] = useState([]);
  const [activePairings, setActivePairings] = useState([]); // Discovered from students
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editableBoardRegs, setEditableBoardRegs] = useState({});
  const [alertConfig, setAlertConfig] = useState({
    show: false,
    title: "",
    message: "",
    type: "success",
  });

  const [filters, setFilters] = useState({
    classSectionId: "",
    startNo: "",
    padWidth: "",
    prefix: "",
    suffix: "",
    search: "",
    entriesPerPage: 10,
    currentPage: 1,
  });

  // Derive integrated Class-Section options
  const classSectionOptions = useMemo(() => {
    const options = [];
    const seenPairings = new Set();

    (classes || []).forEach((cls) => {
      // 1. Discovery from Formal Assignments (Setup)
      const formalAssignments = (assignedSections || []).filter((as) => {
        const asClassId = as.class_id || as.classId;
        return asClassId?.toString() === cls.id?.toString();
      });

      // 2. Discovery from Active Student Pairings (Admission Records)
      const studentPairings = (activePairings || []).filter((ap) => {
        const apClassId = ap.class_id || ap.classId;
        return apClassId?.toString() === cls.id?.toString();
      });

      // Filter for valid section pairings (exclude 0/null)
      const validSectionPairings = [
        ...formalAssignments,
        ...studentPairings,
      ].filter((as) => {
        const sid = as.section_id || as.sectionId;
        return sid && sid.toString() !== "0";
      });

      if (validSectionPairings.length > 0) {
        validSectionPairings.forEach((as) => {
          const asSectionId = as.section_id || as.sectionId;
          const pairKey = `${cls.id}-${asSectionId}`;
          if (seenPairings.has(pairKey)) return;
          seenPairings.add(pairKey);

          const sec = (sections || []).find(
            (s) => s.id?.toString() === asSectionId?.toString(),
          );
          const clsName = cls.class_name || cls.name || "Unnamed Class";
          const secName = sec?.section_name || sec?.name || "Unnamed";
          const label = `${clsName}-${secName}`;
          options.push({
            value: pairKey,
            label: label,
          });
        });
      } else {
        // Fallback: If no valid sub-sections for this class, always show the base class option
        options.push({
          value: `${cls.id}-0`,
          label: cls.class_name || cls.name || "Unnamed Class",
        });
      }
    });

    return options.sort((a, b) => (a.label || "").localeCompare(b.label || ""));
  }, [assignedSections, activePairings, classes, sections]);

  const fetchActivePairings = async () => {
    try {
      const token = localStorage.getItem("erp_token");
      const res = await fetch(`${API_URL}/api/students/active-pairings`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        window.dispatchEvent(new Event("erp_data_changed"));
        setActivePairings(await res.json());
      }
    } catch (err) {
      console.error("Failed to fetch active pairings", err);
    }
  };

  useEffect(() => {
    fetchActivePairings();
  }, []);

  // Fetch Students
  const fetchStudents = async () => {
    if (!filters.classSectionId) return;
    try {
      setLoading(true);
      const token = localStorage.getItem("erp_token");
      const [cId, sId] = filters.classSectionId.split("-");

      const res = await fetch(`${API_URL}/api/students`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.ok) {
        window.dispatchEvent(new Event("erp_data_changed"));
        const data = await res.json();
        // Filter by specific class and section
        const filtered = data.filter((s) => {
          const classMatch = s.class_id?.toString() === cId.toString();
          // If sId is '0', it means we are looking for students with no section assigned or just the class group
          const sectionMatch =
            sId === "0" || s.section_id?.toString() === sId.toString();
          return classMatch && sectionMatch;
        });

        setStudents(filtered);

        const initialRegs = {};
        filtered.forEach((s) => {
          initialRegs[s.id] = s.board_reg_no || "";
        });
        setEditableBoardRegs(initialRegs);
      }
    } catch (err) {
      console.error("Failed to fetch students", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (filters.classSectionId) {
      fetchStudents();
    }
  }, [filters.classSectionId]);

  const handleReset = () => {
    setFilters({
      classSectionId: "",
      startNo: "",
      padWidth: "",
      prefix: "",
      suffix: "",
      search: "",
      entriesPerPage: 10,
      currentPage: 1,
    });
    setStudents([]);
    setEditableBoardRegs({});
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      const token = localStorage.getItem("erp_token");

      const updatePromises = Object.entries(editableBoardRegs).map(
        async ([id, regNo]) => {
          const original = students.find((s) => s.id.toString() === id);
          if (original && (original.board_reg_no || "") === regNo) return null;

          return fetch(`${API_URL}/api/students/${id}`, {
            method: "PUT",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ board_reg_no: regNo, isEdit: "true" }),
          });
        },
      );

      await Promise.all(updatePromises.filter((p) => p !== null));

      setAlertConfig({
        show: true,
        title: "Success",
        message: "Board Registration numbers updated successfully!",
        type: "success",
      });
      fetchStudents();
    } catch (err) {
      setAlertConfig({
        show: true,
        title: "Error",
        message: "Failed to update records.",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const filteredStudentsList = useMemo(() => {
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
    return filteredStudentsList.slice(start, start + filters.entriesPerPage);
  }, [filteredStudentsList, filters.currentPage, filters.entriesPerPage]);

  const totalPages = Math.ceil(
    filteredStudentsList.length / filters.entriesPerPage,
  );

  return (
    <div className="module-container">
      <TabNavigation tabs={TABS} />

      <div className="sub-tab-content" style={{ padding: "5px 20px 0 20px" }}>
        {/* ROW 1: Labels */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "250px 120px 140px 120px 120px 1fr",
            gap: "20px",
            marginBottom: "4px",
          }}
        >
          <label
            style={{ fontSize: "13px", fontWeight: "600", color: "#777b80ff" }}
          >
            Class-Section
          </label>
          <label
            style={{ fontSize: "13px", fontWeight: "600", color: "#777b80ff" }}
          >
            Start No.
          </label>
          <label
            style={{ fontSize: "13px", fontWeight: "600", color: "#777b80ff" }}
          >
            Pad Width
          </label>
          <label
            style={{ fontSize: "13px", fontWeight: "600", color: "#777b80ff" }}
          >
            Prefix
          </label>
          <label
            style={{ fontSize: "13px", fontWeight: "600", color: "#777b80ff" }}
          >
            Suffix
          </label>
        </div>

        {/* ROW 2: Inputs */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "250px 120px 140px 120px 120px 1fr",
            gap: "20px",
            alignItems: "center",
            marginBottom: "0px",
          }}
        >
          <SearchableSelect
            options={[
              { value: "", label: "Select Class-Section" },
              ...classSectionOptions,
            ]}
            value={filters.classSectionId}
            onChange={(val) =>
              setFilters((prev) => ({
                ...prev,
                classSectionId: val,
                currentPage: 1,
              }))
            }
          />
          <input
            type="number"
            className="form-group input"
            style={{ height: "34px", textAlign: "center" }}
            value={filters.startNo}
            onChange={(e) =>
              setFilters((prev) => ({ ...prev, startNo: e.target.value }))
            }
            placeholder="e.g. 0001"
          />
          <input
            type="number"
            className="form-group input"
            style={{ height: "33px", textAlign: "center" }}
            value={filters.padWidth}
            onChange={(e) =>
              setFilters((prev) => ({ ...prev, padWidth: e.target.value }))
            }
            placeholder="Width"
          />
          <input
            type="text"
            className="form-group input"
            style={{ height: "34px", textAlign: "center" }}
            value={filters.prefix}
            onChange={(e) =>
              setFilters((prev) => ({ ...prev, prefix: e.target.value }))
            }
            placeholder="Prefix"
          />
          <input
            type="text"
            className="form-group input"
            style={{ height: "34px", textAlign: "center" }}
            value={filters.suffix}
            onChange={(e) =>
              setFilters((prev) => ({ ...prev, suffix: e.target.value }))
            }
            placeholder="Suffix"
          />
        </div>

        {/* ROW 3: Table Controls */}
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
            data={filteredStudentsList}
            columns={[
              { key: "registration_no", label: "ADM. NO" },
              { key: "roll_no", label: "ROLL NO." },
              { key: "first_name", label: "NAME" },
              { key: "board_reg_no", label: "BOARD REGD." },
            ]}
            title="Board_Registration_List"
            onPrint={() => window.print()}
            rightControls={
              <div style={{ display: "flex", gap: "8px" }}>
                <Button
                  variant="outline"
                  onClick={handleReset}
                  style={{
                    height: "34px",
                    borderRadius: "0",
                    padding: "0 20px",
                    fontSize: "13px",
                  }}
                >
                  Reset
                </Button>
                <Button
                  variant="primary"
                  onClick={handleSave}
                  disabled={saving || !filters.classSectionId}
                  style={{
                    height: "34px",
                    borderRadius: "0",
                    padding: "0 20px",
                    fontSize: "13px",
                    fontWeight: "700",
                  }}
                >
                  {saving ? "Saving..." : "Update"}
                </Button>
              </div>
            }
          />
        </div>

        {/* Table Content */}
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
                    ADM. NO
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
                    ROLL NO.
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
                    IS LEFT
                  </th>
                  <th
                    style={{
                      width: "250px",
                      position: "sticky",
                      top: 0,
                      zIndex: 5,
                      background: "#f8fafc",
                    }}
                  >
                    BOARD REGD.
                  </th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td
                      colSpan={6}
                      style={{ textAlign: "center", padding: "40px" }}
                    >
                      Loading students...
                    </td>
                  </tr>
                ) : paginatedStudents.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      style={{
                        textAlign: "center",
                        padding: "40px",
                        color: "#9ca3af",
                      }}
                    >
                      {filters.classSectionId
                        ? "No students found in this section."
                        : "Please select a Class-Section to view students."}
                    </td>
                  </tr>
                ) : (
                  paginatedStudents.map((student) => (
                    <tr key={student.id}>
                      <td style={{ textAlign: "center", fontSize: "14px" }}>
                        {student.id}
                      </td>
                      <td style={{ textAlign: "center", fontSize: "14px" }}>
                        {student.registration_no}
                      </td>
                      <td style={{ textAlign: "center", fontSize: "14px" }}>
                        {student.roll_no}
                      </td>
                      <td style={{ fontSize: "14px" }}>
                        {student.first_name} {student.last_name}
                      </td>
                      <td style={{ textAlign: "center" }}>
                        <span
                          className={`status-badge ${student.status === "left" ? "inactive" : "active"}`}
                        >
                          {student.status === "left" ? "True" : "False"}
                        </span>
                      </td>
                      <td style={{ padding: "4px 8px" }}>
                        <input
                          type="text"
                          className="grid-input"
                          style={{
                            height: "30px",
                            fontSize: "14px",
                            textAlign: "center",
                            width: "100%",
                            border: "1px solid #cbd5e1",
                            borderRadius: "4px",
                            outline: "none",
                          }}
                          value={editableBoardRegs[student.id] || ""}
                          onChange={(e) =>
                            setEditableBoardRegs((prev) => ({
                              ...prev,
                              [student.id]: e.target.value,
                            }))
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

        <DataTableFooter
          pagination={
            filteredStudentsList.length > 0
              ? {
                  current: filters.currentPage,
                  total: totalPages,
                  perPage: filters.entriesPerPage,
                  onChange: (pg) =>
                    setFilters((prev) => ({ ...prev, currentPage: pg })),
                }
              : null
          }
          total={filteredStudentsList.length}
          rowsCount={paginatedStudents.length}
        />
      </div>

      <AlertModal
        show={alertConfig.show}
        onClose={() => setAlertConfig((prev) => ({ ...prev, show: false }))}
        title={alertConfig.title}
        message={alertConfig.message}
        type={alertConfig.type}
      />
    </div>
  );
};

export default BoardRegistration;
