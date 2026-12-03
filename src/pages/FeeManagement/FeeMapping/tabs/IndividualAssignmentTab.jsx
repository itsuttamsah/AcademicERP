import React, { useState, useEffect, useMemo, useRef } from "react";
import { useSchedule } from "@/context/ScheduleContext";
import SearchableSelect from "@/components/SearchableSelect";
import AlertModal from "@/components/AlertModal";
import TableControls from "@/components/TableControls";
import DataTableFooter from "@/components/DataTableFooter";
import Button from "@/components/ui/Button";
import { apiClient } from "@/utils/apiClient";
import { confirmDialog } from "@/components/ConfirmDialog";

import { Printer, Download, Save, RefreshCw } from "lucide-react";
import FeeMappingTable from "../components/FeeMappingTable";

const SORT_OPTIONS = [
  { value: "roll", label: "Roll No." },
  { value: "name", label: "Student Name" },
  { value: "registration", label: "Admission No." },
];

const IndividualAssignmentTab = ({
  academicYearId,
  isReadOnly,
  onDataLoaded,
}) => {
  const { assignedSections, schoolInfo } = useSchedule();

  const [classSectionKey, setClassSectionKey] = useState("");
  const [students, setStudents] = useState([]);
  const [feeItems, setFeeItems] = useState([]);
  const [cellValues, setCellValues] = useState({}); // { [studentId]: { [feeItemId]: amount } }
  const [dirtyCells, setDirtyCells] = useState({}); // same shape, just flags for unsaved edits
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Table controls state
  const [entries, setEntries] = useState(10);
  const [searchText, setSearchText] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [sortBy, setSortBy] = useState("roll");

  const [alertConfig, setAlertConfig] = useState({
    show: false,
    title: "",
    message: "",
    type: "info",
  });
  const showAlert = (type, title, message) =>
    setAlertConfig({ show: true, type, title, message });

  // ── Auto-adjusting controls height ─────────────────────────────────────────
  const controlsRowRef = useRef(null);
  useEffect(() => {
    const el = controlsRowRef.current;
    if (!el) return;
    const updateHeight = () => {
      document.documentElement.style.setProperty(
        "--feemapping-controls-height",
        `${el.offsetHeight}px`,
      );
    };
    updateHeight();
    const observer = new ResizeObserver(updateHeight);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Deduplicate class-section pairs for the dropdown
  const classSectionOptions = useMemo(() => {
    const seen = new Set();
    const opts = [];
    (assignedSections || []).forEach((cs) => {
      const key = `${cs.class_id}-${cs.section_id || ""}`;
      if (seen.has(key)) return;
      seen.add(key);
      opts.push({
        value: key,
        label: cs.section_name
          ? `${cs.class_name} - ${cs.section_name}`
          : cs.class_name,
        classOrder: Number(cs.class_id) || Number.MAX_SAFE_INTEGER,
        sectionName: cs.section_name || "",
      });
    });

    return opts.sort((a, b) => {
      if (a.classOrder !== b.classOrder) return a.classOrder - b.classOrder;
      return (a.sectionName || a.label).localeCompare(b.sectionName || b.label);
    });
  }, [assignedSections]);

  // Do not auto-select the first class/section. Let the user choose explicitly,
  // but clear the current selection if it no longer exists in the options list.
  useEffect(() => {
    if (classSectionKey && classSectionOptions.length > 0) {
      const exists = classSectionOptions.some((opt) => opt.value === classSectionKey);
      if (!exists) {
        setClassSectionKey("");
      }
    }
  }, [classSectionOptions, classSectionKey]);

  const [classId, sectionId] = classSectionKey
    ? classSectionKey.split("-")
    : [null, null];

  // ── Fetch the section data ──────────────────────────────────────────────
  const fetchSectionData = async () => {
    if (!classId || !academicYearId) return;
    setLoading(true);
    setCurrentPage(1);
    try {
      const params = {
        class_id: classId,
        academic_year: String(academicYearId),
      };
      if (sectionId) params.section_id = sectionId;

      const data = await apiClient.get("/api/fee-mappings/individual/section", { params });

      setStudents(data.students || []);
      setFeeItems(data.feeItems || []);

      const initialValues = {};
      (data.students || []).forEach((s) => {
        initialValues[s.id] = {};
        (data.feeItems || []).forEach((fi) => {
          const override = data.overrides?.[s.id]?.[fi.fee_item_id];
          initialValues[s.id][fi.fee_item_id] =
            override !== undefined ? String(override) : "";
        });
      });
      setCellValues(initialValues);
      setDirtyCells({});

      if (onDataLoaded) {
        onDataLoaded(
          (data.students || []).length,
          new Date().toLocaleString("en-GB", {
            day: "2-digit",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            hour12: true,
          }),
          "Admin",
        );
      }
    } catch (err) {
      showAlert("danger", "Error", err.message);
    } finally {
      setLoading(false);
    }
  };

  // ── Auto-fetch on selection change ───────────────────────────────────────
  useEffect(() => {
    if (classSectionKey && academicYearId) {
      fetchSectionData();
    } else {
      setStudents([]);
      setFeeItems([]);
      setCellValues({});
      setDirtyCells({});
    }
  }, [classSectionKey, academicYearId]);

  const handleCellChange = (studentId, feeItemId, value) => {
    if (!/^\d*\.?\d*$/.test(value)) return;
    setCellValues((prev) => ({
      ...prev,
      [studentId]: { ...prev[studentId], [feeItemId]: value },
    }));
    setDirtyCells((prev) => ({
      ...prev,
      [studentId]: { ...prev[studentId], [feeItemId]: true },
    }));
  };

  // ── Local filtering & search ────────────────────────────────────────────
  const sortedStudents = useMemo(() => {
    return [...students].sort((a, b) => {
      if (sortBy === "name") return a.name.localeCompare(b.name);
      if (sortBy === "registration")
        return String(a.registration_no || "").localeCompare(
          String(b.registration_no || ""),
          undefined,
          { numeric: true },
        );
      const rollA = String(a.roll_no ?? "").trim();
      const rollB = String(b.roll_no ?? "").trim();
      if (!rollA && !rollB) return Number(a.id) - Number(b.id);
      if (!rollA) return 1;
      if (!rollB) return -1;
      return (
        Number(rollA) - Number(rollB) ||
        rollA.localeCompare(rollB, undefined, { numeric: true })
      );
    });
  }, [students, sortBy]);

  const filteredStudents = useMemo(() => {
    if (!searchText.trim()) return sortedStudents;
    const q = searchText.toLowerCase();
    return sortedStudents.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        String(s.roll_no || "")
          .toLowerCase()
          .includes(q) ||
        String(s.registration_no || "")
          .toLowerCase()
          .includes(q),
    );
  }, [sortedStudents, searchText]);

  // ── Pagination ─────────────────────────────────────────────────────────
  const pageCount = useMemo(() => {
    if (entries === 999999) return 1;
    return Math.ceil(filteredStudents.length / Number(entries)) || 1;
  }, [filteredStudents, entries]);

  const paginatedStudents = useMemo(() => {
    if (entries === 999999) return filteredStudents;
    const size = Number(entries);
    const start = (currentPage - 1) * size;
    return filteredStudents.slice(start, start + size);
  }, [filteredStudents, currentPage, entries]);

  // ── Print individual assignments sheet ──────────────────────────────────
  const handlePrint = () => {
    if (students.length === 0) return;
    const selectedClassSectionLabel =
      classSectionOptions.find((o) => o.value === classSectionKey)?.label || "";

    const tableRows = students
      .map((s) => {
        const cellCols = feeItems
          .map((fi) => {
            const val = cellValues[s.id]?.[fi.fee_item_id];
            const isOverridden = val !== undefined && val !== "";
            return `<td style="text-align: right; ${isOverridden ? "font-weight: bold; background: #fffbeb;" : ""}">${isOverridden ? Number(val).toLocaleString() : `(${fi.class_amount.toLocaleString()})`}</td>`;
          })
          .join("");

        return `
        <tr>
          <td>${s.name}</td>
          <td>${s.roll_no || "—"}</td>
          ${cellCols}
        </tr>
      `;
      })
      .join("");

    const tableHeaders = feeItems
      .map(
        (fi) => `
      <th style="text-align: right">${fi.name}<br/><span style="font-weight: normal; font-size: 10px; color: #64748b;">Def: ${fi.class_amount}</span></th>
    `,
      )
      .join("");

    const win = window.open("", "_blank", "width=1000,height=900");
    if (!win) return;
    win.document.write(`
      <html>
        <head>
          <title>Individual Fee Assignments - ${selectedClassSectionLabel}</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 24px; color: #1e293b; }
            h2 { margin-bottom: 2px; }
            .meta { color: #475569; font-size: 13px; margin-bottom: 20px; }
            table { width: 100%; border-collapse: collapse; margin-top: 16px; }
            th, td { border: 1px solid #cbd5e1; padding: 8px 10px; font-size: 11px; }
            th { background: #f1f5f9; text-align: left; }
          </style>
        </head>
        <body>
          <h2>${schoolInfo?.name || "School"}</h2>
          <div class="meta">${schoolInfo?.address || ""}</div>
          <h3>Individual Fee Override List</h3>
          <div class="meta">
            Class - Section: <strong>${selectedClassSectionLabel || "—"}</strong> &nbsp;|&nbsp;
            Academic Year: ${academicYearId || "—"}
          </div>
          <table>
            <thead>
              <tr>
                <th>Student</th>
                <th>Roll No</th>
                ${tableHeaders}
              </tr>
            </thead>
            <tbody>
              ${tableRows}
            </tbody>
          </table>
        </body>
      </html>
    `);
    win.document.close();
    win.focus();
    win.print();
  };

  // ── Download CSV ────────────────────────────────────────────────────────
  const handleDownload = () => {
    if (students.length === 0) return;
    const selectedClassSectionLabel =
      classSectionOptions.find((o) => o.value === classSectionKey)?.label || "";

    let csvContent = `Individual Fee Assignments - ${selectedClassSectionLabel}\n`;
    csvContent +=
      `Student,Roll No,` +
      feeItems
        .map((fi) => `${fi.name} (Default: ${fi.class_amount})`)
        .join(",") +
      `\n`;

    students.forEach((s) => {
      const cols = [s.name, s.roll_no || ""];
      feeItems.forEach((fi) => {
        const val = cellValues[s.id]?.[fi.fee_item_id];
        cols.push(
          val !== undefined && val !== "" ? val : `Default: ${fi.class_amount}`,
        );
      });
      csvContent += cols.map((c) => `"${c}"`).join(",") + "\n";
    });

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.setAttribute(
      "download",
      `Fee_Overrides_${selectedClassSectionLabel.replace(/\s+/g, "_")}.csv`,
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // ── Save Overrides ──────────────────────────────────────────────────────
  const handleSave = async () => {
    const entriesToSave = [];
    Object.keys(dirtyCells).forEach((studentId) => {
      Object.keys(dirtyCells[studentId] || {}).forEach((feeItemId) => {
        if (!dirtyCells[studentId][feeItemId]) return;
        const value = cellValues[studentId]?.[feeItemId];
        entriesToSave.push({
          student_id: Number(studentId),
          fee_item_id: Number(feeItemId),
          amount: value === "" || value === undefined ? null : Number(value),
        });
      });
    });

    if (entriesToSave.length === 0) {
      showAlert("info", "Nothing to Save", "No overrides were modified.");
      return;
    }

    setSaving(true);
    try {
      const updates = entriesToSave.filter((e) => e.amount !== null);
      const deletes = entriesToSave.filter((e) => e.amount === null);

      const promises = [];

      if (updates.length > 0) {
        promises.push(
          apiClient.post(
            "/api/fee-mappings/individual/section",
            {
              entries: updates,
              academic_year: academicYearId,
            },
            {
              params: { academic_year: String(academicYearId) },
            },
          ),
        );
      }

      deletes.forEach((d) => {
        promises.push(
          apiClient.delete(
            `/api/fee-mappings/individual/${d.student_id}/${d.fee_item_id}`,
            {
              params: { academic_year: String(academicYearId) },
            },
          ),
        );
      });

      await Promise.all(promises);

      showAlert("success", "Saved!", "Fee overrides updated successfully.");
      setDirtyCells({});
      fetchSectionData();
    } catch (err) {
      showAlert("danger", "Save Failed", err.message);
    } finally {
      setSaving(false);
    }
  };

  // ── Reset grid to database state ────────────────────────────────────────
  const handleReset = async () => {
    if (await confirmDialog("Discard all unsaved edits on the current grid?")) {
      fetchSectionData();
    }
  };

  if (!academicYearId) {
    return (
      <div style={{ padding: "40px", textAlign: "center", color: "#64748b" }}>
        Select an academic year above to manage individual fee assignments.
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
      {/* Shared Class Setup-style toolbar */}
      <div
        ref={controlsRowRef}
        className="feemapping-controls-sticky"
        style={{ marginBottom: "2px", background: "#fff", zIndex: 100 }}
      >
        {/* Row 1: labels */}
        <div style={{ display: "flex", gap: "16px", paddingBottom: "4px" }}>
          <div
            style={{
              width: "220px",
              fontSize: "12px",
              color: "#475569",
              fontWeight: "600",
            }}
          >
            Class - Section
          </div>
          <div
            style={{
              width: "150px",
              fontSize: "12px",
              color: "#475569",
              fontWeight: "600",
            }}
          >
            Sort by
          </div>
        </div>

        {/* Row 2: dropdowns and print/download icon actions */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "16px",
            paddingBottom: "2px",
            flexWrap: "wrap",
          }}
        >
          <div style={{ width: "220px" }}>
            <SearchableSelect
              options={classSectionOptions}
              value={classSectionKey}
              onChange={setClassSectionKey}
              placeholder="Select a class and section..."
            />
          </div>
          <div style={{ width: "150px" }}>
            <SearchableSelect
              options={SORT_OPTIONS}
              value={sortBy}
              onChange={(value) => {
                setSortBy(value);
                setCurrentPage(1);
              }}
              placeholder="Select..."
            />
          </div>
          <div style={{ display: "flex", gap: "8px", marginLeft: "4px" }}>
            <button
              type="button"
              onClick={handleDownload}
              disabled={!students.length}
              className="tbl-icon-btn"
              title="Download CSV"
              style={{ opacity: students.length ? 1 : 0.5 }}
            >
              <Download size={16} />
            </button>
            <button
              type="button"
              onClick={handlePrint}
              disabled={!students.length}
              className="tbl-icon-btn"
              title="Print Overrides"
              style={{ opacity: students.length ? 1 : 0.5 }}
            >
              <Printer size={16} />
            </button>
          </div>
        </div>

        {/* Row 3: shared Show entries/search controls and right-side actions */}
        <TableControls
          searchValue={searchText}
          onSearchChange={(value) => {
            setSearchText(value);
            setCurrentPage(1);
          }}
          showEntries={entries}
          onEntriesChange={(value) => {
            setEntries(value);
            setCurrentPage(1);
          }}
          hideAdd={true}
          hideExport={true}
          hidePrint={true}
          rightControls={
            <>
              <Button
                type="button"
                onClick={handleReset}
                disabled={saving || loading || !classSectionKey}
                variant="outline"
                style={{
                  opacity: saving || loading || !classSectionKey ? 0.6 : 1,
                }}
              >
                <RefreshCw size={15} /> Reset
              </Button>
              <Button
                type="button"
                onClick={handleSave}
                disabled={saving || loading || isReadOnly || !classSectionKey}
                variant="primary"
                style={{
                  opacity:
                    saving || loading || isReadOnly || !classSectionKey
                      ? 0.6
                      : 1,
                }}
              >
                <Save size={15} /> {saving ? "Saving..." : "Save Changes"}
              </Button>
            </>
          }
        />
      </div>

      {/* Grid Content */}
      <FeeMappingTable
        style={{
          background: "#fff",
          borderRadius: "8px",
          border: "1px solid #e2e8f0",
        }}
      >
        {loading ? (
          <div
            style={{ padding: "40px 0", textAlign: "center", color: "#64748b" }}
          >
            Loading section fee data…
          </div>
        ) : (
          <table
            className="data-table"
            style={{
              width: "100%",
              borderCollapse: "separate",
              borderSpacing: 0,
            }}
          >
            <thead>
              <tr style={{ borderBottom: "2px solid #e2e8f0" }}>
                <th
                  className="sticky-header-cell sticky-col"
                  style={{
                    position: "sticky",
                    left: 0,
                    zIndex: 30,
                    width: "80px",
                    minWidth: "80px",
                    background: "#f8fafc",
                    padding: "12px 16px",
                    borderRight: "1px solid #cbd5e1",
                  }}
                >
                  ADM
                </th>
                <th
                  className="sticky-header-cell sticky-col"
                  style={{
                    position: "sticky",
                    left: "80px",
                    zIndex: 30,
                    width: "200px",
                    minWidth: "200px",
                    background: "#f8fafc",
                    padding: "12px 16px",
                    borderRight: "1px solid #cbd5e1",
                  }}
                >
                  Student
                </th>
                <th
                  className="sticky-header-cell sticky-col"
                  style={{
                    position: "sticky",
                    left: "280px",
                    zIndex: 30,
                    width: "90px",
                    minWidth: "90px",
                    background: "#f8fafc",
                    padding: "12px 16px",
                  }}
                >
                  Roll No
                </th>
                {feeItems.map((fi) => (
                  <th
                    key={fi.fee_item_id}
                    className="sticky-header-cell"
                    style={{
                      textAlign: "right",
                      whiteSpace: "nowrap",
                      minWidth: "140px",
                      background: "#f8fafc",
                      padding: "12px 16px",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "flex-end",
                      }}
                    >
                      <span
                        style={{
                          fontSize: "11px",
                          fontWeight: "700",
                          color: "#475569",
                        }}
                      >
                        {fi.name.toUpperCase()}
                      </span>
                      <span
                        style={{
                          fontSize: "10px",
                          color: "#64748b",
                          marginTop: "2px",
                          fontWeight: "500",
                        }}
                      >
                        Def: {(fi.class_amount ?? 0).toLocaleString()}
                      </span>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {!classSectionKey ? (
                <tr>
                  <td
                    colSpan={feeItems.length + 3}
                    style={{
                      textAlign: "center",
                      padding: "30px",
                      color: "#94a3b8",
                    }}
                  >
                    Select a class-section from the dropdown above to view
                    student assignments.
                  </td>
                </tr>
              ) : paginatedStudents.length === 0 ? (
                <tr>
                  <td
                    colSpan={feeItems.length + 3}
                    style={{
                      textAlign: "center",
                      padding: "30px",
                      color: "#94a3b8",
                    }}
                  >
                    No students match your search.
                  </td>
                </tr>
              ) : (
                paginatedStudents.map((s, idx) => (
                  <tr
                    key={s.id}
                    style={{ background: idx % 2 === 0 ? "#fff" : "#f8fafc" }}
                  >
                    <td
                      className="sticky-col"
                      style={{
                        position: "sticky",
                        left: 0,
                        width: "80px",
                        minWidth: "80px",
                        zIndex: 10,
                        background: idx % 2 === 0 ? "#fff" : "#f8fafc",
                        borderRight: "1px solid #cbd5e1",
                        whiteSpace: "nowrap",
                        color: "#64748b",
                        fontWeight: 600,
                        padding: "8px 16px",
                      }}
                    >
                      {s.registration_no || s.id}
                    </td>
                    <td
                      className="sticky-col"
                      style={{
                        position: "sticky",
                        left: "80px",
                        width: "200px",
                        minWidth: "200px",
                        zIndex: 10,
                        background: idx % 2 === 0 ? "#fff" : "#f8fafc",
                        borderRight: "1px solid #cbd5e1",
                        whiteSpace: "nowrap",
                        fontWeight: 500,
                        padding: "8px 16px",
                      }}
                    >
                      {s.name}
                    </td>
                    <td
                      className="sticky-col"
                      style={{
                        position: "sticky",
                        left: "280px",
                        width: "90px",
                        minWidth: "90px",
                        zIndex: 10,
                        color: "#64748b",
                        background: idx % 2 === 0 ? "#fff" : "#f8fafc",
                        padding: "8px 16px",
                      }}
                    >
                      {s.roll_no || "—"}
                    </td>
                    {feeItems.map((fi) => {
                      const val = cellValues[s.id]?.[fi.fee_item_id] ?? "";
                      const isDirty = dirtyCells[s.id]?.[fi.fee_item_id];
                      const isOverridden = val !== undefined && val !== "";

                      return (
                        <td
                          key={fi.fee_item_id}
                          style={{ textAlign: "right", padding: "6px 16px" }}
                        >
                          <input
                            type="text"
                            value={val}
                            placeholder={String(fi.class_amount ?? 0)}
                            disabled={isReadOnly}
                            onChange={(e) =>
                              handleCellChange(
                                s.id,
                                fi.fee_item_id,
                                e.target.value,
                              )
                            }
                            style={{
                              width: "110px",
                              padding: "6px 10px",
                              textAlign: "right",
                              border: isDirty
                                ? "1px solid #3b82f6"
                                : "1px solid #e2e8f0",
                              background: isDirty
                                ? "#fefce8"
                                : isOverridden
                                  ? "#f8fafc"
                                  : "#fff",
                              color: isOverridden ? "#0f172a" : "#94a3b8",
                              fontWeight: isOverridden ? "600" : "normal",
                              borderRadius: "4px",
                              boxSizing: "border-box",
                              outline: "none",
                            }}
                          />
                        </td>
                      );
                    })}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}
      </FeeMappingTable>

      {/* Class Setup-style pagination footer */}
      {!loading && classSectionKey && filteredStudents.length > 0 && (
        <DataTableFooter
          total={filteredStudents.length}
          rowsCount={paginatedStudents.length}
          pagination={{
            current: currentPage,
            total: pageCount,
            perPage:
              entries === 999999 ? filteredStudents.length : Number(entries),
            onChange: setCurrentPage,
          }}
        />
      )}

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

export default IndividualAssignmentTab;
