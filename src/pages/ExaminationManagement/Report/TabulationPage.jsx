import React, { useState, useEffect, useMemo, useCallback } from "react";
import { Route, Routes, Navigate, useLocation } from "react-router-dom";
import { RotateCcw, Printer } from "lucide-react";
import html2pdf from "html2pdf.js";
import TabNavigation from "@/components/TabNavigation";
import SearchableSelect from "@/components/SearchableSelect";
import apiClient from "@/utils/apiClient";
import { useSchedule } from "@/context/ScheduleContext";
import ChartTabulationGrid from "../TabulationChart/TabulationGrid";
import {
  getSubjectFullMarks,
  getSubjectPassMarks,
} from "@/utils/tabulationUtils";
import { Spinner } from "@/components/ui/Spinner";

const TABS = [
  { label: "NORMAL TABULATION", path: "/exam/report/tabulation/normal" },
  { label: "AGGREGATE TABULATION", path: "/exam/report/tabulation/aggregate" },
  {
    label: "PARENT AGGREGATE TABULATION",
    path: "/exam/report/tabulation/parent-aggregate",
  },
  { label: "RE-EXAM TABULATION", path: "/exam/report/tabulation/re-exam" },
];

const REPORT_OPTIONS = [
  { value: "standard", label: "Standard" },
  { value: "modern_grading", label: "Modern Grading" },
  { value: "terminal_report", label: "Terminal Progress" },
];

// ─── Shared filter + data state hook ─────────────────────────────────────────
const useTabulationData = () => {
  const { classes = [], sections = [], assignedSections = [] } = useSchedule();
  const [examOptions, setExamOptions] = useState([]);
  const [groupOptions, setGroupOptions] = useState([]);
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [examId, setExamId] = useState("");
  const [groupId, setGroupId] = useState("");
  const [reportKey, setReportKey] = useState("standard");
  const [filterSection, setFilterSection] = useState(true);
  const [fromPublished, setFromPublished] = useState(false);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [config, setConfig] = useState({});

  useEffect(() => {
    Promise.all([
      apiClient.get('/api/exam-types'),
      apiClient.get('/api/exam-type-groups'),
      apiClient.get('/api/exam-setup/general-config'),
    ])
      .then(([exams, groups, cfg]) => {
        setExamOptions(
          (exams || []).map((e) => ({
            value: String(e.id),
            label: e.display_name || e.name || e.exam_name,
          })),
        );
        setGroupOptions(
          (groups || []).map((g) => ({ value: String(g.id), label: g.name })),
        );
        setConfig(Array.isArray(cfg) ? cfg[0] : (cfg || {}));
      })
      .catch(console.error);
  }, []);

  const classOptions = useMemo(
    () => [
      { value: "", label: "Select Class" },
      ...classes.map((c) => ({
        value: String(c.id),
        label: c.name || c.class_name,
      })),
    ],
    [classes],
  );

  const sectionOptions = useMemo(() => {
    if (!classId || !filterSection) return [];
    const opts = [{ value: "", label: "All Sections" }];
    (assignedSections || [])
      .filter((as) => String(as.class_id) === classId)
      .forEach((as) => {
        const sec = sections.find(
          (s) => String(s.id) === String(as.section_id),
        );
        if (sec)
          opts.push({
            value: String(sec.id),
            label: sec.name || sec.section_name,
          });
      });
    return opts;
  }, [classId, filterSection, assignedSections, sections]);

  const doFetch = useCallback(
    async (isAggregate) => {
      setLoading(true);
      setError("");
      setReport(null);
      try {
        const url = isAggregate
          ? `/api/tabulation/aggregate?class_id=${classId}&section_id=${sectionId || ""}&group_id=${groupId}`
          : `/api/tabulation?class_id=${classId}&section_id=${sectionId || ""}&exam_id=${examId}`;
        const data = await apiClient.get(url);
        if (data.message) setError(data.message);
        setReport(data);
      } catch (err) {
        setError(err.message || "Could not connect to the server.");
      } finally {
        setLoading(false);
      }
    },
    [classId, sectionId, examId, groupId],
  );

  const reset = () => {
    setReport(null);
    setError("");
  };

  const className =
    classes.find((c) => String(c.id) === classId)?.name ||
    classes.find((c) => String(c.id) === classId)?.class_name ||
    "";

  return {
    classOptions,
    sectionOptions,
    examOptions,
    groupOptions,
    classId,
    setClassId,
    sectionId,
    setSectionId,
    examId,
    setExamId,
    groupId,
    setGroupId,
    reportKey,
    setReportKey,
    filterSection,
    setFilterSection,
    fromPublished,
    setFromPublished,
    report,
    loading,
    error,
    doFetch,
    reset,
    className,
    config,
  };
};

