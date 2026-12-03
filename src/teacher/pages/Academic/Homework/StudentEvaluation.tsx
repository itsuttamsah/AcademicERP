import React, { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Search, Users, CheckCircle2, FileText, Clock } from "lucide-react";
import SearchableSelect from "../../../../components/SearchableSelect";
import API_URL from "../../../../config/api";
import { useTeacher } from "../../../context/TeacherContext";

const formatDateOnly = (value?: string | Date | null) => {
  if (!value) return "--";

  const raw = typeof value === "string" ? value.trim() : value.toISOString();
  if (!raw) return "--";

  const match = raw.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (match) {
    return `${match[1]}-${match[2].padStart(2, "0")}-${match[3].padStart(2, "0")}`;
  }

  const dt = new Date(raw);
  if (Number.isNaN(dt.getTime())) return raw;
  return dt.toISOString().slice(0, 10);
};

const getStudentPhotoUrl = (photo?: string | null) => {
  if (!photo) return null;
  if (photo.startsWith("http")) return photo;
  if (photo.startsWith("/")) return `${API_URL}${photo}`;
  return `${API_URL}/uploads/students/${photo}`;
};

const getStudentPlaceholderPhoto = (gender?: string | null) => {
  const key = (gender || "").toLowerCase().trim();
  return ["female", "f", "girl", "girls", "woman", "women"].includes(key)
    ? "/assets/Student-Girl-Icon.png"
    : "/assets/Student-Boy-Icon.png";
};

const getStudentFullName = (student: any) => {
  const parts = [student?.first_name, student?.middle_name, student?.last_name].filter(Boolean);
  return parts.length ? parts.join(" ").trim() : "Student";
};

