import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Save,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  CheckCircle,
  BookOpen,
  ArrowLeftRight,
  SlidersHorizontal,
  Users,
  Search,
  Book,
  FileText,
} from "lucide-react";
import API_URL from "../../../../config/api";
import { useTeacher } from "../../../../teacher/context/TeacherContext";
import { useSchedule } from "../../../../context/ScheduleContext";
import {
  MobilePageHeader,
  MobileSelect,
  MobileButton,
  MarksKeypad,
  MobileConfirmModal,
} from "../../../components";
import type { MobileSelectOption, MarksDraftValue } from "../../../components";
import { isMarksEntryLocked } from "../../../../utils/marksDeadline";

/* ─── types ─────────────────────────────────────────── */
interface StudentRow {
  id: number;
  student_name: string;
  roll_no: string;
  sec_roll_no: string;
  gender: string;
  photo: string;
  th: string;
  pr: string;
  remarks: string;
}

interface SubjectDetail {
  id: number;
  has_th: boolean;
  has_pr: boolean;
  full_th: number;
  full_pr: number;
  pass_th: number;
  pass_pr: number;
  show_decimals: boolean;
}

/** One tappable marks field in the keypad's Prev/Next traversal order. */
interface FieldTarget {
  studentId: number;
  field: "th" | "pr";
  maxMarks: number;
}