// ─── TabulationPage wrapper ───────────────────────────────────────────────────
const TabulationPage = () => {
  const data = useTabulationData();
  const { schoolInfo = {} } = useSchedule();

  return (
    <div
      className="module-container animate-fadeIn"
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        overflow: "hidden",
      }}
    >
      <div className="no-print">
        <TabNavigation tabs={TABS} />
      </div>
      <div
        style={{
          flex: 1,
          minHeight: 0,
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
        }}
      >
        <Routes>
          <Route
            path="normal"
            element={<NormalTab {...data} schoolInfo={schoolInfo} />}
          />
          <Route
            path="aggregate"
            element={<AggregateTab {...data} schoolInfo={schoolInfo} />}
          />
          <Route
            path="parent-aggregate"
            element={<PlaceholderTab title="Parent Aggregate Tabulation" />}
          />
          <Route
            path="re-exam"
            element={<PlaceholderTab title="Re-Exam Tabulation" />}
          />
          <Route index element={<Navigate to="normal" replace />} />
        </Routes>
      </div>
    </div>
  );
};

// ─── Normal tab ───────────────────────────────────────────────────────────────
const NormalTab = (props) => {
  const {
    classOptions,
    sectionOptions,
    examOptions,
    reportKey,
    setReportKey,
    classId,
    setClassId,
    sectionId,
    setSectionId,
    examId,
    setExamId,
    filterSection,
    setFilterSection,
    fromPublished,
    setFromPublished,
    report,
    loading,
    error,
    doFetch,
    reset,
    config,
  } = props;
  const canLoad = !!classId && !!examId;
  const selectedClass =
    classOptions.find((c) => String(c.value) === String(classId))?.label || "";
  const selectedSection =
    sectionOptions.find((s) => String(s.value) === String(sectionId))?.label ||
    "";
  const fullClassName = selectedSection
    ? `${selectedClass}-${selectedSection}`
    : selectedClass;
  const selectedExam =
    examOptions.find((e) => String(e.value) === String(examId))?.label || "";

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        overflow: "hidden",
      }}
    >
      <div className="no-print">
        <FilterBar
          classOptions={classOptions}
          classId={classId}
          onClassChange={(v) => {
            setClassId(v);
            setSectionId("");
            reset();
          }}
          sectionOptions={sectionOptions}
          sectionId={sectionId}
          onSectionChange={setSectionId}
          examOptions={examOptions}
          examId={examId}
          onExamChange={(v) => {
            setExamId(v);
            reset();
          }}
          filterSection={filterSection}
          setFilterSection={(v) => {
            setFilterSection(v);
            setSectionId("");
          }}
          fromPublished={fromPublished}
          setFromPublished={setFromPublished}
          reportKey={reportKey}
          setReportKey={setReportKey}
          canLoad={canLoad}
          loading={loading}
          onLoad={() => doFetch(false)}
        />
      </div>
      <Body loading={loading} error={error} report={report}>
        {report?.students?.length > 0 && (
          <TabulationGrid
            report={report}
            config={config}
            className={fullClassName}
            examName={selectedExam}
            reportKey={reportKey}
          />
        )}
      </Body>
    </div>
  );
};

