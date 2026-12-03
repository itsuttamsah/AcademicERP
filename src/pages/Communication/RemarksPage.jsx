import React, { useState, useEffect, useMemo } from "react";
import { MessageSquare, User, UserCheck, Eye, X, FileText } from "lucide-react";
import SearchableSelect from "../../components/SearchableSelect";
import TableControls from "../../components/TableControls";
import DataTable from "../../components/DataTable";
import API_URL from "../../config/api";
import NepaliDate from "nepali-date-converter";
import Button from '../../components/ui/Button';

const BS_MONTHS = [
  "Baisakh",
  "Jestha",
  "Ashadh",
  "Shrawan",
  "Bhadra",
  "Ashwin",
  "Kartik",
  "Mangsir",
  "Poush",
  "Magh",
  "Falgun",
  "Chaitra",
];

const formatNepaliDate = (isoString) => {
  if (!isoString) return "—";
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return "—";
    const nd = new NepaliDate(d);
    const yyyy = nd.getYear();
    const monthName = BS_MONTHS[nd.getMonth()] || "";
    const dd = String(nd.getDate()).padStart(2, "0");

    const hours = d.getHours();
    const minutes = String(d.getMinutes()).padStart(2, "0");
    const ampm = hours >= 12 ? "PM" : "AM";
    const h12 = hours % 12 || 12;

    return `${dd} ${monthName} ${yyyy}, ${h12}:${minutes} ${ampm}`;
  } catch (e) {
    return "—";
  }
};

const CATEGORIES = [
  { value: "all", label: "All Categories" },
  { value: "general", label: "General" },
  { value: "academic", label: "Academic" },
  { value: "behavior", label: "Behavior" },
  { value: "achievement", label: "Achievement" },
  { value: "concern", label: "Concern" },
];

const CATEGORY_COLORS = {
  general: { bg: "#f1f5f9", text: "#475569", border: "#cbd5e1" },
  academic: { bg: "#eff6ff", text: "#2563eb", border: "#bfdbfe" },
  behavior: { bg: "#fffbeb", text: "#d97706", border: "#fde68a" },
  achievement: { bg: "#ecfdf5", text: "#059669", border: "#a7f3d0" },
  concern: { bg: "#fef2f2", text: "#dc2626", border: "#fecaca" },
};

