import React, { useState, useEffect, useMemo, useCallback } from "react";
import { Route, Routes, Navigate } from "react-router-dom";
import { X, Download, Printer, Search } from "lucide-react";
import { Spinner } from "@/components/ui/Spinner";
import NepaliDate from "nepali-date-converter";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";
import TabNavigation from "@/components/TabNavigation";
import SearchableSelect from "@/components/SearchableSelect";
import AlertModal from "@/components/AlertModal";
import apiClient from "@/utils/apiClient";
import { useSchedule } from "@/context/ScheduleContext";
import { marksheetTemplates } from "@/Templates/Marksheet";
import { getCurrentRole } from "@/utils/authUtils";
import { resolveAssetUrl } from "@/config/api";

// ── Helper: fetch an image URL and return a base64 data: URL ─────────────────
async function fetchImageAsBase64(url) {
  if (!url) return "";
  try {
    const token = localStorage.getItem("erp_token");
    const res = await fetch(url, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) return "";
    const blob = await res.blob();
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result || "");
      reader.onerror = () => resolve("");
      reader.readAsDataURL(blob);
    });
  } catch {
    return "";
  }
}

// ── Constants ─────────────────────────────────────────────────────────────────
const TABS = [
  { label: "NORMAL", path: "/exam/report/marksheet/normal" },
  { label: "AGGREGATE", path: "/exam/report/marksheet/aggregate" },
  {
    label: "PARENT AGGREGATE",
    path: "/exam/report/marksheet/parent-aggregate",
  },
  { label: "RE-EXAM", path: "/exam/report/marksheet/re-exam" },
  { label: "RESULT DISPATCH", path: "/exam/report/marksheet/result-dispatch" },
];

const REPORT_OPTIONS = [
  { value: "", label: "— Select Report —" },
  ...marksheetTemplates.map((t) => ({
    value: t.templateMeta.id,
    label: t.templateMeta.label,
  })),
];

// ── MarksheetPage wrapper ─────────────────────────────────────────────────────
const MarksheetPage = () => {
  const { schoolInfo = {}, activeYear } = useSchedule();
  return (
    <div className="module-container animate-fadeIn">
      <TabNavigation tabs={TABS} />
      <div className="sub-tab-content" style={{ padding: 0 }}>
        <Routes>
          <Route
            path="normal"
            element={
              <MarksheetTab
                schoolInfo={schoolInfo}
                activeYear={activeYear}
                isAggregate={false}
              />
            }
          />
          <Route
            path="aggregate"
            element={
              <MarksheetTab
                schoolInfo={schoolInfo}
                activeYear={activeYear}
                isAggregate={true}
              />
            }
          />
          <Route
            path="parent-aggregate"
            element={<PlaceholderTab title="Parent Aggregate Marksheet" />}
          />
          <Route
            path="re-exam"
            element={<PlaceholderTab title="Re-Exam Marksheet" />}
          />
          <Route
            path="result-dispatch"
            element={
              <MarksheetTab
                schoolInfo={schoolInfo}
                activeYear={activeYear}
                isAggregate={false}
              />
            }
          />
          <Route index element={<Navigate to="normal" replace />} />
        </Routes>
      </div>
    </div>
  );
};