// ─── Aggregate tab ────────────────────────────────────────────────────────────
const AggregateTab = (props) => {
  const {
    classOptions,
    sectionOptions,
    examOptions,
    groupOptions,
    reportKey,
    setReportKey,
    classId,
    setClassId,
    sectionId,
    setSectionId,
    examId,
    setExamId,
    groupId,
    setGroupId,
    filterSection,
    setFilterSection,
    fromPublished,
    setFromPublished,
    report,
    loading,
    error,
    doFetch,
    reset,
  } = props;
  const canLoad = !!classId && !!groupId;
  const selectedClass =
    classOptions.find((c) => String(c.value) === String(classId))?.label || "";
  const selectedSection =
    sectionOptions.find((s) => String(s.value) === String(sectionId))?.label ||
    "";
  const fullClassName = selectedSection
    ? `${selectedClass}-${selectedSection}`
    : selectedClass;
  const selectedGroup =
    groupOptions.find((g) => String(g.value) === String(groupId))?.label ||
    "Aggregate";

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        overflow: "hidden",
      }}
    >
      <div className="no-print">
        <FilterBar
          classOptions={classOptions}
          classId={classId}
          onClassChange={(v) => {
            setClassId(v);
            setSectionId("");
            reset();
          }}
          sectionOptions={sectionOptions}
          sectionId={sectionId}
          onSectionChange={setSectionId}
          examOptions={examOptions}
          examId={examId}
          onExamChange={(v) => {
            setExamId(v);
            reset();
          }}
          groupOptions={groupOptions}
          groupId={groupId}
          onGroupChange={(v) => {
            setGroupId(v);
            reset();
          }}
          filterSection={filterSection}
          setFilterSection={(v) => {
            setFilterSection(v);
            setSectionId("");
          }}
          fromPublished={fromPublished}
          setFromPublished={setFromPublished}
          reportKey={reportKey}
          setReportKey={setReportKey}
          canLoad={canLoad}
          loading={loading}
          onLoad={() => doFetch(true)}
        />
      </div>
      <Body loading={loading} error={error} report={report}>
        {report?.students?.length > 0 && (
          <TabulationGrid
            report={report}
            className={fullClassName}
            examName={selectedGroup}
            reportKey={reportKey}
          />
        )}
      </Body>
    </div>
  );
};

// ─── Shared FilterBar ─────────────────────────────────────────────────────────
const FilterBar = ({
  classOptions,
  classId,
  onClassChange,
  sectionOptions,
  sectionId,
  onSectionChange,
  examOptions,
  examId,
  onExamChange,
  groupOptions,
  groupId,
  onGroupChange,
  filterSection,
  setFilterSection,
  fromPublished,
  setFromPublished,
  reportKey,
  setReportKey,
  canLoad,
  loading,
  onLoad,
  extraButtons,
}) => (
  <div style={styles.filterBar}>
    <Field label="Class">
      <SearchableSelect
        options={classOptions}
        value={classId}
        onChange={onClassChange}
        placeholder="Select Class"
      />
    </Field>

    {filterSection && classId && sectionOptions.length > 1 && (
      <Field label="Section">
        <SearchableSelect
          options={sectionOptions}
          value={sectionId}
          onChange={onSectionChange}
          hideSearch
        />
      </Field>
    )}

    {!groupOptions && (
      <Field label="Exam">
        <SearchableSelect
          options={[
            { value: "", label: "Select Exam" },
            ...(examOptions || []),
          ]}
          value={examId}
          onChange={onExamChange}
          hideSearch
        />
      </Field>
    )}

    {groupOptions && (
      <>
        <Field label="Current Exam">
          <SearchableSelect
            options={[
              { value: "", label: "Select Exam" },
              ...(examOptions || []),
            ]}
            value={examId}
            onChange={onExamChange}
            hideSearch
          />
        </Field>
        <Field label="Exam Type Group">
          <SearchableSelect
            options={[
              { value: "", label: "Select Group" },
              ...(groupOptions || []),
            ]}
            value={groupId}
            onChange={onGroupChange}
            hideSearch
          />
        </Field>
      </>
    )}

    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "6px",
        justifyContent: "flex-end",
        paddingBottom: "2px",
      }}
    >
      <label style={styles.checkLabel}>
        <input
          type="checkbox"
          checked={filterSection}
          onChange={(e) => setFilterSection(e.target.checked)}
          style={{ accentColor: "var(--primary)" }}
        />
        Filter Section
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

    <Field label="Select Report">
      <SearchableSelect
        options={REPORT_OPTIONS}
        value={reportKey}
        onChange={setReportKey}
        hideSearch
      />
    </Field>

    <div style={{ display: "flex", gap: "8px", alignItems: "flex-end" }}>
      <button
        onClick={onLoad}
        disabled={!canLoad || loading}
        style={{
          ...btnStyle,
          background: "var(--primary)",
          opacity: !canLoad || loading ? 0.55 : 1,
        }}
      >
        {loading ? (
          <Spinner size="xs" text="Loading..." inline color="currentColor" />
        ) : (
          "Load"
        )}
      </button>
      {extraButtons}
    </div>
  </div>
);