const StudentEvaluation: React.FC = () => {
  const { token } = useTeacher();
  const [classes, setClasses] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [homeworks, setHomeworks] = useState<any[]>([]);

  const [selectedClassSection, setSelectedClassSection] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("");
  const [selectedHomework, setSelectedHomework] = useState("");
  const [homeworkDetails, setHomeworkDetails] = useState<any>(null);
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [showPerPage, setShowPerPage] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [isEntriesOpen, setIsEntriesOpen] = useState(false);
  const [reviewingSubmission, setReviewingSubmission] = useState<any>(null);
  const [reviewMarks, setReviewMarks] = useState<number | "">(0);
  const [reviewFeedback, setReviewFeedback] = useState("");
  const [savingReview, setSavingReview] = useState(false);

  const dropdownRef = useRef<HTMLDivElement>(null);

  const parseClassSection = (value: string) => {
    if (!value) return { classId: null, sectionId: null };
    const [classId, sectionId = ""] = value.split(":");
    const normalizedSection = sectionId === "" || sectionId === undefined || sectionId === null ? null : Number(sectionId);
    return {
      classId: classId ? Number(classId) : null,
      sectionId: normalizedSection,
    };
  };

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsEntriesOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, []);

  useEffect(() => {
    const fetchClasses = async () => {
      if (!token) return;
      try {
        const res = await fetch(`${API_URL}/api/teacher-portal/my-classes`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          setClasses(await res.json());
        }
      } catch (error) {
        console.error("Failed to load classes", error);
      }
    };

    fetchClasses();
  }, [token]);

  useEffect(() => {
    const fetchHomeworks = async () => {
      if (!token) return;
      try {
        const res = await fetch(`${API_URL}/api/homework`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          setHomeworks(await res.json());
        }
      } catch (error) {
        console.error("Failed to load homeworks", error);
      }
    };

    fetchHomeworks();
  }, [token]);

  useEffect(() => {
    const fetchSubjects = async () => {
      if (!selectedClassSection || !token) {
        setSubjects([]);
        setSelectedSubject("");
        setSelectedHomework("");
        setHomeworkDetails(null);
        setSubmissions([]);
        return;
      }

      const { classId, sectionId } = parseClassSection(selectedClassSection);
      if (!classId) {
        setSubjects([]);
        setSelectedSubject("");
        setSelectedHomework("");
        setHomeworkDetails(null);
        setSubmissions([]);
        return;
      }

      try {
        const res = await fetch(
          `${API_URL}/api/teacher-portal/class-subjects?class_id=${classId}&section_id=${sectionId ?? ""}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );

        if (res.ok) {
          const data = await res.json();
          setSubjects(data);
          if (data.length > 0) {
            const firstSubject = String(data[0].id);
            setSelectedSubject((prev) => (prev && data.some((item: any) => String(item.id) === prev) ? prev : firstSubject));
          } else {
            setSelectedSubject("");
          }
        } else {
          setSubjects([]);
          setSelectedSubject("");
        }
      } catch (error) {
        console.error("Failed to load subjects", error);
        setSubjects([]);
        setSelectedSubject("");
      }
    };

    fetchSubjects();
  }, [selectedClassSection, token]);

  useEffect(() => {
    const fetchSubmissions = async () => {
      if (!selectedHomework || !token) {
        setSubmissions([]);
        setHomeworkDetails(null);
        return;
      }

      setLoading(true);
      try {
        const res = await fetch(`${API_URL}/api/homework/${selectedHomework}/submissions`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (res.ok) {
          const data = await res.json();
          setSubmissions(data);
          const selectedHw = homeworks.find((item) => String(item.id) === String(selectedHomework));
          setHomeworkDetails(
            selectedHw || {
              id: Number(selectedHomework),
              title: "Selected Homework",
              instructions: "",
              assigned_date: null,
              due_date: null,
              max_marks: 0,
            }
          );
        } else {
          setSubmissions([]);
          setHomeworkDetails(null);
        }
      } catch (error) {
        console.error("Failed to load submissions", error);
        setSubmissions([]);
        setHomeworkDetails(null);
      } finally {
        setLoading(false);
      }
    };

    fetchSubmissions();
  }, [selectedHomework, homeworks, token]);

  const classSectionOptions = classes.map((item: any) => ({
    value: `${item.class_id}:${item.section_id ?? ""}`,
    label: `${item.class_name}${item.section_name ? `-${item.section_name}` : ""}`,
  }));

  const subjectOptions = subjects.map((item: any) => ({
    value: String(item.id),
    label: item.subject_name || item.name,
  }));

  const homeworkOptions = homeworks
    .filter((item) => {
      if (!selectedClassSection) return true;
      const { classId, sectionId } = parseClassSection(selectedClassSection);
      if (classId && Number(item.class_id) !== classId) return false;
      if (sectionId && Number(item.section_id) !== sectionId) return false;
      if (selectedSubject && String(item.subject_id) !== String(selectedSubject)) return false;
      return true;
    })
    .map((item) => ({
      value: String(item.id),
      label: item.title,
    }));

  useEffect(() => {
    if (!selectedClassSection || !selectedSubject) return;
    if (homeworkOptions.length === 1 && homeworkOptions[0].value !== selectedHomework) {
      setSelectedHomework(homeworkOptions[0].value);
    }
  }, [selectedClassSection, selectedSubject, homeworkOptions, selectedHomework]);

  const selectedClassLabel = classSectionOptions.find((option) => option.value === selectedClassSection)?.label || "";
  const selectedSubjectLabel = subjectOptions.find((option) => option.value === selectedSubject)?.label || "";
  const currentHomework = homeworkDetails || {
    title: "Selected Homework",
    max_marks: 0,
    assigned_date: null,
    due_date: null,
    instructions: "",
  };

  const filtered = useMemo(() => {
    const term = search.toLowerCase();
    return submissions.filter((item) => {
      const name = getStudentFullName(item).toLowerCase();
      return name.includes(term) || String(item.roll_no || "").includes(search);
    });
  }, [search, submissions]);

  const totalPages = Math.ceil(filtered.length / showPerPage);
  const paginatedData = filtered.slice((currentPage - 1) * showPerPage, currentPage * showPerPage);

  const totalStudents = submissions.length;
  const submitted = submissions.filter((item) => item.status === "submitted" || item.status === "evaluated").length;
  const evaluated = submissions.filter((item) => item.status === "evaluated").length;
  const pending = Math.max(totalStudents - evaluated, 0);
  const submittedPct = totalStudents > 0 ? Math.round((submitted / totalStudents) * 100) : 0;
  const evaluatedPct = totalStudents > 0 ? Math.round((evaluated / totalStudents) * 100) : 0;
  const pendingPct = totalStudents > 0 ? Math.round((pending / totalStudents) * 100) : 0;

  const handleReviewClick = (submission: any) => {
    setReviewingSubmission(submission);
    setReviewMarks(submission.marks ?? "");
    setReviewFeedback(submission.remarks || "");
  };

  const handleSaveReview = async () => {
    if (!reviewingSubmission || !selectedHomework) return;

    setSavingReview(true);
    try {
      const res = await fetch(`${API_URL}/api/homework/${selectedHomework}/submission/${reviewingSubmission.id}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          marks: reviewMarks || 0,
          remarks: reviewFeedback,
          status: "evaluated",
        }),
      });

      if (res.ok) {
        setSubmissions((prev) =>
          prev.map((item) =>
            item.id === reviewingSubmission.id
              ? { ...item, marks: reviewMarks, remarks: reviewFeedback, status: "evaluated" }
              : item
          )
        );
        setReviewingSubmission(null);
      } else {
        alert("Failed to save evaluation");
      }
    } catch (error) {
      console.error("Save error:", error);
      alert("Error saving evaluation");
    } finally {
      setSavingReview(false);
    }
  };

  const handleSaveAndNext = async () => {
    await handleSaveReview();
    const currentIndex = submissions.findIndex((item) => item.id === reviewingSubmission?.id);
    const nextItem = submissions.slice(currentIndex + 1).find((item) => item.status !== "evaluated");
    if (nextItem) {
      handleReviewClick(nextItem);
    }
  };

  return (
    <div style={{ display: "flex", minHeight: "100%", background: "#ffffff" }}>
      <div style={{ flex: 1, minWidth: 0, padding: "20px 18px 0" }}>
        <div style={{ display: "grid", gridTemplateColumns: "1.1fr 1.1fr 1.3fr", gap: "16px", marginBottom: "18px" }}>
          <div>
            <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#334155", marginBottom: "7px" }}>
              Class-Section
            </label>
            <SearchableSelect
              options={classSectionOptions}
              value={selectedClassSection}
              onChange={(value) => {
                setSelectedClassSection(String(value));
                setSelectedHomework("");
              }}
              placeholder="Select Class-Section"
            />
          </div>

          <div>
            <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#334155", marginBottom: "7px" }}>
              Subject
            </label>
            <SearchableSelect
              options={subjectOptions}
              value={selectedSubject}
              onChange={(value) => {
                setSelectedSubject(String(value));
                setSelectedHomework("");
              }}
              placeholder="Select Subject"
              disabled={!selectedClassSection || subjectOptions.length === 0}
            />
          </div>

          <div>
            <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#334155", marginBottom: "7px" }}>
              Homework
            </label>
            <SearchableSelect
              options={homeworkOptions}
              value={selectedHomework}
              onChange={(value) => {
                setSelectedHomework(String(value));
                setCurrentPage(1);
              }}
              placeholder="Select Homework"
              disabled={!selectedClassSection || !selectedSubject || homeworkOptions.length === 0}
            />
          </div>
        </div>

        {selectedHomework && (
          <>
            <div style={{ background: "#f5f8fb", border: "1px solid #dfeaf4", borderRadius: "14px", padding: "16px 18px", marginBottom: "18px", boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.6)" }}>
              <div style={{ display: "grid", gridTemplateColumns: "1.7fr 1fr 1fr 1fr", gap: "18px", alignItems: "center" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "14px", minWidth: 0 }}>
                  <div style={{ width: "42px", height: "42px", borderRadius: "12px", background: "#dfeeff", border: "1px solid #bfd4ff", color: "#2d5fd6", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: "18px", flexShrink: 0 }}>
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M7 3.5h7l5 5V18a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5.5a2 2 0 0 1 2-2Z" />
                      <path d="M14 3.5v5h5" />
                      <path d="M8.5 12h7" />
                      <path d="M8.5 15.5h7" />
                    </svg>
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: "18px", fontWeight: 700, color: "#1f2937", marginBottom: "4px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                      {currentHomework.title}
                    </div>
                    <div style={{ fontSize: "13px", color: "#64748b", display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
                      <span>{selectedSubjectLabel}</span>
                      <span>•</span>
                      <span>{selectedClassLabel}</span>
                    </div>
                  </div>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: "10px", color: "#1f2937", padding: "8px 0" }}>
                  <div style={{ width: "28px", height: "28px", borderRadius: "8px", background: "#eaf1ff", color: "#2d5fd6", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <rect x="3" y="4" width="18" height="18" rx="2" />
                      <path d="M8 2v4M16 2v4M3 10h18" />
                    </svg>
                  </div>
                  <div>
                    <div style={{ fontSize: "12px", color: "#64748b", marginBottom: "2px" }}>Assigned</div>
                    <div style={{ fontSize: "16px", fontWeight: 700, color: "#1f2937" }}>{formatDateOnly(currentHomework.assigned_date)}</div>
                  </div>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: "10px", color: "#1f2937", padding: "8px 0" }}>
                  <div style={{ width: "28px", height: "28px", borderRadius: "8px", background: "#eaf1ff", color: "#2d5fd6", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <rect x="3" y="4" width="18" height="18" rx="2" />
                      <path d="M8 2v4M16 2v4M3 10h18" />
                    </svg>
                  </div>
                  <div>
                    <div style={{ fontSize: "12px", color: "#64748b", marginBottom: "2px" }}>Due</div>
                    <div style={{ fontSize: "16px", fontWeight: 700, color: "#1f2937" }}>{formatDateOnly(currentHomework.due_date)}</div>
                  </div>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: "10px", color: "#1f2937", padding: "8px 0" }}>
                  <div style={{ width: "28px", height: "28px", borderRadius: "8px", background: "#f8eedc", color: "#d28b1c", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="m12 2 2.7 6.3L21 9l-5 4.5 1.5 6.5L12 0 6.5 20l1.5-6.5L3 9l6.3-.7L12 2Z" />
                    </svg>
                  </div>
                  <div>
                    <div style={{ fontSize: "12px", color: "#64748b", marginBottom: "2px" }}>Maximum Marks</div>
                    <div style={{ fontSize: "16px", fontWeight: 700, color: "#1f2937" }}>{currentHomework.max_marks || 0}</div>
                  </div>
                </div>
              </div>

              {currentHomework.instructions && (
                <div style={{ marginTop: "16px", fontSize: "13px", color: "#475569" }}>
                  <span style={{ fontWeight: 700, color: "#334155" }}>Instructions:</span> {currentHomework.instructions}
                </div>
              )}
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(150px, 1fr))", gap: "14px", marginBottom: "18px" }}>
              {[
                { label: "Total Students", value: totalStudents, tone: "#4b7ef7", icon: Users, bg: "#edf5ff", circleBg: "#dfeeff" },
                { label: "Submitted", value: submitted, sub: `${submittedPct}%`, tone: "#3cb878", icon: CheckCircle2, bg: "#edfdf3", circleBg: "#dff8ea" },
                { label: "Evaluated", value: evaluated, sub: `${evaluatedPct}%`, tone: "#e9a044", icon: FileText, bg: "#fff6eb", circleBg: "#fce7c9" },
                { label: "Pending", value: pending, sub: `${pendingPct}%`, tone: "#eb7b42", icon: Clock, bg: "#fff2ec", circleBg: "#fcd8c4" },
              ].map((item) => {
                const IconComponent = item.icon;
                return (
                  <div
                    key={item.label}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "14px",
                      background: item.bg,
                      borderRadius: "12px",
                      padding: "14px 18px",
                      border: "1px solid rgba(148, 163, 184, 0.15)",
                      boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.3)",
                    }}
                  >
                    <div
                      style={{
                        width: "44px",
                        height: "44px",
                        borderRadius: "50%",
                        background: item.circleBg,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        color: item.tone,
                        flexShrink: 0,
                      }}
                    >
                      <IconComponent size={22} strokeWidth={2.2} />
                    </div>

                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontSize: "14px", fontWeight: 600, color: "#2d3a4d", marginBottom: "4px" }}>{item.label}</div>
                      <div style={{ display: "flex", alignItems: "baseline", gap: "8px", flexWrap: "wrap" }}>
                        <span style={{ fontSize: "22px", lineHeight: 1.2, fontWeight: 700, color: "#1e293b" }}>{item.value}</span>
                        {item.sub && (
                          <span style={{ fontSize: "13px", fontWeight: 700, color: item.tone }}>{item.sub}</span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div style={{ background: "#fff", border: "1px solid #dfe7ee", borderRadius: "10px", padding: "12px 14px", marginBottom: "18px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                <div style={{ fontSize: "12px", color: "#334155", fontWeight: 700 }}>Evaluation Progress</div>
                <div style={{ fontSize: "12px", color: "#475569" }}>{evaluated} / {totalStudents} evaluated</div>
              </div>
              <div style={{ height: "10px", background: "#e2e8f0", borderRadius: "999px", overflow: "hidden" }}>
                <div style={{ width: `${evaluatedPct}%`, height: "100%", background: "#2563eb", borderRadius: "999px" }} />
              </div>
            </div>

            <div style={{ background: "#fff", border: "1px solid #dfe7ee", borderRadius: "10px", overflow: "hidden" }}>
              <div className="tbl-controls" style={{ padding: "14px 16px", borderBottom: "1px solid #edf2f7" }}>
                <div className="tbl-controls-left">
                  <div className="show-entries-segmented" style={{ overflow: "visible" }}>
                    <div className="prefix">Show</div>
                    <div className="dropdown-wrap" ref={dropdownRef} onClick={() => setIsEntriesOpen(!isEntriesOpen)} style={{ cursor: "pointer" }}>
                      <div className="display">
                        <span className="val">{showPerPage}</span>
                        <ChevronDown size={14} className="icon" />
                        <span className="suffix">entries</span>
                      </div>
                      {isEntriesOpen && (
                        <div style={{ position: "absolute", top: "100%", left: "-1px", right: "-1px", zIndex: 100, background: "#fff", border: "1px solid #cbd5e1", borderRadius: "0 0 2px 2px", boxShadow: "0 4px 6px -1px rgba(0,0,0,0.1)", padding: "0" }}>
                          {[5, 10, 20, 50].map((value) => (
                            <div
                              key={value}
                              style={{
                                padding: "8px 12px",
                                fontSize: "13px",
                                cursor: "pointer",
                                color: showPerPage === value ? "#fff" : "#1e293b",
                                background: showPerPage === value ? "#64748b" : "transparent",
                                transition: "background 0.1s",
                              }}
                              onMouseEnter={(e) => {
                                if (showPerPage !== value) e.currentTarget.style.background = "#f1f5f9";
                              }}
                              onMouseLeave={(e) => {
                                if (showPerPage !== value) e.currentTarget.style.background = "transparent";
                              }}
                              onClick={(e) => {
                                e.stopPropagation();
                                setShowPerPage(value);
                                setCurrentPage(1);
                                setIsEntriesOpen(false);
                              }}
                            >
                              {value}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="tbl-search">
                    <input
                      type="text"
                      value={search}
                      onChange={(event) => {
                        setSearch(event.target.value);
                        setCurrentPage(1);
                      }}
                      placeholder="Search student..."
                    />
                    <div className="tbl-search-icon">
                      <Search size={16} />
                    </div>
                  </div>
                </div>
              </div>

              {loading ? (
                <div style={{ padding: "36px 20px", textAlign: "center", color: "#64748b", fontSize: "14px" }}>Loading submissions...</div>
              ) : paginatedData.length === 0 ? (
                <div style={{ padding: "46px 20px", textAlign: "center", color: "#64748b", fontSize: "14px" }}>No submissions available for this homework.</div>
              ) : (
                <>
                  <table style={{ width: "100%", borderCollapse: "collapse", borderSpacing: 0, tableLayout: "fixed" }}>
                    <thead>
                      <tr style={{ background: "#f5f7fa", borderBottom: "1px solid #dfe7f0" }}>
                        <th style={{ textAlign: "left", fontSize: "14px", color: "#1f2d3d", padding: "12px 16px", fontWeight: 700, borderRight: "1px solid #dfe7f0", width: "22%" }}>Student</th>
                        <th style={{ textAlign: "left", fontSize: "14px", color: "#1f2d3d", padding: "12px 16px", fontWeight: 700, borderRight: "1px solid #dfe7f0", width: "12%" }}>Roll No.</th>
                        <th style={{ textAlign: "left", fontSize: "14px", color: "#1f2d3d", padding: "12px 16px", fontWeight: 700, borderRight: "1px solid #dfe7f0", width: "22%" }}>Submission Date (BS)</th>
                        <th style={{ textAlign: "left", fontSize: "14px", color: "#1f2d3d", padding: "12px 16px", fontWeight: 700, borderRight: "1px solid #dfe7f0", width: "16%" }}>Status</th>
                        <th style={{ textAlign: "center", fontSize: "14px", color: "#1f2d3d", padding: "12px 16px", fontWeight: 700, borderRight: "1px solid #dfe7f0", width: "14%" }}>Marks</th>
                        <th style={{ textAlign: "center", fontSize: "14px", color: "#1f2d3d", padding: "12px 16px", fontWeight: 700, width: "14%" }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedData.map((item) => (
                        <tr key={item.id} style={{ borderBottom: "1px solid #e6edf5", background: item.status === "submitted" ? "#eef7ff" : "transparent" }}>
                          <td style={{ padding: "12px 16px", borderRight: "1px solid #e6edf5", verticalAlign: "middle" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                              <div
                                style={{
                                  width: "32px",
                                  height: "32px",
                                  borderRadius: "50%",
                                  overflow: "hidden",
                                  background: item.status === "evaluated" ? "#dfeff7" : item.status === "submitted" ? "#f9e8bf" : "#e6edf4",
                                  border: "1px solid rgba(148, 163, 184, 0.35)",
                                  flexShrink: 0,
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                }}
                              >
                                {getStudentPhotoUrl(item.photo) ? (
                                  <img
                                    src={getStudentPhotoUrl(item.photo) || undefined}
                                    alt={`${item.first_name || "Student"} ${item.last_name || ""}`.trim()}
                                    style={{ width: "100%", height: "100%", objectFit: "cover" }}
                                    onError={(event) => {
                                      const target = event.currentTarget as HTMLImageElement;
                                      target.onerror = null;
                                      target.src = getStudentPlaceholderPhoto(item.gender);
                                    }}
                                  />
                                ) : (
                                  <img
                                    src={getStudentPlaceholderPhoto(item.gender)}
                                    alt="Student placeholder"
                                    style={{ width: "100%", height: "100%", objectFit: "cover" }}
                                  />
                                )}
                              </div>
                              <div style={{ fontSize: "14px", color: "#1f2937", fontWeight: 600 }}>
                                {getStudentFullName(item)}
                              </div>
                            </div>
                          </td>
                          <td style={{ padding: "12px 16px", fontSize: "14px", color: "#2d3748", borderRight: "1px solid #e6edf5" }}>{item.roll_no}</td>
                          <td style={{ padding: "12px 16px", fontSize: "14px", color: "#2d3748", borderRight: "1px solid #e6edf5" }}>{item.submitted_at ? formatDateOnly(item.submitted_at) : "-"}</td>
                          <td style={{ padding: "12px 16px", borderRight: "1px solid #e6edf5" }}>
                            <span
                              style={{
                                display: "inline-block",
                                borderRadius: "999px",
                                padding: "6px 12px",
                                fontSize: "12px",
                                fontWeight: 700,
                                background: item.status === "evaluated" ? "#dff7e8" : item.status === "submitted" ? "#f9e8bf" : "#e9edf3",
                                color: item.status === "evaluated" ? "#1e8f52" : item.status === "submitted" ? "#b77b00" : "#475569",
                                border: "1px solid rgba(148, 163, 184, 0.18)",
                              }}
                            >
                              {item.status === "evaluated" ? "Evaluated" : item.status === "submitted" ? "Submitted" : "Not Submitted"}
                            </span>
                          </td>
                          <td style={{ textAlign: "center", padding: "12px 16px", fontSize: "14px", fontWeight: 700, color: "#1f2937", borderRight: "1px solid #e6edf5" }}>
                            {item.marks !== null && item.marks !== undefined ? `${item.marks} / ${currentHomework.max_marks || 0}` : "-"}
                          </td>
                          <td style={{ textAlign: "center", padding: "12px 16px" }}>
                            <button
                              type="button"
                              onClick={() => handleReviewClick(item)}
                              style={{
                                width: "34px",
                                height: "34px",
                                borderRadius: "8px",
                                border: "1px solid #cbd5e1",
                                background: "#f8fafc",
                                color: "#4b5563",
                                cursor: "pointer",
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                              }}
                              aria-label="View submission"
                            >
                              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
                                <circle cx="12" cy="12" r="3" />
                              </svg>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 16px", borderTop: "1px solid #edf2f7", fontSize: "12px", color: "#64748b" }}>
                    <div>
                      Showing {filtered.length === 0 ? 0 : Math.min((currentPage - 1) * showPerPage + 1, filtered.length)} to {Math.min(currentPage * showPerPage, filtered.length)} of {filtered.length} students
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <button disabled={currentPage === 1 || totalPages === 0} onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))} style={{ border: "1px solid #d1d9e6", background: "#fff", borderRadius: "6px", padding: "6px 10px", cursor: currentPage === 1 || totalPages === 0 ? "not-allowed" : "pointer" }}>Previous</button>
                      <span style={{ fontSize: "12px", color: "#334155", fontWeight: 700 }}>
                        Page {Math.max(1, currentPage)} / {Math.max(1, totalPages || 1)}
                      </span>
                      <button disabled={currentPage >= totalPages || totalPages === 0} onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages || 1))} style={{ border: "1px solid #d1d9e6", background: "#fff", borderRadius: "6px", padding: "6px 10px", cursor: currentPage >= totalPages || totalPages === 0 ? "not-allowed" : "pointer" }}>Next</button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </>
        )}

        {!selectedHomework && (
          <div style={{ background: "#fff", border: "1px solid #dfe7ee", borderRadius: "10px", padding: "48px 20px", textAlign: "center", color: "#64748b", fontSize: "14px" }}>
            Select a class-section, subject, and homework to review submissions.
          </div>
        )}
      </div>

      {reviewingSubmission && (
        <aside style={{ width: "360px", background: "#fff", borderLeft: "1px solid #e2e8f0", boxShadow: "-8px 0 20px rgba(15, 23, 42, 0.04)", display: "flex", flexDirection: "column" }}>
          <div style={{ padding: "16px", borderBottom: "1px solid #e2e8f0", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ fontSize: "15px", fontWeight: 700, color: "#0f172a" }}>Review Submission</div>
            <button type="button" onClick={() => setReviewingSubmission(null)} style={{ border: "none", background: "transparent", fontSize: "22px", color: "#64748b", cursor: "pointer" }}>×</button>
          </div>

          <div style={{ padding: "18px 16px", flex: 1 }}>
            <div style={{ textAlign: "center", marginBottom: "18px" }}>
              <div style={{ width: "54px", height: "54px", borderRadius: "50%", overflow: "hidden", background: "#dbeafe", display: "inline-flex", alignItems: "center", justifyContent: "center", marginBottom: "10px", border: "1px solid rgba(148, 163, 184, 0.35)" }}>
                {getStudentPhotoUrl(reviewingSubmission.photo) ? (
                  <img
                    src={getStudentPhotoUrl(reviewingSubmission.photo) || undefined}
                    alt={`${reviewingSubmission.first_name || "Student"} ${reviewingSubmission.last_name || ""}`.trim()}
                    style={{ width: "100%", height: "100%", objectFit: "cover" }}
                    onError={(event) => {
                      const target = event.currentTarget as HTMLImageElement;
                      target.onerror = null;
                      target.src = getStudentPlaceholderPhoto(reviewingSubmission.gender);
                    }}
                  />
                ) : (
                  <img
                    src={getStudentPlaceholderPhoto(reviewingSubmission.gender)}
                    alt="Student placeholder"
                    style={{ width: "100%", height: "100%", objectFit: "cover" }}
                  />
                )}
              </div>
              <div style={{ fontSize: "15px", fontWeight: 700, color: "#0f172a" }}>{getStudentFullName(reviewingSubmission)}</div>
              <div style={{ fontSize: "12px", color: "#64748b", marginTop: "4px" }}>Roll No. {reviewingSubmission.roll_no}</div>
            </div>

            <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "10px", padding: "12px 14px", marginBottom: "16px" }}>
              <div style={{ fontSize: "12px", fontWeight: 700, color: "#475569", marginBottom: "10px", textTransform: "uppercase" }}>Submission Details</div>
              <div style={{ display: "flex", justifyContent: "space-between", gap: "12px", marginBottom: "8px", fontSize: "12px", color: "#475569" }}>
                <span>Submitted On</span>
                <span style={{ fontWeight: 700, color: "#0f172a" }}>{reviewingSubmission.submitted_at ? formatDateOnly(reviewingSubmission.submitted_at) : "-"}</span>
              </div>
              {reviewingSubmission.file_url && (
                <div style={{ marginTop: "8px", fontSize: "12px", color: "#475569" }}>
                  <div style={{ marginBottom: "4px" }}>File</div>
                  <a href={`${API_URL}${reviewingSubmission.file_url}`} target="_blank" rel="noreferrer" style={{ color: "#1d4ed8", wordBreak: "break-all" }}>{reviewingSubmission.file_name || "View File"}</a>
                </div>
              )}
            </div>

            <div style={{ marginBottom: "16px" }}>
              <div style={{ fontSize: "12px", fontWeight: 700, color: "#334155", marginBottom: "8px" }}>Marks Obtained</div>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <input type="number" value={reviewMarks} onChange={(event) => setReviewMarks(event.target.value === "" ? "" : Number(event.target.value))} min={0} max={currentHomework?.max_marks || 100} style={{ flex: 1, border: "1px solid #d1d9e6", borderRadius: "8px", padding: "9px 12px", fontSize: "13px" }} />
                <span style={{ fontSize: "12px", color: "#64748b", fontWeight: 700 }}>/ {currentHomework?.max_marks || 0}</span>
              </div>
            </div>

            <div style={{ marginBottom: "16px" }}>
              <div style={{ fontSize: "12px", fontWeight: 700, color: "#334155", marginBottom: "8px" }}>Feedback / Comments</div>
              <textarea value={reviewFeedback} onChange={(event) => setReviewFeedback(event.target.value)} placeholder="Good work! Your answers are mostly correct. Check question 7 and 9 once again." style={{ width: "100%", minHeight: "100px", border: "1px solid #d1d9e6", borderRadius: "8px", padding: "10px 12px", fontSize: "13px", resize: "vertical" }} />
            </div>

            <div style={{ marginBottom: "18px" }}>
              <div style={{ fontSize: "12px", fontWeight: 700, color: "#334155", marginBottom: "8px" }}>Quick Actions</div>
              <select style={{ width: "100%", border: "1px solid #d1d9e6", borderRadius: "8px", padding: "10px 12px", fontSize: "13px", background: "#fff" }}>
                <option>Insert Preset Feedback</option>
                <option>Excellent work! Keep it up.</option>
                <option>Good work. Minor improvements needed.</option>
                <option>Needs improvement. Review the topic again.</option>
              </select>
            </div>
          </div>

          <div style={{ padding: "16px", borderTop: "1px solid #e2e8f0", display: "flex", flexDirection: "column", gap: "10px" }}>
            <button type="button" onClick={handleSaveAndNext} disabled={savingReview} style={{ width: "100%", background: "#16a34a", color: "#fff", border: "none", borderRadius: "8px", padding: "12px 14px", fontWeight: 700, fontSize: "14px", cursor: savingReview ? "not-allowed" : "pointer" }}>
              {savingReview ? "Saving..." : "Save & Next"}
            </button>
            <button type="button" onClick={handleSaveReview} disabled={savingReview} style={{ width: "100%", background: "#e2e8f0", color: "#0f172a", border: "none", borderRadius: "8px", padding: "12px 14px", fontWeight: 700, fontSize: "14px", cursor: savingReview ? "not-allowed" : "pointer" }}>
              Save
            </button>
          </div>
        </aside>
      )}
    </div>
  );
};

export default StudentEvaluation;
