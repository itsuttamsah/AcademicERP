import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Search,
  RotateCcw,
  Save,
  MessageSquare,
  Award,
  CheckCircle,
  XCircle,
  AlertCircle,
  Inbox,
  User,
} from "lucide-react";
import API_URL from "../../../../config/api";
import { useTeacher } from "../../../../teacher/context/TeacherContext";
import { useSchedule } from "../../../../context/ScheduleContext";
import {
  MobilePageHeader,
  MobileSearchInput,
  MobileSelect,
} from "../../../components";
import type { MobileSelectOption } from "../../../components";

interface StudentRemarkItem {
  id: number;
  serial: number;
  rollNo: string | number;
  regdNo: string;
  name: string;
  className: string;
  sectionName: string;
  om: string | number;
  percentage: string | number;
  result: string;
  gpa: string | number;
  failSubjects: number;
  comment: string;
}

const ClassTeacherRemarks: React.FC = () => {
  const navigate = useNavigate();
  const { token } = useTeacher();
  const { activeYear } = useSchedule();

  const [assignedClasses, setAssignedClasses] = useState<any[]>([]);
  const [selectedClass, setSelectedClass] = useState<string>("");
  const [examTypes, setExamTypes] = useState<any[]>([]);
  const [selectedExam, setSelectedExam] = useState<string>("");
  const [students, setStudents] = useState<StudentRemarkItem[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toastMessage, setToastMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);
  const [tab, setTab] = useState<string>('remarks');

  // Fetch assigned classes
  useEffect(() => {
    if (!token) return;

    const fetchAssignedClasses = async () => {
      try {
        const res = await fetch(`${API_URL}/api/teacher-portal/my-classes?class_teacher_only=true`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (!res.ok) {
          setAssignedClasses([]);
          return;
        }

        const data = await res.json();
        setAssignedClasses(Array.isArray(data) ? data : []);
        if (Array.isArray(data) && data.length > 0) {
          setSelectedClass(`${data[0].class_id}|${data[0].section_id || ""}`);
        } else {
          setSelectedClass("");
        }
      } catch (err) {
        console.error("Failed to load assigned classes", err);
        setAssignedClasses([]);
        setSelectedClass("");
      }
    };

    fetchAssignedClasses();
  }, [token]);

  // Fetch exam types
  useEffect(() => {
    if (!token) return;

    const fetchExamTypes = async () => {
      try {
        const res = await fetch(`${API_URL}/api/exam-types?academic_year=${activeYear || ""}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = await res.json();
          setExamTypes(Array.isArray(data) ? data : []);
          if (Array.isArray(data) && data.length > 0) {
            setSelectedExam(String(data[0].id));
          }
        }
      } catch (err) {
        console.error("Failed to load exam types", err);
        setExamTypes([]);
      }
    };

    fetchExamTypes();
  }, [token, activeYear]);

  // Fetch students, tabulation results, and existing remarks
  useEffect(() => {
    if (!selectedClass || !selectedExam || !token) {
      setStudents([]);
      return;
    }

    const [classId, sectionId] = selectedClass.split("|");
    if (!classId) {
      setStudents([]);
      return;
    }

    const loadStudents = async () => {
      setLoading(true);
      try {
        const qs = new URLSearchParams({ class_id: classId, status: "active" });
        if (sectionId) qs.set("section_id", sectionId);

        const tabulationUrl = `${API_URL}/api/tabulation?class_id=${classId}&exam_id=${selectedExam}&section_id=${
          sectionId || ""
        }`;
        const examRemarksUrl = `${API_URL}/api/teacher-portal/exam-remarks?class_id=${classId}&exam_id=${selectedExam}&section_id=${
          sectionId || ""
        }&academic_year=${activeYear || ""}`;

        const [studentRes, tabulationRes, remarksRes] = await Promise.all([
          fetch(`${API_URL}/api/teacher-portal/students?${qs.toString()}`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch(tabulationUrl, {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch(examRemarksUrl, {
            headers: { Authorization: `Bearer ${token}` },
          }),
        ]);

        if (!studentRes.ok) {
          setStudents([]);
          return;
        }

        const studentsData = await studentRes.json();
        const tabulationData = tabulationRes.ok ? await tabulationRes.json() : { students: [] };
        const remarksData = remarksRes.ok ? await remarksRes.json() : {};

        // Create a map of tabulation results by student_id
        const tabStudents = Array.isArray(tabulationData.students) ? tabulationData.students : [];
        const tabMap: Record<string, any> = {};
        tabStudents.forEach((ts: any) => {
          tabMap[String(ts.student_id)] = ts;
        });

        const mapped: StudentRemarkItem[] = (Array.isArray(studentsData) ? studentsData : []).map(
          (student: any, index: number) => {
            const tabInfo = tabMap[String(student.id)] || {};

            let failCount = 0;
            if (Array.isArray(tabInfo.subjects)) {
              failCount = tabInfo.subjects.filter((sub: any) => sub.result === "Fail").length;
            }

            return {
              id: student.id,
              serial: index + 1,
              rollNo: student.roll_no || "—",
              regdNo: student.registration_no || "—",
              name: `${student.first_name || ""} ${student.last_name || ""}`.trim() || "Unnamed Student",
              className: student.class_name || "",
              sectionName: student.section_name || "",
              om: tabInfo.total_obtained !== undefined && tabInfo.total_obtained !== null ? tabInfo.total_obtained : "—",
              percentage: tabInfo.percentage !== undefined && tabInfo.percentage !== null ? tabInfo.percentage : "—",
              result: tabInfo.result ? String(tabInfo.result).toUpperCase() : "—",
              gpa: tabInfo.gpa !== undefined && tabInfo.gpa !== null ? tabInfo.gpa : "—",
              failSubjects: failCount,
              comment: remarksData[student.id] || "",
            };
          }
        );

        mapped.sort((a, b) => {
          const rollA = parseInt(String(a.rollNo), 10);
          const rollB = parseInt(String(b.rollNo), 10);
          if (!isNaN(rollA) && !isNaN(rollB)) {
            return rollA - rollB;
          }
          return String(a.rollNo).localeCompare(String(b.rollNo), undefined, { numeric: true });
        });

        mapped.forEach((item, idx) => {
          item.serial = idx + 1;
        });

        setStudents(mapped);
      } catch (err) {
        console.error("Failed to load students", err);
        setStudents([]);
      } finally {
        setLoading(false);
      }
    };

    loadStudents();
  }, [selectedClass, selectedExam, token, activeYear]);

  const classOptions: MobileSelectOption[] = useMemo(
    () =>
      assignedClasses.map((item) => ({
        value: `${item.class_id}|${item.section_id || ""}`,
        label: `${item.class_name}${item.section_name ? ` - ${item.section_name}` : ""}`,
      })),
    [assignedClasses]
  );

  const examOptions: MobileSelectOption[] = useMemo(
    () =>
      examTypes.map((exam) => ({
        value: String(exam.id),
        label: exam.display_name || exam.name || exam.exam_name || `Exam ${exam.id}`,
      })),
    [examTypes]
  );

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return students;
    return students.filter((student) => {
      return (
        student.name.toLowerCase().includes(q) ||
        String(student.rollNo).toLowerCase().includes(q) ||
        String(student.regdNo).toLowerCase().includes(q)
      );
    });
  }, [students, search]);

  const handleUpdateComment = (studentId: number, value: string) => {
    setStudents((prev) =>
      prev.map((student) => (student.id === studentId ? { ...student, comment: value } : student))
    );
  };

  const handleReset = () => {
    setStudents((prev) => prev.map((student) => ({ ...student, comment: "" })));
    setToastMessage({ text: "Remarks cleared locally. Click Save to commit.", type: "success" });
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const [classId, sectionId] = selectedClass.split("|");
      const payload = {
        exam_id: selectedExam,
        class_id: classId,
        section_id: sectionId || null,
        academic_year: activeYear,
        remarks: students.map((s) => ({
          student_id: s.id,
          comment: s.comment || "",
        })),
      };

      const res = await fetch(`${API_URL}/api/teacher-portal/exam-remarks`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        setToastMessage({ text: "Class teacher remarks saved successfully!", type: "success" });
      } else {
        const errorData = await res.json().catch(() => ({}));
        setToastMessage({ text: errorData.error || "Failed to save remarks", type: "error" });
      }
    } catch (err) {
      console.error("Failed to save remarks", err);
      setToastMessage({ text: "Failed to save remarks. Please check your connection.", type: "error" });
    } finally {
      setSaving(false);
      setTimeout(() => setToastMessage(null), 3500);
    }
  };

  const selectedExamName = examOptions.find((e) => e.value === selectedExam)?.label || "ClassTeacher Remarks";

  return (
    <div className="mob-dash ctr-page">
      <style>{`
        .ctr-page {
          height: 100vh;
          height: 100dvh;
          display: flex;
          flex-direction: column;
          overflow: hidden;
          background: #f8fafc;
          flex: none;
        }
        .ctr-card {
          background: #ffffff;
          border-radius: 16px;
          padding: 16px;
          margin-bottom: 12px;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.03);
          border: 1px solid #e2e8f0;
          display: flex;
          flex-direction: column;
          gap: 12px;
          position: relative;
          overflow: hidden;
        }
        /* Tab bar styling */
        .np-tabs {
          position: sticky;
          top: 0;
          z-index: 30;
          display: flex;
          gap: 8px;
          padding: 12px 14px 10px;
          overflow-x: auto;
          background: #f8fafc;
        }
        .np-tabs::-webkit-scrollbar { display: none; }
        .np-tab {
          padding: 8px 16px;
          border-radius: 999px;
          font-size: 12.5px;
          font-weight: 700;
          background: var(--gray-bg);
          color: var(--text-mid);
        }
        .np-tab.active {
          background: var(--primary);
          color: #fff;
          box-shadow: 0 5px 12px rgba(19,135,173,.35);
        }
        .ctr-decor-line {
          position: absolute;
          left: 0;
          top: 0;
          bottom: 0;
          width: 4px;
          background: linear-gradient(to bottom, #14b8a6, #0d9488);
        }
        .ctr-student-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 8px;
        }
        .ctr-student-name {
          font-size: 15px;
          font-weight: 800;
          color: #0f172a;
          margin-bottom: 2px;
        }
        .ctr-student-meta {
          font-size: 12px;
          color: #64748b;
          font-weight: 600;
        }
        .ctr-stats-row {
          display: flex;
          gap: 8px;
          flex-wrap: wrap;
          background: #f8fafc;
          padding: 8px 12px;
          border-radius: 10px;
          border: 1px solid #f1f5f9;
        }
        .ctr-stat-item {
          font-size: 11.5px;
          color: #475569;
          font-weight: 600;
        }
        .ctr-stat-item strong {
          color: #0f172a;
          font-weight: 750;
        }
        .ctr-remark-input {
          width: 100%;
          min-height: 56px;
          padding: 10px 12px;
          border: 1.5px solid #cbd5e1;
          border-radius: 10px;
          font-size: 13px;
          color: #0f172a;
          outline: none;
          background: #ffffff;
          resize: vertical;
          font-family: inherit;
          box-sizing: border-box;
          transition: border-color 0.2s ease;
        }
        .ctr-remark-input:focus {
          border-color: #0d9488;
          box-shadow: 0 0 0 3px rgba(13, 148, 136, 0.12);
        }
        .ctr-badge-pass {
          background: #ecfdf5;
          color: #15803d;
          font-size: 11px;
          font-weight: 750;
          padding: 3px 8px;
          border-radius: 12px;
        }
        .ctr-badge-fail {
          background: #fef2f2;
          color: #dc2626;
          font-size: 11px;
          font-weight: 750;
          padding: 3px 8px;
          border-radius: 12px;
        }
      `}</style>

      {/* Header controls Zone */}
      <div style={{ flexShrink: 0, position: "relative", zIndex: 40 }}>
        <MobilePageHeader
          title="ClassTeacher Remarks"
          subtitle={selectedExamName}
          onBack={() => navigate("/mobile-app/dashboard")}
          rightAction={
            students.length > 0 && (
              <button
                onClick={handleSave}
                disabled={saving}
                style={{
                  background: "#ffffff",
                  color: "#0f766e",
                  border: "none",
                  borderRadius: "10px",
                  padding: "6px 12px",
                  fontSize: "12.5px",
                  fontWeight: "750",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: "4px",
                  boxShadow: "0 2px 6px rgba(0,0,0,0.1)",
                }}
              >
                <Save size={14} />
                {saving ? "Saving…" : "Save"}
              </button>
            )
          }
          stickyControls={
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              <div style={{ display: "flex", gap: "10px", width: "100%", boxSizing: "border-box" }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <MobileSelect
                    options={classOptions}
                    value={selectedClass}
                    onChange={setSelectedClass}
                    placeholder="Select Class"
                    label="Class & Section"
                  />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <MobileSelect
                    options={examOptions}
                    value={selectedExam}
                    onChange={setSelectedExam}
                    placeholder="Select Exam"
                    label="Exam Type"
                  />
                </div>
              </div>

              {students.length > 0 && (
                <MobileSearchInput
                  value={search}
                  onChange={setSearch}
                  placeholder="Search student by name or roll no…"
                />
              )}
            </div>
          }
        />
        {/* Tab Bar – single Remarks tab */}
        <div className="np-tabs" style={{ position: 'sticky', top: 0, zIndex: 30, background: '#f8fafc' }}>
          <button
            className={`np-tab${tab === 'remarks' ? ' active' : ''}`}
            onClick={() => setTab('remarks')}
            style={{
              padding: '8px 16px',
              borderRadius: '999px',
              fontSize: '12.5px',
              fontWeight: 700,
              background: tab === 'remarks' ? 'var(--primary)' : 'var(--gray-bg)',
              color: tab === 'remarks' ? '#fff' : 'var(--text-mid)',
              boxShadow: tab === 'remarks' ? '0 5px 12px rgba(19,135,173,.35)' : 'none',
            }}
          >
            Remarks
          </button>
        </div>
      </div>

      {/* Toast message popup */}
      {toastMessage && (
        <div
          style={{
            position: "fixed",
            bottom: "24px",
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 99999,
            background: toastMessage.type === "success" ? "#0f766e" : "#dc2626",
            color: "#ffffff",
            padding: "10px 18px",
            borderRadius: "12px",
            fontSize: "13px",
            fontWeight: "700",
            boxShadow: "0 10px 25px rgba(0,0,0,0.2)",
            display: "flex",
            alignItems: "center",
            gap: "8px",
            maxWidth: "90%",
            textAlign: "center",
          }}
        >
          {toastMessage.type === "success" ? <CheckCircle size={16} /> : <AlertCircle size={16} />}
          {toastMessage.text}
        </div>
      )}

      {/* Scrollable list */}
      <div
        style={{
          flex: 1,
          overflowY: "auto",
          WebkitOverflowScrolling: "touch",
          padding: "16px",
        }}
      >
        {/* Conditional content based on selected tab */}
        {tab === 'remarks' && (
          loading ? (
            <div style={{ padding: "40px", textAlign: "center", color: "#64748b", fontSize: "14px" }}>
              Loading students & remarks...
            </div>
          ) : classOptions.length === 0 ? (
            <div style={{ padding: "56px 24px", textAlign: "center", color: "#94a3b8" }}>
              <Inbox size={56} color="#cbd5e1" style={{ margin: "0 auto 16px" }} />
              <div style={{ fontSize: "15px", fontWeight: "700", color: "#64748b" }}>
                No Class Assignment
              </div>
              <div style={{ fontSize: "12.5px", marginTop: "6px" }}>
                You have not been assigned as a class teacher for any section.
              </div>
            </div>
          ) : !selectedExam ? (
            <div style={{ padding: "56px 24px", textAlign: "center", color: "#94a3b8" }}>
              <Inbox size={56} color="#cbd5e1" style={{ margin: "0 auto 16px" }} />
              <div style={{ fontSize: "15px", fontWeight: "700", color: "#64748b" }}>
                Select Exam Type
              </div>
              <div style={{ fontSize: "12.5px", marginTop: "6px" }}>
                Choose an exam to enter and manage class teacher remarks.
              </div>
            </div>
          ) : filteredStudents.length === 0 ? (
            <div style={{ padding: "56px 24px", textAlign: "center", color: "#94a3b8" }}>
              <Inbox size={56} color="#cbd5e1" style={{ margin: "0 auto 16px" }} />
              <div style={{ fontSize: "15px", fontWeight: "700", color: "#64748b" }}>
                No students found
              </div>
              <div style={{ fontSize: "12.5px", marginTop: "6px" }}>
                No active students found in this class section for {selectedExamName}.
              </div>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column" }}>
              {filteredStudents.map((student) => (
                <div className="ctr-card" key={student.id}>
                  <div className="ctr-decor-line" />

                  {/* Student header info */}
                  <div className="ctr-student-header">
                    <div>
                      <div className="ctr-student-name">
                        {student.serial}. {student.name}
                      </div>
                      <div className="ctr-student-meta">
                        Roll No: <strong>{student.rollNo}</strong> • Reg No: <strong>{student.regdNo}</strong>
                      </div>
                    </div>

                    {student.result && student.result !== "—" && (
                      <span className={student.result === "PASS" ? "ctr-badge-pass" : "ctr-badge-fail"}>
                        {student.result}
                      </span>
                    )}
                  </div>

                  {/* Exam summary stats */}
                  <div className="ctr-stats-row">
                    <div className="ctr-stat-item">
                      Obtained: <strong>{student.om}</strong>
                    </div>
                    <div className="ctr-stat-item">
                      Percentage: <strong>{student.percentage !== "—" ? `${student.percentage}%` : "—"}</strong>
                    </div>
                    <div className="ctr-stat-item">
                      GPA: <strong>{student.gpa}</strong>
                    </div>
                    {student.failSubjects > 0 && (
                      <div className="ctr-stat-item" style={{ color: "#dc2626" }}>
                        Fails: <strong>{student.failSubjects}</strong>
                      </div>
                    )}
                  </div>

                  {/* Remark Text Input */}
                  <div>
                    <label
                      style={{
                        display: "block",
                        fontSize: "11.5px",
                        fontWeight: 700,
                        color: "#475569",
                        marginBottom: "4px",
                      }}
                    >
                      Teacher Remarks:
                    </label>
                    <textarea
                      className="ctr-remark-input"
                      value={student.comment}
                      onChange={(e) => handleUpdateComment(student.id, e.target.value)}
                      placeholder="Enter remark for report card (e.g., Excellent performance, Keep it up)..."
                    />
                  </div>
                </div>
              ))}
            </div>
          )
        )}
      </div>
    </div>
  );
};

export default ClassTeacherRemarks;
