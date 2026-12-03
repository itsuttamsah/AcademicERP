import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Star,
  Trash2,
  Plus,
  X,
  ChevronDown,
  ChevronUp,
  BookOpen,
  Edit3,
  CheckCircle,
  XCircle,
  AlertCircle,
  Search,
} from "lucide-react";
import API_URL from "../../../../config/api";
import { useTeacher } from "../../../../teacher/context/TeacherContext";
import {
  MobilePageHeader,
  MobileSearchInput,
  MobileSelect,
  MobileButton,
  MobileBadge,
} from "../../../components";
import type { MobileSelectOption } from "../../../components";
import { confirmDialog, alertDialog } from '@/components/ConfirmDialog';

/* ─────────────────────────── types ──────────────────────────── */

interface ClassSection {
  class_id: number;
  section_id: number | null;
  class_name: string;
  section_name: string | null;
}

interface Student {
  id: number;
  first_name: string;
  last_name: string;
  roll_no: string | number;
  registration_no: string;
  photo: string;
  gender: string;
}

interface Subject {
  id: number;
  subject_name: string;
}

interface Remark {
  id: number;
  student_id: number;
  remark: string;
  remark_for: "merit" | "demerit" | "others";
  category: string;
  subject_id: number;
  subject_name: string;
  points: number | null;
  created_at: string;
  teacher_first: string;
  teacher_last: string;
}

/* ────────────────────── helper components ────────────────────── */

const REMARK_FOR_OPTIONS: MobileSelectOption[] = [
  { value: "merit", label: "Merit ✦" },
  { value: "demerit", label: "Demerit ✗" },
  { value: "others", label: "Others" },
];

const remarkBadge = (rf: string) => {
  if (rf === "merit")
    return (
      <span
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: "3px",
          padding: "2px 8px",
          borderRadius: "20px",
          fontSize: "11px",
          fontWeight: "700",
          background: "#dcfce7",
          color: "#15803d",
        }}
      >
        <CheckCircle size={10} /> Merit
      </span>
    );
  if (rf === "demerit")
    return (
      <span
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: "3px",
          padding: "2px 8px",
          borderRadius: "20px",
          fontSize: "11px",
          fontWeight: "700",
          background: "#fee2e2",
          color: "#b91c1c",
        }}
      >
        <XCircle size={10} /> Demerit
      </span>
    );
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "3px",
        padding: "2px 8px",
        borderRadius: "20px",
        fontSize: "11px",
        fontWeight: "700",
        background: "#f1f5f9",
        color: "#475569",
      }}
    >
      <AlertCircle size={10} /> Others
    </span>
  );
};

