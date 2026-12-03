import React, { useState, useEffect, useMemo } from "react";
import { X, Printer } from "lucide-react";
import { useSchedule } from "@/context/ScheduleContext";
import SearchableSelect from "@/components/SearchableSelect";
import AlertModal from "@/components/AlertModal";
import Button from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { apiClient } from "@/utils/apiClient";

const RecordAssignmentModal = ({
  academicYearId,
  isReadOnly,
  onClose,
  onSaved,
}) => {
  const { assignedSections, schoolInfo } = useSchedule();

  const [activeTab, setActiveTab] = useState("set");
  const [classSectionKey, setClassSectionKey] = useState("");

  const [students, setStudents] = useState([]);
  const [feeItems, setFeeItems] = useState([]);
  const [cellValues, setCellValues] = useState({}); // { [studentId]: { [feeItemId]: amount } }
  const [dirtyCells, setDirtyCells] = useState({}); // same shape, just flags
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [alertConfig, setAlertConfig] = useState({
    show: false,
    title: "",
    message: "",
    type: "info",
  });
  const showAlert = (type, title, message) =>
    setAlertConfig({ show: true, type, title, message });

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
      });
    });
    return opts.sort((a, b) => a.label.localeCompare(b.label));
  }, [assignedSections]);

  const [classId, sectionId] = classSectionKey
    ? classSectionKey.split("-")
    : [null, null];

  const fetchSectionData = async () => {
    if (!classId || !academicYearId) return;
    setLoading(true);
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
    } catch (err) {
      showAlert("danger", "Error", err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (classSectionKey) fetchSectionData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

  // Students whose fee has an override/edit — either already saved (came back
  // as a non-empty cellValue from the initial fetch) or edited in this
  // session but not saved yet. Used to filter the Another Details tab.
  const modifiedStudents = useMemo(() => {
    return students.filter((s) =>
      feeItems.some((fi) => {
        const v = cellValues[s.id]?.[fi.fee_item_id];
        return v !== undefined && v !== "";
      }),
    );
  }, [students, feeItems, cellValues]);

  // Only the fee items that were actually touched by at least one student —
  // used as columns in the Another Details table so it doesn't show every
  // fee item, only the ones that matter for what's been modified.
  const modifiedFeeItems = useMemo(() => {
    return feeItems.filter((fi) =>
      modifiedStudents.some((s) => {
        const v = cellValues[s.id]?.[fi.fee_item_id];
        return v !== undefined && v !== "";
      }),
    );
  }, [feeItems, modifiedStudents, cellValues]);

  const selectedClassSectionLabel =
    classSectionOptions.find((o) => o.value === classSectionKey)?.label || "";

  const handlePrintStudent = (student) => {
    const overriddenItems = feeItems
      .map((fi) => {
        const raw = cellValues[student.id]?.[fi.fee_item_id];
        const hasOverride = raw !== undefined && raw !== "";
        return hasOverride
          ? {
              name: fi.name,
              classDefault: fi.class_amount,
              amount: Number(raw),
            }
          : null;
      })
      .filter(Boolean);

    const total = overriddenItems.reduce((sum, i) => sum + i.amount, 0);
    const rowsHtml = overriddenItems
      .map(
        (i) => `
      <tr>
        <td>${i.name}</td>
        <td style="text-align:right">${i.classDefault.toLocaleString()}</td>
        <td style="text-align:right"><strong>${i.amount.toLocaleString()}</strong></td>
      </tr>
    `,
      )
      .join("");

    const win = window.open("", "_blank", "width=700,height=900");
    if (!win) return;
    win.document.write(`
      <html>
        <head>
          <title>Fee Override - ${student.name}</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 30px; color: #1e293b; }
            h2 { margin-bottom: 2px; }
            .meta { color: #475569; font-size: 13px; margin-bottom: 20px; }
            table { width: 100%; border-collapse: collapse; margin-top: 16px; }
            th, td { border: 1px solid #cbd5e1; padding: 8px 10px; font-size: 13px; }
            th { background: #f1f5f9; text-align: left; }
            tfoot td { font-weight: bold; }
          </style>
        </head>
        <body>
          <h2>${schoolInfo?.name || "School"}</h2>
          <div class="meta">${schoolInfo?.address || ""}</div>
          <h3>Individual Fee Override Slip</h3>
          <div class="meta">
            Student: <strong>${student.name}</strong> &nbsp;|&nbsp;
            Roll No: ${student.roll_no || "—"} &nbsp;|&nbsp;
            Class - Section: ${selectedClassSectionLabel || "—"} &nbsp;|&nbsp;
            Academic Year: ${academicYearId || "—"}
          </div>
          <table>
            <thead>
              <tr><th>Fee Item</th><th style="text-align:right">Class Default (Rs.)</th><th style="text-align:right">Override Amount (Rs.)</th></tr>
            </thead>
            <tbody>
              ${rowsHtml || '<tr><td colspan="3" style="text-align:center;color:#94a3b8">No overrides recorded</td></tr>'}
            </tbody>
            <tfoot>
              <tr><td colspan="2">Total Override Amount</td><td style="text-align:right">Rs. ${total.toLocaleString()}</td></tr>
            </tfoot>
          </table>
        </body>
      </html>
    `);
    win.document.close();
    win.focus();
    win.print();
  };

  const handleSave = async () => {
    const entries = [];
    Object.keys(dirtyCells).forEach((studentId) => {
      Object.keys(dirtyCells[studentId] || {}).forEach((feeItemId) => {
        if (!dirtyCells[studentId][feeItemId]) return;
        const value = cellValues[studentId]?.[feeItemId];
        if (value === "" || value === undefined) return;
        entries.push({
          student_id: Number(studentId),
          fee_item_id: Number(feeItemId),
          amount: Number(value),
        });
      });
    });

    if (entries.length === 0) {
      showAlert("info", "Nothing to Save", "No amounts were changed.");
      return;
    }

    setSaving(true);
    try {
      await apiClient.post(
        "/api/fee-mappings/individual/section",
        { entries, academic_year: academicYearId },
        { params: { academic_year: String(academicYearId) } },
      );

      showAlert(
        "success",
        "Saved!",
        `${entries.length} fee override(s) saved successfully.`,
      );
      setDirtyCells({});
      if (onSaved) onSaved();
    } catch (err) {
      showAlert("danger", "Save Failed", err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(15, 23, 42, 0.5)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 3000,
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: "#fff",
          borderRadius: "10px",
          width: "92%",
          maxWidth: "1100px",
          maxHeight: "86vh",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            padding: "16px 20px",
            borderBottom: "1px solid #e2e8f0",
          }}
        >
          <h2
            style={{
              fontSize: "16px",
              fontWeight: "700",
              color: "#1e293b",
              margin: 0,
            }}
          >
            Record Fee Assignment
          </h2>
          <button
            onClick={onClose}
            style={{
              background: "none",
              border: "none",
              cursor: "pointer",
              color: "#64748b",
            }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Tabs */}
        <div
          style={{
            display: "flex",
            gap: "4px",
            padding: "0 0px",
            borderBottom: "1px solid #e2e8f0",
          }}
        >
          {[
            { id: "set", label: "Set" },
            { id: "details", label: "Another Details" },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              style={{
                padding: "12px 16px",
                background: "none",
                border: "none",
                cursor: "pointer",
                fontSize: "13px",
                fontWeight: "600",
                color: activeTab === t.id ? "var(--primary)" : "#64748b",
                borderBottom:
                  activeTab === t.id
                    ? "2px solid var(--primary)"
                    : "2px solid transparent",
              }}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div style={{ padding: "20px", overflowY: "auto", flex: 1 }}>
          {/* Row 1: Class-Section selector, shared across both tabs */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              width: "280px",
              marginBottom: "16px",
            }}
          >
            <label
              style={{
                fontSize: "13px",
                color: "#475569",
                fontWeight: "600",
                marginBottom: "6px",
              }}
            >
              Class - Section
            </label>
            <SearchableSelect
              options={classSectionOptions}
              value={classSectionKey}
              onChange={setClassSectionKey}
              placeholder="Select a class and section..."
            />
          </div>

          {!classSectionKey && (
            <div
              style={{
                padding: "30px 0",
                textAlign: "center",
                color: "#94a3b8",
              }}
            >
              Select a class-section above to continue.
            </div>
          )}

          {classSectionKey && loading && (
            <div
              style={{
                padding: "30px 0",
                textAlign: "center",
              }}
            >
              <Spinner text="Loading students..." size="md" />
            </div>
          )}

          {classSectionKey &&
            !loading &&
            activeTab === "set" &&
            (students.length === 0 ? (
              <div
                style={{
                  padding: "30px 0",
                  textAlign: "center",
                  color: "#94a3b8",
                }}
              >
                No students found in this class-section.
              </div>
            ) : (
              <div
                className="data-table-container"
                style={{ maxHeight: "52vh", overflowY: "auto" }}
              >
                <table className="data-table">
                  <thead>
                    <tr>
                      <th
                        style={{
                          position: "sticky",
                          top: 0,
                          left: 0,
                          zIndex: 3,
                          background: "#f8fafc",
                          borderBottom: "1px solid #e2e8f0",
                        }}
                      >
                        Student
                      </th>
                      {feeItems.map((fi) => (
                        <th
                          key={fi.fee_item_id}
                          style={{
                            position: "sticky",
                            top: 0,
                            zIndex: 2,
                            background: "#f8fafc",
                            borderBottom: "1px solid #e2e8f0",
                            textAlign: "right",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {fi.name}
                          <div
                            style={{
                              fontWeight: "400",
                              fontSize: "11px",
                              color: "#94a3b8",
                            }}
                          >
                            Default: {(fi.class_amount || 0).toLocaleString()}
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {students.map((s) => (
                      <tr key={s.id}>
                        <td
                          style={{
                            position: "sticky",
                            left: 0,
                            zIndex: 1,
                            background: "#fff",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {s.name}
                          {s.roll_no ? (
                            <span style={{ color: "#94a3b8" }}>
                              {" "}
                              (Roll {s.roll_no})
                            </span>
                          ) : (
                            ""
                          )}
                        </td>
                        {feeItems.map((fi) => (
                          <td key={fi.fee_item_id}>
                            <input
                              type="text"
                              value={cellValues[s.id]?.[fi.fee_item_id] ?? ""}
                              placeholder={String(fi.class_amount)}
                              disabled={isReadOnly}
                              onChange={(e) =>
                                handleCellChange(
                                  s.id,
                                  fi.fee_item_id,
                                  e.target.value,
                                )
                              }
                              style={{
                                width: "100px",
                                padding: "6px 8px",
                                textAlign: "right",
                                border: dirtyCells[s.id]?.[fi.fee_item_id]
                                  ? "1px solid #3b82f6"
                                  : "1px solid #e2e8f0",
                                background: dirtyCells[s.id]?.[fi.fee_item_id]
                                  ? "#fefce8"
                                  : "#fff",
                                borderRadius: "4px",
                              }}
                            />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}

          {classSectionKey &&
            !loading &&
            activeTab === "details" &&
            (modifiedStudents.length === 0 ? (
              <div
                style={{
                  padding: "30px 0",
                  textAlign: "center",
                  color: "#94a3b8",
                }}
              >
                No students in this class-section have a modified fee yet.
              </div>
            ) : (
              <div className="data-table-container">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Std ID</th>
                      <th>Name</th>
                      <th>Father's Name</th>
                      {modifiedFeeItems.map((fi) => (
                        <th
                          key={fi.fee_item_id}
                          style={{ textAlign: "right", whiteSpace: "nowrap" }}
                        >
                          {fi.name}
                        </th>
                      ))}
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {modifiedStudents.map((s) => (
                      <tr key={s.id}>
                        <td>{s.id}</td>
                        <td>{s.name}</td>
                        <td>{s.father_name || "—"}</td>
                        {modifiedFeeItems.map((fi) => {
                          const v = cellValues[s.id]?.[fi.fee_item_id];
                          return (
                            <td
                              key={fi.fee_item_id}
                              style={{ textAlign: "right" }}
                            >
                              {v !== undefined && v !== ""
                                ? Number(v).toLocaleString()
                                : "—"}
                            </td>
                          );
                        })}
                        <td>
                          <button
                            type="button"
                            onClick={() => handlePrintStudent(s)}
                            title="Print this student's fee override"
                            style={{
                              background: "none",
                              border: "none",
                              cursor: "pointer",
                              color: "#64748b",
                              display: "flex",
                              alignItems: "center",
                            }}
                          >
                            <Printer size={16} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
        </div>

        {/* Footer */}
        {activeTab === "set" && (
          <div
            style={{
              display: "flex",
              justifyContent: "flex-end",
              gap: "10px",
              padding: "14px 20px",
              borderTop: "1px solid #e2e8f0",
            }}
          >
            <button
              onClick={onClose}
              className="btn"
              style={{ background: "#f1f5f9", color: "#475569" }}
            >
              Close
            </button>
            <Button
              onClick={handleSave}
              disabled={saving || isReadOnly || !classSectionKey}
              variant="primary"
              style={{
                opacity: saving || isReadOnly || !classSectionKey ? 0.6 : 1,
              }}
            >
              {saving ? "Saving..." : "Save Overrides"}
            </Button>
          </div>
        )}
      </div>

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

export default RecordAssignmentModal;
