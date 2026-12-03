import React, {
  useState,
  useEffect,
  useMemo,
  useCallback,
  useRef,
} from "react";
import { Printer, ChevronDown, Search } from "lucide-react";
import { useSchedule } from "../../../../../context/ScheduleContext";
import SearchableSelect from "../../../../../components/SearchableSelect";
import AlertModal from "../../../../../components/AlertModal";
import ExportMenu from "../../../../../components/ExportMenu";
import DataTableFooter from "../../../../../components/DataTableFooter";
import { exportToCSV, exportToExcel } from "../../../../../utils/exportUtils";
import { exportToPDF } from "../../../../../utils/pdfUtils";
import { printData } from "../../../../../utils/printUtils";
import API_URL from "../../../../../config/api";
import Button from "../../../../../components/ui/Button";
import TabNavigation from "../../../../../components/TabNavigation";

const TABS = [
  { label: "UPDATE STUDENT", path: "/student/update" },
  { label: "LEFT STUDENT", path: "/student/update-left" },
  { label: "PASSOUT STUDENTS", path: "/student/update-passout" },
  { label: "BOARD REGD No", path: "/student/update-board" },
  { label: "LEDGER PANA", path: "/student/update-ledger-pana" },
];

const authHeaders = () => {
  const token = localStorage.getItem("erp_token");
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

const LedgerPanaTab = () => {
  const { classes, sections, assignedSections } = useSchedule();

  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [prefix, setPrefix] = useState("");
  const [startFrom, setStartFrom] = useState(1);

  const [students, setStudents] = useState([]);
  const [editableState, setEditableState] = useState({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [entriesPerPage, setEntriesPerPage] = useState(25);
  const [currentPage, setCurrentPage] = useState(1);
  const [entriesOpen, setEntriesOpen] = useState(false);
  const entriesRef = useRef(null);

  const [alert, setAlert] = useState({
    show: false,
    type: "success",
    title: "",
    message: "",
  });
  const showAlert = (type, title, message) =>
    setAlert({ show: true, type, title, message });

  // Close entries dropdown on outside click
  useEffect(() => {
    const h = (e) => {
      if (entriesRef.current && !entriesRef.current.contains(e.target))
        setEntriesOpen(false);
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  // ── Class options ─────────────────────────────────────────────────────────────
  const classOpts = useMemo(
    () => [
      { value: "", label: "— Select Class —" },
      ...(classes || []).map((c) => ({
        value: c.id.toString(),
        label: c.name || c.class_name,
      })),
    ],
    [classes],
  );

  // ── Section options — filtered by assignedSections for selected class ────────
  const sectionOpts = useMemo(() => {
    if (!classId) return [{ value: "", label: "— All Sections —" }];
    const assignedIds = (assignedSections || [])
      .filter((as) => as.class_id?.toString() === classId)
      .map((as) => as.section_id?.toString());
    const matching = (sections || []).filter((s) =>
      assignedIds.includes(s.id?.toString()),
    );
    if (matching.length === 0)
      return [{ value: "", label: "— All Sections —" }];
    return [
      { value: "", label: "— All Sections —" },
      ...matching.map((s) => ({
        value: s.id.toString(),
        label: s.name || s.section_name || "Unnamed",
      })),
    ];
  }, [sections, assignedSections, classId]);

  // ── Fetch students ────────────────────────────────────────────────────────────
  const fetchStudents = useCallback(async () => {
    if (!classId) {
      setStudents([]);
      setEditableState({});
      return;
    }
    setLoading(true);
    try {
      const params = new URLSearchParams({
        status: "active",
        class_id: classId,
      });
      if (sectionId) params.append("section_id", sectionId);
      const res = await fetch(`${API_URL}/api/students?${params}`, {
        headers: authHeaders(),
      });
      const data = await res.json();
      const arr = Array.isArray(data)
        ? data
        : Array.isArray(data.data)
          ? data.data
          : [];
      arr.sort(
        (a, b) => (parseInt(a.roll_no) || 0) - (parseInt(b.roll_no) || 0),
      );
      setStudents(arr);
      setEditableState({});
      setCurrentPage(1);
    } catch {
      showAlert(
        "danger",
        "Load Error",
        "Could not load students. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }, [classId, sectionId]);

  useEffect(() => {
    fetchStudents();
  }, [fetchStudents]);
  useEffect(() => {
    setSectionId("");
  }, [classId]);

  const getVal = (s) =>
    editableState[s.id] !== undefined
      ? editableState[s.id]
      : s.ledger_pana_no || "";

  const handleSet = () => {
    const start = parseInt(startFrom) || 1;
    const pref = prefix.trim();
    const updates = {};
    filteredStudents.forEach((s, idx) => {
      updates[s.id] = `${pref}${start + idx}`;
    });
    setEditableState((prev) => ({ ...prev, ...updates }));
  };

  const handleCellChange = (id, val) =>
    setEditableState((prev) => ({ ...prev, [id]: val }));

  const handleReset = () => setEditableState({});

  const handleSave = async () => {
    const changed = Object.keys(editableState);
    if (!changed.length) {
      showAlert("primary", "No Changes", "Nothing to save.");
      return;
    }
    setSaving(true);
    try {
      const payload = changed.map((id) => ({
        id: parseInt(id),
        ledger_pana_no: editableState[id],
      }));
      const res = await fetch(`${API_URL}/api/students/bulk`, {
        method: "PUT",
        headers: authHeaders(),
        body: JSON.stringify({ students: payload }),
      });
      if (!res.ok)
        throw new Error(
          (await res.json().catch(() => ({}))).error || "Save failed.",
        );
      setStudents((prev) =>
        prev.map((s) =>
          editableState[s.id] !== undefined
            ? { ...s, ledger_pana_no: editableState[s.id] }
            : s,
        ),
      );
      setEditableState({});
      showAlert("success", "Saved!", `${payload.length} record(s) saved.`);
    } catch (err) {
      showAlert("danger", "Save Failed", err.message);
    } finally {
      setSaving(false);
    }
  };

  // ── Export/Print ──────────────────────────────────────────────────────────────
  const exportColumns = [
    { key: "num", label: "#" },
    { key: "registration_no", label: "Reg No." },
    { key: "roll_no", label: "Roll No." },
    { key: "student_name", label: "Student" },
    { key: "class_section", label: "Class-Section" },
    { key: "ledger_pana_no", label: "Ledger Pana No." },
  ];

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const filteredStudents = useMemo(() => {
    if (!search.trim()) return students;
    const q = search.toLowerCase();
    return students.filter(
      (s) =>
        (s.registration_no || "").toLowerCase().includes(q) ||
        `${s.first_name || ""} ${s.last_name || ""}`
          .toLowerCase()
          .includes(q) ||
        String(s.roll_no || "").includes(q) ||
        getVal(s).toLowerCase().includes(q),
    );
  }, [students, search, editableState]);

  const exportData = filteredStudents.map((s, i) => ({
    num: i + 1,
    registration_no: s.registration_no || "",
    roll_no: s.roll_no || "",
    student_name: [s.first_name, s.middle_name, s.last_name]
      .filter(Boolean)
      .join(" "),
    class_section: `${s.class_name || ""}${s.section_name ? `-${s.section_name}` : ""}`,
    ledger_pana_no: getVal(s),
  }));

  const handlePrint = () =>
    printData(exportData, exportColumns, "Ledger_Pana_List");

  const totalPages = Math.ceil(filteredStudents.length / entriesPerPage);
  const paginatedRows = filteredStudents.slice(
    (currentPage - 1) * entriesPerPage,
    currentPage * entriesPerPage,
  );
  const pendingCount = Object.keys(editableState).length;

  // ── Styles ────────────────────────────────────────────────────────────────────
  const labelSt = {
    fontSize: "12px",
    fontWeight: "600",
    color: "#475569",
    marginBottom: "4px",
  };
  const inputSt = {
    width: "100%",
    height: "34px",
    padding: "0 10px",
    border: "1px solid #d5d2d2c0",
    borderRadius: "4px",
    fontSize: "14px",
    outline: "none",
    boxSizing: "border-box",
    backgroundColor: "#ffffff",
  };

  return (
    <div className="module-container">
      <TabNavigation tabs={TABS} />
      <AlertModal
        {...alert}
        onClose={() => setAlert((p) => ({ ...p, show: false }))}
      />

      {/* ══════════════════════════════════════════════════════════════════════
          STICKY TOP SECTION — rows 1, 2, 3 are fixed, table scrolls below
      ══════════════════════════════════════════════════════════════════════ */}
      <div
        style={{
          position: "sticky",
          top: 0,
          zIndex: 20,
          background: "#fff",
          borderBottom: "1px solid #e2e8f0",
          padding: "5px 20px 0 20px",
        }}
      >
        {/* ── Row 1: Labels ─────────────────────────────────────────────── */}
        <div style={{ display: "flex", gap: "12px", marginBottom: "4px" }}>
          <div style={{ width: "220px" }}>
            <div style={labelSt}>Class</div>
          </div>
          <div style={{ width: "180px" }}>
            <div style={labelSt}>Section</div>
          </div>
          <div style={{ width: "130px" }}>
            <div style={labelSt}>Prefix</div>
          </div>
          <div style={{ width: "130px" }}>
            <div style={labelSt}>Start From</div>
          </div>
          <div style={{ width: "35px" }} />
        </div>

        {/* ── Row 2: Inputs + SET ───────────────────────────────────────── */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "12px",
            marginBottom: "0px",
          }}
        >
          <div style={{ width: "220px" }}>
            <SearchableSelect
              options={classOpts}
              value={classId}
              onChange={setClassId}
              placeholder="Select Class"
            />
          </div>
          <div style={{ width: "180px" }}>
            <SearchableSelect
              options={sectionOpts}
              value={sectionId}
              onChange={setSectionId}
              placeholder="All Sections"
            />
          </div>
          <div style={{ width: "130px" }}>
            <input
              type="text"
              value={prefix}
              onChange={(e) => setPrefix(e.target.value)}
              placeholder="2083-U0001"
              style={inputSt}
            />
          </div>
          <div style={{ width: "130px" }}>
            <input
              type="number"
              value={startFrom}
              onChange={(e) => setStartFrom(e.target.value)}
              min={1}
              style={inputSt}
            />
          </div>
          <button
            title="Auto-fill Ledger Pana numbers"
            disabled={!classId || students.length === 0}
            onClick={handleSet}
            style={{
              width: "80px",
              height: "34px",
              padding: 0,
              fontSize: "11px",
              fontWeight: 600,
              background:
                !classId || students.length === 0
                  ? "#94a3b8"
                  : "var(--primary)",
              color: "#fff",
              border: "none",
              borderRadius: "2px",
              cursor:
                !classId || students.length === 0 ? "not-allowed" : "pointer",
              flexShrink: 0,
            }}
          >
            SET
          </button>
        </div>

        {/* ── Row 3: [Show entries] [Search] ........... [↓] [🖨] [Reset] [Save] ── */}
        <div className="tbl-controls" style={{ marginBottom: 0 }}>
          {/* LEFT: show-entries segmented + search */}
          <div className="tbl-controls-left">
            {/* Show entries dropdown */}
            <div
              className="show-entries-segmented"
              ref={entriesRef}
              style={{ overflow: "visible" }}
            >
              <div className="prefix">Show</div>
              <div
                className="dropdown-wrap"
                onClick={() => setEntriesOpen((o) => !o)}
                style={{ cursor: "pointer" }}
              >
                <div className="display">
                  <span className="val">
                    {entriesPerPage === 999999 ? "All" : entriesPerPage}
                  </span>
                  <ChevronDown size={14} className="icon" />
                  <span className="suffix">entries</span>
                </div>
                {entriesOpen && (
                  <div
                    style={{
                      position: "absolute",
                      top: "100%",
                      left: "-1px",
                      right: "-1px",
                      zIndex: 200,
                      background: "#fff",
                      border: "1px solid #cbd5e1",
                      borderRadius: "0 0 2px 2px",
                      boxShadow: "0 4px 6px -1px rgba(0,0,0,0.1)",
                    }}
                  >
                    {[10, 25, 50, 100, 500, 999999].map((n) => (
                      <div
                        key={n}
                        style={{
                          padding: "8px 12px",
                          fontSize: "13px",
                          cursor: "pointer",
                          color: entriesPerPage === n ? "#fff" : "#1e293b",
                          background:
                            entriesPerPage === n ? "#64748b" : "transparent",
                        }}
                        onMouseEnter={(e) => {
                          if (entriesPerPage !== n)
                            e.currentTarget.style.background = "#f1f5f9";
                        }}
                        onMouseLeave={(e) => {
                          if (entriesPerPage !== n)
                            e.currentTarget.style.background = "transparent";
                        }}
                        onClick={(e) => {
                          e.stopPropagation();
                          setEntriesPerPage(n);
                          setCurrentPage(1);
                          setEntriesOpen(false);
                        }}
                      >
                        {n === 999999 ? "All" : n}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Search box */}
            <div className="tbl-search">
              <input
                type="text"
                placeholder="Search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setCurrentPage(1);
                }}
              />
              <div className="tbl-search-icon">
                <Search size={16} />
              </div>
            </div>
          </div>

          {/* RIGHT: Download ↓ | Print 🖨 | Reset | Save */}
          <div
            className="tbl-controls-right"
            style={{ display: "flex", alignItems: "center", gap: "6px" }}
          >
            {/* Download icon (ExportMenu: Excel / CSV / PDF) */}
            <ExportMenu
              onExcel={() =>
                exportToExcel(exportData, exportColumns, "Ledger_Pana_List")
              }
              onCSV={() =>
                exportToCSV(exportData, exportColumns, "Ledger_Pana_List")
              }
              onPDF={() =>
                exportToPDF(exportData, exportColumns, "Ledger_Pana_List")
              }
            />

            {/* Print icon */}
            <button
              className="tbl-icon-btn"
              title="Print"
              onClick={handlePrint}
            >
              <Printer size={16} />
            </button>

            {/* Unsaved badge */}
            {pendingCount > 0 && (
              <span
                style={{
                  background: "#fef3c7",
                  color: "#92400e",
                  fontSize: "12px",
                  fontWeight: 600,
                  padding: "2px 10px",
                  borderRadius: "10px",
                  border: "1px solid #fde68a",
                  whiteSpace: "nowrap",
                }}
              >
                {pendingCount} unsaved
              </span>
            )}

            {/* Reset */}
            <Button
              variant="outline"
              style={{
                height: "34px",
                padding: "0 14px",
                fontSize: "13px",
                fontWeight: 600,
              }}
              onClick={handleReset}
              disabled={saving || pendingCount === 0}
            >
              Reset
            </Button>

            {/* Save */}
            <Button
              variant="primary"
              style={{
                height: "34px",
                padding: "0 20px",
                fontSize: "13px",
                fontWeight: 600,
                opacity: saving || pendingCount === 0 ? 0.6 : 1,
              }}
              onClick={handleSave}
              disabled={saving || pendingCount === 0}
            >
              {saving ? "Saving…" : "Save"}
            </Button>
          </div>
        </div>
      </div>
      {/* end sticky top */}

      {/* ══════════════════════════════════════════════════════════════════════
          TABLE — data-table CSS classes matching the Class tab exactly
          thead is sticky so header is always visible while scrolling
      ══════════════════════════════════════════════════════════════════════ */}
      <div style={{ padding: "0 20px" }}>
        <div className="data-table-wrap">
          <div
            className="data-table-container"
            style={{
              maxHeight: "calc(106vh - 350px)",
              overflowY: "auto",
              overflowX: "auto",
              whiteSpace: "nowrap",
              scrollbarColor: "#c8c8d9 #f1f5f9",
              scrollbarWidth: "thin",
            }}
          >
            <table className="data-table" style={{ margin: 0, border: "none" }}>
              <thead>
                <tr>
                  <th
                    style={{
                      width: 50,
                      textAlign: "center",
                      position: "sticky",
                      top: 0,
                      zIndex: 5,
                      background: "#f8fafc",
                      color: "#1f2d3d",
                      fontSize: "11px",
                      fontWeight: "600",
                      padding: "8px",
                      borderBottom: "1px solid #cbd5e1",
                      borderRight: "1px solid #cbd5e1",
                    }}
                  >
                    #
                  </th>
                  <th
                    style={{
                      position: "sticky",
                      top: 0,
                      zIndex: 5,
                      background: "#f8fafc",
                      color: "#1f2d3d",
                      fontSize: "11px",
                      fontWeight: "600",
                      padding: "8px",
                      borderBottom: "1px solid #cbd5e1",
                      borderRight: "1px solid #cbd5e1",
                    }}
                  >
                    REG NO.
                  </th>
                  <th
                    style={{
                      position: "sticky",
                      top: 0,
                      zIndex: 5,
                      background: "#f8fafc",
                      color: "#1f2d3d",
                      fontSize: "11px",
                      fontWeight: "600",
                      padding: "8px",
                      borderBottom: "1px solid #cbd5e1",
                      borderRight: "1px solid #cbd5e1",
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
                      color: "#1f2d3d",
                      fontSize: "11px",
                      fontWeight: "600",
                      padding: "8px",
                      borderBottom: "1px solid #cbd5e1",
                      borderRight: "1px solid #cbd5e1",
                    }}
                  >
                    STUDENT
                  </th>
                  <th
                    style={{
                      position: "sticky",
                      top: 0,
                      zIndex: 5,
                      background: "#f8fafc",
                      color: "#1f2d3d",
                      fontSize: "11px",
                      fontWeight: "600",
                      padding: "8px",
                      borderBottom: "1px solid #cbd5e1",
                      borderRight: "1px solid #cbd5e1",
                    }}
                  >
                    CLASS-SECTION
                  </th>
                  <th
                    style={{
                      width: 220,
                      position: "sticky",
                      top: 0,
                      zIndex: 5,
                      background: "#f8fafc",
                      color: "#1f2d3d",
                      fontSize: "11px",
                      fontWeight: "600",
                      padding: "8px",
                      borderBottom: "1px solid #cbd5e1",
                      borderRight: "1px solid #cbd5e1",
                    }}
                  >
                    LEDGER PANA NO.
                  </th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td
                      colSpan={6}
                      style={{
                        textAlign: "center",
                        padding: "28px",
                        color: "#999",
                      }}
                    >
                      Loading students…
                    </td>
                  </tr>
                ) : !classId ? (
                  <tr>
                    <td
                      colSpan={6}
                      style={{
                        textAlign: "center",
                        padding: "28px",
                        color: "#999",
                      }}
                    >
                      Please select a class to load students.
                    </td>
                  </tr>
                ) : paginatedRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      style={{
                        textAlign: "center",
                        padding: "28px",
                        color: "#999",
                      }}
                    >
                      {search
                        ? "No students match your search."
                        : "No active students found."}
                    </td>
                  </tr>
                ) : (
                  paginatedRows.map((s, idx) => {
                    const globalIdx =
                      (currentPage - 1) * entriesPerPage + idx + 1;
                    const dirty = editableState[s.id] !== undefined;
                    return (
                      <tr
                        key={s.id}
                        style={dirty ? { background: "#fefce8" } : undefined}
                      >
                        <td style={{ textAlign: "center" }}>{globalIdx}</td>
                        <td style={{ fontWeight: 600 }}>
                          {s.registration_no || "—"}
                        </td>
                        <td>{s.roll_no || "—"}</td>
                        <td>
                          {[s.first_name, s.middle_name, s.last_name]
                            .filter(Boolean)
                            .join(" ")}
                        </td>
                        <td style={{ color: "#64748b" }}>
                          {s.class_name || "—"}
                          {s.section_name ? `-${s.section_name}` : ""}
                        </td>
                        <td style={{ padding: "4px 10px" }}>
                          <input
                            type="text"
                            value={getVal(s)}
                            onChange={(e) =>
                              handleCellChange(s.id, e.target.value)
                            }
                            placeholder="—"
                            style={{
                              width: "100%",
                              height: "32px",
                              boxSizing: "border-box",
                              border: `1px solid ${dirty ? "#f59e0b" : "#d1d5db"}`,
                              borderRadius: "3px",
                              padding: "0 8px",
                              fontSize: "13px",
                              background: dirty ? "#fffbeb" : "transparent",
                              outline: "none",
                              fontWeight: dirty ? 600 : 400,
                            }}
                            onFocus={(e) => {
                              e.target.style.borderColor = "var(--primary)";
                              e.target.style.background = "#fff";
                            }}
                            onBlur={(e) => {
                              e.target.style.borderColor = dirty
                                ? "#f59e0b"
                                : "#d1d5db";
                              e.target.style.background = dirty
                                ? "#fffbeb"
                                : "transparent";
                            }}
                          />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        <DataTableFooter
          total={filteredStudents.length}
          rowsCount={paginatedRows.length}
          pagination={{
            current: currentPage,
            total: totalPages,
            perPage: entriesPerPage,
            onChange: setCurrentPage,
          }}
        />
      </div>
    </div>
  );
};

export default LedgerPanaTab;
