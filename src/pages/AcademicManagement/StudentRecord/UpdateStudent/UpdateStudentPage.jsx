import React, { useState, useEffect, useMemo } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useSchedule } from "../../../../context/ScheduleContext";
import TabNavigation from "../../../../components/TabNavigation";
import SearchableSelect from "../../../../components/SearchableSelect";
import MultiSelectDropdown from "../../../../components/MultiSelectDropdown";
import API_URL from "../../../../config/api";
import { Save, Download, Search, RefreshCw } from "lucide-react";
import NepaliDate from "nepali-date-converter";
import NepaliDatePicker from "../../../../components/NepaliDatePicker";
import AlertModal from "../../../../components/AlertModal";
import TableControls from "../../../../components/TableControls";
import DataTableFooter from "../../../../components/DataTableFooter";
import LedgerPanaTab from "./Tabs/LedgerPanaTab";
import { TableSpinner } from "../../../../components/ui/Spinner";
import Button from "../../../../components/ui/Button";

const TABS = [
  { label: "UPDATE STUDENT", path: "/student/update" },
  { label: "LEFT STUDENT", path: "/student/update-left" },
  { label: "PASSOUT STUDENTS", path: "/student/update-passout" },
  { label: "BOARD REGD No", path: "/student/update-board" },
  { label: "LEDGER PANA", path: "/student/update-ledger-pana" },
];

const UpdateStudentPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    classes,
    sections,
    assignedSections,
    studentCategories,
    activeYear,
    academicYears,
  } = useSchedule();
  // True when navbar year is not the currently active DB year
  const isHistoricalView = !!(
    activeYear &&
    academicYears.length > 0 &&
    !academicYears.find((y) => y.year_name === activeYear && y.is_active)
  );

  const studentTypes = useMemo(
    () =>
      (studentCategories || [])
        .filter((c) => c.category_type === "STUDENT_TYPE")
        .map((c) => c.name),
    [studentCategories],
  );
  const mediums = useMemo(
    () =>
      (studentCategories || [])
        .filter((c) => c.category_type === "MEDIUM")
        .map((c) => c.name),
    [studentCategories],
  );
  const houseNames = useMemo(
    () =>
      (studentCategories || [])
        .filter((c) => c.category_type === "HOUSE_NAME")
        .map((c) => c.name),
    [studentCategories],
  );

  // Pre-built option arrays for SearchableSelect (stable references)
  const GENDER_OPTS = useMemo(
    () => [
      { value: "", label: "— Select —" },
      { value: "Male", label: "Male" },
      { value: "Female", label: "Female" },
      { value: "Other", label: "Other" },
    ],
    [],
  );

  const BLOOD_OPTS = useMemo(
    () => [
      { value: "", label: "— Select —" },
      ...["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"].map((v) => ({
        value: v,
        label: v,
      })),
    ],
    [],
  );

  const DISABILITY_OPTS = useMemo(
    () => [
      { value: "false", label: "No" },
      { value: "true", label: "Yes" },
    ],
    [],
  );

  const sectionOpts = useMemo(
    () => [
      { value: "", label: "— Select —" },
      ...(sections || []).map((sec) => ({
        value: sec.id?.toString() || "",
        label: sec.name || sec.section_name || "Unnamed",
      })),
    ],
    [sections],
  );

  const mediumOpts = useMemo(
    () => [
      { value: "", label: "— Select —" },
      ...mediums.map((m) => ({ value: m, label: m })),
    ],
    [mediums],
  );

  const houseOpts = useMemo(
    () => [
      { value: "", label: "— Select —" },
      ...houseNames.map((h) => ({ value: h, label: h })),
    ],
    [houseNames],
  );

  const studentTypeOpts = useMemo(
    () => [
      { value: "", label: "— Select —" },
      ...studentTypes.map((st) => ({ value: st, label: st })),
    ],
    [studentTypes],
  );

  const currentStatus = useMemo(() => {
    if (location.pathname.includes("update-left")) return "left";
    if (location.pathname.includes("update-passout")) return "passout";
    return "active";
  }, [location.pathname]);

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

  const [filters, setFilters] = useState(() => {
    try {
      const saved = sessionStorage.getItem("update_student_filters");
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return {
      classId: "",
      sectionIds: [],
      search: "",
      entriesPerPage: 10,
      currentPage: 1,
      sortAs: "default",
    };
  });

  useEffect(() => {
    sessionStorage.setItem("update_student_filters", JSON.stringify(filters));
  }, [filters]);

  const fetchStudents = async () => {
    try {
      setLoading(true);
      const token =
        localStorage.getItem("erp_token") ||
        localStorage.getItem("token") ||
        localStorage.getItem("erp_teacher_token");
      const yearParam = activeYear
        ? `&academic_year=${encodeURIComponent(activeYear)}`
        : "";
      const res = await fetch(
        `${API_URL}/api/students?status=${currentStatus}${yearParam}`,
        {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        },
      );

      if (res.status === 401 || res.status === 403) {
        console.warn("Unauthorized / session expired when fetching students.");
        setStudents([]);
        return;
      }

      if (res.ok) {
        window.dispatchEvent(new Event("erp_data_changed"));
        const data = await res.json();
        setStudents(data);
        setEditableStudents({}); // Clear edits on refetch
      }
    } catch (err) {
      console.error("Failed to fetch students from API:", err);
      showAlert(
        "Network Error",
        "Failed to load students. Please refresh the page.",
        "danger",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStudents();
  }, [currentStatus, activeYear]); // eslint-disable-line react-hooks/exhaustive-deps

  const availableSections = useMemo(() => {
    if (!filters.classId) return [];
    const assignedIds = (assignedSections || [])
      .filter((as) => as.class_id?.toString() === filters.classId?.toString())
      .map((as) => as.section_id?.toString());

    const recordIds = students
      .filter((s) => {
        const effectiveClassId = s.hist_class_id ?? s.class_id;
        return effectiveClassId?.toString() === filters.classId?.toString();
      })
      .map((s) => (s.hist_section_id ?? s.section_id)?.toString())
      .filter((id) => id && id !== "0");

    // Union of both sets to ensure all relevant sections appear
    const uniqueIds = [...new Set([...assignedIds, ...recordIds])];

    return (sections || [])
      .filter((s) => uniqueIds.includes(s.id?.toString()))
      .map((s) => ({
        value: s.id?.toString() || "",
        label: s.name || s.section_name || "Unnamed Section",
      }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [filters.classId, sections, assignedSections, students]);

  const filteredStudents = useMemo(() => {
    if (!filters.classId) return [];

    const filtered = students.filter((s) => {
      const effectiveClassId = s.hist_class_id ?? s.class_id;
      const effectiveSectionId = s.hist_section_id ?? s.section_id;
      const matchesClass =
        !filters.classId ||
        effectiveClassId?.toString() === filters.classId?.toString();
      const matchesSection =
        filters.sectionIds.length === 0 ||
        filters.sectionIds
          .map((id) => id?.toString())
          .includes(effectiveSectionId?.toString());
      const matchesSearch =
        !filters.search ||
        `${s.first_name} ${s.last_name}`
          .toLowerCase()
          .includes(filters.search.toLowerCase()) ||
        (s.registration_no || "")
          .toString()
          .toLowerCase()
          .includes(filters.search.toLowerCase()) ||
        (s.id || "")
          .toString()
          .toLowerCase()
          .includes(filters.search.toLowerCase());
      return matchesClass && matchesSection && matchesSearch;
    });

    const sorted = [...filtered];
    if (filters.sortAs === "name_asc") {
      sorted.sort((a, b) =>
        (a.first_name || "").localeCompare(b.first_name || ""),
      );
    } else if (filters.sortAs === "roll_asc") {
      sorted.sort(
        (a, b) => (parseInt(a.roll_no) || 0) - (parseInt(b.roll_no) || 0),
      );
    } else if (filters.sortAs === "regd_no") {
      sorted.sort((a, b) =>
        (a.registration_no || "").localeCompare(b.registration_no || ""),
      );
    } else if (filters.sortAs === "board_regd") {
      sorted.sort((a, b) =>
        (a.board_reg_no || "").localeCompare(b.board_reg_no || ""),
      );
    } else if (filters.sortAs === "section") {
      sorted.sort((a, b) =>
        (a.section_name || "").localeCompare(b.section_name || ""),
      );
    } else if (filters.sortAs === "section_roll") {
      sorted.sort((a, b) => {
        const secCmp = (a.section_name || "").localeCompare(
          b.section_name || "",
        );
        return secCmp !== 0
          ? secCmp
          : (parseInt(a.roll_no) || 0) - (parseInt(b.roll_no) || 0);
      });
    }

    return sorted;
  }, [
    students,
    filters.classId,
    filters.sectionIds,
    filters.search,
    filters.sortAs,
  ]);

  const totalPages = Math.ceil(
    filteredStudents.length / filters.entriesPerPage,
  );
  const paginatedStudents = filteredStudents.slice(
    (filters.currentPage - 1) * filters.entriesPerPage,
    filters.currentPage * filters.entriesPerPage,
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
    return s[field] || "";
  };

  const getBoolVal = (s, field) => {
    if (editableStudents[s.id] && editableStudents[s.id][field] !== undefined) {
      return editableStudents[s.id][field];
    }
    return s[field] == true || s[field] == 1 || s[field] == "true";
  };

  const showAlert = (title, message, type = "success") => {
    setAlertConfig({ show: true, title, message, type });
  };

  const handleRowSave = async (studentId) => {
    const updates = editableStudents[studentId];
    if (!updates || Object.keys(updates).length === 0)
      return showAlert("Information", "No changes to save.", "primary");
    try {
      setSaving(true);
      const token = localStorage.getItem("erp_token");
      const res = await fetch(`${API_URL}/api/students/${studentId}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(updates),
      });
      if (res.ok) {
        window.dispatchEvent(new Event("erp_data_changed"));
        setStudents((prev) =>
          prev.map((s) => (s.id === studentId ? { ...s, ...updates } : s)),
        );
        setEditableStudents((prev) => {
          const next = { ...prev };
          delete next[studentId];
          return next;
        });
        showAlert("Success", "Student record updated successfully.", "success");
      } else {
        showAlert("Error", "Failed to update student.", "danger");
      }
    } catch (err) {
      console.error(err);
      showAlert("Error", "An error occurred while saving.", "danger");
    } finally {
      setSaving(false);
    }
  };

  const handleBulkUpdate = async () => {
    const updatesArr = Object.keys(editableStudents).map((id) => ({
      id,
      ...editableStudents[id],
    }));
    if (updatesArr.length === 0)
      return showAlert("Information", "No changes to update.", "primary");
    try {
      setSaving(true);
      const token = localStorage.getItem("erp_token");
      const res = await fetch(`${API_URL}/api/students/bulk`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ students: updatesArr }),
      });
      if (res.ok) {
        window.dispatchEvent(new Event("erp_data_changed"));
        setStudents((prev) =>
          prev.map((s) => {
            const up = editableStudents[s.id];
            return up ? { ...s, ...up } : s;
          }),
        );
        setEditableStudents({});
        showAlert(
          "Success",
          "All selected records have been updated successfully.",
          "success",
        );
      } else {
        showAlert("Error", "Failed to perform bulk update.", "danger");
      }
    } catch (err) {
      console.error(err);
      showAlert("Error", "An error occurred during bulk update.", "danger");
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    { key: "registration_no", label: "ADM NO." },
    { key: "board_reg_no", label: "BOARD REGD NO" },
    { key: "first_name", label: "FIRST NAME" },
    { key: "middle_name", label: "MIDDLE NAME" },
    { key: "last_name", label: "LAST NAME" },
    { key: "rfid_card_no", label: "CARD NO." },
    { key: "ems_id", label: "EMIS ID" },
    { key: "gender", label: "GENDER" },
    { key: "roll_no", label: "ROLL NO" },
    { key: "section_name", label: "SECTION" },
    { key: "dob_bs", label: "DOB(B.S)" },
    { key: "dob_ad", label: "DOB(A.D)" },
    { key: "father_name", label: "FATHER NAME" },
    { key: "father_contact", label: "FATHER'S CONTACT" },
    { key: "mother_name", label: "MOTHER'S NAME" },
    { key: "mother_contact", label: "MOTHER'S CONTACT" },
    { key: "perm_address", label: "ADDRESS" },
    { key: "medium", label: "MEDIUM" },
    { key: "house_name", label: "HOUSE NAME" },
    { key: "weight", label: "WEIGHT" },
    { key: "height", label: "HEIGHT" },
    { key: "aim", label: "AIM" },
    { key: "caste", label: "CASTE" },
    { key: "physical_disability", label: "DISABILITY" },
    { key: "blood_group", label: "BLOOD GROUP" },
    { key: "is_new_student", label: "NEW?" },
    { key: "student_type", label: "STUDENT TYPE" },
    { key: "ledger_pana_no", label: "LEDGERPANNO" },
    { key: "citizenship_no", label: "CITIZEN NO" },
  ];

  const inputStyle = {
    width: "100%",
    height: "31px",
    padding: "8px",
    border: "1px solid #d5d2d2c0",
    fontSize: "13px",
    outline: "none",
    boxSizing: "border-box",
    backgroundColor: "#ffffff",
  };

  // Shared header-cell style for the bulk-edit grid matching Class table header design
  const gridThStyle = {
    fontSize: "11px",
    background: "#f8fafc",
    color: "#1f2d3d",
    fontWeight: "600",
    borderRight: "1px solid #cbd5e1",
    borderBottom: "1px solid #cbd5e1",
    textTransform: "uppercase",
    whiteSpace: "nowrap",
  };

  const [reArrangeRoll, setReArrangeRoll] = useState("classSectionWise");

  const handleReArrangeRoll = async () => {
    if (!filters.classId)
      return showAlert("Warning", "Please select a class first.", "warning");
    try {
      setSaving(true);
      const token = localStorage.getItem("erp_token");
      const endpoint =
        reArrangeRoll === "classSectionWise"
          ? `${API_URL}/api/students/rearrange-roll?classId=${filters.classId}&mode=classSectionWise`
          : `${API_URL}/api/students/rearrange-roll?classId=${filters.classId}&mode=classWise`;
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        window.dispatchEvent(new Event("erp_data_changed"));
        showAlert(
          "Success",
          "Roll numbers re-arranged successfully.",
          "success",
        );
        fetchStudents();
      } else {
        showAlert("Error", "Failed to re-arrange roll numbers.", "danger");
      }
    } catch (err) {
      showAlert("Error", "An error occurred.", "danger");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="module-container">
      <TabNavigation tabs={TABS} />
      {/* LEDGER PANA tab — self-contained, no shared state needed */}
      {location.pathname.includes("update-ledger-pana") && <LedgerPanaTab />}
      {/* Historical year banner */}
      {!location.pathname.includes("update-ledger-pana") &&
        isHistoricalView && (
          <div
            style={{
              background: "#fffbeb",
              border: "1px solid #f59e0b",
              borderRadius: 0,
              padding: "10px 20px",
              display: "flex",
              alignItems: "center",
              gap: 10,
              fontSize: 13,
              color: "#92400e",
              fontWeight: 600,
            }}
          >
            <span style={{ fontSize: 16 }}>⚠️</span>
            You are viewing historical data for academic year{" "}
            <strong style={{ margin: "0 4px" }}>{activeYear}</strong>. Any edits
            you save will update the student's current record (personal data is
            always latest).
          </div>
        )}
      {!location.pathname.includes("update-ledger-pana") && (
        <div>
          <div
            className="sub-tab-content"
            style={{ padding: "5px 20px 0 20px" }}
          >
            <div
              className="update-student-fixed-toolbar"
              style={{
                position: "sticky",
                top: "40px",
                zIndex: 999,
                background: "#fff",
                marginBottom: "12px",
                borderBottom: "1px solid #e5e7eb",
              }}
            >
              {/* Filter Row: Class, Section, Sort As, Re-Arrange Roll */}
              <div
                style={{
                  display: "flex",
                  alignItems: "flex-end",
                  gap: "12px",
                  flexWrap: "wrap",
                }}
              >
                {/* Class */}
                <div style={{ minWidth: "220px" }}>
                  <div
                    style={{
                      fontSize: "12px",
                      fontWeight: "600",
                      color: "#475569",
                      marginBottom: "04px",
                    }}
                  >
                    Class
                  </div>
                  <SearchableSelect
                    options={[
                      { value: "", label: "Select Class" },
                      ...classes.map((c) => ({
                        value: c.id.toString(),
                        label: c.name || c.class_name,
                      })),
                    ]}
                    value={filters.classId}
                    onChange={(val) =>
                      setFilters((prev) => ({
                        ...prev,
                        classId: val,
                        sectionIds: [],
                        currentPage: 1,
                      }))
                    }
                    placeholder="Select Class"
                  />
                </div>
                {/* Section */}
                <div style={{ minWidth: "200px" }}>
                  <div
                    style={{
                      fontSize: "12px",
                      fontWeight: "600",
                      color: "#475569",
                      marginBottom: "4px",
                    }}
                  >
                    Section
                  </div>
                  <MultiSelectDropdown
                    options={availableSections}
                    value={filters.sectionIds}
                    onChange={(val) =>
                      setFilters((prev) => ({
                        ...prev,
                        sectionIds: val,
                        currentPage: 1,
                      }))
                    }
                    placeholder="Select Section"
                  />
                </div>
                {/* Sort As */}
                <div style={{ minWidth: "170px" }}>
                  <div
                    style={{
                      fontSize: "12px",
                      fontWeight: "600",
                      color: "#475569",
                      marginBottom: "4px",
                    }}
                  >
                    Sort As
                  </div>
                  <SearchableSelect
                    options={[
                      { value: "default", label: "Default" },
                      { value: "name_asc", label: "Name" },
                      { value: "roll_asc", label: "Roll No" },
                      { value: "regd_no", label: "Regd No" },
                      { value: "board_regd", label: "Board Regd No" },
                      { value: "section", label: "Section" },
                      { value: "section_roll", label: "Section & Roll" },
                    ]}
                    value={filters.sortAs}
                    onChange={(val) =>
                      setFilters((prev) => ({
                        ...prev,
                        sortAs: val,
                        currentPage: 1,
                      }))
                    }
                    hideSearch
                  />
                </div>
                {/* Re-Arrange Roll */}
                <div style={{ minWidth: "200px" }}>
                  <div
                    style={{
                      fontSize: "12px",
                      fontWeight: "600",
                      color: "#475569",
                      marginBottom: "4px",
                    }}
                  >
                    Re-Arrange Roll
                  </div>
                  <div style={{ display: "flex", gap: "0" }}>
                    <div style={{ flex: 1, minWidth: "150px" }}>
                      <SearchableSelect
                        options={[
                          {
                            value: "classSectionWise",
                            label: "Class & Section Wise",
                          },
                          { value: "classWise", label: "Class Wise" },
                        ]}
                        value={reArrangeRoll}
                        onChange={(val) => setReArrangeRoll(val)}
                        hideSearch
                      />
                    </div>
                    <button
                      onClick={handleReArrangeRoll}
                      disabled={saving || !filters.classId}
                      style={{
                        height: "34px",
                        padding: "0 14px",
                        fontSize: "13px",
                        fontWeight: "600",
                        background: "var(--primary)",
                        color: "#fff",
                        border: "none",
                        borderRadius: "0 2px 2px 0",
                        cursor: "pointer",
                        whiteSpace: "nowrap",
                        opacity: !filters.classId ? 0.5 : 1,
                        marginLeft: "-1px",
                        zIndex: 2,
                        position: "relative",
                      }}
                    >
                      Go
                    </button>
                  </div>
                </div>
              </div>

              {/* Table Controls */}
              <div style={{ marginTop: "0px" }}>
                <TableControls
                  searchValue={filters.search}
                  onSearchChange={(val) =>
                    setFilters((prev) => ({
                      ...prev,
                      search: val,
                      currentPage: 1,
                    }))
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
                  rightControls={
                    <Button
                      variant="primary"
                      onClick={handleBulkUpdate}
                      disabled={saving}
                      style={{
                        height: "34px",
                        borderRadius: "0",
                        background: "var(--primary)",
                        color: "#fff",
                        border: "none",
                        padding: "0 20px",
                        fontSize: "13px",
                        fontWeight: "700",
                      }}
                    >
                      {saving ? "Updating..." : "Update All"}
                    </Button>
                  }
                  data={filteredStudents}
                  columns={columns.filter((c) => c.key !== "action")}
                  title="Student_Update_List"
                />
              </div>
            </div>

            <div className="data-table-wrap">
              <div
                style={{
                  maxHeight: "calc(106vh - 350px)",
                  overflowY: "auto",
                  overflowX: "auto",
                  whiteSpace: "nowrap",
                  scrollbarColor: "#c8c8d9 #f1f5f9",
                  scrollbarWidth: "thin",
                }}
                className="excel-grid-container data-table-container"
              >
                <table
                  className="data-table excel-grid"
                  style={{ margin: 0, border: "none" }}
                >
                  <thead>
                    <tr>
                      <th className="fz-col col-0" style={gridThStyle}>
                        ADM NO.
                      </th>
                      <th className="fz-col col-1" style={gridThStyle}>
                        FIRST NAME
                      </th>
                      <th className="fz-col col-2" style={gridThStyle}>
                        MIDDLE NAME
                      </th>
                      <th
                        className="fz-col col-3"
                        style={{
                          ...gridThStyle,
                          borderRight: "2px solid #cbd5e1 !important",
                        }}
                      >
                        LAST NAME
                      </th>
                      <th className="w-wide" style={gridThStyle}>
                        GENDER
                      </th>
                      <th style={gridThStyle}>ROLL NO</th>
                      <th className="w-wide" style={gridThStyle}>
                        SECTION
                      </th>
                      <th className="w-md" style={gridThStyle}>
                        DOB(B.S)
                      </th>
                      <th className="w-wide" style={gridThStyle}>
                        DOB(A.D)
                      </th>
                      <th className="w-xl" style={gridThStyle}>
                        FATHER NAME
                      </th>
                      <th className="w-wide" style={gridThStyle}>
                        FATHER'S CONTACT
                      </th>
                      <th className="w-xl" style={gridThStyle}>
                        MOTHER'S NAME
                      </th>
                      <th className="w-wide" style={gridThStyle}>
                        MOTHER'S CONTACT
                      </th>
                      <th className="w-xl" style={gridThStyle}>
                        ADDRESS
                      </th>
                      <th className="w-wide" style={gridThStyle}>
                        BOARD REGD NO
                      </th>
                      <th className="w-narrow" style={gridThStyle}>
                        CARD NO.
                      </th>
                      <th className="w-wide" style={gridThStyle}>
                        EMIS ID
                      </th>
                      <th className="w-wide" style={gridThStyle}>
                        MEDIUM
                      </th>
                      <th className="w-wide" style={gridThStyle}>
                        HOUSE NAME
                      </th>
                      <th style={gridThStyle}>WEIGHT</th>
                      <th style={gridThStyle}>HEIGHT</th>
                      <th className="w-wide" style={gridThStyle}>
                        AIM
                      </th>
                      <th className="w-wide" style={gridThStyle}>
                        CASTE
                      </th>
                      <th style={gridThStyle}>DISABILITY</th>
                      <th style={gridThStyle}>BLOOD GROUP</th>
                      <th style={gridThStyle}>NEW?</th>
                      <th className="w-wide" style={gridThStyle}>
                        STUDENT TYPE
                      </th>
                      <th className="w-wide" style={gridThStyle}>
                        LEDGERPANNO
                      </th>
                      <th className="w-wide" style={gridThStyle}>
                        CITIZEN NO
                      </th>
                      <th className="action-col" style={gridThStyle}>
                        ACTION
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading ? (
                      <TableSpinner colSpan={29} text="Loading students..." />
                    ) : !filters.classId ? (
                      <tr>
                        <td
                          colSpan={29}
                          style={{
                            textAlign: "center",
                            padding: "60px",
                            color: "#64748b",
                          }}
                        >
                          Please select a Class to view students.
                        </td>
                      </tr>
                    ) : paginatedStudents.length === 0 ? (
                      <tr>
                        <td
                          colSpan={29}
                          style={{
                            textAlign: "center",
                            padding: "60px",
                            color: "#64748b",
                          }}
                        >
                          No records found for the selected filters.
                        </td>
                      </tr>
                    ) : (
                      paginatedStudents.map((s, idx) => (
                        <tr
                          key={s.id || `row-${idx}`}
                          style={{
                            background: editableStudents[s.id]
                              ? "#f0fdf4"
                              : "transparent",
                          }}
                        >
                          <td className="fz-col col-0">
                            <input
                              className="grid-input"
                              style={{
                                ...inputStyle,
                                background: "#f1f5f9",
                                color: "#5f656bff",
                                cursor: "not-allowed",
                                fontWeight: "500",
                              }}
                              value={s.registration_no || ""}
                              readOnly
                              tabIndex={-1}
                            />
                          </td>
                          <td className="fz-col col-1">
                            <input
                              className="grid-input"
                              style={inputStyle}
                              value={getVal(s, "first_name")}
                              onChange={(e) =>
                                handleFieldChange(
                                  s.id,
                                  "first_name",
                                  e.target.value,
                                )
                              }
                            />
                          </td>
                          <td className="fz-col col-2">
                            <input
                              className="grid-input"
                              style={inputStyle}
                              value={getVal(s, "middle_name")}
                              onChange={(e) =>
                                handleFieldChange(
                                  s.id,
                                  "middle_name",
                                  e.target.value,
                                )
                              }
                            />
                          </td>
                          <td className="fz-col col-3">
                            <input
                              className="grid-input"
                              style={inputStyle}
                              value={getVal(s, "last_name")}
                              onChange={(e) =>
                                handleFieldChange(
                                  s.id,
                                  "last_name",
                                  e.target.value,
                                )
                              }
                            />
                          </td>

                          <td className="w-wide">
                            <SearchableSelect
                              options={[
                                { value: "Male", label: "Male" },
                                { value: "Female", label: "Female" },
                                { value: "Other", label: "Other" },
                              ]}
                              value={getVal(s, "gender")}
                              onChange={(val) =>
                                handleFieldChange(s.id, "gender", val)
                              }
                              hideSearch
                              menuPortalTarget={document.body}
                              placeholder="— Select —"
                            />
                          </td>
                          <td>
                            <input
                              className="grid-input"
                              style={inputStyle}
                              type="number"
                              value={getVal(s, "roll_no")}
                              onChange={(e) =>
                                handleFieldChange(
                                  s.id,
                                  "roll_no",
                                  e.target.value,
                                )
                              }
                            />
                          </td>
                          <td className="w-wide">
                            <SearchableSelect
                              options={(sections || []).map((sec) => ({
                                value: sec.id?.toString(),
                                label:
                                  sec.name || sec.section_name || "Unnamed",
                              }))}
                              value={getVal(s, "section_id")?.toString() || ""}
                              onChange={(val) =>
                                handleFieldChange(s.id, "section_id", val)
                              }
                              menuPortalTarget={document.body}
                              placeholder="— Select —"
                            />
                          </td>
                          <td
                            className="w-md"
                            style={{ position: "relative", zIndex: 1 }}
                          >
                            <NepaliDatePicker
                              className="grid-input"
                              style={inputStyle}
                              value={getVal(s, "dob_bs") || ""}
                              usePortal={true}
                              onChange={(date) => {
                                handleFieldChange(s.id, "dob_bs", date);
                                try {
                                  if (date) {
                                    const [y, m, d] = date.split("-");
                                    const engDateObj = new NepaliDate(
                                      parseInt(y),
                                      parseInt(m) - 1,
                                      parseInt(d),
                                    ).toJsDate();
                                    const isoString = engDateObj
                                      .toISOString()
                                      .split("T")[0];
                                    handleFieldChange(
                                      s.id,
                                      "dob_ad",
                                      isoString,
                                    );
                                  } else {
                                    handleFieldChange(s.id, "dob_ad", "");
                                  }
                                } catch (e) {}
                              }}
                            />
                          </td>
                          <td className="w-wide">
                            <input
                              className="grid-input"
                              type="date"
                              style={inputStyle}
                              value={
                                (getVal(s, "dob_ad") || "")
                                  .split("T")[0]
                                  .split(" ")[0]
                              }
                              onChange={(e) => {
                                const val = e.target.value;
                                handleFieldChange(s.id, "dob_ad", val);
                                try {
                                  if (val) {
                                    const [y, m, d] = val.split("-");
                                    const nd = new NepaliDate(
                                      new Date(
                                        parseInt(y),
                                        parseInt(m) - 1,
                                        parseInt(d),
                                      ),
                                    );
                                    const bsStr = `${nd.getYear()}-${String(nd.getMonth() + 1).padStart(2, "0")}-${String(nd.getDate()).padStart(2, "0")}`;
                                    handleFieldChange(s.id, "dob_bs", bsStr);
                                  } else {
                                    handleFieldChange(s.id, "dob_bs", "");
                                  }
                                } catch (err) {}
                              }}
                            />
                          </td>
                          <td className="w-xl">
                            <input
                              className="grid-input"
                              style={inputStyle}
                              value={getVal(s, "father_name")}
                              onChange={(e) =>
                                handleFieldChange(
                                  s.id,
                                  "father_name",
                                  e.target.value,
                                )
                              }
                            />
                          </td>
                          <td className="w-wide">
                            <input
                              className="grid-input"
                              style={inputStyle}
                              value={getVal(s, "father_contact")}
                              onChange={(e) =>
                                handleFieldChange(
                                  s.id,
                                  "father_contact",
                                  e.target.value,
                                )
                              }
                            />
                          </td>
                          <td className="w-xl">
                            <input
                              className="grid-input"
                              style={inputStyle}
                              value={getVal(s, "mother_name")}
                              onChange={(e) =>
                                handleFieldChange(
                                  s.id,
                                  "mother_name",
                                  e.target.value,
                                )
                              }
                            />
                          </td>
                          <td className="w-wide">
                            <input
                              className="grid-input"
                              style={inputStyle}
                              value={getVal(s, "mother_contact")}
                              onChange={(e) =>
                                handleFieldChange(
                                  s.id,
                                  "mother_contact",
                                  e.target.value,
                                )
                              }
                            />
                          </td>
                          <td className="w-xl">
                            <input
                              className="grid-input"
                              style={inputStyle}
                              value={getVal(s, "perm_address")}
                              onChange={(e) =>
                                handleFieldChange(
                                  s.id,
                                  "perm_address",
                                  e.target.value,
                                )
                              }
                            />
                          </td>
                          <td className="w-wide">
                            <input
                              className="grid-input"
                              style={inputStyle}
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
                          <td className="w-narrow">
                            <input
                              className="grid-input"
                              style={inputStyle}
                              value={getVal(s, "rfid_card_no")}
                              onChange={(e) =>
                                handleFieldChange(
                                  s.id,
                                  "rfid_card_no",
                                  e.target.value,
                                )
                              }
                            />
                          </td>
                          <td className="w-wide">
                            <input
                              className="grid-input"
                              style={inputStyle}
                              value={getVal(s, "ems_id")}
                              onChange={(e) =>
                                handleFieldChange(
                                  s.id,
                                  "ems_id",
                                  e.target.value,
                                )
                              }
                            />
                          </td>
                          <td className="w-wide">
                            <SearchableSelect
                              options={mediums.map((m) => ({
                                value: m,
                                label: m,
                              }))}
                              value={getVal(s, "medium")}
                              onChange={(val) =>
                                handleFieldChange(s.id, "medium", val)
                              }
                              hideSearch
                              menuPortalTarget={document.body}
                              placeholder="— Select —"
                            />
                          </td>
                          <td className="w-wide">
                            <SearchableSelect
                              options={houseNames.map((h) => ({
                                value: h,
                                label: h,
                              }))}
                              value={getVal(s, "house_name")}
                              onChange={(val) =>
                                handleFieldChange(s.id, "house_name", val)
                              }
                              hideSearch
                              menuPortalTarget={document.body}
                              placeholder="— Select —"
                            />
                          </td>
                          <td>
                            <input
                              className="grid-input"
                              style={inputStyle}
                              value={getVal(s, "weight")}
                              onChange={(e) =>
                                handleFieldChange(
                                  s.id,
                                  "weight",
                                  e.target.value,
                                )
                              }
                            />
                          </td>
                          <td>
                            <input
                              className="grid-input"
                              style={inputStyle}
                              value={getVal(s, "height")}
                              onChange={(e) =>
                                handleFieldChange(
                                  s.id,
                                  "height",
                                  e.target.value,
                                )
                              }
                            />
                          </td>
                          <td className="w-wide">
                            <input
                              className="grid-input"
                              style={inputStyle}
                              value={getVal(s, "aim")}
                              onChange={(e) =>
                                handleFieldChange(s.id, "aim", e.target.value)
                              }
                            />
                          </td>
                          <td className="w-wide">
                            <input
                              className="grid-input"
                              style={inputStyle}
                              value={getVal(s, "caste")}
                              onChange={(e) =>
                                handleFieldChange(s.id, "caste", e.target.value)
                              }
                            />
                          </td>
                          <td>
                            <SearchableSelect
                              options={[
                                { value: "false", label: "No" },
                                { value: "true", label: "Yes" },
                              ]}
                              value={
                                getBoolVal(s, "physical_disability")
                                  ? "true"
                                  : "false"
                              }
                              onChange={(val) =>
                                handleFieldChange(
                                  s.id,
                                  "physical_disability",
                                  val === "true",
                                )
                              }
                              hideSearch
                              menuPortalTarget={document.body}
                            />
                          </td>
                          <td>
                            <SearchableSelect
                              options={[
                                "A+",
                                "A-",
                                "B+",
                                "B-",
                                "O+",
                                "O-",
                                "AB+",
                                "AB-",
                              ].map((v) => ({ value: v, label: v }))}
                              value={getVal(s, "blood_group")}
                              onChange={(val) =>
                                handleFieldChange(s.id, "blood_group", val)
                              }
                              hideSearch
                              menuPortalTarget={document.body}
                              placeholder="— Select —"
                            />
                          </td>
                          <td style={{ textAlign: "center" }}>
                            <input
                              type="checkbox"
                              style={{
                                transform: "scale(1.2)",
                                cursor: "pointer",
                              }}
                              checked={getBoolVal(s, "is_new_student")}
                              onChange={(e) =>
                                handleFieldChange(
                                  s.id,
                                  "is_new_student",
                                  e.target.checked,
                                )
                              }
                            />
                          </td>
                          <td className="w-wide">
                            <SearchableSelect
                              options={studentTypes.map((st) => ({
                                value: st,
                                label: st,
                              }))}
                              value={getVal(s, "student_type")}
                              onChange={(val) =>
                                handleFieldChange(s.id, "student_type", val)
                              }
                              hideSearch
                              menuPortalTarget={document.body}
                              placeholder="— Select —"
                            />
                          </td>
                          <td className="w-wide">
                            <input
                              className="grid-input"
                              style={inputStyle}
                              value={getVal(s, "ledger_pana_no")}
                              onChange={(e) =>
                                handleFieldChange(
                                  s.id,
                                  "ledger_pana_no",
                                  e.target.value,
                                )
                              }
                            />
                          </td>
                          <td className="w-wide">
                            <input
                              className="grid-input"
                              style={inputStyle}
                              value={getVal(s, "citizenship_no")}
                              onChange={(e) =>
                                handleFieldChange(
                                  s.id,
                                  "citizenship_no",
                                  e.target.value,
                                )
                              }
                            />
                          </td>

                          <td className="action-col">
                            <Button
                              variant="outline"
                              onClick={() => handleRowSave(s.id)}
                              disabled={saving}
                              style={{
                                height: "28px",
                                padding: "0 12px",
                                fontSize: "12px",
                                background: editableStudents[s.id]
                                  ? "var(--primary)"
                                  : "#fff",
                                color: editableStudents[s.id]
                                  ? "#fff"
                                  : "var(--primary)",
                                border: `1px solid var(--primary)`,
                              }}
                            >
                              Save
                            </Button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {filters.classId && (
                <DataTableFooter
                  pagination={
                    filteredStudents.length > 0
                      ? {
                          current: filters.currentPage,
                          total: totalPages,
                          perPage: filters.entriesPerPage,
                          onChange: (pg) =>
                            setFilters((prev) => ({
                              ...prev,
                              currentPage: pg,
                            })),
                        }
                      : null
                  }
                  total={filteredStudents.length}
                  rowsCount={paginatedStudents.length}
                />
              )}
            </div>
          </div>

          <style>{`
        .excel-grid-container {
          box-shadow: inset 0 0 4px rgba(0,0,0,0.03);
        }
        .excel-grid { border-collapse: separate; border-spacing: 0; width: 100%; }
        .excel-grid th, .excel-grid td { box-sizing: border-box; padding: 8px 10px; font-size: 13px; text-align: left; }
        .excel-grid th { position: sticky; top: 0; z-index: 5; font-weight: 700; text-transform: uppercase; font-size: 12px; letter-spacing: 0.5px; color: #475569; background: #f8fafc; white-space: nowrap; border-bottom: 1px solid #cbd5e1; border-right: 1px solid #cbd5e1; }
        .excel-grid td { border-right: 1px solid #cbd5e1; border-bottom: 1px solid #cbd5e1; color: var(--text-dark); }
        
        .fz-col { position: sticky; z-index: 10; background: inherit; border-right: 1px solid #cbd5e1; }
        th.fz-col { background: #f8fafc; z-index: 15; color: #475569; }
        tr:nth-child(even) .fz-col { background: inherit; }
        td.fz-col { background: #fff; }
        tr:nth-child(even) td.fz-col { background: #f9fafb; }
        tr[style*="background: rgb(240, 253, 244)"] td.fz-col { background: #f0fdf4 !important; }
        
        /* Frozen columns strictly defined */
        .col-0 { left: 0px; width: 95px; min-width: 95px; max-width: 95px; }
        .col-1 { left: 95px; width: 130px; min-width: 130px; max-width: 130px; }
        .col-2 { left: 225px; width: 130px; min-width: 130px; max-width: 130px; }
        .col-3 { left: 355px; width: 130px; min-width: 130px; max-width: 130px; border-right: 2px solid #cbd5e1 !important; }
        
        /* Adjusted widths */
        .w-narrow { min-width: 70px; }
        .w-wide { min-width: 160px; }
        .w-md { min-width: 180px; }
        .w-xl { min-width: 220px; }
        
        th.action-col { position: sticky; right: 0; min-width: 90px; width: 90px; max-width: 90px; background: #f8fafc; z-index: 20; border-left: 1px solid #cbd5e1; border-bottom: 1px solid #cbd5e1; text-align: center; color: #475569; }
        td.action-col { position: sticky; right: 0; min-width: 90px; width: 90px; max-width: 90px; background: #fff; z-index: 15; border-left: 1px solid #cbd5e1; border-bottom: 1px solid #cbd5e1; text-align: center; }
        tr:nth-child(even) td.action-col { background: #f9fafb; }
        tr[style*="background: rgb(240, 253, 244)"] td.action-col { background: #f0fdf4 !important; }
        
        /* Ensure normal columns keep a minimum shape */
        .excel-grid td:not(.col-0):not(.col-1):not(.col-2):not(.col-3):not(.action-col) {
          min-width: 110px;
        }

        .excel-grid .grid-input { 
          background: transparent; transition: all 0.2s; width: 100%; box-sizing: border-box; 
        }
        
        .excel-grid .grid-input:focus { background: #fff; border-color: var(--primary); outline: none; box-shadow: 0 0 0 2px rgba(var(--primary-rgb), 0.2); }

        /* Styled native select for table cells — matches design system */
        .excel-grid .grid-select {
          width: 100%;
          height: 32px;
          padding: 0 28px 0 10px;
          border: 1px solid #cbd5e1;
          border-radius: 4px;
          font-size: 13px;
          font-family: inherit;
          color: #1f2937;
          background: transparent;
          background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%236b7280' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E");
          background-repeat: no-repeat;
          background-position: right 8px center;
          -webkit-appearance: none;
          -moz-appearance: none;
          appearance: none;
          outline: none;
          cursor: pointer;
          box-sizing: border-box;
          transition: border-color 0.2s, box-shadow 0.2s;
        }
        .excel-grid .grid-select:focus {
          background-color: #fff;
          border-color: var(--primary);
          box-shadow: 0 0 0 2px rgba(var(--primary-rgb), 0.2);
        }
        .excel-grid .grid-select:hover:not(:focus) {
          border-color: #9ca3af;
        }
        
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes slideUp { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }
      `}</style>
        </div>
      )}{" "}
      {/* end !update-ledger-pana guard */}
      <AlertModal
        show={alertConfig.show}
        title={alertConfig.title}
        message={alertConfig.message}
        type={alertConfig.type}
        onClose={() => setAlertConfig({ ...alertConfig, show: false })}
      />
    </div>
  );
};

export default UpdateStudentPage;