/* ─── component ──────────────────────────────────────── */
const ClassSecWiseMarksEntry: React.FC = () => {
  const navigate = useNavigate();
  const { token, user } = useTeacher();
  const { activeYear, schoolInfo } = useSchedule();

  /* selectors */
  const [classes, setClasses] = useState<any[]>([]);
  const [examTypes, setExamTypes] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [selectedClass, setSelectedClass] = useState("");
  const [selectedExam, setSelectedExam] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("");

  /* header accordion state */
  const [headerExpanded, setHeaderExpanded] = useState(true);
  /* subject selector toggle state: 'horizontal' | 'dropdown' */
  const [subjectMode, setSubjectMode] = useState<"horizontal" | "dropdown">(
    "horizontal",
  );

  /* data */
  const [marksData, setMarksData] = useState<StudentRow[]>([]);
  const [subjectDetail, setSubjectDetail] = useState<SubjectDetail | null>(
    null,
  );
  const [masterId, setMasterId] = useState<number | null>(null);
  const [setupError, setSetupError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<{ text: string; ok: boolean } | null>(
    null,
  );
  const marksEntryLocked = isMarksEntryLocked(examTypes.find((e) => String(e.id) === selectedExam), user?.role || "teacher", schoolInfo);

  /* search and sort states */
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("roll_asc");

  /* popup alert states */
  const [showSaveConfirm, setShowSaveConfirm] = useState(false);
  const [showSaveSuccess, setShowSaveSuccess] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  /* custom keypad state */
  const [activeField, setActiveField] = useState<{
    studentId: number;
    field: "th" | "pr";
  } | null>(null);
  const [draft, setDraft] = useState<MarksDraftValue>("");
  const rowRefs = useRef<Record<number, HTMLDivElement | null>>({});

  /* ── initial load ── */
  useEffect(() => {
    if (!token) return;
    const h = { Authorization: `Bearer ${token}` };
    Promise.all([
      fetch(`${API_URL}/api/teacher-portal/my-teaching-classes`, {
        headers: h,
      }),
      fetch(`${API_URL}/api/exam-types?academic_year=${activeYear || ""}`, {
        headers: h,
      }),
    ]).then(async ([rc, re]) => {
      if (rc.ok) setClasses(await rc.json());
      if (re.ok) {
        const exams = await re.json();
        setExamTypes(exams || []);
        if (exams && exams.length > 0) {
          setSelectedExam(String(exams[0].id));
        }
      }
    });
  }, [token, activeYear]);

  /* ── subjects when class changes ── */
  useEffect(() => {
    setSubjects([]);
    setSelectedSubject("");
    setMarksData([]);
    setSubjectDetail(null);
    setMasterId(null);
    setSetupError(null);
    if (!selectedClass || !token) return;

    const { classId, sectionId } = parseCS(selectedClass);
    let url = `${API_URL}/api/teacher-portal/my-subjects?class_id=${classId}`;
    if (sectionId) url += `&section_id=${sectionId}`;

    fetch(url, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => {
        const list = Array.isArray(d) ? d : [];
        setSubjects(list);
        if (list.length > 0) {
          setSelectedSubject(String(list[0].id));
        }
      });
  }, [selectedClass, token]);

  /* ── load students + entries ── */
  useEffect(() => {
    setMarksData([]);
    setSubjectDetail(null);
    setMasterId(null);
    setSetupError(null);
    if (!selectedClass || !selectedExam || !selectedSubject || !token) return;

    const { classId, sectionId } = parseCS(selectedClass);
    setLoading(true);

    const h = { Authorization: `Bearer ${token}` };
    const studentUrl = `${API_URL}/api/teacher-portal/students?class_id=${classId}${sectionId ? `&section_id=${sectionId}` : ""}`;
    const setupUrl = `${API_URL}/api/mark-setups?class_id=${classId}&section_id=${sectionId || ""}&exam_type_id=${selectedExam}`;
    const entriesUrl = `${API_URL}/api/mark-entries?class_id=${classId}&section_id=${sectionId || ""}&exam_type_id=${selectedExam}`;

    Promise.all([
      fetch(studentUrl, { headers: h }),
      fetch(setupUrl, { headers: h }),
      fetch(entriesUrl, { headers: h }),
    ])
      .then(async ([rs, rSetup, rEnt]) => {
        let mid: number | null = null;
        let subDetail: SubjectDetail | null = null;

        if (rSetup.ok) {
          const setup = await rSetup.json();
          if (setup?.details) {
            mid = setup.id;
            const selSub = subjects.find(
              (s) => String(s.id) === selectedSubject,
            );
            const selName = selSub?.subject_name?.toLowerCase().trim() ?? "";
            const found = setup.details.find(
              (d: any) =>
                d.subject_name?.toLowerCase().trim() === selName &&
                d.is_included,
            );
            if (found) {
              subDetail = {
                id: found.id,
                // API returns has_th/has_pr as 0/1 (MySQL tinyint), not a
                // real boolean. `?? false` doesn't coerce 0 -> false since
                // 0 isn't nullish, so it was leaking through as the number
                // 0 — which React then rendered as a literal "0" wherever
                // it hit `subjectDetail?.has_pr && (...)`. Coerce with !!.
                has_th: found.has_th === undefined ? true : !!found.has_th,
                has_pr: !!found.has_pr,
                full_th: parseFloat(found.full_th) || 0,
                full_pr: parseFloat(found.full_pr) || 0,
                pass_th: parseFloat(found.pass_th) || 0,
                pass_pr: parseFloat(found.pass_pr) || 0,
                // show_decimals lives on the setup master, not the
                // per-subject detail row — same 0/1 tinyint coercion
                // gotcha as has_th/has_pr above.
                show_decimals:
                  setup.show_decimals === undefined
                    ? true
                    : !!setup.show_decimals,
              };
            }
          }
        }

        if (!mid || !subDetail) {
          setSetupError(
            "No marks setup defined for this class, exam & subject. Contact administrator.",
          );
          setLoading(false);
          return;
        }

        setMasterId(mid);
        setSubjectDetail(subDetail);

        const existing: any[] = rEnt.ok ? await rEnt.json() : [];
        if (rs.ok) {
          const students: any[] = await rs.json();

          const cleanVal = (v: any) =>
            v === null || v === undefined || v === "" || Number(v) === 0
              ? ""
              : String(v);

          setMarksData(
            students.map((s) => {
              const m = existing.find(
                (e) =>
                  e.student_id === s.id &&
                  String(e.setup_detail_id) === String(subDetail!.id),
              );
              return {
                id: s.id,
                student_name:
                  `${s.first_name || ""} ${s.last_name || ""}`.trim(),
                roll_no: s.roll_no || "—",
                sec_roll_no: s.section_name
                  ? `${s.section_name}-${s.roll_no || ""}`
                  : s.roll_no || "—",
                gender: s.gender || "",
                photo: s.photo || "",
                th: m
                  ? m.is_absent_th == 1
                    ? "A"
                    : cleanVal(m.obtain_th)
                  : "",
                pr: m
                  ? m.is_absent_pr == 1
                    ? "A"
                    : cleanVal(m.obtain_pr)
                  : "",
                remarks: m ? m.remarks || "" : "",
              };
            }),
          );
        }
      })
      .finally(() => setLoading(false));
  }, [selectedClass, selectedExam, selectedSubject, token]);

  /* ── validation ── */
  const validateMarks = (): string | null => {
    if (!subjectDetail) return null;
    for (const s of marksData) {
      if (s.th !== "" && s.th !== "A" && s.th !== "NA") {
        const thVal = parseFloat(s.th);
        if (Number.isNaN(thVal) || thVal < 0) {
          return `${s.student_name}: Theory marks cannot be less than 0.`;
        }
        if (subjectDetail.has_th && thVal > subjectDetail.full_th) {
          return `${s.student_name}: Theory marks (${thVal}) cannot exceed Full Marks (${subjectDetail.full_th}).`;
        }
      }
      if (s.pr !== "" && s.pr !== "A" && s.pr !== "NA") {
        const prVal = parseFloat(s.pr);
        if (Number.isNaN(prVal) || prVal < 0) {
          return `${s.student_name}: Practical marks cannot be less than 0.`;
        }
        if (subjectDetail.has_pr && prVal > subjectDetail.full_pr) {
          return `${s.student_name}: Practical marks (${prVal}) cannot exceed Full Marks (${subjectDetail.full_pr}).`;
        }
      }
    }
    return null;
  };

  const handleRequestSave = () => {
    if (marksEntryLocked) {
      setSaveMsg({ text: "The marks-entry deadline has passed for this exam.", ok: false });
      return;
    }
    if (!masterId || !subjectDetail || !marksData.length) return;
    const err = validateMarks();
    if (err) {
      setValidationError(err);
      return;
    }
    setShowSaveConfirm(true);
  };

  /* ── save ── */
  const handleSave = async () => {
    if (marksEntryLocked) {
      setSaveMsg({ text: "The marks-entry deadline has passed for this exam.", ok: false });
      return;
    }
    if (!masterId || !subjectDetail || !marksData.length) return;
    setShowSaveConfirm(false);
    setSaving(true);
    setSaveMsg(null);
    try {
      const payload = {
        exam_type_id: Number(selectedExam),
        marks: marksData.map((s) => ({
          student_id: s.id,
          master_id: masterId,
          setup_detail_id: subjectDetail.id,
          th: s.th === "" ? null : s.th,
          pr: s.pr === "" ? null : s.pr,
          grace_th: null,
          grace_pr: null,
          remarks: s.remarks || "",
        })),
      };
      const res = await fetch(`${API_URL}/api/mark-entries`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res
          .json()
          .catch(() => ({ message: "Failed to save." }));
        throw new Error(err.error || err.message || "Failed to save.");
      }
      setSaveMsg({ text: "Marks saved successfully!", ok: true });
      setShowSaveSuccess(true);
    } catch (err: any) {
      setSaveMsg({ text: err.message || "Failed to save marks.", ok: false });
    } finally {
      setSaving(false);
      setTimeout(() => setSaveMsg(null), 4000);
    }
  };

  const handleClearAllMarks = () => {
    setMarksData((prev) => prev.map((s) => ({ ...s, th: "", pr: "", remarks: "" })));
    setShowClearConfirm(false);
    setSaveMsg({ text: "All marks cleared.", ok: true });
    setTimeout(() => setSaveMsg(null), 3000);
  };

  /* ── option parsing ── */
  const parseCS = (v: string) => {
    if (v.startsWith("sec_")) {
      const parts = v.split("_");
      return { classId: parts[1], sectionId: parts[2] };
    }
    return { classId: v.split("_")[1] || v, sectionId: "" };
  };

  const classOptions: MobileSelectOption[] = classes.map((c) => ({
    value: c.section_id
      ? `sec_${c.class_id}_${c.section_id}`
      : `class_${c.class_id}`,
    label: `${c.class_name}${c.section_name ? " - " + c.section_name : ""}`,
  }));
  const examOptions: MobileSelectOption[] = examTypes.map((e) => ({
    value: String(e.id),
    label: e.display_name || e.name,
  }));
  const subjectOptions: MobileSelectOption[] = subjects.map((s) => ({
    value: String(s.id),
    label: s.subject_name,
  }));

  const sortedAndFiltered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = [...marksData];

    // Search filter
    if (q) {
      list = list.filter(
        (s) =>
          s.student_name.toLowerCase().includes(q) ||
          String(s.roll_no).includes(q),
      );
    }

    // Sort
    list.sort((a, b) => {
      if (sortBy === "name_asc") {
        return a.student_name.localeCompare(b.student_name);
      }
      if (sortBy === "name_desc") {
        return b.student_name.localeCompare(a.student_name);
      }
      if (sortBy === "roll_desc") {
        return (parseInt(b.roll_no) || 0) - (parseInt(a.roll_no) || 0);
      }
      // default: roll_asc
      return (parseInt(a.roll_no) || 0) - (parseInt(b.roll_no) || 0);
    });

    return list;
  }, [marksData, search, sortBy]);

  const isReady = !!selectedClass && !!selectedExam && !!selectedSubject;
  const currentExamName =
    examTypes.find((e) => String(e.id) === selectedExam)?.name || "Exam";

  const handleMarksChange = (id: number, type: "th" | "pr", value: string) => {
    setMarksData((prev) =>
      prev.map((s) => (s.id === id ? { ...s, [type]: value } : s)),
    );
  };

  const handleRemarksChange = (id: number, value: string) => {
    setMarksData((prev) =>
      prev.map((s) => (s.id === id ? { ...s, remarks: value } : s)),
    );
  };

  /* ── custom keypad: flat list of tappable fields in on-screen order ── */
  const fieldTargets: FieldTarget[] = useMemo(() => {
    if (!subjectDetail) return [];
    const list: FieldTarget[] = [];
    sortedAndFiltered.forEach((s) => {
      if (subjectDetail.has_th)
        list.push({
          studentId: s.id,
          field: "th",
          maxMarks: subjectDetail.full_th,
        });
      if (subjectDetail.has_pr)
        list.push({
          studentId: s.id,
          field: "pr",
          maxMarks: subjectDetail.full_pr,
        });
    });
    return list;
  }, [sortedAndFiltered, subjectDetail]);

  const activeFieldIdx = fieldTargets.findIndex(
    (f) =>
      f.studentId === activeField?.studentId && f.field === activeField?.field,
  );
  const activeMaxMarks =
    activeFieldIdx >= 0 ? fieldTargets[activeFieldIdx].maxMarks : 100;

  const openField = (studentId: number, field: "th" | "pr") => {
    const student = marksData.find((s) => s.id === studentId);
    setActiveField({ studentId, field });
    setDraft(student ? student[field] : "");
  };

  const closeKeypad = () => {
    if (activeField) {
      handleMarksChange(activeField.studentId, activeField.field, draft);
    }
    setActiveField(null);
  };

  const advanceField = (dir: "next" | "prev") => {
    if (!activeField) return;
    handleMarksChange(activeField.studentId, activeField.field, draft);

    const targetIdx = activeFieldIdx + (dir === "next" ? 1 : -1);
    if (targetIdx >= 0 && targetIdx < fieldTargets.length) {
      const target = fieldTargets[targetIdx];
      openField(target.studentId, target.field);
    } else if (dir === "next") {
      // Reached the end via "Save & Finish" — actually save, not just close.
      setActiveField(null);
      handleSave();
    } else {
      setActiveField(null);
    }
  };

  /* keep the active row visible above the sticky keypad */
  useEffect(() => {
    if (!activeField) return;
    rowRefs.current[activeField.studentId]?.scrollIntoView({
      block: "nearest",
      behavior: "smooth",
    });
  }, [activeField]);

  return (
    <div className="mob-dash csme-page">
      <style>{`
        .csme-page { height:100vh; height:100dvh; display:flex; flex-direction:column; overflow:hidden; background:#f8fafc; flex:none; }
        .config-card { background:#fff; border-radius:12px; border:1px solid #e2e8f0; margin:12px 16px; box-shadow:0 2px 8px rgba(0,0,0,0.03); overflow:hidden; }
        .config-header { display:flex; align-items:center; gap:8px; padding:12px 16px; cursor:pointer; background:#fff; border-bottom:1px solid #f1f5f9; }
        .config-title { font-size:13.5px; font-weight:700; color:#334155; flex:1; }
        .config-body { padding:14px 16px; display:flex; flex-direction:column; gap:12px; }
        
        /* Subject Horizontal Selector Row */
        .subject-row-container { display:flex; align-items:center; gap:8px; margin-top:4px; }
        .subject-scroll { display:flex; gap:8px; overflow-x:auto; flex:1; padding-bottom:4px; scrollbar-width:none; }
        .subject-scroll::-webkit-scrollbar { display:none; }
        .subject-tag-btn { padding:6px 14px; border-radius:20px; font-size:12.5px; font-weight:700; white-space:nowrap; border:1px solid #e2e8f0; background:#f8fafc; color:#64748b; cursor:pointer; transition:all 0.15s; }
        .subject-tag-btn.active { background:#e6f4ea; color:#137333; border-color:#c2e7d9; }
        .swap-mode-btn { width:32px; height:32px; border-radius:50%; background:#003056; color:#fff; border:none; display:flex; align-items:center; justify-content:center; cursor:pointer; flex-shrink:0; box-shadow:0 2px 6px rgba(0,0,0,0.15); }
        
        /* Stats Row */
        .stats-strip { display:flex; gap:12px; margin:0 16px 12px; background:#fff; padding:10px 14px; border-radius:10px; border:1px solid #e2e8f0; }
        .stat-item { display:flex; align-items:center; gap:6px; flex:1; }
        .stat-label { font-size:11px; color:#64748b; font-weight:600; }
        .stat-val { font-size:12px; font-weight:700; color:#0f172a; margin-top:2px; }
        
        /* Filter Row */
        .filter-strip { display:flex; gap:8px; margin:0 16px 12px; }
        .filter-search-box { flex:1; position:relative; }
        .filter-search-box input { width:100%; border:1px solid #e2e8f0; border-radius:10px; padding:10px 12px 10px 36px; font-size:13.5px; outline:none; background:#fff; box-sizing:border-box; }
        .filter-search-icon { position:absolute; left:12px; top:50%; transform:translateY(-50%); color:#94a3b8; }
        
        /* Student List Table */
        .student-table-header { display:grid; grid-template-columns:30px 1.2fr 100px 100px; gap:8px; background:#e6f4ea; padding:8px 16px; border-bottom:1px solid #c2e7d9; align-items:center; }
        .table-th { font-size:11px; font-weight:800; color:#137333; text-transform:uppercase; letter-spacing:0.03em; }
        
        .student-list-container { display:flex; flex-direction:column; background:#fff; border-top:1px solid #e2e8f0; }
        .student-tr { display:grid; grid-template-columns:30px 1.2fr 100px 100px; gap:8px; padding:10px 16px; border-bottom:1px solid #f1f5f9; align-items:center; }
        .student-tr:nth-child(even) { background:#f9fbf9; }
        .student-name-col { display:flex; align-items:center; gap:8px; min-width:0; }
        .student-name-text { font-size:13px; font-weight:700; color:#0f172a; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
        .student-subinfo { font-size:11px; color:#94a3b8; margin-top:1px; }
        
        .marks-cell-input { border:1px solid #cbd5e1; border-radius:6px; padding:8px; font-size:14px; font-weight:700; text-align:center; width:100%; box-sizing:border-box; outline:none; background:#fff; cursor:pointer; }
        .marks-cell-input:focus { border-color:#137333; box-shadow:0 0 0 2px rgba(19,115,51,0.1); }
        .marks-cell-input.absent { background:#fff1f2; color:#e11d48; border-color:#fecdd3; }
        .marks-cell-input.na { background:#f1f5f9; color:#64748b; border-color:#e2e8f0; }
        .marks-cell-input.empty { color:#94a3b8; font-weight:600; }
        .marks-cell-input.active { border-color:#4338ca; background:#eef0ff; color:#4338ca; box-shadow:0 0 0 2px rgba(67,56,202,0.15); }
        .student-tr.row-active { background:#eef0ff; }
        .remarks-cell-input { border:none; border-bottom:1px solid #e2e8f0; padding:6px 0; font-size:12px; width:100%; box-sizing:border-box; outline:none; background:transparent; }
        .remarks-cell-input:focus { border-color:#137333; }
      `}</style>

      {/* Page Header */}
      <div style={{ flexShrink: 0, zIndex: 40 }}>
        <MobilePageHeader
          title="Marks Entry"
          subtitle={
            classOptions.find((c) => c.value === selectedClass)?.label ||
            "Select parameters"
          }
          onBack={() => navigate("/mobile-app/dashboard")}
        />
      </div>

      {/* Scrollable container for parameters and table */}
      <div
        style={{
          flex: 1,
          overflowY: "auto",
          WebkitOverflowScrolling: "touch",
          paddingBottom: activeField
            ? 360
            : isReady && marksData.length > 0
              ? 80
              : 20,
        }}
      >
        {/* Accordion parameters card */}
        <div className="config-card">
          <div
            className="config-header"
            onClick={() => setHeaderExpanded(!headerExpanded)}
          >
            <SlidersHorizontal size={16} color="#64748b" />
            <span className="config-title">Class, Exam & Subject</span>
            {headerExpanded ? (
              <ChevronUp size={16} color="#64748b" />
            ) : (
              <ChevronDown size={16} color="#64748b" />
            )}
          </div>
          {headerExpanded && (
            <div className="config-body">
              <MobileSelect
                options={classOptions}
                value={selectedClass}
                onChange={(v) => setSelectedClass(v)}
                placeholder="Select Class"
              />
              <MobileSelect
                options={examOptions}
                value={selectedExam}
                onChange={(v) => setSelectedExam(v)}
                placeholder="Select Exam Type"
              />

              {/* Subject selector */}
              {selectedClass && subjects.length > 0 && (
                <div className="subject-row-container">
                  {subjectMode === "horizontal" ? (
                    <div className="subject-scroll">
                      {subjects.map((s) => {
                        const active = String(s.id) === selectedSubject;
                        return (
                          <button
                            key={s.id}
                            className={`subject-tag-btn ${active ? "active" : ""}`}
                            onClick={() => setSelectedSubject(String(s.id))}
                          >
                            {s.subject_name}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div style={{ flex: 1 }}>
                      <MobileSelect
                        options={subjectOptions}
                        value={selectedSubject}
                        onChange={setSelectedSubject}
                        placeholder="Select Subject"
                      />
                    </div>
                  )}
                  <button
                    className="swap-mode-btn"
                    onClick={() =>
                      setSubjectMode(
                        subjectMode === "horizontal"
                          ? "dropdown"
                          : "horizontal",
                      )
                    }
                  >
                    <ArrowLeftRight size={14} />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {setupError && (
          <div
            style={{
              padding: "14px",
              background: "#fff7ed",
              border: "1px solid #fed7aa",
              borderRadius: 12,
              color: "#9a3412",
              fontSize: 13,
              display: "flex",
              gap: 8,
              alignItems: "flex-start",
              margin: "0 16px 12px",
            }}
          >
            <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
            {setupError}
          </div>
        )}

        {loading && (
          <div
            style={{
              textAlign: "center",
              padding: 30,
              color: "#64748b",
              fontSize: 13.5,
            }}
          >
            Loading students…
          </div>
        )}

        {isReady && !loading && !setupError && marksData.length > 0 && (
          <>
            {/* Stats row */}
            <div className="stats-strip">
              <div className="stat-item">
                <FileText size={15} color="#0d9488" />
                <div>
                  <div className="stat-label">Theory</div>
                  <div className="stat-val">
                    {subjectDetail?.has_th
                      ? `${subjectDetail.pass_th}/${subjectDetail.full_th}`
                      : "0.0/0.0"}
                  </div>
                </div>
              </div>
              <div className="stat-item">
                <Book size={15} color="#0d9488" />
                <div>
                  <div className="stat-label">Practical</div>
                  <div className="stat-val">
                    {subjectDetail?.has_pr
                      ? `${subjectDetail.pass_pr}/${subjectDetail.full_pr}`
                      : "0.0/0.0"}
                  </div>
                </div>
              </div>
              <div className="stat-item">
                <Users size={15} color="#0d9488" />
                <div>
                  <div className="stat-label">Total students</div>
                  <div className="stat-val">{marksData.length}</div>
                </div>
              </div>
            </div>

            {/* Filters Row */}
            <div className="filter-strip">
              <div className="filter-search-box">
                <Search size={16} className="filter-search-icon" />
                <input
                  readOnly={marksEntryLocked}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search"
                />
              </div>
              <div style={{ width: "120px" }}>
                <MobileSelect
                  options={[
                    { value: "roll_asc", label: "Roll Asc" },
                    { value: "roll_desc", label: "Roll Desc" },
                    { value: "name_asc", label: "Name A-Z" },
                    { value: "name_desc", label: "Name Z-A" },
                  ]}
                  value={sortBy}
                  onChange={setSortBy}
                  placeholder="Sort By"
                />
              </div>
            </div>

            {/* Table layout matching Screenshot 3 */}
            <div className="student-table-header">
              <div className="table-th">#</div>
              <div className="table-th">Name & Roll No.</div>
              <div className="table-th" style={{ textAlign: "center" }}>
                Obtained Marks{" "}
                <div
                  style={{
                    fontSize: 9,
                    color: "#d93025",
                    textTransform: "none",
                    fontWeight: "normal",
                  }}
                >
                  * absent as "A"
                </div>
              </div>
              <div className="table-th">Remarks</div>
            </div>

            <div className="student-list-container">
              {sortedAndFiltered.map((student, idx) => {
                const isActiveRow = activeField?.studentId === student.id;
                return (
                  <div
                    className={`student-tr ${isActiveRow ? "row-active" : ""}`}
                    key={student.id}
                    ref={(el) => { rowRefs.current[student.id] = el; }}
                  >
                    <div
                      style={{
                        fontSize: 13,
                        fontWeight: 700,
                        color: "#475569",
                      }}
                    >
                      {idx + 1}
                    </div>

                    {/* Student Name and Roll Info */}
                    <div className="student-name-col">
                      <img
                        src={
                          student.gender?.toLowerCase() === "female"
                            ? "/assets/Student-Girl-Icon.png"
                            : "/assets/Student-Boy-Icon.png"
                        }
                        alt=""
                        style={{
                          width: 32,
                          height: 32,
                          borderRadius: "50%",
                          objectFit: "cover",
                        }}
                      />
                      <div style={{ minWidth: 0 }}>
                        <div className="student-name-text">
                          {student.student_name}
                        </div>
                        <div className="student-subinfo">
                          Roll#:{student.roll_no} | Reg: {student.id}
                        </div>
                      </div>
                    </div>

                    {/* Obtained Marks input (TH/PR) */}
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: 4,
                      }}
                    >
                      {subjectDetail?.has_th && (() => {
                        const isActive = activeField?.studentId === student.id && activeField.field === "th";
                        const displayVal = isActive ? draft : student.th;
                        return (
                          <button
                            type="button"
                            className={[
                              "marks-cell-input",
                              displayVal === "A" ? "absent" : "",
                              displayVal === "NA" ? "na" : "",
                              displayVal === "" ? "empty" : "",
                              isActive ? "active" : "",
                            ]
                              .filter(Boolean)
                              .join(" ")}
                            onClick={() => openField(student.id, "th")}
                          >
                            {displayVal === "" ? "TH" : displayVal}
                          </button>
                        );
                      })()}
                      {subjectDetail?.has_pr && (() => {
                        const isActive = activeField?.studentId === student.id && activeField.field === "pr";
                        const displayVal = isActive ? draft : student.pr;
                        return (
                          <button
                            type="button"
                            className={[
                              "marks-cell-input",
                              displayVal === "A" ? "absent" : "",
                              displayVal === "NA" ? "na" : "",
                              displayVal === "" ? "empty" : "",
                              isActive ? "active" : "",
                            ]
                              .filter(Boolean)
                              .join(" ")}
                            onClick={() => openField(student.id, "pr")}
                          >
                            {displayVal === "" ? "PR" : displayVal}
                          </button>
                        );
                      })()}
                    </div>

                    {/* Remarks Input */}
                    <div>
                      <input
                        readOnly={marksEntryLocked}
                        className="remarks-cell-input"
                        value={student.remarks}
                        placeholder="Remarks"
                        onFocus={closeKeypad}
                        onChange={(e) =>
                          handleRemarksChange(student.id, e.target.value)
                        }
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {saveMsg && (
          <div
            style={{
              padding: "12px 14px",
              borderRadius: 12,
              fontSize: 13,
              fontWeight: 600,
              textAlign: "center",
              background: saveMsg.ok ? "#dcfce7" : "#fee2e2",
              color: saveMsg.ok ? "#15803d" : "#b91c1c",
              margin: "12px 16px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
            }}
          >
            {saveMsg.ok ? (
              <CheckCircle size={15} />
            ) : (
              <AlertTriangle size={15} />
            )}
            {saveMsg.text}
          </div>
        )}
      </div>

      {/* Save action button — hidden while the marks keypad is open */}
      {isReady && marksData.length > 0 && !setupError && !activeField && (
        <div
          style={{
            position: "fixed",
            left: 0,
            right: 0,
            bottom: 0,
            padding: "12px 16px max(24px, calc(14px + env(safe-area-inset-bottom, 0px)))",
            background: "#fff",
            borderTop: "1px solid #e2e8f0",
            boxShadow: "0 -4px 12px rgba(0,0,0,0.05)",
            zIndex: 90,
            display: "flex",
            gap: 10,
          }}
        >
          <div style={{ flex: 1 }}>
            <MobileButton
              variant="secondary"
              fullWidth
              disabled={saving}
              onClick={() => setShowClearConfirm(true)}
            >
              Clear
            </MobileButton>
          </div>
          <div style={{ flex: 2 }}>
            <MobileButton
              variant="primary"
              fullWidth
              isLoading={saving}
              onClick={handleRequestSave}
              disabled={saving || marksEntryLocked}
            >
              Save Marks
            </MobileButton>
          </div>
        </div>
      )}

      {/* Confirmation & Alert Modals */}
      <MobileConfirmModal
        open={showSaveConfirm}
        title="Confirm Save Marks"
        message={
          <div>
            <p style={{ margin: 0, color: "#1e293b" }}>
              Are you sure you want to save entered marks for <strong>{marksData.length}</strong> students?
            </p>
          </div>
        }
        confirmText="Confirm & Save"
        confirmVariant="primary"
        icon="info"
        isLoading={saving}
        onConfirm={handleSave}
        onClose={() => setShowSaveConfirm(false)}
      />

      <MobileConfirmModal
        open={showSaveSuccess}
        title="Marks Saved"
        message="Marks have been saved successfully!"
        confirmText="OK"
        confirmVariant="success"
        icon="success"
        hideCancel
        onClose={() => setShowSaveSuccess(false)}
      />

      <MobileConfirmModal
        open={showClearConfirm}
        title="Clear Entered Marks?"
        message="Are you sure you want to delete and clear all entered marks for this subject? Any unsaved changes will be lost."
        confirmText="Clear All"
        confirmVariant="danger"
        icon="danger"
        onConfirm={handleClearAllMarks}
        onClose={() => setShowClearConfirm(false)}
      />

      <MobileConfirmModal
        open={!!validationError}
        title="Invalid Marks Entry"
        message={validationError}
        confirmText="OK, Correct Marks"
        confirmVariant="primary"
        icon="warning"
        hideCancel
        onClose={() => setValidationError(null)}
      />

      {/* Custom marks-entry keypad */}
      {activeField && subjectDetail && (
        <div
          style={{
            position: "fixed",
            left: 0,
            right: 0,
            bottom: 0,
            zIndex: 200,
          }}
        >
          <MarksKeypad
            key={`${activeField.studentId}_${activeField.field}`}
            value={draft}
            maxMarks={activeMaxMarks}
            allowDecimals={subjectDetail.show_decimals}
            isLastStudent={activeFieldIdx === fieldTargets.length - 1}
            onChange={setDraft}
            onNext={() => advanceField("next")}
            onPrevious={() => advanceField("prev")}
            onClose={closeKeypad}
          />
        </div>
      )}
    </div>
  );
};

export default ClassSecWiseMarksEntry;