// ── Main Tab ──────────────────────────────────────────────────────────────────
const MarksheetTab = ({ schoolInfo, activeYear, isAggregate }) => {
  // Raw data
  const [classes, setClasses] = useState([]);
  const [allPairings, setAllPairings] = useState([]); // [{class_id, section_id, sectionName}]
  const [examTypes, setExamTypes] = useState([]);
  const [groupOptions, setGroupOptions] = useState([]);
  const [allStudents, setAllStudents] = useState([]);

  // Selections
  const [selectedClass, setSelectedClass] = useState("");
  const [selectedSection, setSelectedSection] = useState("");
  const [selectedExam, setSelectedExam] = useState("");
  const [selectedGroup, setSelectedGroup] = useState("");
  const [selectedTemplate, setSelectedTemplate] = useState("");
  const [fromPublished, setFromPublished] = useState(false);
  const [studentFilter, setStudentFilter] = useState(false);
  const [selectedStudents, setSelectedStudents] = useState([]);
  const [studentSearch, setStudentSearch] = useState("");

  // Preview & PDF state
  const [generating, setGenerating] = useState(false);
  const [htmlPreview, setHtmlPreview] = useState(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState("");
  const iframeRef = React.useRef(null);
  const [alertModal, setAlertModal] = useState({
    show: false,
    title: "",
    message: "",
    type: "danger",
  });
  const [previewSearchTerm, setPreviewSearchTerm] = useState("");

  // ── Fetch on mount ────────────────────────────────────────────────────────
  useEffect(() => {
    // Classes
    const role = getCurrentRole();
    let classUrl = "/api/classes";
    if (role === "teacher")
      classUrl = "/api/teacher-portal/my-classes";
    else if (role === "coordinator")
      classUrl = "/api/teacher-portal/my-coordinator-classes";

    apiClient
      .get(classUrl)
      .then((data) => {
        // Teacher portal endpoints return class_name instead of name
        const normalized = (data || []).map((c) => ({
          ...c,
          name: c.name || c.class_name,
        }));
        setClasses(normalized);
      })
      .catch(console.error);

    // All class-section pairings at once — builds full dropdown
    apiClient
      .get("/api/students/active-pairings")
      .then((data) => {
        // Deduplicate by class_id + section_id
        const seen = new Set();
        const unique = (data || []).filter((p) => {
          const key = `${p.class_id}_${p.section_id}`;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });
        setAllPairings(unique);
      })
      .catch(console.error);

    // Exam types filtered by active year
    apiClient
      .get(`/api/exam-types?academic_year=${activeYear || ""}`)
      .then((data) => setExamTypes(data || []))
      .catch(console.error);

    // Exam type groups
    apiClient
      .get("/api/exam-type-groups")
      .then((data) =>
        setGroupOptions(
          (data || []).map((g) => ({ value: String(g.id), label: g.name })),
        ),
      )
      .catch(console.error);
  }, [activeYear]);

  // ── Fetch students when class/section changes ──────────────────────────────
  useEffect(() => {
    if (!selectedClass) {
      setAllStudents([]);
      setSelectedStudents([]);
      return;
    }
    apiClient
      .get("/api/students?status=active")
      .then((all) => {
        const filtered = (all || []).filter((s) => {
          const classMatch = String(s.class_id) === String(selectedClass);
          const secMatch =
            !selectedSection ||
            String(s.section_id) === String(selectedSection);
          return classMatch && secMatch;
        });
        setAllStudents(filtered);
        setSelectedStudents([]);
      })
      .catch(console.error);
  }, [selectedClass, selectedSection]);

  // ── Class / Section dropdown ──────────────────────────────────────────────
  // • Class has NO sections  → show plain class row  (e.g. "Nursery")
  // • Class HAS sections     → show only section rows (e.g. "L.K.G-Rara", "L.K.G-Rapti")
  const classSectionOptions = useMemo(() => {
    const opts = [{ value: "", label: "Select Class / Section" }];
    classes.forEach((c) => {
      const cName = c.class_name || c.name || "";
      const cId = String(c.id);
      const secs = allPairings.filter((p) => String(p.class_id) === cId);
      if (secs.length === 0) {
        // No sections assigned — show plain class
        opts.push({ value: `${cId}_`, label: cName });
      } else {
        // Has sections — show each as "ClassName-SectionName"
        secs.forEach((p) => {
          const hasSection =
            p.section_id &&
            p.sectionName &&
            String(p.sectionName).toLowerCase() !== "null";
          const labelText = hasSection ? `${cName}-${p.sectionName}` : cName;
          const valueText = hasSection ? `${cId}_${p.section_id}` : `${cId}_`;
          // Avoid duplicate class-only options if sections are null
          if (!opts.some((o) => o.value === valueText)) {
            opts.push({ value: valueText, label: labelText });
          }
        });
      }
    });
    return opts;
  }, [classes, allPairings]);

  const handleClassSectionChange = (val) => {
    const [cId, sId] = (val || "").split("_");
    setSelectedClass(cId || "");
    setSelectedSection(sId || "");
    setHtmlPreview(null);
    setSelectedStudents([]);
  };

  // ── Student filter options ────────────────────────────────────────────────
  const filteredStudents = useMemo(() => {
    const filtered = allStudents.filter((s) => {
      const name =
        `${s.first_name || ""} ${s.middle_name || ""} ${s.last_name || ""}`.toLowerCase();
      const roll = String(s.roll_no || "").toLowerCase();
      return (
        name.includes(studentSearch.toLowerCase()) ||
        roll.includes(studentSearch.toLowerCase())
      );
    });
    return filtered.sort((a, b) => {
      const rollA = parseInt(a.roll_no, 10);
      const rollB = parseInt(b.roll_no, 10);
      if (!isNaN(rollA) && !isNaN(rollB)) return rollA - rollB;
      return String(a.roll_no || "").localeCompare(String(b.roll_no || ""));
    });
  }, [allStudents, studentSearch]);

  const toggleStudent = (id) => {
    setSelectedStudents((prev) =>
      prev.includes(String(id))
        ? prev.filter((x) => x !== String(id))
        : [...prev, String(id)],
    );
  };

  const toggleAll = () => {
    setSelectedStudents((prev) =>
      prev.length === filteredStudents.length
        ? []
        : filteredStudents.map((s) => String(s.id)),
    );
  };

  // ── Label helpers ─────────────────────────────────────────────────────────
  const getClassName = () => {
    const cls = classes.find((c) => String(c.id) === String(selectedClass));
    const sec = allPairings.find(
      (p) =>
        String(p.class_id) === String(selectedClass) &&
        String(p.section_id) === String(selectedSection),
    );
    const hasSection =
      sec &&
      sec.section_id &&
      sec.sectionName &&
      String(sec.sectionName).toLowerCase() !== "null";
    return [cls?.class_name || cls?.name, hasSection ? sec.sectionName : ""]
      .filter(Boolean)
      .join("-");
  };

  const getExamLabel = () =>
    isAggregate
      ? groupOptions.find((g) => g.value === selectedGroup)?.label || ""
      : examTypes.find((e) => String(e.id) === String(selectedExam))
          ?.display_name ||
        examTypes.find((e) => String(e.id) === String(selectedExam))?.name ||
        "";

  const classSectionValue = selectedClass
    ? `${selectedClass}_${selectedSection || ""}`
    : "";

  // ── Publish Result — fetch + generate PDF ────────────────────────────────
  // ── Publish Result — fetch + generate PDF ────────────────────────────────
  const handlePublish = useCallback(
    async (filter = "") => {
      const searchFilter = typeof filter === "string" ? filter : "";

      if (!selectedClass)
        return setAlertModal({
          show: true,
          title: "Validation",
          message: "Please select a Class.",
          type: "danger",
        });
      if (!isAggregate && !selectedExam)
        return setAlertModal({
          show: true,
          title: "Validation",
          message: "Please select an Exam Type.",
          type: "danger",
        });
      if (isAggregate && !selectedGroup)
        return setAlertModal({
          show: true,
          title: "Validation",
          message: "Please select an Exam Type Group.",
          type: "danger",
        });
      if (!selectedTemplate)
        return setAlertModal({
          show: true,
          title: "Validation",
          message: "Please select a Report template.",
          type: "danger",
        });

      const template = marksheetTemplates.find(
        (t) => t.templateMeta.id === selectedTemplate,
      );
      if (!template)
        return setAlertModal({
          show: true,
          title: "Error",
          message: "Template not found.",
          type: "danger",
        });

      setGenerating(true);
      setHtmlPreview(null);

      try {
        // Check if mark setup exists for standard exams
        if (!isAggregate) {
          try {
            const msData = await apiClient.get(
              `/api/mark-setups?class_id=${selectedClass}&exam_type_id=${selectedExam}&section_id=${selectedSection || ""}`
            );
            if (!msData) {
              setGenerating(false);
              return setAlertModal({
                show: true,
                title: "Mark Setup Required",
                message:
                  "No mark setup found for the selected class and exam. Please configure mark setup first.",
                type: "danger",
              });
            }
          } catch (err) {
            console.error("Mark setup check failed:", err);
          }
        }

        // 1. Fetch tabulation data and general config
        const url = isAggregate
          ? `/api/tabulation/aggregate?class_id=${selectedClass}&section_id=${selectedSection || ""}&group_id=${selectedGroup}`
          : `/api/tabulation?class_id=${selectedClass}&section_id=${selectedSection || ""}&exam_id=${selectedExam}`;
        const [data, genConfigRes] = await Promise.all([
          apiClient.get(url),
          apiClient.get("/api/exam-setup/general-config").catch((e) => {
            console.error("Failed to parse general config:", e);
            return {};
          }),
        ]);
        const genConfig = genConfigRes || {};

        if (!data || !data.students?.length) {
          setGenerating(false);
          return setAlertModal({
            show: true,
            title: "No Data",
            message: data?.message || data?.error || "No student data found.",
            type: "danger",
          });
        }

        // 2. Apply student filter if on
        let students = data.students;
        if (studentFilter && selectedStudents.length > 0) {
          students = students.filter((s) =>
            selectedStudents.includes(String(s.student_id)),
          );
        }

        // Apply preview search filter if present
        if (searchFilter) {
          students = students.filter((s) => {
            const name =
              `${s.first_name || ""} ${s.last_name || ""}`.toLowerCase();
            const roll = String(s.roll_no || "").toLowerCase();
            return (
              name.includes(searchFilter.toLowerCase()) ||
              roll.includes(searchFilter.toLowerCase())
            );
          });
        }

        if (!students.length) {
          setGenerating(false);
          return setAlertModal({
            show: true,
            title: "No Data",
            message: "No students match your filter.",
            type: "danger",
          });
        }

        // Sort students by roll number (roll-wise order)
        students = [...students].sort((a, b) => {
          const rollA = parseInt(a.roll_no, 10);
          const rollB = parseInt(b.roll_no, 10);
          if (!isNaN(rollA) && !isNaN(rollB)) return rollA - rollB;
          return String(a.roll_no || "").localeCompare(String(b.roll_no || ""));
        });

        // 3. Map to template shape
        const issueDate = new NepaliDate(new Date()).format("YYYY-MM-DD");
        const examName = getExamLabel();
        const rawClassObj = classes.find(
          (c) => String(c.id) === String(selectedClass),
        );
        const pureClassName =
          rawClassObj?.class_name || rawClassObj?.name || "";

        const studentData = students.map((st) => {
          // Robust DOB formatting: handle Date objects or strings, split by T or space, replace slashes
          const dobVal = st.dob_bs
            ? (st.dob_bs instanceof Date
                ? st.dob_bs.toISOString()
                : String(st.dob_bs)
              )
                .split(/[ T]/)[0]
                .replace(/\//g, "-")
            : "";

          return {
            id: st.id,
            dbId: st.id,
            studentId: String(
              st.id || st.registration_no || st.student_id || "",
            ).trim(),
            registrationNo: st.registration_no || "",
            name: `${st.first_name || ""} ${st.last_name || ""}`.trim(),
            classId: selectedClass,
            className: pureClassName,
            sectionName: st.section_name || "",
            rollNo: st.roll_no || "",
            fathersName: st.father_name || "",
            dob: dobVal,
            subjects: (st.subjects || []).map((sub) => ({
              subject_name: sub.subject_name,
              full_th: sub.full_th,
              full_pr: sub.full_pr,
              pass_th: sub.pass_th,
              pass_pr: sub.pass_pr,
              obtain_th: sub.obtain_th,
              obtain_pr: sub.obtain_pr,
              obtained: sub.obtained,
              highest_in_class: sub.highest_in_class ?? null,
              result: sub.result,
            })),
            totalFull: st.total_full,
            totalPass: null,
            totalObtained: st.total_obtained,
            percentage: st.percentage,
            // Overall result already computed correctly by the backend:
            // '-' when no marks are entered at all, 'Fail' / 'Pass' otherwise.
            // Don't let the template re-derive this from `subjects` — an empty/no-marks
            // subjects array was defaulting to "Pass" there.
            overallResult: st.result,
            division: st.division ?? null,
            gpa: st.gpa ?? null,
            rankInSection: st.rank_in_section ?? null,
            outOfSection: st.total_in_section ?? null,
            rankInClass: st.rank_in_class ?? null,
            outOfClass: st.total_in_class ?? null,
            highestInClass: st.highest_in_class ?? null,
            highestInSection: st.highest_in_section ?? null,
            highestGpaInClass: st.highest_gpa_in_class ?? null,
            highestGpaInSection: st.highest_gpa_in_section ?? null,
            schoolDays: st.working_days ?? null,
            presentDays: st.present_days ?? null,
            absentDays: st.absent_days ?? null,
            remarks: st.remarks || st.comment || st.teacher_remarks || "",
            comment: st.comment || st.remarks || st.teacher_remarks || "",
          };
        });

        // 4. Resolve logo as base64 so it renders inside the sandboxed iframe
        const rawLogoUrl = resolveAssetUrl(
          schoolInfo?.document_logo || schoolInfo?.logo || ""
        );
        const logoBase64 = await fetchImageAsBase64(rawLogoUrl);
        const schoolInfoWithLogo = {
          ...schoolInfo,
          document_logo: logoBase64 || rawLogoUrl,
          logo: logoBase64 || rawLogoUrl,
        };

        // 5. Build full HTML from template
        const htmlContent = template.buildHTML({
          students: studentData,
          schoolInfo: schoolInfoWithLogo,
          examName,
          issueDate,
          genConfig,
          examId: selectedExam,
        });

        // Instant HTML Preview
        setHtmlPreview(htmlContent);
      } catch (err) {
        console.error("Marksheet generation error:", err);
        setAlertModal({
          show: true,
          title: "Error",
          message: "Failed to generate preview. Check console for details.",
          type: "danger",
        });
      }
      setGenerating(false);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    },
    [
      selectedClass,
      selectedSection,
      selectedExam,
      selectedGroup,
      selectedTemplate,
      isAggregate,
      studentFilter,
      selectedStudents,
      schoolInfo,
    ],
  );

  const closePdf = () => {
    setHtmlPreview(null);
    setPreviewSearchTerm("");
  };

  const handlePrintNow = () => {
    if (iframeRef.current?.contentWindow) {
      iframeRef.current.contentWindow.focus();
      iframeRef.current.contentWindow.print();
    }
  };

  const handleDownloadPdf = async () => {
    if (!htmlPreview) return;
    setDownloadingPdf(true);
    setDownloadProgress("Preparing pages for PDF...");

    const template = marksheetTemplates.find(
      (t) => t.templateMeta.id === selectedTemplate,
    );
    const templateOrientation =
      template?.templateMeta?.orientation || "portrait";

    const wrapper = document.createElement("div");
    wrapper.style.cssText = "position:absolute;left:-9999px;top:0;width:210mm;";
    const container = document.createElement("div");
    container.innerHTML = htmlPreview;
    wrapper.appendChild(container);
    document.body.appendChild(wrapper);

    try {
      const pageEls = container.querySelectorAll(".a4-page");
      if (!pageEls.length) throw new Error("No marksheet pages found.");

      const pdf = new jsPDF({
        unit: "mm",
        format: "a4",
        orientation: templateOrientation,
      });
      const pageWidthMm = pdf.internal.pageSize.getWidth();
      const pageHeightMm = pdf.internal.pageSize.getHeight();

      for (let i = 0; i < pageEls.length; i++) {
        setDownloadProgress(`Rendering page ${i + 1} of ${pageEls.length}...`);
        const canvas = await html2canvas(pageEls[i], {
          scale: 1.5,
          useCORS: true,
          logging: false,
          scrollX: 0,
          scrollY: 0,
        });
        const imgData = canvas.toDataURL("image/jpeg", 0.95);
        if (i > 0) pdf.addPage();
        pdf.addImage(imgData, "JPEG", 0, 0, pageWidthMm, pageHeightMm);
      }

      const fileName = `Marksheet_${getClassName().replace(/\s+/g, "_") || "Report"}.pdf`;
      pdf.save(fileName);
    } catch (err) {
      console.error("PDF download error:", err);
      setAlertModal({
        show: true,
        title: "Download Failed",
        message: "Failed to download PDF. You can still use 'Print Now' -> 'Save as PDF'.",
        type: "danger",
      });
    } finally {
      document.body.removeChild(wrapper);
      setDownloadingPdf(false);
      setDownloadProgress("");
    }
  };

  return (
    <div>
      {/* ── Filter bar ────────────────────────────────────────────────────── */}
      <div style={styles.filterBar}>
        {/* Fix 1: Class/Section — lists sections under each class */}
        <div style={{ ...styles.field, minWidth: "240px", maxWidth: "300px" }}>
          <label style={styles.label}>Class / Section</label>
          <SearchableSelect
            options={classSectionOptions}
            value={classSectionValue}
            onChange={handleClassSectionChange}
            placeholder="Select Class / Section"
          />
        </div>

        {/* Exam Type */}
        {!isAggregate && (
          <div
            style={{ ...styles.field, minWidth: "240px", maxWidth: "300px" }}
          >
            <label style={styles.label}>Exam Type</label>
            <SearchableSelect
              options={[
                { value: "", label: "Select Exam" },
                ...examTypes.map((e) => ({
                  value: String(e.id),
                  label: e.display_name || e.name,
                })),
              ]}
              value={String(selectedExam)}
              onChange={setSelectedExam}
              hideSearch={true}
            />
          </div>
        )}

        {/* Aggregate */}
        {isAggregate && (
          <>
            <div
              style={{ ...styles.field, minWidth: "240px", maxWidth: "300px" }}
            >
              <label style={styles.label}>Current Exam</label>
              <SearchableSelect
                options={[
                  { value: "", label: "Select Exam" },
                  ...examTypes.map((e) => ({
                    value: String(e.id),
                    label: e.display_name || e.name,
                  })),
                ]}
                value={String(selectedExam)}
                onChange={setSelectedExam}
                hideSearch={true}
              />
            </div>
            <div
              style={{ ...styles.field, minWidth: "220px", maxWidth: "280px" }}
            >
              <label style={styles.label}>Exam Type Group</label>
              <SearchableSelect
                options={[
                  { value: "", label: "Select Group" },
                  ...groupOptions,
                ]}
                value={selectedGroup}
                onChange={setSelectedGroup}
                hideSearch={true}
              />
            </div>
          </>
        )}

        {/* Report template */}
        <div style={styles.field}>
          <label style={styles.label}>Report</label>
          <SearchableSelect
            options={REPORT_OPTIONS}
            value={selectedTemplate}
            onChange={setSelectedTemplate}
            hideSearch={true}
          />
        </div>

        {/* Fix 2: Only Student Filter + From Published, horizontal */}
        <div
          style={{
            display: "flex",
            gap: "16px",
            alignItems: "flex-end",
            paddingBottom: "4px",
          }}
        >
          <label style={styles.checkLabel}>
            <input
              type="checkbox"
              checked={studentFilter}
              onChange={(e) => {
                setStudentFilter(e.target.checked);
                setSelectedStudents([]);
              }}
              style={{ accentColor: "var(--primary)" }}
            />
            Student Filter
          </label>
          <label style={styles.checkLabel}>
            <input
              type="checkbox"
              checked={fromPublished}
              onChange={(e) => setFromPublished(e.target.checked)}
              style={{ accentColor: "var(--primary)" }}
            />
            From Published
          </label>
        </div>

        {/* Publish button */}
        <div style={{ display: "flex", alignItems: "flex-end" }}>
          <button
            onClick={handlePublish}
            disabled={generating}
            style={{
              ...btnStyle,
              background: "var(--primary)",
              opacity: generating ? 0.6 : 1,
            }}
          >
            {generating ? (
              <Spinner size="xs" text="Generating..." inline color="currentColor" />
            ) : (
              "Publish Result"
            )}
          </button>
        </div>
      </div>

      {/* ── Student Filter Panel ────────────────────────────────────────────── */}
      {studentFilter && selectedClass && (
        <div
          style={{
            padding: "14px 20px",
            borderBottom: "1px solid #e2e8f0",
            background: "#f8fafc",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: "10px",
            }}
          >
            <h4
              style={{
                margin: 0,
                fontSize: "13.5px",
                color: "#334155",
                fontWeight: "600",
              }}
            >
              Select Students (
              {selectedStudents.length > 0
                ? `${selectedStudents.length} Selected`
                : "All will be included"}
              )
            </h4>
            <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
              <input
                type="text"
                placeholder="Search by name or roll no..."
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                style={{
                  width: "240px",
                  padding: "6px 10px",
                  border: "1px solid #cbd5e1",
                  borderRadius: "4px",
                  fontSize: "13px",
                  outline: "none",
                }}
              />
              {selectedStudents.length > 0 && (
                <button
                  onClick={() => setSelectedStudents([])}
                  style={{
                    fontSize: "12px",
                    color: "#ef4444",
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                    fontWeight: 600,
                  }}
                >
                  Clear Selection
                </button>
              )}
            </div>
          </div>

          <div
            className="data-table-wrap"
            style={{
              padding: 0,
              maxHeight: "250px",
              overflowY: "auto",
              border: "1px solid #e2e8f0",
              borderRadius: "6px",
              background: "#fff",
            }}
          >
            <table
              className="data-table"
              style={{ width: "100%", borderCollapse: "collapse" }}
            >
              <thead
                style={{
                  position: "sticky",
                  top: 0,
                  zIndex: 2,
                  background: "#f1f5f9",
                }}
              >
                <tr style={{ background: "#f1f5f9" }}>
                  <th
                    style={{
                      width: "40px",
                      textAlign: "center",
                      padding: "8px 10px",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={
                        selectedStudents.length === filteredStudents.length &&
                        filteredStudents.length > 0
                      }
                      onChange={toggleAll}
                      style={{ accentColor: "#0583ad" }}
                    />
                  </th>
                  <th
                    style={{
                      width: "60px",
                      textAlign: "center",
                      padding: "8px 10px",
                    }}
                  >
                    S.NO.
                  </th>
                  <th style={{ textAlign: "left", padding: "8px 10px" }}>
                    STUDENT NAME
                  </th>
                  <th
                    style={{
                      width: "120px",
                      textAlign: "center",
                      padding: "8px 10px",
                    }}
                  >
                    ROLL NO.
                  </th>
                  <th
                    style={{
                      width: "200px",
                      textAlign: "left",
                      padding: "8px 10px",
                    }}
                  >
                    CLASS/SEC.
                  </th>
                  <th style={{ textAlign: "left", padding: "8px 10px" }}>
                    FATHER'S NAME
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredStudents.length > 0 ? (
                  filteredStudents.map((s, idx) => (
                    <tr
                      key={s.id}
                      style={{
                        background: idx % 2 === 0 ? "#fff" : "#fafafa",
                        borderBottom: "1px solid #e2e8f0",
                      }}
                    >
                      <td style={{ textAlign: "center", padding: "8px 10px" }}>
                        <input
                          type="checkbox"
                          checked={selectedStudents.includes(String(s.id))}
                          onChange={() => toggleStudent(s.id)}
                          style={{ accentColor: "#0583ad" }}
                        />
                      </td>
                      <td style={{ textAlign: "center", padding: "8px 10px" }}>
                        {idx + 1}
                      </td>
                      <td
                        style={{
                          textAlign: "left",
                          padding: "8px 10px",
                          fontWeight: "500",
                        }}
                      >
                        {[s.first_name, s.middle_name, s.last_name]
                          .filter(Boolean)
                          .join(" ")}
                      </td>
                      <td style={{ textAlign: "center", padding: "8px 10px" }}>
                        {s.roll_no || ""}
                      </td>
                      <td style={{ textAlign: "left", padding: "8px 10px" }}>
                        {classes.find(
                          (c) => String(c.id) === String(s.class_id),
                        )?.class_name ||
                          classes.find(
                            (c) => String(c.id) === String(s.class_id),
                          )?.name ||
                          ""}
                        {s.section_id &&
                          (() => {
                            const pairing = allPairings.find(
                              (p) =>
                                String(p.class_id) === String(s.class_id) &&
                                String(p.section_id) === String(s.section_id),
                            );
                            const hasSec =
                              pairing &&
                              pairing.sectionName &&
                              String(pairing.sectionName).toLowerCase() !==
                                "null";
                            return hasSec ? `-${pairing.sectionName}` : "";
                          })()}
                      </td>
                      <td style={{ textAlign: "left", padding: "8px 10px" }}>
                        {s.father_name || ""}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td
                      colSpan={6}
                      style={{
                        textAlign: "center",
                        padding: "20px",
                        color: "#94a3b8",
                      }}
                    >
                      {selectedClass
                        ? "No students found for this class"
                        : "Select a class to view students"}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Fix 3: PDF preview appears directly below filter bar */}
      <div style={{ padding: "20px" }}>
        {generating && (
          <div
            style={{
              position: "fixed",
              top: 0,
              left: 0,
              width: "100vw",
              height: "100vh",
              background: "rgba(15, 23, 42, 0.45)",
              backdropFilter: "blur(8px)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 9999,
            }}
          >
            <div
              style={{
                background: "rgba(255, 255, 255, 0.95)",
                border: "1px solid rgba(226, 232, 240, 0.8)",
                padding: "32px 48px",
                borderRadius: "16px",
                boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.15)",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: "20px",
                maxWidth: "380px",
                textAlign: "center",
              }}
            >
              <div
                style={{
                  position: "relative",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <div
                  style={{
                    position: "absolute",
                    width: "56px",
                    height: "56px",
                    borderRadius: "50%",
                    background: "var(--primary)",
                    opacity: 0.1,
                    filter: "blur(8px)",
                  }}
                />
                {/* Custom SVG Circulating / Orbiting Loader */}
                <svg
                  width="44"
                  height="44"
                  viewBox="0 0 48 48"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <circle
                    cx="24"
                    cy="24"
                    r="18"
                    stroke="#e2e8f0"
                    strokeWidth="3.5"
                  />
                  <circle
                    cx="24"
                    cy="24"
                    r="18"
                    stroke="var(--primary)"
                    strokeWidth="3.5"
                    strokeDasharray="24 90"
                    strokeLinecap="round"
                  >
                    <animateTransform
                      attributeName="transform"
                      type="rotate"
                      from="0 24 24"
                      to="360 24 24"
                      dur="1s"
                      repeatCount="indefinite"
                    />
                  </circle>
                </svg>
              </div>
              <div
                style={{ display: "flex", flexDirection: "column", gap: "6px" }}
              >
                <div
                  style={{
                    fontWeight: "600",
                    color: "#0f172a",
                    fontSize: "15px",
                    letterSpacing: "-0.01em",
                  }}
                >
                  Loading Marksheet Preview
                </div>
                <div
                  style={{
                    color: "#64748b",
                    fontSize: "12.5px",
                    lineHeight: "1.5",
                  }}
                >
                  Fetching student records & preparing preview.
                </div>
              </div>
            </div>
          </div>
        )}

        {downloadingPdf && (
          <div
            style={{
              position: "fixed",
              top: 0,
              left: 0,
              width: "100vw",
              height: "100vh",
              background: "rgba(15, 23, 42, 0.45)",
              backdropFilter: "blur(8px)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 9999,
            }}
          >
            <div
              style={{
                background: "rgba(255, 255, 255, 0.95)",
                border: "1px solid rgba(226, 232, 240, 0.8)",
                padding: "32px 48px",
                borderRadius: "16px",
                boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.15)",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: "16px",
                maxWidth: "380px",
                textAlign: "center",
              }}
            >
              <Spinner size="xl" />
              <div style={{ fontWeight: "700", color: "#0f172a", fontSize: "16px" }}>
                Generating PDF Document
              </div>
              <div style={{ color: "#64748b", fontSize: "13px" }}>
                {downloadProgress || "Please wait while pages are being processed..."}
              </div>
            </div>
          </div>
        )}

        {!generating && !htmlPreview && (
          <div style={styles.empty}>
            Select Class, Exam Type and Report, then click{" "}
            <strong>Publish Result</strong>.
          </div>
        )}

        {/* Instant HTML Marksheet Preview */}
        {htmlPreview && (
          <div
            style={{
              border: "1px solid #e2e8f0",
              borderRadius: "8px",
              overflow: "hidden",
              boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
              animation: "fadeIn 0.3s ease-out",
            }}
          >
            {/* Main Preview Header (Dark Blue) */}
            <div
              style={{
                background: "#0f172a",
                color: "#fff",
                padding: "12px 20px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                borderBottom: "1px solid rgba(255,255,255,0.05)",
              }}
            >
              {/* Left side: Title */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "12px",
                  flex: 1,
                }}
              >
                <div
                  onClick={closePdf}
                  style={{
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: "28px",
                    height: "28px",
                    borderRadius: "50%",
                    background: "rgba(255,255,255,0.1)",
                  }}
                >
                  <X size={16} />
                </div>
                <span style={{ fontWeight: "600", fontSize: "15px" }}>
                  Marksheet — {getClassName()} — {getExamLabel()}
                </span>
              </div>

              {/* Center: Smart Search */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flex: 1,
                }}
              >
                <div style={{ position: "relative", width: "320px" }}>
                  <input
                    type="text"
                    placeholder="Type Name or Roll No & Press Enter..."
                    value={previewSearchTerm}
                    onChange={(e) => setPreviewSearchTerm(e.target.value)}
                    onKeyPress={(e) => {
                      if (e.key === "Enter") handlePublish(previewSearchTerm);
                    }}
                    style={{
                      width: "100%",
                      padding: "8px 35px 8px 12px",
                      borderRadius: "6px",
                      border: "1px solid rgba(255,255,255,0.2)",
                      background: "rgba(255,255,255,0.05)",
                      color: "#fff",
                      fontSize: "13px",
                      outline: "none",
                      transition: "all 0.2s",
                      boxShadow: "inset 0 2px 4px rgba(0,0,0,0.1)",
                    }}
                  />
                  <div
                    onClick={() => handlePublish(previewSearchTerm)}
                    style={{
                      position: "absolute",
                      right: "8px",
                      top: "7px",
                      padding: "4px",
                      borderRadius: "4px",
                      cursor: "pointer",
                      background: "rgba(255,255,255,0.1)",
                    }}
                  >
                    <Search size={14} style={{ color: "#fff" }} />
                  </div>
                </div>
              </div>

              {/* Right side: Actions */}
              <div
                style={{
                  display: "flex",
                  gap: "10px",
                  flex: 1,
                  justifyContent: "flex-end",
                }}
              >
                <button
                  onClick={handleDownloadPdf}
                  disabled={downloadingPdf}
                  style={{
                    ...previewBtnStyle,
                    background: "rgba(255,255,255,0.1)",
                    border: "1px solid rgba(255,255,255,0.2)",
                  }}
                >
                  <Download size={14} /> Download PDF
                </button>
                <button
                  onClick={handlePrintNow}
                  style={{ ...previewBtnStyle, background: "#0ea5e9" }}
                >
                  <Printer size={14} /> Print Now
                </button>
              </div>
            </div>

            {/* Iframe Viewport */}
            <div style={{ height: "750px", background: "#334155" }}>
              <iframe
                ref={iframeRef}
                srcDoc={htmlPreview}
                style={{ width: "100%", height: "100%", border: "none", background: "#f8fafc" }}
                title="Marksheet Preview"
              />
            </div>
          </div>
        )}
      </div>

      <AlertModal
        isOpen={alertModal.show}
        title={alertModal.title}
        message={alertModal.message}
        type={alertModal.type}
        onClose={() => setAlertModal({ ...alertModal, show: false })}
      />
    </div>
  );
};

// ── Placeholder ───────────────────────────────────────────────────────────────
const PlaceholderTab = ({ title }) => (
  <div style={{ ...styles.empty, padding: "60px 20px" }}>
    <div style={{ fontSize: "36px", marginBottom: "10px" }}>🔧</div>
    <div style={{ fontWeight: 600, color: "#475569" }}>{title}</div>
    <div style={{ fontSize: "13px", color: "#94a3b8", marginTop: "4px" }}>
      Under development.
    </div>
  </div>
);

// ── Styles ────────────────────────────────────────────────────────────────────
const styles = {
  filterBar: {
    padding: "12px 20px",
    borderBottom: "1px solid #e2e8f0",
    background: "#fff",
    display: "flex",
    gap: "12px",
    alignItems: "flex-end",
    flexWrap: "wrap",
  },
  field: {
    display: "flex",
    flexDirection: "column",
    gap: "4px",
    minWidth: "160px",
    maxWidth: "220px",
  },
  label: { fontSize: "12px", color: "#374151", fontWeight: 600 },
  checkLabel: {
    display: "flex",
    alignItems: "center",
    gap: "6px",
    fontSize: "13px",
    color: "#374151",
    fontWeight: 500,
    cursor: "pointer",
    whiteSpace: "nowrap",
  },
  empty: {
    textAlign: "center",
    color: "#94a3b8",
    padding: "60px 0",
    fontSize: "13px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
  },
};
const btnStyle = {
  height: "34px",
  padding: "0 18px",
  color: "#fff",
  border: "none",
  borderRadius: "4px",
  fontWeight: 600,
  fontSize: "13px",
  cursor: "pointer",
  display: "flex",
  alignItems: "center",
  gap: "6px",
  whiteSpace: "nowrap",
};
const previewBtn = {
  display: "flex",
  alignItems: "center",
  gap: "6px",
  padding: "5px 12px",
  borderRadius: "4px",
  border: "none",
  color: "#fff",
  fontSize: "12px",
  fontWeight: 600,
  cursor: "pointer",
  background: "rgba(255,255,255,0.15)",
};

const previewBtnStyle = {
  display: "flex",
  alignItems: "center",
  gap: "8px",
  padding: "6px 14px",
  borderRadius: "4px",
  border: "none",
  color: "#fff",
  fontSize: "12.5px",
  fontWeight: "600",
  cursor: "pointer",
  transition: "all 0.2s",
};

export default MarksheetPage;