const fmtDate = (s: string) => {
  if (!s) return "";
  return new Date(s).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

/* ────────────────────────── main page ───────────────────────── */

const StudentRemarksPage: React.FC = () => {
  const navigate = useNavigate();
  const { token } = useTeacher();

  /* ── step 1: class + student selection ── */
  const [classSections, setClassSections] = useState<ClassSection[]>([]);
  const [selectedCS, setSelectedCS] = useState("");
  const [students, setStudents] = useState<Student[]>([]);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);

  /* ── step 2: remarks + form ── */
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [remarks, setRemarks] = useState<Remark[]>([]);
  const [loadingRemarks, setLoadingRemarks] = useState(false);

  /* form */
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formSubjectId, setFormSubjectId] = useState("");
  const [formRemarkFor, setFormRemarkFor] = useState("others");
  const [formPoints, setFormPoints] = useState("");
  const [formText, setFormText] = useState("");
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  /* ── load classes ── */
  useEffect(() => {
    if (!token) return;
    fetch(`${API_URL}/api/teacher-portal/my-teaching-classes`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => setClassSections(Array.isArray(d) ? d : []))
      .catch(() => setClassSections([]));
  }, [token]);

  /* ── load students when class selected ── */
  useEffect(() => {
    if (!selectedCS) {
      setStudents([]);
      setSelectedStudent(null);
      return;
    }
    setSelectedStudent(null);
    const [classId, sectionId] = selectedCS.split("|");
    setLoadingStudents(true);
    const qs = new URLSearchParams({
      class_id: classId,
      ...(sectionId ? { section_id: sectionId } : {}),
    });
    fetch(`${API_URL}/api/teacher-portal/students?${qs}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => setStudents(Array.isArray(d) ? d : []))
      .catch(() => setStudents([]))
      .finally(() => setLoadingStudents(false));
  }, [selectedCS, token]);

  /* ── load subjects + remarks when student selected ── */
  useEffect(() => {
    if (!selectedStudent || !selectedCS) return;
    const [classId, sectionId] = selectedCS.split("|");

    /* subjects */
    const qs = new URLSearchParams({
      class_id: classId,
      ...(sectionId ? { section_id: sectionId } : {}),
    });
    fetch(`${API_URL}/api/teacher-portal/my-subjects?${qs}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => setSubjects(Array.isArray(d) ? d : []))
      .catch(() => setSubjects([]));

    /* remarks */
    setLoadingRemarks(true);
    fetch(
      `${API_URL}/api/teacher-portal/remarks?student_id=${selectedStudent.id}`,
      { headers: { Authorization: `Bearer ${token}` } },
    )
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => setRemarks(Array.isArray(d) ? d : []))
      .catch(() => setRemarks([]))
      .finally(() => setLoadingRemarks(false));
  }, [selectedStudent, selectedCS, token]);

  /* ── derived ── */
  const csOptions: MobileSelectOption[] = classSections.map((cs) => ({
    value: `${cs.class_id}|${cs.section_id || ""}`,
    label: `${cs.class_name}${cs.section_name ? ` - ${cs.section_name}` : ""}`,
  }));

  const subjectOptions: MobileSelectOption[] = subjects.map((s) => ({
    value: String(s.id),
    label: s.subject_name,
  }));

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        `${s.first_name} ${s.last_name}`.toLowerCase().includes(q) ||
        String(s.roll_no).includes(q) ||
        String(s.registration_no).toLowerCase().includes(q),
    );
  }, [students, search]);

  /* ── form helpers ── */
  const resetForm = () => {
    setFormSubjectId("");
    setFormRemarkFor("others");
    setFormPoints("");
    setFormText("");
    setFormError("");
    setEditingId(null);
    setShowForm(false);
  };

  const startEdit = (r: Remark) => {
    setFormSubjectId(String(r.subject_id));
    setFormRemarkFor(r.remark_for);
    setFormPoints(r.points != null ? String(r.points) : "");
    setFormText(r.remark);
    setFormError("");
    setEditingId(r.id);
    setShowForm(true);
  };

  const handleSubmit = async () => {
    if (!formText.trim()) {
      setFormError("Remark text is required.");
      return;
    }
    if (!formSubjectId) {
      setFormError("Please select a subject.");
      return;
    }
    if (!selectedStudent) return;

    setSubmitting(true);
    setFormError("");

    const body = {
      student_id: selectedStudent.id,
      remark: formText.trim(),
      subject_id: Number(formSubjectId),
      remark_for: formRemarkFor,
      points: formPoints ? Number(formPoints) : undefined,
      category: "general",
    };

    try {
      const url = editingId
        ? `${API_URL}/api/teacher-portal/remarks/${editingId}`
        : `${API_URL}/api/teacher-portal/remarks`;
      const method = editingId ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save remark");

      /* refresh remarks */
      const fresh = await fetch(
        `${API_URL}/api/teacher-portal/remarks?student_id=${selectedStudent.id}`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      const freshData = fresh.ok ? await fresh.json() : [];
      setRemarks(Array.isArray(freshData) ? freshData : []);
      resetForm();
    } catch (e: any) {
      setFormError(e.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!await confirmDialog("Delete this remark?")) return;
    try {
      await fetch(`${API_URL}/api/teacher-portal/remarks/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      setRemarks((prev) => prev.filter((r) => r.id !== id));
    } catch {
      alert("Failed to delete remark.");
    }
  };

  /* ────────────────────── render ─────────────────────────────── */

  return (
    <div className="mob-dash sr-page">
      <style>{`
        .sr-page {
          height: 100vh;
          height: 100dvh;
          display: flex;
          flex-direction: column;
          overflow: hidden;
          background: #f8fafc;
          flex: none;
        }
      `}</style>

      {/* ── FROZEN HEADER ── */}
      <div style={{ flexShrink: 0, position: "relative", zIndex: 40 }}>
        <MobilePageHeader
          title="Student Remarks"
          subtitle={
            selectedStudent
              ? `${selectedStudent.first_name} ${selectedStudent.last_name}`
              : "Select a class & student"
          }
          onBack={() =>
            selectedStudent
              ? setSelectedStudent(null)
              : navigate("/mobile-app/dashboard")
          }
          stickyControls={
            <>
              {/* Class selector */}
              <MobileSelect
                options={csOptions}
                value={selectedCS}
                onChange={(v) => {
                  setSelectedCS(v);
                  setSelectedStudent(null);
                  setSearch("");
                }}
                placeholder="Select Class-Section"
              />

              {/* Search (only if on student-picker step) */}
              {selectedCS && !selectedStudent && (
                <MobileSearchInput
                  value={search}
                  onChange={setSearch}
                  placeholder="Search student name, roll no…"
                />
              )}

              {/* If student selected: summary bar */}
              {selectedStudent && (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    paddingTop: "6px",
                    borderTop: "1px solid #f1f5f9",
                  }}
                >
                  <span
                    style={{
                      fontSize: "13px",
                      fontWeight: "700",
                      color: "#475569",
                    }}
                  >
                    {remarks.length} Remark
                    {remarks.length !== 1 ? "s" : ""}
                  </span>
                  <MobileButton
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      resetForm();
                      setShowForm(true);
                    }}
                  >
                    Add Remark
                  </MobileButton>
                </div>
              )}
            </>
          }
        />
      </div>

      {/* ── SCROLLABLE BODY ── */}
      <div
        style={{
          flex: 1,
          overflowY: "auto",
          WebkitOverflowScrolling: "touch",
          padding: "4px 0 24px",
        }}
      >
        {/* ── No class selected ── */}
        {!selectedCS && (
          <div
            style={{
              padding: "48px 24px",
              textAlign: "center",
              color: "#94a3b8",
            }}
          >
            <BookOpen
              size={48}
              color="#cbd5e1"
              style={{ margin: "0 auto 12px" }}
            />
            <div style={{ fontSize: "14px", fontWeight: "600" }}>
              Select a class to begin
            </div>
          </div>
        )}

        {/* ── Student picker ── */}
        {selectedCS && !selectedStudent && (
          <>
            {loadingStudents ? (
              <div
                style={{
                  padding: "30px",
                  textAlign: "center",
                  color: "#64748b",
                  fontSize: "13.5px",
                }}
              >
                Loading students…
              </div>
            ) : filteredStudents.length === 0 ? (
              <div
                style={{
                  padding: "30px",
                  textAlign: "center",
                  color: "#64748b",
                  fontSize: "13.5px",
                }}
              >
                No students found.
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column" }}>
                {filteredStudents.map((s, idx) => {
                  const photoUrl = s.photo
                    ? s.photo.startsWith("http")
                      ? s.photo
                      : `${API_URL}${s.photo}`
                    : "";
                  return (
                    <div
                      key={s.id}
                      onClick={() => {
                        setSelectedStudent(s);
                        setSearch("");
                      }}
                      style={{
                        background: idx % 2 === 0 ? "#ffffff" : "#f3f4f6",
                        borderBottom: "1px solid #e2e8f0",
                        padding: "12px 16px",
                        display: "flex",
                        alignItems: "center",
                        gap: "12px",
                        cursor: "pointer",
                      }}
                    >
                      {photoUrl ? (
                        <img
                          src={photoUrl}
                          alt=""
                          style={{
                            width: "42px",
                            height: "42px",
                            borderRadius: "50%",
                            objectFit: "cover",
                            flexShrink: 0,
                          }}
                        />
                      ) : (
                        <img
                          src={
                            (s.gender || "").toLowerCase() === "female"
                              ? "/assets/Student-Girl-Icon.png"
                              : "/assets/Student-Boy-Icon.png"
                          }
                          alt=""
                          style={{
                            width: "42px",
                            height: "42px",
                            borderRadius: "50%",
                            objectFit: "cover",
                            flexShrink: 0,
                          }}
                        />
                      )}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div
                          style={{
                            fontWeight: "700",
                            fontSize: "14px",
                            color: "#0b3154",
                          }}
                        >
                          {s.first_name} {s.last_name}
                        </div>
                        <div
                          style={{
                            fontSize: "12px",
                            color: "#94a3b8",
                            marginTop: "2px",
                          }}
                        >
                          Roll: #{s.roll_no} • SID: {s.registration_no || "—"}
                        </div>
                      </div>
                      <ChevronDown size={16} color="#94a3b8" />
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}

        {/* ── Remarks list for selected student ── */}
        {selectedStudent && !showForm && (
          <>
            {/* Student card at top of scroll area */}
            <div
              style={{
                margin: "12px 16px",
                padding: "14px 16px",
                background: "#ffffff",
                borderRadius: "14px",
                boxShadow: "0 2px 10px rgba(0,0,0,0.06)",
                display: "flex",
                alignItems: "center",
                gap: "14px",
              }}
            >
              {(() => {
                const photoUrl = selectedStudent.photo
                  ? selectedStudent.photo.startsWith("http")
                    ? selectedStudent.photo
                    : `${API_URL}${selectedStudent.photo}`
                  : "";
                return photoUrl ? (
                  <img
                    src={photoUrl}
                    alt=""
                    style={{
                      width: "52px",
                      height: "52px",
                      borderRadius: "50%",
                      objectFit: "cover",
                      flexShrink: 0,
                    }}
                  />
                ) : (
                  <img
                    src={
                      (selectedStudent.gender || "").toLowerCase() === "female"
                        ? "/assets/Student-Girl-Icon.png"
                        : "/assets/Student-Boy-Icon.png"
                    }
                    alt=""
                    style={{
                      width: "52px",
                      height: "52px",
                      borderRadius: "50%",
                      objectFit: "cover",
                      flexShrink: 0,
                    }}
                  />
                );
              })()}
              <div>
                <div
                  style={{
                    fontWeight: "800",
                    fontSize: "15px",
                    color: "#0b3154",
                  }}
                >
                  {selectedStudent.first_name} {selectedStudent.last_name}
                </div>
                <div style={{ fontSize: "12px", color: "#94a3b8" }}>
                  Roll #{selectedStudent.roll_no} •{" "}
                  {selectedStudent.registration_no}
                </div>
              </div>
            </div>

            {loadingRemarks ? (
              <div
                style={{
                  padding: "30px",
                  textAlign: "center",
                  color: "#64748b",
                  fontSize: "13.5px",
                }}
              >
                Loading remarks…
              </div>
            ) : remarks.length === 0 ? (
              <div
                style={{
                  padding: "40px 24px",
                  textAlign: "center",
                  color: "#94a3b8",
                }}
              >
                <Star
                  size={40}
                  color="#e2e8f0"
                  style={{ margin: "0 auto 10px" }}
                />
                <div
                  style={{
                    fontSize: "14px",
                    fontWeight: "600",
                    color: "#64748b",
                  }}
                >
                  No remarks yet
                </div>
                <div style={{ fontSize: "12px", marginTop: "6px" }}>
                  Tap "Add Remark" to write one
                </div>
              </div>
            ) : (
              <div
                style={{ display: "flex", flexDirection: "column", gap: "0" }}
              >
                {remarks.map((r, idx) => (
                  <div
                    key={r.id}
                    style={{
                      background: idx % 2 === 0 ? "#ffffff" : "#f8fafc",
                      borderBottom: "1px solid #e2e8f0",
                      padding: "14px 16px",
                    }}
                  >
                    {/* Top row: type badge + subject + points */}
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        marginBottom: "8px",
                        flexWrap: "wrap",
                        gap: "6px",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "6px",
                          flexWrap: "wrap",
                        }}
                      >
                        {remarkBadge(r.remark_for)}
                        {r.subject_name && (
                          <span
                            style={{
                              fontSize: "11px",
                              fontWeight: "600",
                              color: "#2563eb",
                              background: "#eff6ff",
                              padding: "2px 7px",
                              borderRadius: "20px",
                            }}
                          >
                            {r.subject_name}
                          </span>
                        )}
                        {r.points != null && (
                          <span
                            style={{
                              fontSize: "11px",
                              fontWeight: "700",
                              color: "#f59e0b",
                              background: "#fffbeb",
                              padding: "2px 7px",
                              borderRadius: "20px",
                            }}
                          >
                            ★ {r.points} pts
                          </span>
                        )}
                      </div>
                      {/* Actions */}
                      <div style={{ display: "flex", gap: "6px" }}>
                        <button
                          onClick={() => startEdit(r)}
                          style={{
                            background: "#f1f5f9",
                            border: "none",
                            borderRadius: "8px",
                            padding: "5px 8px",
                            cursor: "pointer",
                            color: "#475569",
                            display: "flex",
                            alignItems: "center",
                          }}
                        >
                          <Edit3 size={13} />
                        </button>
                        <button
                          onClick={() => handleDelete(r.id)}
                          style={{
                            background: "#fee2e2",
                            border: "none",
                            borderRadius: "8px",
                            padding: "5px 8px",
                            cursor: "pointer",
                            color: "#b91c1c",
                            display: "flex",
                            alignItems: "center",
                          }}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>

                    {/* Remark text */}
                    <div
                      style={{
                        fontSize: "13.5px",
                        color: "#1e293b",
                        lineHeight: "1.5",
                        marginBottom: "6px",
                      }}
                    >
                      {r.remark}
                    </div>

                    {/* Date */}
                    <div style={{ fontSize: "11px", color: "#94a3b8" }}>
                      {fmtDate(r.created_at)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {/* ── Add / Edit Remark Form ── */}
        {selectedStudent && showForm && (
          <div style={{ padding: "16px" }}>
            {/* Form card */}
            <div
              style={{
                background: "#ffffff",
                borderRadius: "16px",
                boxShadow: "0 4px 20px rgba(0,0,0,0.08)",
                overflow: "hidden",
              }}
            >
              {/* Header */}
              <div
                style={{
                  padding: "14px 18px",
                  background: "linear-gradient(135deg,#0d9488,#0f766e)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <span
                  style={{
                    fontWeight: "800",
                    color: "#fff",
                    fontSize: "15px",
                  }}
                >
                  {editingId ? "Edit Remark" : "New Remark"}
                </span>
                <button
                  onClick={resetForm}
                  style={{
                    background: "rgba(255,255,255,0.2)",
                    border: "none",
                    borderRadius: "8px",
                    padding: "4px 8px",
                    color: "#fff",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                  }}
                >
                  <X size={16} />
                </button>
              </div>

              {/* Body */}
              <div
                style={{
                  padding: "18px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "14px",
                }}
              >
                {/* Subject */}
                <div>
                  <label
                    style={{
                      display: "block",
                      fontSize: "11px",
                      fontWeight: "700",
                      color: "#475569",
                      marginBottom: "5px",
                    }}
                  >
                    SUBJECT *
                  </label>
                  <MobileSelect
                    options={subjectOptions}
                    value={formSubjectId}
                    onChange={setFormSubjectId}
                    placeholder="Select subject"
                  />
                </div>

                {/* Remark For + Points row */}
                <div style={{ display: "flex", gap: "10px" }}>
                  <div style={{ flex: 1 }}>
                    <label
                      style={{
                        display: "block",
                        fontSize: "11px",
                        fontWeight: "700",
                        color: "#475569",
                        marginBottom: "5px",
                      }}
                    >
                      TYPE
                    </label>
                    <MobileSelect
                      options={REMARK_FOR_OPTIONS}
                      value={formRemarkFor}
                      onChange={setFormRemarkFor}
                      placeholder="Type"
                    />
                  </div>
                  <div style={{ width: "90px", flexShrink: 0 }}>
                    <label
                      style={{
                        display: "block",
                        fontSize: "11px",
                        fontWeight: "700",
                        color: "#475569",
                        marginBottom: "5px",
                      }}
                    >
                      POINTS (1-10)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={formPoints}
                      onChange={(e) => setFormPoints(e.target.value)}
                      placeholder="—"
                      style={{
                        width: "100%",
                        padding: "9px 10px",
                        border: "1.5px solid #e2e8f0",
                        borderRadius: "10px",
                        fontSize: "13.5px",
                        color: "#0f172a",
                        outline: "none",
                        boxSizing: "border-box",
                      }}
                    />
                  </div>
                </div>

                {/* Remark Text */}
                <div>
                  <label
                    style={{
                      display: "block",
                      fontSize: "11px",
                      fontWeight: "700",
                      color: "#475569",
                      marginBottom: "5px",
                    }}
                  >
                    REMARK *
                  </label>
                  <textarea
                    rows={4}
                    value={formText}
                    onChange={(e) => setFormText(e.target.value)}
                    placeholder="Write your remark here…"
                    style={{
                      width: "100%",
                      padding: "10px 12px",
                      border: "1.5px solid #e2e8f0",
                      borderRadius: "10px",
                      fontSize: "13.5px",
                      color: "#0f172a",
                      resize: "none",
                      outline: "none",
                      boxSizing: "border-box",
                      fontFamily: "inherit",
                      lineHeight: "1.5",
                    }}
                  />
                </div>

                {/* Error */}
                {formError && (
                  <div
                    style={{
                      padding: "10px 12px",
                      background: "#fee2e2",
                      borderRadius: "8px",
                      fontSize: "12.5px",
                      color: "#b91c1c",
                      fontWeight: "600",
                    }}
                  >
                    {formError}
                  </div>
                )}

                {/* Actions */}
                <div style={{ display: "flex", gap: "10px" }}>
                  <MobileButton
                    variant="outline"
                    fullWidth
                    onClick={resetForm}
                    disabled={submitting}
                  >
                    Cancel
                  </MobileButton>
                  <MobileButton
                    variant="secondary"
                    fullWidth
                    isLoading={submitting}
                    onClick={handleSubmit}
                  >
                    {editingId ? "Save Changes" : "Add Remark"}
                  </MobileButton>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default StudentRemarksPage;
