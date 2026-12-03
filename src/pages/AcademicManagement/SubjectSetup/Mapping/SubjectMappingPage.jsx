import React, { useState } from "react";
import { Plus, Trash2, Search } from "lucide-react";
import { Button } from "../../../../components/ui/Button";
import ConfirmModal from "../../../../components/ConfirmModal";
import { useSchedule } from "../../../../context/ScheduleContext";
import SearchableSelect from "../../../../components/SearchableSelect";
import MultiSelectDropdown from "../../../../components/MultiSelectDropdown";
import { useAcademicConfig } from "../../../../hooks/useAcademicConfig";
import API_URL from "../../../../config/api";

import { getAuthToken } from "../../../../utils/authUtils";
const PAPER_TYPES = ["TH", "PR", "TH+PR"];

const SubjectMappingPage = () => {
  const {
    classes,
    sections,
    subjects,
    assignedSections,
    subjectMappings,
    setSubjectMappings,
    activeYear,
  } = useSchedule();
  const { config: academicConfig } = useAcademicConfig();
  const sectionWiseOn = !!academicConfig.sectionWiseSubjectMapping;

  const [selectedClass, setSelectedClass] = useState("");
  const [selectedSection, setSelectedSection] = useState("");
  const [optionalSub, setOptionalSub] = useState("");
  const [copyToClass, setCopyToClass] = useState("");
  const [copyToSection, setCopyToSection] = useState("");
  const [modal, setModal] = useState({
    show: false,
    type: "warning",
    title: "",
    message: "",
    onConfirm: null,
  });
  const [saving, setSaving] = useState(false);

  const [rows, setRows] = useState([
    {
      subject: "",
      paperType: "TH",
      code_th: "",
      code_pr: "",
      ch_th: 0,
      ch_pr: 0,
      isOptional: false,
      isExtra: false,
    },
  ]);

  // Shared inline style for plain text/number inputs in table cells
  const inputStyle = {
    width: "100%",
    height: 34,
    border: "1px solid #cbd5e1",
    borderRadius: 3,
    padding: "0 8px",
    fontSize: 13,
    outline: "none",
    background: "#fff",
    color: "#1e293b",
    boxSizing: "border-box",
  };

  const addRow = () =>
    setRows([
      ...rows,
      {
        subject: "",
        paperType: "TH",
        code_th: "",
        code_pr: "",
        ch_th: 0,
        ch_pr: 0,
        isOptional: false,
        isExtra: false,
      },
    ]);
  const removeRow = (i) => setRows(rows.filter((_, idx) => idx !== i));

  const updateRow = (i, field, val) => {
    const updated = [...rows];
    updated[i] = { ...updated[i], [field]: val };

    // Auto-fill Logic: If the subject changed, pull Code TH/PR from the master list
    if (field === "subject" && val) {
      const masterSubject = (subjects || []).find(
        (s) => s.subject_name === val,
      );
      if (masterSubject) {
        updated[i].code_th = masterSubject.code_th || "";
        updated[i].code_pr = masterSubject.code_pr || "";
      }
    }

    setRows(updated);
  };

  const [filterText, setFilterText] = useState("");

  // Filter rows for display
  const filteredRows = rows
    .map((r, i) => ({ ...r, originalIndex: i }))
    .filter(
      (row) =>
        !filterText ||
        (row.subject &&
          row.subject.toLowerCase().includes(filterText.toLowerCase())),
    );

  const handleSave = async () => {
    const availableSectionsForClass = (assignedSections || []).filter(
      (as) => as.className === selectedClass,
    );

    if (!selectedClass) {
      setModal({
        show: true,
        type: "warning",
        title: "Missing Selection",
        message: "Please select a Class before saving.",
        confirmLabel: "Okay",
        hideCancel: true,
        onConfirm: () => setModal({ ...modal, show: false }),
      });
      return;
    }

    // Section-wise mode: require section selection if sections exist
    if (
      sectionWiseOn &&
      availableSectionsForClass.length > 0 &&
      !selectedSection
    ) {
      setModal({
        show: true,
        type: "warning",
        title: "Missing Section",
        message:
          "Section-Wise Subject Mapping is active. Please select a Section before saving.",
        confirmLabel: "Okay",
        hideCancel: true,
        onConfirm: () => setModal({ ...modal, show: false }),
      });
      return;
    }

    setSaving(true);
    try {
      const token = getAuthToken();
      const activeRows = rows.filter((r) => r.subject);

      // Determine all destinations (Primary + Copy To)
      const destinations = [];

      if (sectionWiseOn) {
        // Section-wise mode: target only the selected section
        const secName = selectedSection || "";
        if (
          !destinations.some(
            (d) => d.class === selectedClass && d.section === secName,
          )
        ) {
          destinations.push({ class: selectedClass, section: secName });
        }
        // Copy to: a specific section in a specific class
        if (copyToClass) {
          const copySecName = copyToSection || "";
          if (
            !destinations.some(
              (d) => d.class === copyToClass && d.section === copySecName,
            )
          ) {
            destinations.push({ class: copyToClass, section: copySecName });
          }
        }
      } else {
        // Class-wise mode: fan out to all sections (original behaviour)
        const addDestinationsForClass = (clsName) => {
          const secs = (assignedSections || []).filter(
            (as) => as.className === clsName,
          );
          if (secs.length > 0) {
            secs.forEach((sec) => {
              if (
                !destinations.some(
                  (d) => d.class === clsName && d.section === sec.sectionName,
                )
              ) {
                destinations.push({ class: clsName, section: sec.sectionName });
              }
            });
          } else {
            if (
              !destinations.some((d) => d.class === clsName && d.section === "")
            ) {
              destinations.push({ class: clsName, section: "" });
            }
          }
        };
        addDestinationsForClass(selectedClass);
        if (copyToClass && copyToClass !== selectedClass) {
          addDestinationsForClass(copyToClass);
        }
      }

      // Single consolidated API call
      const res = await fetch(`${API_URL}/api/subject-mappings`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          destinations,
          rows: activeRows,
          academic_year: activeYear,
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "Failed to save subject mapping");
      }

      // Update local context for all targeted sections
      const updatedMappings = [...(subjectMappings || [])];
      destinations.forEach(({ class: cls, section: sec }) => {
        const sectionMapping = { class: cls, section: sec, rows: activeRows };
        const idx = updatedMappings.findIndex(
          (m) => m.class === cls && m.section === sec,
        );
        if (idx >= 0) {
          updatedMappings[idx] = sectionMapping;
        } else {
          updatedMappings.push(sectionMapping);
        }
      });
      setSubjectMappings(updatedMappings);

      const msg =
        destinations.length > 1
          ? `Subject mapping has been saved across ${destinations.length} total destinations.`
          : `Subject mapping successfully saved.`;

      setModal({
        show: true,
        type: "success",
        title: "Saved Successfully",
        message: msg,
        confirmLabel: "Okay",
        hideCancel: true,
        onConfirm: () => setModal({ ...modal, show: false }),
      });
    } catch (err) {
      console.error(err);
      setModal({
        show: true,
        type: "danger",
        title: "Save Failed",
        message: err.message || "Failed to save subject mapping.",
        confirmLabel: "Okay",
        hideCancel: true,
        onConfirm: () => setModal((prev) => ({ ...prev, show: false })),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="module-container">
      <div className="sub-tab-content" style={{ padding: "5px 20px 0 20px" }}>
        {/* ── Filter + search header ───────────────────────────────── */}
        <div className="subject-mapping-sticky-header">
          <div
            style={{
              display: "flex",
              gap: "24px",
              alignItems: "flex-end",
              flexWrap: "wrap",
              marginBottom: 16,
              background: "#fff",
              padding: "4px 0",
            }}
          >
            {/* Class */}
            <div
              className="form-group"
              style={{ margin: 0, width: 220, flex: "none" }}
            >
              <label
                style={{
                  fontSize: 12,
                  fontWeight: 600,
                  color: "#475569",
                  marginBottom: 4,
                  display: "block",
                }}
              >
                Class
              </label>
              <SearchableSelect
                options={(classes || []).map((c) => ({
                  value: c.name,
                  label: c.name,
                }))}
                value={selectedClass}
                onChange={(val) => {
                  setSelectedClass(val);
                  setSelectedSection("");
                  setCopyToSection("");
                  // Load existing mapping (section-aware)
                  if (sectionWiseOn) {
                    // Will reload when section is picked
                    setRows([
                      {
                        subject: "",
                        paperType: "TH",
                        code_th: "",
                        code_pr: "",
                        ch_th: 0,
                        ch_pr: 0,
                        isOptional: false,
                        isExtra: false,
                      },
                    ]);
                  } else {
                    const existing =
                      (subjectMappings || []).find(
                        (m) => m.class === val && (!m.section || m.section === ""),
                      ) ||
                      (subjectMappings || []).find((m) => m.class === val);
                    if (existing && existing.rows && existing.rows.length > 0) {
                      setRows(existing.rows);
                    } else {
                      setRows([
                        {
                          subject: "",
                          paperType: "TH",
                          code_th: "",
                          code_pr: "",
                          ch_th: 0,
                          ch_pr: 0,
                          isOptional: false,
                          isExtra: false,
                        },
                      ]);
                    }
                  }
                }}
                placeholder="Select Class"
              />
            </div>

            {/* Section (only when sectionWise is ON) */}
            {sectionWiseOn && (
              <div
                className="form-group"
                style={{ margin: 0, width: 200, flex: "none" }}
              >
                <label
                  style={{
                    fontSize: 12,
                    fontWeight: 600,
                    color: "#475569",
                    marginBottom: 4,
                    display: "block",
                  }}
                >
                  Section
                  <span
                    style={{
                      fontSize: 10,
                      color: "#3b82f6",
                      marginLeft: 6,
                      fontWeight: 500,
                    }}
                  >
                    SectionWise
                  </span>
                </label>
                <SearchableSelect
                  options={[
                    { value: "", label: "All Sections" },
                    ...(assignedSections || [])
                      .filter((as) => as.className === selectedClass)
                      .map((as) => ({
                        value: as.sectionName,
                        label: as.sectionName,
                      })),
                  ]}
                  value={selectedSection}
                  onChange={(val) => {
                    setSelectedSection(val);
                    // Load mapping for that specific section
                    const existing = (subjectMappings || []).find(
                      (m) => m.class === selectedClass && m.section === val,
                    );
                    if (existing && existing.rows && existing.rows.length > 0) {
                      setRows(existing.rows);
                    } else {
                      setRows([
                        {
                          subject: "",
                          paperType: "TH",
                          code_th: "",
                          code_pr: "",
                          ch_th: 0,
                          ch_pr: 0,
                          isOptional: false,
                          isExtra: false,
                        },
                      ]);
                    }
                  }}
                  placeholder="Select Section"
                  disabled={!selectedClass}
                />
              </div>
            )}

            {/* Optional Sub/Student */}
            <div
              className="form-group"
              style={{ margin: 0, width: 200, flex: "none" }}
            >
              <label
                style={{
                  fontSize: 12,
                  fontWeight: 600,
                  color: "#475569",
                  marginBottom: 4,
                  display: "block",
                }}
              >
                Optional Sub/Student
              </label>
              <input
                type="text"
                value={optionalSub}
                onChange={(e) => setOptionalSub(e.target.value)}
                style={{
                  height: 36,
                  border: "1px solid #cbd5e1",
                  borderRadius: 4,
                  padding: "0 10px",
                  fontSize: 13,
                  width: "100%",
                  outline: "none",
                }}
              />
            </div>

            {/* Copy To Class */}
            <div
              className="form-group"
              style={{ margin: 0, width: 200, flex: "none" }}
            >
              <label
                style={{
                  fontSize: 12,
                  fontWeight: 600,
                  color: "#475569",
                  marginBottom: 4,
                  display: "block",
                }}
              >
                Copy To Class
              </label>
              <SearchableSelect
                options={(classes || []).map((c) => ({
                  value: c.name,
                  label: c.name,
                }))}
                value={copyToClass}
                onChange={(val) => {
                  setCopyToClass(val);
                  setCopyToSection("");
                }}
                placeholder="Select Class"
              />
            </div>

            {/* Copy To Section (only when sectionWise is ON and a copy class is selected) */}
            {sectionWiseOn && copyToClass && (
              <div
                className="form-group"
                style={{ margin: 0, width: 200, flex: "none" }}
              >
                <label
                  style={{
                    fontSize: 12,
                    fontWeight: 600,
                    color: "#475569",
                    marginBottom: 4,
                    display: "block",
                  }}
                >
                  Copy To Section
                  <span
                    style={{
                      fontSize: 10,
                      color: "#3b82f6",
                      marginLeft: 6,
                      fontWeight: 500,
                    }}
                  >
                    SectionWise
                  </span>
                </label>
                <SearchableSelect
                  options={[
                    { value: "", label: "All Sections" },
                    ...(assignedSections || [])
                      .filter((as) => as.className === copyToClass)
                      .map((as) => ({
                        value: as.sectionName,
                        label: as.sectionName,
                      })),
                  ]}
                  value={copyToSection}
                  onChange={(val) => setCopyToSection(val)}
                  placeholder="Select Section"
                />
              </div>
            )}
            <div
              className="tbl-search"
              style={{ marginLeft: "auto", width: 220, flex: "0 1 220px" }}
            >
              <input
                type="text"
                placeholder="Search mapped subjects..."
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
              />
              <div className="tbl-search-icon">
                <Search size={16} />
              </div>
            </div>
          </div>
        </div>
        {/* ── End sticky header ─────────────────────────────────── */}

        {/* ── Mapping table ─────────────────────────────────────── */}
        <div className="data-table-wrap">
          <div className="data-table-container" style={{ overflowY: "auto" }}>
            <table
              className="data-table subject-mapping-table"
              style={{ tableLayout: "fixed" }}
            >
              <colgroup>
                <col style={{ width: 56 }} />
                <col style={{ minWidth: 190 }} />
                <col style={{ width: 110 }} />
                <col style={{ width: 96 }} />
                <col style={{ width: 96 }} />
                <col style={{ width: 76 }} />
                <col style={{ width: 76 }} />
                <col style={{ width: 90 }} />
                <col style={{ width: 118 }} />
                <col style={{ width: 72 }} />
              </colgroup>
              <thead
                style={{
                  position: "sticky",
                  top: 0,
                  zIndex: 10,
                  boxShadow: "0 2px 4px rgba(0,0,0,0.08)",
                }}
              >
                <tr>
                  <th style={{ textAlign: "center" }}>NO.</th>
                  <th>SUBJECT</th>
                  <th>PAPER TYPE</th>
                  <th>CODE (TH)</th>
                  <th>CODE (PR)</th>
                  <th>CH (TH)</th>
                  <th>CH (PR)</th>
                  <th style={{ textAlign: "center" }}>OPTIONAL</th>
                  <th style={{ textAlign: "center" }}>EXTRA SUBJECT</th>
                  <th style={{ textAlign: "center" }}>ACTION</th>
                </tr>
              </thead>
              <tbody>
                {filteredRows.map((row) => (
                  <tr key={row.originalIndex}>
                    <td
                      style={{
                        textAlign: "center",
                        color: "#64748b",
                        fontWeight: 600,
                        fontSize: 13,
                      }}
                    >
                      {row.originalIndex + 1}
                    </td>
                    <td style={{ padding: "6px 8px" }}>
                      <SearchableSelect
                        options={(subjects || []).map((s) => ({
                          value: s.subject_name,
                          label: s.subject_name,
                        }))}
                        value={row.subject}
                        onChange={(val) =>
                          updateRow(row.originalIndex, "subject", val)
                        }
                        placeholder="Select subject"
                        menuPortalTarget={document.body}
                      />
                    </td>
                    <td style={{ padding: "6px 8px" }}>
                      <SearchableSelect
                        options={PAPER_TYPES.map((pt) => ({
                          value: pt,
                          label: pt,
                        }))}
                        value={row.paperType}
                        onChange={(val) =>
                          updateRow(row.originalIndex, "paperType", val)
                        }
                        placeholder=""
                        hideSearch={true}
                        menuPortalTarget={document.body}
                      />
                    </td>
                    <td style={{ padding: "6px 8px" }}>
                      <input
                        type="text"
                        value={row.code_th}
                        onChange={(e) =>
                          updateRow(
                            row.originalIndex,
                            "code_th",
                            e.target.value,
                          )
                        }
                        style={inputStyle}
                      />
                    </td>
                    <td style={{ padding: "6px 8px" }}>
                      <input
                        type="text"
                        value={row.code_pr}
                        onChange={(e) =>
                          updateRow(
                            row.originalIndex,
                            "code_pr",
                            e.target.value,
                          )
                        }
                        style={inputStyle}
                      />
                    </td>
                    <td style={{ padding: "6px 8px" }}>
                      <input
                        type="number"
                        value={row.ch_th}
                        onChange={(e) =>
                          updateRow(
                            row.originalIndex,
                            "ch_th",
                            Number(e.target.value),
                          )
                        }
                        style={inputStyle}
                      />
                    </td>
                    <td style={{ padding: "6px 8px" }}>
                      <input
                        type="number"
                        value={row.ch_pr}
                        onChange={(e) =>
                          updateRow(
                            row.originalIndex,
                            "ch_pr",
                            Number(e.target.value),
                          )
                        }
                        style={inputStyle}
                      />
                    </td>
                    <td style={{ textAlign: "center" }}>
                      <input
                        type="checkbox"
                        checked={row.isOptional}
                        onChange={(e) =>
                          updateRow(
                            row.originalIndex,
                            "isOptional",
                            e.target.checked,
                          )
                        }
                        style={{
                          width: 16,
                          height: 16,
                          cursor: "pointer",
                          accentColor: "#0583ad",
                        }}
                      />
                    </td>
                    <td style={{ textAlign: "center" }}>
                      <input
                        type="checkbox"
                        checked={row.isExtra}
                        onChange={(e) =>
                          updateRow(
                            row.originalIndex,
                            "isExtra",
                            e.target.checked,
                          )
                        }
                        style={{
                          width: 16,
                          height: 16,
                          cursor: "pointer",
                          accentColor: "#0583ad",
                        }}
                      />
                    </td>
                    <td style={{ textAlign: "center" }}>
                      <div
                        style={{
                          display: "flex",
                          gap: 8,
                          justifyContent: "center",
                          alignItems: "center",
                        }}
                      >
                        <button
                          type="button"
                          onClick={addRow}
                          title="Add row"
                          className="app-btn app-btn-edit app-btn-icon"
                        >
                          <Plus size={16} aria-hidden="true" />
                        </button>
                        {rows.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeRow(row.originalIndex)}
                            title="Remove row"
                            className="app-btn app-btn-delete app-btn-icon"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* ── Footer buttons ────────────────────────────────────── */}
        <div className="form-btn-row">
          <Button
            type="button"
            variant="outline"
            style={{ minWidth: "110px" }}
            onClick={() => {
              setModal({
                show: true,
                type: "warning",
                title: "Reset Table",
                message:
                  "Are you sure you want to clear the entire mapping table?",
                confirmLabel: "Reset Now",
                onConfirm: () => {
                  setRows([
                    {
                      subject: "",
                      paperType: "TH",
                      code_th: "",
                      code_pr: "",
                      ch_th: 0,
                      ch_pr: 0,
                      isOptional: false,
                      isExtra: false,
                    },
                  ]);
                  setModal({ ...modal, show: false });
                },
              });
            }}
          >
            Reset
          </Button>
          <Button
            type="button"
            variant="primary"
            style={{ minWidth: "110px" }}
            loading={saving}
            onClick={handleSave}
          >
            Save
          </Button>
        </div>
      </div>

      <ConfirmModal
        isOpen={modal.show}
        onClose={() => setModal({ ...modal, show: false })}
        onConfirm={modal.onConfirm}
        title={modal.title}
        message={modal.message}
        type={modal.type}
        confirmLabel={modal.confirmLabel}
        cancelLabel={modal.hideCancel ? "" : "Cancel"}
      />
    </div>
  );
};

export default SubjectMappingPage;
