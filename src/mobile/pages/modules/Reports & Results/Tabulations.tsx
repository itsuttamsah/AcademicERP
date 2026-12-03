import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  BarChart3,
  Search,
  ChevronDown,
  ChevronUp,
  Award,
  AlertCircle,
  Inbox,
  CheckCircle,
  XCircle,
  Layers,
  BookOpen,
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
import { calculateTabulation } from "../../../../pages/ExaminationManagement/TabulationChart/TabulationService";

const Tabulations: React.FC = () => {
  const navigate = useNavigate();
  const { token } = useTeacher();
  const { activeYear } = useSchedule();

  const [assignedClass, setAssignedClass] = useState<any>(null);
  const [loadingClass, setLoadingClass] = useState(true);

  const [examTypes, setExamTypes] = useState<any[]>([]);
  const [selectedExamId, setSelectedExamId] = useState("");
  const [grades, setGrades] = useState<any[]>([]);
  const [divisions, setDivisions] = useState<any[]>([]);
  const [config, setConfig] = useState<any>({});

  const [generating, setGenerating] = useState(false);
  const [tabulationResults, setTabulationResults] = useState<any[]>([]);
  const [subjectsList, setSubjectsList] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [expandedStudentId, setExpandedStudentId] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // 1. Load teacher's assigned class (class teacher only)
  useEffect(() => {
    const fetchClass = async () => {
      setLoadingClass(true);
      try {
        const res = await fetch(`${API_URL}/api/teacher-portal/my-classes?class_teacher_only=true`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const classes = await res.json();
          if (Array.isArray(classes) && classes.length > 0) {
            setAssignedClass(classes[0]);
          } else {
            setAssignedClass(null);
          }
        }
      } catch (err) {
        console.error("Failed to load assigned class", err);
      } finally {
        setLoadingClass(false);
      }
    };

    if (token) fetchClass();
  }, [token]);

  // 2. Load exam types, grades, divisions, config
  useEffect(() => {
    const fetchInitial = async () => {
      if (!token) return;
      try {
        const headers = { Authorization: `Bearer ${token}` };
        const [resExams, gRes, dRes, cRes] = await Promise.all([
          fetch(`${API_URL}/api/exam-types?academic_year=${activeYear || ""}`, { headers }),
          fetch(`${API_URL}/api/grades`, { headers }),
          fetch(`${API_URL}/api/divisions`, { headers }),
          fetch(`${API_URL}/api/exam-setup/general-config`, { headers }),
        ]);

        if (resExams.ok) {
          const examsData = await resExams.json();
          const list = Array.isArray(examsData) ? examsData : [];
          setExamTypes(list);
          if (list.length > 0) {
            const firstPublished = list.find(
              (e: any) =>
                e.is_marks_published === 1 ||
                e.is_marks_published === true ||
                e.is_marks_published === "1",
            );
            setSelectedExamId(String((firstPublished || list[0]).id));
          }
        }
        if (gRes.ok) setGrades(await gRes.json());
        if (dRes.ok) setDivisions(await dRes.json());
        if (cRes.ok) {
          const cfg = await cRes.json();
          setConfig(Array.isArray(cfg) ? cfg[0] : cfg);
        }
      } catch (err) {
        console.error("Initial fetch failed", err);
      }
    };

    fetchInitial();
  }, [token, activeYear]);

  // 3. Generate tabulation automatically when exam or class changes
  useEffect(() => {
    const fetchTabulation = async () => {
      if (!assignedClass || !selectedExamId || !token) {
        setTabulationResults([]);
        return;
      }

      setGenerating(true);
      setErrorMessage(null);
      setTabulationResults([]);

      // Enforce published marks condition
      const currentExamObj = examTypes.find(
        (e) => String(e.id) === String(selectedExamId),
      );
      const isPublished = Boolean(
        currentExamObj &&
          (currentExamObj.is_marks_published === 1 ||
            currentExamObj.is_marks_published === true ||
            currentExamObj.is_marks_published === "1"),
      );

      if (!isPublished) {
        const examName =
          currentExamObj?.display_name ||
          currentExamObj?.name ||
          "this exam";
        setErrorMessage(
          `Marks for "${examName}" have not been published yet. Tabulation will be generated only after "Publish Marks" is clicked at Exam Type.`,
        );
        setGenerating(false);
        return;
      }

      const classId = assignedClass.class_id;
      const sectionId = assignedClass.section_id || "";

      try {
        const headers = { Authorization: `Bearer ${token}` };

        // Access & publication gate check (enforcing platform=mobile)
        const accessRes = await fetch(
          `${API_URL}/api/teacher-portal/tabulation-access?exam_type_id=${selectedExamId}&class_id=${classId}&section_id=${sectionId}&platform=mobile`,
          { headers }
        );
        const access = accessRes.ok ? await accessRes.json() : { allowed: false, reason: "error" };

        if (!access.allowed) {
          setErrorMessage(
            access.reason === "not_published"
              ? "Marks for this exam have not been published yet. Tabulation will be generated only after 'Publish Marks' is clicked at Exam Type."
              : "Tabulation is only available to the assigned class teacher."
          );
          setGenerating(false);
          return;
        }

        let studentUrl = `${API_URL}/api/teacher-portal/students?class_id=${classId}&status=active&academic_year=${activeYear || ""}`;
        if (sectionId) studentUrl += `&section_id=${sectionId}`;

        const [sRes, msRes, emRes, attRes] = await Promise.all([
          fetch(studentUrl, { headers }),
          fetch(`${API_URL}/api/mark-setups?class_id=${classId}&exam_type_id=${selectedExamId}&section_id=${sectionId || ""}`, { headers }),
          fetch(`${API_URL}/api/mark-entries?class_id=${classId}&exam_type_id=${selectedExamId}&section_id=${sectionId || ""}`, { headers }),
          fetch(`${API_URL}/api/exam-attendance/bulk-summary?exam_type_id=${selectedExamId}&class_id=${classId}&section_id=${sectionId || ""}`, { headers }),
        ]);

        const studentData = sRes.ok ? await sRes.json() : [];
        const msData = msRes.ok ? await msRes.json() : null;
        const emData = emRes.ok ? await emRes.json() : [];
        const attData = attRes.ok ? await attRes.json() : [];

        if (!msData) {
          setErrorMessage("Mark setup has not been configured for this class and exam.");
          setGenerating(false);
          return;
        }

        setSubjectsList(Array.isArray(msData.details) ? msData.details : []);
        const calculated = calculateTabulation(config, studentData, msData, emData, grades, divisions, attData);
        setTabulationResults(Array.isArray(calculated) ? calculated : []);
      } catch (err) {
        console.error("Tabulation fetch failed", err);
        setErrorMessage("Failed to calculate tabulation data.");
      } finally {
        setGenerating(false);
      }
    };

    fetchTabulation();
  }, [assignedClass, selectedExamId, token, activeYear, config, grades, divisions]);

  const examOptions: MobileSelectOption[] = useMemo(
    () =>
      examTypes.map((exam) => ({
        value: String(exam.id),
        label: exam.display_name || exam.name || exam.exam_name || `Exam ${exam.id}`,
      })),
    [examTypes]
  );

  const filteredResults = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return tabulationResults;
    return tabulationResults.filter((res) => {
      const name = `${res.student?.first_name || ""} ${res.student?.last_name || ""}`.toLowerCase();
      const roll = String(res.student?.roll_no || "").toLowerCase();
      const regd = String(res.student?.registration_no || "").toLowerCase();
      return name.includes(q) || roll.includes(q) || regd.includes(q);
    });
  }, [tabulationResults, search]);

  const selectedExamName = examOptions.find((e) => e.value === selectedExamId)?.label || "Tabulation Chart";
  const classLabel = assignedClass
    ? `${assignedClass.class_name}${assignedClass.section_name ? ` - ${assignedClass.section_name}` : ""}`
    : "No Class";

  const toggleStudent = (id: number) => {
    setExpandedStudentId((prev) => (prev === id ? null : id));
  };

  return (
    <div className="mob-dash tab-page">
      <style>{`
        .tab-page {
          height: 100vh;
          height: 100dvh;
          display: flex;
          flex-direction: column;
          overflow: hidden;
          background: #f8fafc;
          flex: none;
        }
        .tab-card {
          background: #ffffff;
          border-radius: 16px;
          padding: 16px;
          margin-bottom: 12px;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.03);
          border: 1px solid #e2e8f0;
          display: flex;
          flex-direction: column;
          gap: 10px;
          position: relative;
          overflow: hidden;
        }
        .tab-decor-line {
          position: absolute;
          left: 0;
          top: 0;
          bottom: 0;
          width: 4px;
          background: linear-gradient(to bottom, #3b82f6, #1d4ed8);
        }
        .tab-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
        }
        .tab-student-name {
          font-size: 15px;
          font-weight: 800;
          color: #0f172a;
        }
        .tab-student-meta {
          font-size: 12px;
          color: #64748b;
          font-weight: 600;
          margin-top: 2px;
        }
        .tab-metrics-grid {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 8px;
          background: #f8fafc;
          padding: 10px;
          border-radius: 10px;
          border: 1px solid #f1f5f9;
          text-align: center;
        }
        .tab-metric-val {
          font-size: 13.5px;
          font-weight: 800;
          color: #0f172a;
        }
        .tab-metric-lbl {
          font-size: 10.5px;
          color: #64748b;
          font-weight: 600;
          margin-top: 2px;
        }
        .tab-sub-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 12px;
          margin-top: 8px;
        }
        .tab-sub-table th {
          background: #f1f5f9;
          color: #475569;
          padding: 6px 8px;
          text-align: left;
          font-weight: 700;
          border-bottom: 1px solid #e2e8f0;
        }
        .tab-sub-table td {
          padding: 6px 8px;
          border-bottom: 1px solid #f1f5f9;
          color: #1e293b;
        }
        .tab-pass-badge {
          background: #dcfce7;
          color: #15803d;
          font-size: 11px;
          font-weight: 750;
          padding: 3px 8px;
          border-radius: 12px;
        }
        .tab-fail-badge {
          background: #fee2e2;
          color: #b91c1c;
          font-size: 11px;
          font-weight: 750;
          padding: 3px 8px;
          border-radius: 12px;
        }
      `}</style>

      {/* Header controls Zone */}
      <div style={{ flexShrink: 0, position: "relative", zIndex: 40 }}>
        <MobilePageHeader
          title="Tabulation Chart"
          subtitle={`${classLabel} • ${selectedExamName}`}
          onBack={() => navigate("/mobile-app/dashboard")}
          stickyControls={
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              <div style={{ display: "flex", gap: "10px", width: "100%", boxSizing: "border-box" }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <label
                    style={{
                      display: "block",
                      fontSize: "12px",
                      fontWeight: 600,
                      color: "#475569",
                      marginBottom: "4px",
                    }}
                  >
                    Class & Section
                  </label>
                  <div
                    style={{
                      height: "42px",
                      padding: "0 12px",
                      background: "#f1f5f9",
                      borderRadius: "10px",
                      border: "1.5px solid #cbd5e1",
                      display: "flex",
                      alignItems: "center",
                      fontSize: "13px",
                      fontWeight: 700,
                      color: "#334155",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {classLabel}
                  </div>
                </div>

                <div style={{ flex: 1, minWidth: 0 }}>
                  <MobileSelect
                    options={examOptions}
                    value={selectedExamId}
                    onChange={setSelectedExamId}
                    placeholder="Select Exam"
                    label="Exam Type"
                  />
                </div>
              </div>

              {tabulationResults.length > 0 && (
                <MobileSearchInput
                  value={search}
                  onChange={setSearch}
                  placeholder="Search student in tabulation…"
                />
              )}
            </div>
          }
        />
      </div>

      {/* Scrollable tabulation list */}
      <div
        style={{
          flex: 1,
          overflowY: "auto",
          WebkitOverflowScrolling: "touch",
          padding: "16px",
        }}
      >
        {loadingClass ? (
          <div style={{ padding: "40px", textAlign: "center", color: "#64748b", fontSize: "14px" }}>
            Loading your class assignment...
          </div>
        ) : !assignedClass ? (
          <div style={{ padding: "56px 24px", textAlign: "center", color: "#94a3b8" }}>
            <Inbox size={56} color="#cbd5e1" style={{ margin: "0 auto 16px" }} />
            <div style={{ fontSize: "15px", fontWeight: "700", color: "#64748b" }}>
              No Class Teacher Assignment
            </div>
            <div style={{ fontSize: "12.5px", marginTop: "6px" }}>
              Tabulation is only accessible to assigned class teachers.
            </div>
          </div>
        ) : generating ? (
          <div style={{ padding: "40px", textAlign: "center", color: "#64748b", fontSize: "14px" }}>
            Calculating class tabulation...
          </div>
        ) : errorMessage ? (
          <div style={{ padding: "56px 24px", textAlign: "center", color: "#94a3b8" }}>
            <AlertCircle size={56} color="#f59e0b" style={{ margin: "0 auto 16px" }} />
            <div style={{ fontSize: "15px", fontWeight: "700", color: "#0f172a" }}>
              Notice
            </div>
            <div style={{ fontSize: "13px", marginTop: "6px", color: "#64748b", lineHeight: "1.5" }}>
              {errorMessage}
            </div>
          </div>
        ) : filteredResults.length === 0 ? (
          <div style={{ padding: "56px 24px", textAlign: "center", color: "#94a3b8" }}>
            <Inbox size={56} color="#cbd5e1" style={{ margin: "0 auto 16px" }} />
            <div style={{ fontSize: "15px", fontWeight: "700", color: "#64748b" }}>
              No Records Found
            </div>
            <div style={{ fontSize: "12.5px", marginTop: "6px" }}>
              No student marks recorded for this exam yet.
            </div>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column" }}>
            {filteredResults.map((item, idx) => {
              const student = item.student || {};
              const isExpanded = expandedStudentId === student.id;
              const isPass = String(item.result || "").toLowerCase() === "pass";

              return (
                <div className="tab-card" key={student.id || idx}>
                  <div className="tab-decor-line" />

                  {/* Header Row */}
                  <div className="tab-header">
                    <div>
                      <div className="tab-student-name">
                        {item.rank ? `#${item.rank} ` : ""}{student.first_name || ""} {student.last_name || ""}
                      </div>
                      <div className="tab-student-meta">
                        Roll: <strong>{student.roll_no || "—"}</strong> • Regd: <strong>{student.registration_no || "—"}</strong>
                      </div>
                    </div>

                    <span className={isPass ? "tab-pass-badge" : "tab-fail-badge"}>
                      {item.result ? String(item.result).toUpperCase() : "—"}
                    </span>
                  </div>

                  {/* Metrics grid: Total, %, GPA, Grade */}
                  <div className="tab-metrics-grid">
                    <div>
                      <div className="tab-metric-val">{item.grandTotal ?? "—"}</div>
                      <div className="tab-metric-lbl">Total Mark</div>
                    </div>
                    <div>
                      <div className="tab-metric-val">{item.percentage != null ? `${item.percentage}%` : "—"}</div>
                      <div className="tab-metric-lbl">Percentage</div>
                    </div>
                    <div>
                      <div className="tab-metric-val" style={{ color: "#2563eb" }}>{item.gpa ?? "—"}</div>
                      <div className="tab-metric-lbl">GPA</div>
                    </div>
                    <div>
                      <div className="tab-metric-val" style={{ color: "#0f766e" }}>{item.grade || item.division || "—"}</div>
                      <div className="tab-metric-lbl">Grade</div>
                    </div>
                  </div>

                  {/* Expand subject breakdown */}
                  <button
                    onClick={() => toggleStudent(student.id)}
                    style={{
                      background: "transparent",
                      border: "none",
                      color: "#2563eb",
                      fontSize: "12px",
                      fontWeight: "700",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      padding: "4px 0 0",
                      cursor: "pointer",
                    }}
                  >
                    <span>{isExpanded ? "Hide Subject Scores" : "View Subject Scores"}</span>
                    {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                  </button>

                  {isExpanded && (
                    <div style={{ overflowX: "auto" }}>
                      <table className="tab-sub-table">
                        <thead>
                          <tr>
                            <th>Subject</th>
                            <th>TH</th>
                            <th>PR</th>
                            <th>Total</th>
                            <th>Grade</th>
                            <th>GP</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(Array.isArray(item.subjects) ? item.subjects : []).map((sub: any, sIdx: number) => (
                            <tr key={sub.subject_id || sIdx}>
                              <td style={{ fontWeight: 600 }}>{sub.subject_name}</td>
                              <td>{sub.th_mark ?? "—"}</td>
                              <td>{sub.pr_mark ?? "—"}</td>
                              <td style={{ fontWeight: 700 }}>{sub.total_mark ?? "—"}</td>
                              <td style={{ color: sub.result === "Fail" ? "#dc2626" : "#0f766e", fontWeight: 750 }}>
                                {sub.grade || "—"}
                              </td>
                              <td style={{ fontWeight: 600 }}>{sub.gp ?? "—"}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default Tabulations;
