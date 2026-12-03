import React, { useEffect, useMemo, useState } from "react";
import { Search, RotateCcw, Save, MessageSquare } from "lucide-react";
import SearchableSelect from "../../../../components/SearchableSelect";
import AlertModal from "../../../../components/AlertModal";
import API_URL from "../../../../config/api";
import { useTeacher } from "../../../context/TeacherContext";
import { useSchedule } from "../../../../context/ScheduleContext";
import Button from '../../../../components/ui/Button';

const ClassTeacherRemarksPage: React.FC = () => {
  const { token } = useTeacher();
  const { activeYear } = useSchedule();

  const [assignedClasses, setAssignedClasses] = useState<any[]>([]);
  const [selectedClass, setSelectedClass] = useState<string>("");
  const [examTypes, setExamTypes] = useState<any[]>([]);
  const [selectedExam, setSelectedExam] = useState<string>("");
  const [students, setStudents] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [modal, setModal] = useState({
    show: false,
    title: "",
    message: "",
    type: "success" as "success" | "warning" | "error" | "info",
  });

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

  // Fetch students and exam marks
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
        const tabMap: any = {};
        tabStudents.forEach((ts: any) => {
          tabMap[ts.student_id] = ts;
        });

        const mapped = (Array.isArray(studentsData) ? studentsData : []).map(
          (student: any, index: number) => {
            const tabInfo = tabMap[student.id] || {};
            
            // Calculate fail subjects count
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
              result: tabInfo.result ? tabInfo.result.toUpperCase() : "—",
              gpa: tabInfo.gpa !== undefined && tabInfo.gpa !== null ? tabInfo.gpa : "—",
              failSubjects: failCount,
              comment: remarksData[student.id] || "",
            };
          }
        );

        mapped.sort((a: any, b: any) => {
          const rollA = parseInt(a.rollNo, 10);
          const rollB = parseInt(b.rollNo, 10);
          if (!isNaN(rollA) && !isNaN(rollB)) {
            return rollA - rollB;
          }
          return String(a.rollNo).localeCompare(String(b.rollNo), undefined, { numeric: true });
        });

        mapped.forEach((item: any, idx: number) => {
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

  const classOptions = useMemo(
    () =>
      assignedClasses.map((item) => ({
        value: `${item.class_id}|${item.section_id || ""}`,
        label: `${item.class_name}${item.section_name ? ` - ${item.section_name}` : ""}`,
      })),
    [assignedClasses]
  );

  const examOptions = useMemo(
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
    setModal({
      show: true,
      title: "Reset",
      message: "Class teacher comments reset for this class.",
      type: "warning",
    });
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

      if (!res.ok) {
        throw new Error("Failed to save remarks");
      }

      setModal({
        show: true,
        title: "Success",
        message: "Class teacher remarks saved successfully.",
        type: "success",
      });
    } catch (err: any) {
      setModal({
        show: true,
        title: "Error",
        message: err.message || "Failed to save remarks.",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  if (!assignedClasses.length) {
    return (
      <div style={{ padding: "40px 20px" }}>
        <div style={panelStyle}>
          <h3 style={{ margin: 0, color: "#0f172a" }}>Not a Class Teacher</h3>
          <p style={{ margin: "10px 0 0", color: "#64748b" }}>
            You are not assigned as a class teacher for any class-section.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="module-container animate-fadeIn">
      <div
        style={{
          padding: "20px 24px",
          background: "#fff",
          borderBottom: "1px solid #e2e8f0",
          display: "flex",
          gap: "20px",
          alignItems: "flex-end",
          flexWrap: "wrap",
        }}
      >
        <div style={{ width: "260px" }}>
          <label style={labelStyle}>Class / Section</label>
          <SearchableSelect
            options={classOptions}
            value={selectedClass}
            onChange={setSelectedClass}
            placeholder="Select class..."
          />
        </div>

        <div style={{ width: "220px" }}>
          <label style={labelStyle}>Exam Type</label>
          <SearchableSelect
            options={examOptions}
            value={selectedExam}
            onChange={setSelectedExam}
            placeholder="Select exam..."
          />
        </div>

        <div style={{ marginLeft: "auto", display: "flex", gap: 12, alignItems: "center" }}>
          <Button
            type="button"
            variant="outline"
            onClick={handleReset}
            style={{
              height: "34px",
              padding: "0 16px",
              display: "flex",
              alignItems: "center",
              gap: 8,
              border: "1px solid #cbd5e1",
              borderRadius: "2px",
              background: "#fff",
              color: "#0f172a",
              fontWeight: 600,
              fontSize: 13,
              cursor: "pointer",
            }}
          >
            <RotateCcw size={14} />
            Reset
          </Button>
          <Button
            type="button"
            variant="primary"
            onClick={handleSave}
            disabled={saving}
            style={{
              height: "34px",
              padding: "0 28px",
              display: "flex",
              alignItems: "center",
              gap: 8,
              border: "none",
              borderRadius: "2px",
              background: "#0583ad",
              color: "#fff",
              fontWeight: 600,
              fontSize: 13,
              cursor: saving ? "not-allowed" : "pointer",
            }}
          >
            <Save size={14} />
            {saving ? "Saving..." : "Save"}
          </Button>
        </div>
      </div>

      <div style={{ padding: "20px" }}>
        <div style={{ marginBottom: "12px", display: "flex", justifyContent: "flex-end" }}>
          <div style={{ position: "relative", width: 260 }}>
            <Search
              size={14}
              style={{
                position: "absolute",
                left: "10px",
                top: "50%",
                transform: "translateY(-50%)",
                color: "#94a3b8",
              }}
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search student by name, roll no. or regd. no."
              style={{
                width: "100%",
                height: "34px",
                padding: "0 10px 0 32px",
                borderRadius: "6px",
                border: "1px solid #cbd5e1",
                background: "#fff",
                color: "#0f172a",
                fontSize: 13,
                outline: "none",
              }}
            />
          </div>
        </div>

        {loading ? (
          <div style={{ padding: "24px 0", color: "#64748b", textAlign: "center" }}>
            Loading students...
          </div>
        ) : (
          <div style={{ flex: 1, padding: "0", overflow: "hidden", display: "flex", flexDirection: "column" }}>
            <div
              style={{
                flex: 1,
                overflow: "auto",
                border: "1px solid #cbd5e1",
                borderRadius: "2px",
                background: "#fff",
                maxHeight: "calc(100vh - 280px)",
              }}
            >
              {filteredStudents.length === 0 ? (
                <div style={{ padding: "40px", textAlign: "center", color: "#64748b" }}>
                  No students found for this class selection.
                </div>
              ) : (
                <table style={{ borderCollapse: "collapse", width: "100%", minWidth: "max-content" }}>
                  <thead>
                    <tr>
                      <th
                        style={{
                          position: "sticky",
                          top: 0,
                          left: 0,
                          zIndex: 30,
                          minWidth: 80,
                          textAlign: "center",
                          padding: "10px 8px",
                          fontWeight: 500,
                          fontSize: 12,
                          background: "#f1f5f9",
                          borderBottom: "1px solid #cbd5e1",
                          borderRight: "1px solid #cbd5e1",
                        }}
                      >
                        Roll No.
                      </th>
                      <th
                        style={{
                          position: "sticky",
                          top: 0,
                          left: 80,
                          zIndex: 30,
                          minWidth: 180,
                          textAlign: "left",
                          padding: "10px 8px",
                          fontWeight: 500,
                          fontSize: 12,
                          background: "#f1f5f9",
                          borderBottom: "1px solid #cbd5e1",
                          borderRight: "1px solid #cbd5e1",
                        }}
                      >
                        Name
                      </th>
                      <th
                        style={{
                          position: "sticky",
                          top: 0,
                          zIndex: 20,
                          padding: "10px 8px",
                          fontWeight: 500,
                          fontSize: 12,
                          background: "#f1f5f9",
                          borderBottom: "1px solid #cbd5e1",
                          borderRight: "1px solid #cbd5e1",
                        }}
                      >
                        Regd. No.
                      </th>
                      <th
                        style={{
                          position: "sticky",
                          top: 0,
                          zIndex: 20,
                          padding: "10px 8px",
                          fontWeight: 500,
                          fontSize: 12,
                          background: "#f1f5f9",
                          borderBottom: "1px solid #cbd5e1",
                          borderRight: "1px solid #cbd5e1",
                        }}
                      >
                        OM
                      </th>
                      <th
                        style={{
                          position: "sticky",
                          top: 0,
                          zIndex: 20,
                          padding: "10px 8px",
                          fontWeight: 500,
                          fontSize: 12,
                          background: "#f1f5f9",
                          borderBottom: "1px solid #cbd5e1",
                          borderRight: "1px solid #cbd5e1",
                        }}
                      >
                        Percentage
                      </th>
                      <th
                        style={{
                          position: "sticky",
                          top: 0,
                          zIndex: 20,
                          padding: "10px 8px",
                          fontWeight: 500,
                          fontSize: 12,
                          background: "#f1f5f9",
                          borderBottom: "1px solid #cbd5e1",
                          borderRight: "1px solid #cbd5e1",
                        }}
                      >
                        Result
                      </th>
                      <th
                        style={{
                          position: "sticky",
                          top: 0,
                          zIndex: 20,
                          padding: "10px 8px",
                          fontWeight: 500,
                          fontSize: 12,
                          background: "#f1f5f9",
                          borderBottom: "1px solid #cbd5e1",
                          borderRight: "1px solid #cbd5e1",
                        }}
                      >
                        GPA
                      </th>
                      <th
                        style={{
                          position: "sticky",
                          top: 0,
                          zIndex: 20,
                          padding: "10px 8px",
                          fontWeight: 500,
                          fontSize: 12,
                          background: "#f1f5f9",
                          borderBottom: "1px solid #cbd5e1",
                          borderRight: "1px solid #cbd5e1",
                        }}
                      >
                        Fail Subject
                      </th>
                      <th
                        style={{
                          position: "sticky",
                          top: 0,
                          zIndex: 20,
                          padding: "10px 8px",
                          fontWeight: 500,
                          fontSize: 12,
                          background: "#f1f5f9",
                          borderBottom: "1px solid #cbd5e1",
                          borderRight: "1px solid #cbd5e1",
                        }}
                      >
                        Comments
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredStudents.map((student, index) => (
                      <tr key={student.id} style={{ background: index % 2 === 0 ? "#ffffff" : "#f8fafc" }}>
                        <td
                          style={{
                            position: "sticky",
                            left: 0,
                            zIndex: 10,
                            background: index % 2 === 0 ? "#ffffff" : "#f8fafc",
                            minWidth: 80,
                            padding: "10px 8px",
                            textAlign: "center",
                            fontWeight: 600,
                            color: "#1e293b",
                            borderBottom: "1px solid #cbd5e1",
                            borderRight: "1px solid #cbd5e1",
                          }}
                        >
                          {student.rollNo}
                        </td>
                        <td
                          style={{
                            position: "sticky",
                            left: 80,
                            zIndex: 10,
                            background: index % 2 === 0 ? "#ffffff" : "#f8fafc",
                            minWidth: 180,
                            padding: "10px 8px",
                            borderBottom: "1px solid #cbd5e1",
                            borderRight: "1px solid #cbd5e1",
                          }}
                        >
                          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                            <span
                              style={{
                                display: "inline-flex",
                                width: 24,
                                height: 24,
                                borderRadius: "50%",
                                background: "#dbeafe",
                                color: "#0369a1",
                                alignItems: "center",
                                justifyContent: "center",
                                fontSize: 12,
                              }}
                            >
                              <MessageSquare size={12} />
                            </span>
                            <span style={{ fontWeight: 500 }}>{student.name}</span>
                          </div>
                        </td>
                        <td style={{ padding: "10px 8px", textAlign: "center", borderBottom: "1px solid #cbd5e1", borderRight: "1px solid #cbd5e1" }}>
                          {student.regdNo}
                        </td>
                        <td
                          style={{
                            padding: "10px 8px",
                            textAlign: "center",
                            fontWeight: 600,
                            borderBottom: "1px solid #cbd5e1",
                            borderRight: "1px solid #cbd5e1",
                          }}
                        >
                          {student.om}
                        </td>
                        <td
                          style={{
                            padding: "10px 8px",
                            textAlign: "center",
                            fontWeight: 600,
                            borderBottom: "1px solid #cbd5e1",
                            borderRight: "1px solid #cbd5e1",
                          }}
                        >
                          {student.percentage !== "—" ? `${student.percentage}%` : "—"}
                        </td>
                        <td style={{ padding: "10px 8px", textAlign: "center", borderBottom: "1px solid #cbd5e1", borderRight: "1px solid #cbd5e1" }}>
                          <span
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              minWidth: 74,
                              padding: "4px 8px",
                              borderRadius: 6,
                              fontSize: 12,
                              fontWeight: 700,
                              color: student.result === "FAIL" ? "#b91c1c" : (student.result === "—" ? "#475569" : "#166534"),
                              background: student.result === "FAIL" ? "#fee2e2" : (student.result === "—" ? "#f1f5f9" : "#dcfce7"),
                            }}
                          >
                            {student.result}
                          </span>
                        </td>
                        <td
                          style={{
                            padding: "10px 8px",
                            textAlign: "center",
                            fontWeight: 600,
                            borderBottom: "1px solid #cbd5e1",
                            borderRight: "1px solid #cbd5e1",
                          }}
                        >
                          {student.gpa}
                        </td>
                        <td
                          style={{
                            padding: "10px 8px",
                            textAlign: "center",
                            fontWeight: 600,
                            borderBottom: "1px solid #cbd5e1",
                            borderRight: "1px solid #cbd5e1",
                          }}
                        >
                          {student.failSubjects}
                        </td>
                        <td style={{ padding: "8px 10px", borderBottom: "1px solid #cbd5e1", minWidth: 260 }}>
                          <textarea
                            value={student.comment}
                            onChange={(e) => handleUpdateComment(student.id, e.target.value)}
                            placeholder="Add comment..."
                            style={{
                              width: "100%",
                              minHeight: 40,
                              border: "1px solid #dbe3ef",
                              borderRadius: 4,
                              background: "#fff",
                              resize: "vertical",
                              padding: "8px 10px",
                              fontSize: 12.5,
                              color: "#0f172a",
                              outline: "none",
                            }}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}
      </div>

      <AlertModal
        show={modal.show}
        title={modal.title}
        message={modal.message}
        type={modal.type}
        onClose={() => setModal((prev) => ({ ...prev, show: false }))}
      />
    </div>
  );
};

const labelStyle = {
  display: "block",
  fontSize: 12,
  fontWeight: 600,
  color: "#475569",
  marginBottom: 6,
};

const panelStyle = {
  background: "#ffffff",
  border: "1px solid #e2e8f0",
  borderRadius: 16,
  boxShadow: "0 1px 3px rgba(15, 23, 42, 0.04)",
  padding: 14,
};

export default ClassTeacherRemarksPage;