// ─── Shared Body ──────────────────────────────────────────────────────────────
const Body = ({ loading, error, report, children }) => (
  <div
    style={{
      flex: 1,
      minHeight: 0,
      overflowY: "auto",
      overflowX: "hidden",
      padding: "20px",
    }}
  >
    {loading && (
      <Spinner size="sm" text="Loading tabulation data..." container />
    )}
    {!loading && error && <div style={styles.error}>{error}</div>}
    {!loading && !error && !report && (
      <div style={styles.empty}>
        Select Class and Exam, then click <strong>Load</strong>.
      </div>
    )}
    {!loading && report?.students?.length === 0 && !error && (
      <div style={styles.empty}>No students found.</div>
    )}
    {!loading && !error && children}
  </div>
);

const PlaceholderTab = ({ title }) => (
  <div style={{ ...styles.empty, padding: "60px 20px" }}>
    <div style={{ fontSize: "36px", marginBottom: "10px" }}>🔧</div>
    <div style={{ fontWeight: 600, color: "#475569" }}>{title}</div>
    <div style={{ fontSize: "13px", color: "#94a3b8", marginTop: "4px" }}>
      Under development.
    </div>
  </div>
);

const Field = ({ label, children }) => (
  <div style={styles.field}>
    <label style={styles.label}>{label}</label>
    {children}
  </div>
);