const RemarksPage = () => {
  const [activeTab, setActiveTab] = useState("student"); // 'student' | 'teacher' | 'all'

  // Master Data
  const [allRemarks, setAllRemarks] = useState([]);
  const [students, setStudents] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [classes, setClasses] = useState([]);
  const [sections, setSections] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);

  // Student-wise state
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [studentClassFilter, setStudentClassFilter] = useState("all");

  // Teacher-wise state
  const [selectedTeacherId, setSelectedTeacherId] = useState("");

  // All-remarks state
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedCS, setSelectedCS] = useState("all");
  const [search, setSearch] = useState("");
  const [entries, setEntries] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  // View modal
  const [viewRemark, setViewRemark] = useState(null);

  const getAuthHeaders = () => {
    const token =
      localStorage.getItem("erp_token") ||
      localStorage.getItem("erp_teacher_token");
    return {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    };
  };

  // Fetch initial master data
  const fetchData = async () => {
    setLoading(true);
    try {
      const h = getAuthHeaders();
      const [remRes, stRes, tchRes, clRes, secRes, subRes] = await Promise.all([
        fetch(`${API_URL}/api/communication/student-remarks`, {
          headers: h,
        }).then((r) => (r.ok ? r.json() : [])),
        fetch(`${API_URL}/api/students`, { headers: h }).then((r) =>
          r.ok ? r.json() : [],
        ),
        fetch(`${API_URL}/api/teachers`, { headers: h }).then((r) =>
          r.ok ? r.json() : [],
        ),
        fetch(`${API_URL}/api/classes`, { headers: h }).then((r) =>
          r.ok ? r.json() : [],
        ),
        fetch(`${API_URL}/api/sections`, { headers: h }).then((r) =>
          r.ok ? r.json() : [],
        ),
        fetch(`${API_URL}/api/subjects`, { headers: h }).then((r) =>
          r.ok ? r.json() : [],
        ),
      ]);

      setAllRemarks(remRes);
      setStudents(stRes);
      setTeachers(tchRes);
      setClasses(clRes);
      setSections(secRes);
      setSubjects(subRes);

      // Auto-select first student & first teacher if available
      if (stRes.length > 0 && !selectedStudentId)
        setSelectedStudentId(String(stRes[0].id));
      if (tchRes.length > 0 && !selectedTeacherId)
        setSelectedTeacherId(String(tchRes[0].id));
    } catch (err) {
      console.error("Error loading remarks data:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Class Section Options
  const csOptions = useMemo(() => {
    const list = [{ value: "all", label: "All Classes" }];
    classes.forEach((c) => {
      list.push({ value: `c_${c.id}`, label: c.name });
      sections.forEach((s) => {
        list.push({ value: `${c.id}|${s.id}`, label: `${c.name} - ${s.name}` });
      });
    });
    return list;
  }, [classes, sections]);

  // Student Dropdown Options (filtered by Class filter if set)
  const studentOptions = useMemo(() => {
    let list = students;
    if (studentClassFilter !== "all") {
      if (studentClassFilter.startsWith("c_")) {
        const cId = studentClassFilter.replace("c_", "");
        list = list.filter((s) => String(s.class_id) === String(cId));
      } else {
        const [cId, secId] = studentClassFilter.split("|");
        list = list.filter(
          (s) =>
            String(s.class_id) === String(cId) &&
            String(s.section_id) === String(secId),
        );
      }
    }
    return list.map((s) => ({
      value: String(s.id),
      label: `${s.first_name} ${s.last_name} (Roll: ${s.roll_no || "—"})`,
    }));
  }, [students, studentClassFilter]);

  // Teacher Dropdown Options
  const teacherOptions = useMemo(() => {
    return teachers.map((t) => ({
      value: String(t.id),
      label: `${t.first_name} ${t.last_name} (${t.employee_code || `EMP-${t.id}`})`,
    }));
  }, [teachers]);

  // Active Selected Student Data
  const selectedStudentObj = useMemo(() => {
    return students.find((s) => String(s.id) === String(selectedStudentId));
  }, [students, selectedStudentId]);

  // Student Remarks list
  const studentRemarksList = useMemo(() => {
    if (!selectedStudentId) return [];
    return allRemarks.filter(
      (r) => String(r.student_id) === String(selectedStudentId),
    );
  }, [allRemarks, selectedStudentId]);

  // Active Selected Teacher Data
  const selectedTeacherObj = useMemo(() => {
    return teachers.find((t) => String(t.id) === String(selectedTeacherId));
  }, [teachers, selectedTeacherId]);

  // Teacher Remarks list
  const teacherRemarksList = useMemo(() => {
    if (!selectedTeacherId) return [];
    return allRemarks.filter(
      (r) => String(r.teacher_id) === String(selectedTeacherId),
    );
  }, [allRemarks, selectedTeacherId]);

  // All Remarks Master Filtered List
  const filteredAllRemarks = useMemo(() => {
    let list = [...allRemarks];

    if (selectedCS !== "all") {
      if (selectedCS.startsWith("c_")) {
        const cId = selectedCS.replace("c_", "");
        list = list.filter((r) => String(r.class_id) === String(cId));
      } else {
        const [cId, secId] = selectedCS.split("|");
        list = list.filter(
          (r) =>
            String(r.class_id) === String(cId) &&
            String(r.section_id) === String(secId),
        );
      }
    }

    if (selectedCategory !== "all") {
      list = list.filter(
        (r) =>
          (r.category || "").toLowerCase() === selectedCategory.toLowerCase(),
      );
    }

    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (r) =>
          `${r.student_first || ""} ${r.student_last || ""}`
            .toLowerCase()
            .includes(q) ||
          `${r.teacher_first || ""} ${r.teacher_last || ""}`
            .toLowerCase()
            .includes(q) ||
          String(r.roll_no || "").includes(q) ||
          (r.remark || "").toLowerCase().includes(q) ||
          (r.subject_name || "").toLowerCase().includes(q),
      );
    }

    return list.map((r) => ({
      ...r,
      student_name:
        `${r.student_first || "Student"} ${r.student_last || ""}`.trim(),
      teacher_name:
        `${r.teacher_first || "Teacher"} ${r.teacher_last || ""}`.trim(),
      class_sec_display: `${r.class_name || "Class"}${r.section_name ? ` - ${r.section_name}` : ""}`,
      date_formatted: formatNepaliDate(r.created_at),
    }));
  }, [allRemarks, selectedCS, selectedCategory, search]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredAllRemarks.length / entries),
  );
  const displayedAllRemarks = filteredAllRemarks.slice(
    (currentPage - 1) * entries,
    currentPage * entries,
  );

  const catBadge = (category) => {
    const cat = (category || "general").toLowerCase();
    const style = CATEGORY_COLORS[cat] || CATEGORY_COLORS.general;
    return (
      <span
        style={{
          fontSize: 11,
          fontWeight: 700,
          padding: "3px 9px",
          borderRadius: 12,
          backgroundColor: style.bg,
          color: style.text,
          border: `1px solid ${style.border}`,
          textTransform: "uppercase",
        }}
      >
        {category || "General"}
      </span>
    );
  };

  const masterColumns = [
    {
      key: "date_formatted",
      label: "Date (BS)",
      width: 170,
      render: (r) => (
        <span style={{ fontSize: 12, color: "#64748b", fontWeight: 500 }}>
          {r.date_formatted}
        </span>
      ),
    },
    {
      key: "student_info",
      label: "Student",
      width: 200,
      render: (r) => (
        <div>
          <div style={{ fontWeight: 600, color: "#1e293b", fontSize: 13 }}>
            {r.student_name}
          </div>
          <div style={{ fontSize: 11, color: "#64748b" }}>
            Roll: {r.roll_no || "—"} | {r.class_sec_display}
          </div>
        </div>
      ),
    },
    {
      key: "teacher_info",
      label: "Teacher",
      width: 170,
      render: (r) => (
        <span style={{ fontWeight: 500, color: "#334155", fontSize: 12.5 }}>
          {r.teacher_name}
        </span>
      ),
    },
    {
      key: "subject_name",
      label: "Subject",
      width: 130,
      render: (r) => (
        <span style={{ fontWeight: 500, color: "#475569", fontSize: 12.5 }}>
          {r.subject_name || "General"}
        </span>
      ),
    },
    {
      key: "category",
      label: "Category",
      width: 110,
      render: (r) => catBadge(r.category),
    },
    {
      key: "remark",
      label: "Remark",
      render: (r) => {
        const snippet =
          r.remark.length > 70 ? `${r.remark.substring(0, 70)}…` : r.remark;
        return (
          <div style={{ fontSize: 13, color: "#334155", lineHeight: 1.4 }}>
            {snippet}
            {r.remark.length > 70 && (
              <button
                onClick={() => setViewRemark(r)}
                style={{
                  background: "none",
                  border: "none",
                  color: "#2563eb",
                  fontSize: 11.5,
                  fontWeight: 600,
                  cursor: "pointer",
                  marginLeft: 6,
                  textDecoration: "underline",
                }}
              >
                Read more
              </button>
            )}
          </div>
        );
      },
    },
    {
      key: "actions",
      label: "",
      width: 50,
      align: "center",
      render: (r) => (
        <button
          onClick={() => setViewRemark(r)}
          className="tbl-btn-view"
          title="View"
        >
          <Eye size={14} />
        </button>
      ),
    },
  ];

  return (
    <div className="module-container animate-fadeIn">
      {/* Tab Navigation — project standard */}
      <div className="tab-nav">
        <button
          className={`tab-nav-link${activeTab === "student" ? " active" : ""}`}
          onClick={() => setActiveTab("student")}
        >
          <User size={14} style={{ verticalAlign: "middle", marginRight: 5 }} />
          Student-wise Remarks
        </button>
        <button
          className={`tab-nav-link${activeTab === "teacher" ? " active" : ""}`}
          onClick={() => setActiveTab("teacher")}
        >
          <UserCheck size={14} style={{ verticalAlign: "middle", marginRight: 5 }} />
          Teacher-wise Remarks
        </button>
        <button
          className={`tab-nav-link${activeTab === "all" ? " active" : ""}`}
          onClick={() => setActiveTab("all")}
        >
          <FileText size={14} style={{ verticalAlign: "middle", marginRight: 5 }} />
          All Remarks Log
        </button>
      </div>

      {/* Tab Content */}
      <div className="sub-tab-content">

      {/* ── TAB 1: STUDENT-WISE VIEW ── */}
      {activeTab === "student" && (
        <div>
          {/* Filters Bar */}
          <div
            style={{
              background: "#fff",
              border: "1px solid #e2e8f0",
              borderRadius: 8,
              padding: 16,
              marginBottom: 20,
              display: "flex",
              gap: 16,
              flexWrap: "wrap",
              alignItems: "center",
            }}
          >
            <div style={{ minWidth: 200, flex: 1 }}>
              <label
                style={{
                  fontSize: 11.5,
                  fontWeight: 600,
                  color: "#475569",
                  display: "block",
                  marginBottom: 4,
                }}
              >
                Filter Class / Section
              </label>
              <SearchableSelect
                options={csOptions}
                value={studentClassFilter}
                onChange={(v) => {
                  setStudentClassFilter(v);
                }}
                placeholder="Filter class..."
              />
            </div>

            <div style={{ minWidth: 280, flex: 2 }}>
              <label
                style={{
                  fontSize: 11.5,
                  fontWeight: 600,
                  color: "#475569",
                  display: "block",
                  marginBottom: 4,
                }}
              >
                Select Student *
              </label>
              <SearchableSelect
                options={studentOptions}
                value={selectedStudentId}
                onChange={(v) => setSelectedStudentId(v)}
                placeholder="Select student..."
              />
            </div>
          </div>

          {/* Student Profile & Remarks List */}
          {selectedStudentObj ? (
            <div>
              {/* Profile Badge */}
              <div
                style={{
                  background: "#f8fafc",
                  border: "1px solid #cbd5e1",
                  borderRadius: 10,
                  padding: "16px 20px",
                  marginBottom: 20,
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 12,
                }}
              >
                <div>
                  <h3
                    style={{
                      margin: 0,
                      fontSize: 16,
                      fontWeight: 700,
                      color: "#0f172a",
                    }}
                  >
                    {selectedStudentObj.first_name}{" "}
                    {selectedStudentObj.last_name}
                  </h3>
                  <div style={{ fontSize: 13, color: "#64748b", marginTop: 4 }}>
                    Roll No:{" "}
                    <strong>{selectedStudentObj.roll_no || "—"}</strong> |
                    Registration: {selectedStudentObj.registration_no || "—"}
                  </div>
                </div>
                <div style={{ display: "flex", gap: 16 }}>
                  <div
                    style={{
                      textAlign: "center",
                      background: "#fff",
                      border: "1px solid #e2e8f0",
                      borderRadius: 8,
                      padding: "8px 16px",
                    }}
                  >
                    <div
                      style={{
                        fontSize: 11,
                        color: "#64748b",
                        fontWeight: 600,
                      }}
                    >
                      REMARKS RECEIVED
                    </div>
                    <div
                      style={{
                        fontSize: 20,
                        fontWeight: 700,
                        color: "#2563eb",
                      }}
                    >
                      {studentRemarksList.length}
                    </div>
                  </div>
                </div>
              </div>

              {/* Remarks Cards List */}
              {studentRemarksList.length === 0 ? (
                <div
                  style={{
                    padding: "3rem 2rem",
                    textAlign: "center",
                    background: "#fff",
                    border: "1px dashed #cbd5e1",
                    borderRadius: 8,
                    color: "#94a3b8",
                  }}
                >
                  <MessageSquare
                    size={36}
                    style={{ opacity: 0.4, marginBottom: 8 }}
                  />
                  <p style={{ margin: 0 }}>
                    No remarks recorded for this student yet.
                  </p>
                </div>
              ) : (
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns:
                      "repeat(auto-fill, minmax(340px, 1fr))",
                    gap: 16,
                  }}
                >
                  {studentRemarksList.map((item) => {
                    const cat = (item.category || "general").toLowerCase();
                    const style =
                      CATEGORY_COLORS[cat] || CATEGORY_COLORS.general;
                    return (
                      <div
                        key={item.id}
                        style={{
                          background: "#fff",
                          border: "1px solid #e2e8f0",
                          borderRadius: 10,
                          padding: 18,
                          boxShadow: "0 1px 3px rgba(0,0,0,0.04)",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "flex-start",
                            marginBottom: 10,
                          }}
                        >
                          <div>
                            <span
                              style={{
                                fontSize: 11,
                                fontWeight: 700,
                                padding: "3px 10px",
                                borderRadius: 12,
                                backgroundColor: style.bg,
                                color: style.text,
                                border: `1px solid ${style.border}`,
                                textTransform: "uppercase",
                              }}
                            >
                              {item.category || "General"}
                            </span>
                            {item.subject_name && (
                              <span
                                style={{
                                  fontSize: 12,
                                  fontWeight: 600,
                                  color: "#475569",
                                  marginLeft: 8,
                                }}
                              >
                                {item.subject_name}
                              </span>
                            )}
                          </div>
                          <button
                            onClick={() =>
                              setViewRemark({
                                ...item,
                                student_name:
                                  `${item.student_first || ""} ${item.student_last || ""}`.trim(),
                                teacher_name:
                                  `${item.teacher_first || ""} ${item.teacher_last || ""}`.trim(),
                                class_sec_display: `${item.class_name || ""}${item.section_name ? ` - ${item.section_name}` : ""}`,
                                date_formatted: formatNepaliDate(
                                  item.created_at,
                                ),
                              })
                            }
                            className="tbl-btn-view"
                            title="View"
                          >
                            <Eye
                              size={18}
                              color="#1471FF"
                              style={{ backgroundColor: "transparent" }}
                            />
                          </button>
                        </div>

                        <p
                          style={{
                            fontSize: 13.5,
                            color: "#1e293b",
                            lineHeight: 1.6,
                            margin: "10px 0 14px",
                            background: "#f8fafc",
                            padding: 12,
                            borderRadius: 8,
                            borderLeft: "3px solid #3b82f6",
                          }}
                        >
                          "{item.remark}"
                        </p>

                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            fontSize: 12,
                            color: "#64748b",
                          }}
                        >
                          <span>
                            Teacher:{" "}
                            <strong>
                              {item.teacher_first
                                ? `${item.teacher_first} ${item.teacher_last || ""}`
                                : "School Admin"}
                            </strong>
                          </span>
                          <span>{formatNepaliDate(item.created_at)}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div
              style={{ padding: "3rem", textAlign: "center", color: "#94a3b8" }}
            >
              Please select a student to view remarks.
            </div>
          )}
        </div>
      )}

      {/* ── TAB 2: TEACHER-WISE VIEW ── */}
      {activeTab === "teacher" && (
        <div>
          {/* Filter Bar */}
          <div
            style={{
              background: "#fff",
              border: "1px solid #e2e8f0",
              borderRadius: 8,
              padding: 16,
              marginBottom: 20,
              display: "flex",
              gap: 16,
              alignItems: "center",
            }}
          >
            <div style={{ minWidth: 280, flex: 1 }}>
              <label
                style={{
                  fontSize: 11.5,
                  fontWeight: 600,
                  color: "#475569",
                  display: "block",
                  marginBottom: 4,
                }}
              >
                Select Teacher / Employee *
              </label>
              <SearchableSelect
                options={teacherOptions}
                value={selectedTeacherId}
                onChange={(v) => setSelectedTeacherId(v)}
                placeholder="Select teacher..."
              />
            </div>
          </div>

          {/* Teacher Profile & Remarks List */}
          {selectedTeacherObj ? (
            <div>
              {/* Profile Badge */}
              <div
                style={{
                  background: "#f8fafc",
                  border: "1px solid #cbd5e1",
                  borderRadius: 10,
                  padding: "16px 20px",
                  marginBottom: 20,
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 12,
                }}
              >
                <div>
                  <h3
                    style={{
                      margin: 0,
                      fontSize: 16,
                      fontWeight: 700,
                      color: "#0f172a",
                    }}
                  >
                    {selectedTeacherObj.first_name}{" "}
                    {selectedTeacherObj.last_name}
                  </h3>
                  <div style={{ fontSize: 13, color: "#64748b", marginTop: 4 }}>
                    Code:{" "}
                    <strong>
                      {selectedTeacherObj.employee_code ||
                        `EMP-${selectedTeacherObj.id}`}
                    </strong>{" "}
                    | Department: {selectedTeacherObj.department || "Academic"}
                  </div>
                </div>
                <div style={{ display: "flex", gap: 16 }}>
                  <div
                    style={{
                      textAlign: "center",
                      background: "#fff",
                      border: "1px solid #e2e8f0",
                      borderRadius: 8,
                      padding: "8px 16px",
                    }}
                  >
                    <div
                      style={{
                        fontSize: 11,
                        color: "#64748b",
                        fontWeight: 600,
                      }}
                    >
                      TOTAL REMARKS GIVEN
                    </div>
                    <div
                      style={{
                        fontSize: 20,
                        fontWeight: 700,
                        color: "#059669",
                      }}
                    >
                      {teacherRemarksList.length}
                    </div>
                  </div>
                </div>
              </div>

              {/* Remarks Cards List */}
              {teacherRemarksList.length === 0 ? (
                <div
                  style={{
                    padding: "3rem 2rem",
                    textAlign: "center",
                    background: "#fff",
                    border: "1px dashed #cbd5e1",
                    borderRadius: 8,
                    color: "#94a3b8",
                  }}
                >
                  <MessageSquare
                    size={36}
                    style={{ opacity: 0.4, marginBottom: 8 }}
                  />
                  <p style={{ margin: 0 }}>
                    No remarks recorded by this teacher yet.
                  </p>
                </div>
              ) : (
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns:
                      "repeat(auto-fill, minmax(340px, 1fr))",
                    gap: 16,
                  }}
                >
                  {teacherRemarksList.map((item) => {
                    const cat = (item.category || "general").toLowerCase();
                    const style =
                      CATEGORY_COLORS[cat] || CATEGORY_COLORS.general;
                    return (
                      <div
                        key={item.id}
                        style={{
                          background: "#fff",
                          border: "1px solid #e2e8f0",
                          borderRadius: 10,
                          padding: 18,
                          boxShadow: "0 1px 3px rgba(0,0,0,0.04)",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "flex-start",
                            marginBottom: 10,
                          }}
                        >
                          <div>
                            <div
                              style={{
                                fontSize: 14,
                                fontWeight: 700,
                                color: "#0f172a",
                              }}
                            >
                              {item.student_first} {item.student_last}
                            </div>
                            <div
                              style={{
                                fontSize: 11.5,
                                color: "#64748b",
                                marginTop: 2,
                              }}
                            >
                              Roll: {item.roll_no || "—"} |{" "}
                              {item.class_name
                                ? `${item.class_name}${item.section_name ? ` - ${item.section_name}` : ""}`
                                : ""}
                            </div>
                          </div>
                          <span
                            style={{
                              fontSize: 11,
                              fontWeight: 700,
                              padding: "3px 10px",
                              borderRadius: 12,
                              backgroundColor: style.bg,
                              color: style.text,
                              border: `1px solid ${style.border}`,
                              textTransform: "uppercase",
                            }}
                          >
                            {item.category || "General"}
                          </span>
                        </div>

                        <p
                          style={{
                            fontSize: 13.5,
                            color: "#1e293b",
                            lineHeight: 1.6,
                            margin: "10px 0 14px",
                            background: "#f8fafc",
                            padding: 12,
                            borderRadius: 8,
                            borderLeft: "3px solid #3b82f6",
                          }}
                        >
                          "{item.remark}"
                        </p>

                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            fontSize: 12,
                            color: "#64748b",
                          }}
                        >
                          <span>
                            Subject:{" "}
                            <strong>{item.subject_name || "General"}</strong>
                          </span>
                          <span>{formatNepaliDate(item.created_at)}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div
              style={{ padding: "3rem", textAlign: "center", color: "#94a3b8" }}
            >
              Please select a teacher to view remarks.
            </div>
          )}
        </div>
      )}

      {/* ── TAB 3: ALL REMARKS MASTER LIST ── */}
      {activeTab === "all" && (
        <div>
          {/* Controls Bar */}
          <div
            style={{
              background: "#fff",
              border: "1px solid #e2e8f0",
              borderRadius: 8,
              padding: 16,
              marginBottom: 16,
              display: "flex",
              gap: 14,
              flexWrap: "wrap",
            }}
          >
            <div style={{ minWidth: 200, flex: 1 }}>
              <label
                style={{
                  fontSize: 11.5,
                  fontWeight: 600,
                  color: "#475569",
                  display: "block",
                  marginBottom: 4,
                }}
              >
                Class - Section
              </label>
              <SearchableSelect
                options={csOptions}
                value={selectedCS}
                onChange={(v) => {
                  setSelectedCS(v);
                  setCurrentPage(1);
                }}
                placeholder="All classes..."
              />
            </div>

            <div style={{ minWidth: 180, flex: 1 }}>
              <label
                style={{
                  fontSize: 11.5,
                  fontWeight: 600,
                  color: "#475569",
                  display: "block",
                  marginBottom: 4,
                }}
              >
                Category
              </label>
              <SearchableSelect
                options={CATEGORIES}
                value={selectedCategory}
                onChange={(v) => {
                  setSelectedCategory(v);
                  setCurrentPage(1);
                }}
                placeholder="All categories..."
              />
            </div>
          </div>

          <TableControls
            hideAdd
            searchValue={search}
            onSearchChange={(v) => {
              setSearch(v);
              setCurrentPage(1);
            }}
            showEntries={entries}
            onEntriesChange={(v) => {
              setEntries(v);
              setCurrentPage(1);
            }}
            data={displayedAllRemarks}
            filename="admin_student_remarks_master.csv"
          />

          {loading ? (
            <div
              style={{ padding: "3rem", textAlign: "center", color: "#94a3b8" }}
            >
              Loading all remarks...
            </div>
          ) : (
            <div style={{ marginTop: 12 }}>
              <DataTable
                columns={masterColumns}
                rows={displayedAllRemarks}
                showActions={false}
                showFooter={true}
                pagination={{
                  current: currentPage,
                  total: totalPages,
                  perPage: entries,
                  onChange: setCurrentPage,
                }}
                totalCount={filteredAllRemarks.length}
              />
            </div>
          )}
        </div>
      )}

      </div>{/* end sub-tab-content */}

      {/* ── VIEW DETAIL MODAL (read-only) ── */}
      {viewRemark && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.45)",
            backdropFilter: "blur(3px)",
            zIndex: 1000,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
          }}
        >
          <div
            style={{
              background: "#fff",
              borderRadius: 12,
              width: "100%",
              maxWidth: "540px",
              overflow: "hidden",
              boxShadow: "0 20px 40px rgba(0,0,0,0.25)",
            }}
          >
            <div
              style={{
                padding: "16px 20px",
                background: "#f8fafc",
                borderBottom: "1px solid #e2e8f0",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <MessageSquare size={20} style={{ color: "#2563eb" }} />
                <h3
                  style={{
                    margin: 0,
                    fontSize: 16,
                    fontWeight: 700,
                    color: "#1e293b",
                  }}
                >
                  Student Remark Details
                </h3>
              </div>
              <button
                onClick={() => setViewRemark(null)}
                style={{
                  background: "none",
                  border: "none",
                  cursor: "pointer",
                  color: "#94a3b8",
                }}
              >
                <X size={20} />
              </button>
            </div>

            <div style={{ padding: 20 }}>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: 12,
                  marginBottom: 16,
                  background: "#f8fafc",
                  padding: 14,
                  borderRadius: 8,
                  border: "1px solid #e2e8f0",
                }}
              >
                <div>
                  <div
                    style={{ fontSize: 11, color: "#64748b", fontWeight: 600 }}
                  >
                    STUDENT
                  </div>
                  <div
                    style={{
                      fontSize: 13.5,
                      fontWeight: 700,
                      color: "#1e293b",
                      marginTop: 2,
                    }}
                  >
                    {viewRemark.student_name}
                  </div>
                  <div style={{ fontSize: 11.5, color: "#64748b" }}>
                    Roll: {viewRemark.roll_no || "—"} |{" "}
                    {viewRemark.class_sec_display}
                  </div>
                </div>
                <div>
                  <div
                    style={{ fontSize: 11, color: "#64748b", fontWeight: 600 }}
                  >
                    TEACHER / AUTHOR
                  </div>
                  <div
                    style={{
                      fontSize: 13.5,
                      fontWeight: 700,
                      color: "#1e293b",
                      marginTop: 2,
                    }}
                  >
                    {viewRemark.teacher_name}
                  </div>
                </div>
                <div>
                  <div
                    style={{ fontSize: 11, color: "#64748b", fontWeight: 600 }}
                  >
                    SUBJECT
                  </div>
                  <div
                    style={{
                      fontSize: 13,
                      fontWeight: 600,
                      color: "#334155",
                      marginTop: 2,
                    }}
                  >
                    {viewRemark.subject_name || "General"}
                  </div>
                </div>
                <div>
                  <div
                    style={{ fontSize: 11, color: "#64748b", fontWeight: 600 }}
                  >
                    CATEGORY
                  </div>
                  <div style={{ marginTop: 4 }}>
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        padding: "2px 8px",
                        borderRadius: 10,
                        background: (
                          CATEGORY_COLORS[viewRemark.category?.toLowerCase()] ||
                          CATEGORY_COLORS.general
                        ).bg,
                        color: (
                          CATEGORY_COLORS[viewRemark.category?.toLowerCase()] ||
                          CATEGORY_COLORS.general
                        ).text,
                        border: `1px solid ${(CATEGORY_COLORS[viewRemark.category?.toLowerCase()] || CATEGORY_COLORS.general).border}`,
                        textTransform: "uppercase",
                      }}
                    >
                      {viewRemark.category || "General"}
                    </span>
                  </div>
                </div>
              </div>

              <div style={{ marginBottom: 16 }}>
                <label
                  style={{
                    fontSize: 12,
                    fontWeight: 700,
                    color: "#475569",
                    display: "block",
                    marginBottom: 6,
                  }}
                >
                  REMARK CONTENT
                </label>
                <div
                  style={{
                    background: "#fff",
                    border: "1px solid #cbd5e1",
                    borderRadius: 8,
                    padding: 14,
                    fontSize: 14,
                    color: "#1e293b",
                    lineHeight: 1.6,
                    whiteSpace: "pre-wrap",
                  }}
                >
                  {viewRemark.remark}
                </div>
              </div>

              <div
                style={{
                  fontSize: 11.5,
                  color: "#94a3b8",
                  fontWeight: 500,
                  marginBottom: 20,
                }}
              >
                Date (BS): {viewRemark.date_formatted}
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end" }}>
                <Button
                  variant="outline"
                  onClick={() => setViewRemark(null)}
                >
                  Close
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default RemarksPage;