// ─── Grid ─────────────────────────────────────────────────────────────────────
const TabulationGrid = ({ report, config, className, examName, reportKey }) => {
  const { schoolInfo = {} } = useSchedule();

  // Adapt the report data shape to match the template's expected props
  const subjects = report.subjects.map((s) => {
    const fullTh = parseFloat(s.full_th) || 0;
    const fullPr = parseFloat(s.full_pr) || 0;
    const passTh = parseFloat(s.pass_th) || 0;
    const passPr = parseFloat(s.pass_pr) || 0;
    const hasPr = fullPr > 0 || passPr > 0 || !!s.has_pr;
    const hasTh =
      fullTh > 0 || passTh > 0 || (s.has_th !== false && s.has_th !== 0);

    return {
      ...s,
      subject_id: s.id || s.subject_name,
      full_th: fullTh,
      full_pr: fullPr,
      pass_th: passTh,
      pass_pr: passPr,
      has_th: hasTh,
      has_pr: hasPr,
      total_full: fullTh + fullPr || getSubjectFullMarks(s),
      total_pass: passTh + passPr || getSubjectPassMarks(s),
    };
  });

  const results = report.students.map((st) => ({
    student_id: st.student_id,
    roll_no: st.roll_no,
    name: `${st.first_name || ""} ${st.last_name || ""}`.trim(),
    reg_no: st.reg_no || "",
    subjectResults: st.subjects.map((sub) => {
      const isAbTh =
        sub.is_absent_th === 1 ||
        sub.is_absent_th === "1" ||
        sub.is_absent_th === true;
      const isAbPr =
        sub.is_absent_pr === 1 ||
        sub.is_absent_pr === "1" ||
        sub.is_absent_pr === true;
      const isAb =
        sub.obtained === null ||
        sub.obtained === undefined ||
        sub.obtained === "AB" ||
        sub.obtained === "Ab" ||
        sub.obtained === "*" ||
        (isAbTh && isAbPr);

      const thVal = isAbTh
        ? config?.absentSymbol || "*"
        : sub.obtain_th !== null && sub.obtain_th !== undefined
          ? sub.obtain_th
          : sub.th !== undefined
            ? sub.th
            : (sub.obtained ?? "-");
      const prVal = isAbPr
        ? config?.absentSymbol || "*"
        : sub.obtain_pr !== null && sub.obtain_pr !== undefined
          ? sub.obtain_pr
          : sub.pr !== undefined
            ? sub.pr
            : "-";

      return {
        subject_id: sub.setup_detail_id || sub.subject_name,
        total: sub.obtained ?? "-",
        th: thVal,
        pr: prVal,
        obtain_th: sub.obtain_th,
        obtain_pr: sub.obtain_pr,
        isAbsentTh: isAbTh,
        isAbsentPr: isAbPr,
        grade: sub.grade,
        gp: sub.grade_point || 0,
        isFail: sub.result === "Fail",
        isAb,
      };
    }),
    totalObtainedMarks: st.total_obtained,
    overallPercent: st.percentage !== null ? st.percentage : "-",
    overallDivision: st.division || "-",
    overallGrade: st.overall_grade,
    overallGPA: st.gpa ?? "-",
    classRank: st.rank_in_class || st.class_rank || "-",
    sectionRank: st.rank_in_section || st.section_rank || "-",
    resultStatus: st.result?.toUpperCase() || "-",
    failCount: st.fail_count || 0,
    present_days: st.present_days,
    working_days: st.working_days,
    absent_days: st.absent_days,
    presentDays: st.present_days,
    workingDays: st.working_days,
    attendance:
      st.present_days !== null && st.present_days !== undefined
        ? String(st.present_days)
        : (st.attendance != null ? String(st.attendance) : "0"),
  }));

  return (
    <ChartTabulationGrid
      data={{ results, subjects, examName, className }}
      type={reportKey || "standard"}
      reportKey={reportKey || "standard"}
      config={config}
    />
  );
};

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = {
  filterBar: {
    flexShrink: 0,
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
    gap: "7px",
    fontSize: "13px",
    color: "#374151",
    fontWeight: 500,
    cursor: "pointer",
    whiteSpace: "nowrap",
  },
  error: {
    padding: "14px 18px",
    background: "#fef2f2",
    border: "1px solid #fecaca",
    borderRadius: "6px",
    color: "#b91c1c",
    fontSize: "13px",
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
  padding: "0 16px",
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
const th = {
  padding: "8px 6px",
  borderBottom: "1px solid #e2e8f0",
  borderRight: "1px solid #f1f5f9",
  fontSize: "11px",
  fontWeight: 700,
  color: "#475569",
  whiteSpace: "nowrap",
};
const subth = {
  padding: "5px 4px",
  fontSize: "10px",
  fontWeight: 600,
  color: "#94a3b8",
  borderBottom: "1px solid #e2e8f0",
  borderRight: "1px solid #f1f5f9",
};
const td = {
  padding: "6px 5px",
  textAlign: "center",
  whiteSpace: "nowrap",
  fontSize: "12px",
};

export default TabulationPage;
