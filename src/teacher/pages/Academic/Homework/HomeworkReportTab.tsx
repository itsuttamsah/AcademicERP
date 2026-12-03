import React, { useEffect, useMemo, useState } from "react";
import { BookOpenText, Calculator, CalendarDays, FlaskConical, MoreHorizontal, NotebookPen, RotateCcw, Trash2, Eye } from "lucide-react";
import { TableEditButton, TableDeleteButton } from "../../../../components/ui/Button";
import NepaliDate from "nepali-date-converter";
import DataTableFooter from "../../../../components/DataTableFooter";
import SearchableSelect from "../../../../components/SearchableSelect";
import TableControls from "../../../../components/TableControls";
import NepaliDatePicker from "../../../../components/NepaliDatePicker";
import API_URL from "../../../../config/api";
import { useTeacher } from "../../../context/TeacherContext";

const getSubjectIcon = (subject: string) => {
  switch (subject) {
    case "Science":
      return <FlaskConical size={18} color="#6d5efc" />;
    case "Mathematics":
      return <Calculator size={18} color="#3b82f6" />;
    case "English":
      return <BookOpenText size={18} color="#0ea5e9" />;
    default:
      return <NotebookPen size={18} color="#64748b" />;
  }
};

const getStatusStyle = (status: string) => {
  switch (status) {
    case "Published":
      return { background: "#dff7e9", color: "#1f8c4c" };
    case "Due Soon":
      return { background: "#fff3d9", color: "#b76b00" };
    case "Completed":
      return { background: "#dfeafc", color: "#2c73d2" };
    case "Draft":
      return { background: "#e2e8f0", color: "#475569" };
    default:
      return { background: "#e2e8f0", color: "#475569" };
  }
};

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

const HomeworkReportTab: React.FC = () => {
  const { token } = useTeacher();
  const [homeworks, setHomeworks] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [entries, setEntries] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [classFilter, setClassFilter] = useState("All Classes");
  const [sectionFilter, setSectionFilter] = useState("All Sections");
  const [subjectFilter, setSubjectFilter] = useState("All Subjects");
  const [homeworkFilter, setHomeworkFilter] = useState("All Homework");
  const [statusFilter, setStatusFilter] = useState("All Status");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  useEffect(() => {
    const fetchHomeworks = async () => {
      if (!token) return;
      setLoading(true);
      try {
        const res = await fetch(`${API_URL}/api/homework`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (res.ok) {
          const rows = await res.json();
          setHomeworks(rows || []);
        } else {
          setHomeworks([]);
        }
      } catch (error) {
        console.error("Failed to load homework report data", error);
        setHomeworks([]);
      } finally {
        setLoading(false);
      }
    };

    fetchHomeworks();
  }, [token]);

  const classOptions = useMemo(() => {
    const values = new Set<string>();
    homeworks.forEach((item) => {
      if (item.class_name) values.add(item.class_name);
    });
    return [
      { value: "All Classes", label: "All Classes" },
      ...Array.from(values).map((value) => ({ value, label: value })),
    ];
  }, [homeworks]);

  const sectionOptions = useMemo(() => {
    const values = new Set<string>();
    homeworks.forEach((item) => {
      if (item.section_name && (classFilter === "All Classes" || item.class_name === classFilter)) {
        values.add(item.section_name);
      }
    });
    return [
      { value: "All Sections", label: "All Sections" },
      ...Array.from(values).map((value) => ({ value, label: value })),
    ];
  }, [homeworks, classFilter]);

  const subjectOptions = useMemo(() => {
    const values = new Set<string>();
    homeworks.forEach((item) => {
      const classMatch = classFilter === "All Classes" || item.class_name === classFilter;
      const sectionMatch = sectionFilter === "All Sections" || item.section_name === sectionFilter;
      if (item.subject_name && classMatch && sectionMatch) {
        values.add(item.subject_name);
      }
    });
    return [
      { value: "All Subjects", label: "All Subjects" },
      ...Array.from(values).map((value) => ({ value, label: value })),
    ];
  }, [homeworks, classFilter, sectionFilter]);

  const homeworkOptions = useMemo(() => {
    const values = new Set<string>();
    homeworks.forEach((item) => {
      const classMatch = classFilter === "All Classes" || item.class_name === classFilter;
      const sectionMatch = sectionFilter === "All Sections" || item.section_name === sectionFilter;
      if (item.title && classMatch && sectionMatch) {
        values.add(item.title);
      }
    });
    return [
      { value: "All Homework", label: "All Homework" },
      ...Array.from(values).map((value) => ({ value, label: value })),
    ];
  }, [homeworks, classFilter, sectionFilter]);

  const statusOptions = useMemo(() => {
    const values = new Set<string>();
    homeworks.forEach((item) => {
      if (item.status) values.add(item.status);
    });
    return [
      { value: "All Status", label: "All Status" },
      ...Array.from(values).map((value) => ({ value, label: value })),
    ];
  }, [homeworks]);

  const filtered = useMemo(() => {
    return homeworks.filter((item) => {
      const description = item.instructions || item.topic || "";
      const matchesSearch =
        !search ||
        (item.title || "").toLowerCase().includes(search.toLowerCase()) ||
        (item.subject_name || "").toLowerCase().includes(search.toLowerCase()) ||
        description.toLowerCase().includes(search.toLowerCase());

      const matchesClass = !classFilter || classFilter === "All Classes" || item.class_name === classFilter;
      const matchesSection = !sectionFilter || sectionFilter === "All Sections" || item.section_name === sectionFilter;
      const matchesSubject = !subjectFilter || subjectFilter === "All Subjects" || item.subject_name === subjectFilter;
      const matchesHomework = !homeworkFilter || homeworkFilter === "All Homework" || item.title === homeworkFilter;
      const matchesStatus = !statusFilter || statusFilter === "All Status" || item.status === statusFilter;

      const assignedDate = item.assigned_date ? new Date(item.assigned_date) : null;
      const dueDate = item.due_date ? new Date(item.due_date) : null;
      const matchesStart = !startDate || !assignedDate || assignedDate >= new Date(startDate);
      const matchesEnd = !endDate || !dueDate || dueDate <= new Date(endDate);

      return matchesSearch && matchesClass && matchesSection && matchesSubject && matchesHomework && matchesStatus && matchesStart && matchesEnd;
    });
  }, [homeworks, search, classFilter, sectionFilter, subjectFilter, homeworkFilter, statusFilter, startDate, endDate]);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, entries, classFilter, sectionFilter, subjectFilter, homeworkFilter, statusFilter, startDate, endDate]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / entries));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const paginatedData = filtered.slice((safeCurrentPage - 1) * entries, safeCurrentPage * entries);

  // Set default class/section when homeworks load if not already set
  useEffect(() => {
    if (homeworks.length > 0 && classFilter === "All Classes" && sectionFilter === "All Sections") {
      // Keep "All Classes" and "All Sections" as defaults
      return;
    }
  }, [homeworks, classFilter, sectionFilter]);

  // Reset section filter when class filter changes to ensure section is valid
  useEffect(() => {
    if (classFilter === "All Classes") {
      setSectionFilter("All Sections");
    } else if (classFilter && sectionOptions.length > 0) {
      const firstSection = sectionOptions[0]?.value || "All Sections";
      if (firstSection && sectionFilter !== firstSection) {
        setSectionFilter(firstSection);
      }
    }
  }, [classFilter, sectionOptions]);

  // Reset subject filter when class/section changes to ensure subject is valid
  useEffect(() => {
    if (subjectFilter !== "All Subjects" && subjectOptions.length > 0) {
      const validSubject = subjectOptions.some(opt => opt.value === subjectFilter);
      if (!validSubject) {
        setSubjectFilter("All Subjects");
      }
    }
  }, [subjectOptions, subjectFilter]);

  // Reset homework filter when class/section changes to ensure homework is valid
  useEffect(() => {
    if (homeworkFilter !== "All Homework" && homeworkOptions.length > 0) {
      const validHomework = homeworkOptions.some(opt => opt.value === homeworkFilter);
      if (!validHomework) {
        setHomeworkFilter("All Homework");
      }
    }
  }, [homeworkOptions, homeworkFilter]);

  const resetFilters = () => {
    setClassFilter("All Classes");
    setSectionFilter("All Sections");
    setSubjectFilter("All Subjects");
    setHomeworkFilter("All Homework");
    setStatusFilter("All Status");
    setStartDate("");
    setEndDate("");
    setSearch("");
  };

  return (
    <div style={{ padding: "var(--tab-content-padding)" }}>
      <div style={{ background: "#fff", border: "1px solid #dbe7f3", borderRadius: 10, overflow: "hidden" }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(200px, 1fr))", gap: "18px 18px", padding: "20px 20px 12px" }}>
          <div>
            <label style={{ display: "block", fontSize: 14, fontWeight: 600, color: "#334155", marginBottom: 8 }}>Class <span style={{ color: "#ef4444" }}>*</span></label>
            <SearchableSelect
              options={classOptions}
              value={classFilter}
              onChange={setClassFilter}
              placeholder={classOptions.length > 0 ? classOptions[0].label : "Select Class"}
              hideSearch
            />
          </div>

          <div>
            <label style={{ display: "block", fontSize: 14, fontWeight: 600, color: "#334155", marginBottom: 8 }}>Section <span style={{ color: "#ef4444" }}>*</span></label>
            <SearchableSelect
              options={sectionOptions}
              value={sectionFilter}
              onChange={setSectionFilter}
              placeholder={sectionOptions.length > 0 ? sectionOptions[0].label : "Select Section"}
              hideSearch
            />
          </div>

          <div>
            <label style={{ display: "block", fontSize: 14, fontWeight: 600, color: "#334155", marginBottom: 8 }}>Subject</label>
            <SearchableSelect
              options={subjectOptions}
              value={subjectFilter}
              onChange={setSubjectFilter}
              placeholder="All Subjects"
              hideSearch
            />
          </div>

          <div>
            <label style={{ display: "block", fontSize: 14, fontWeight: 600, color: "#334155", marginBottom: 8 }}>Homework</label>
            <SearchableSelect
              options={homeworkOptions}
              value={homeworkFilter}
              onChange={setHomeworkFilter}
              placeholder="All Homework"
              hideSearch
            />
          </div>

          <div>
            <label style={{ display: "block", fontSize: 14, fontWeight: 600, color: "#334155", marginBottom: 8 }}>Status</label>
            <SearchableSelect
              options={statusOptions}
              value={statusFilter}
              onChange={setStatusFilter}
              placeholder="All Status"
              hideSearch
            />
          </div>

          <div style={{ gridColumn: "span 2" }}>
            <label style={{ display: "block", fontSize: 14, fontWeight: 600, color: "#334155", marginBottom: 8 }}>Date Range (BS)</label>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div style={{ flex: 1 }}>
                <NepaliDatePicker
                  value={startDate}
                  onChange={setStartDate}
                  placeholder="Start Date"
                  mode="bs"
                  usePortal={true}
                  style={{ width: "100%", fontSize: 13 }}
                />
              </div>
              <span style={{ color: "#64748b", fontSize: 18, lineHeight: 1, minWidth: 16, textAlign: "center" }}>~</span>
              <div style={{ flex: 1 }}>
                <NepaliDatePicker
                  value={endDate}
                  onChange={setEndDate}
                  placeholder="End Date"
                  mode="bs"
                  usePortal={true}
                  style={{ width: "100%", fontSize: 13 }}
                />
              </div>
            </div>
          </div>

          <div style={{ display: "flex", justifyContent: "flex-end", alignItems: "end" }}>
            <button
              type="button"
              onClick={resetFilters}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                border: "1px solid #60a5fa",
                background: "#f8fbff",
                color: "#2563eb",
                borderRadius: 6,
                height: 38,
                padding: "0 18px",
                fontWeight: 600,
                cursor: "pointer",
                whiteSpace: "nowrap",
              }}
            >
              <RotateCcw size={16} />
              Reset Filters
            </button>
          </div>
        </div>

        <div style={{ background: "#eaf3ff", color: "#2563eb", fontSize: 15, fontWeight: 700, padding: "12px 18px", margin: "0 20px 14px", border: "1px solid #d4e6ff", borderRadius: 8, display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ width: 20, height: 20, borderRadius: "50%", background: "#dbeafe", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12 }}>i</div>
          Showing homework for {classFilter === "All Classes" ? "All Classes" : `${classFilter}${sectionFilter && sectionFilter !== "All Sections" ? ` - Section ${sectionFilter}` : ""}`}
        </div>

        <div style={{ padding: "0 20px" }}>
          <TableControls
            hideAdd
            hideExport
            hidePrint
            searchValue={search}
            onSearchChange={(value: string) => {
              setSearch(value);
              setCurrentPage(1);
            }}
            showEntries={entries}
            onEntriesChange={(value: number) => {
              setEntries(value);
              setCurrentPage(1);
            }}
          />
        </div>

        <div style={{ padding: "0 20px 16px" }}>
          <div className="data-table-wrap">
            <div className="data-table-container">
              <table className="data-table">
                <thead>
                  <tr>
                    <th style={{ width: 50 }}>#</th>
                    <th>Homework Title</th>
                    <th>Subject</th>
                    <th>Assigned Date (BS)</th>
                    <th>Due Date (BS)</th>
                    <th>Status</th>
                    <th>Submitted / Total</th>
                    <th style={{ width: 120 }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={8} style={{ textAlign: "center", padding: "28px 12px", color: "#64748b" }}>
                        Loading homework data...
                      </td>
                    </tr>
                  ) : paginatedData.length === 0 ? (
                    <tr>
                      <td colSpan={8} style={{ textAlign: "center", padding: "28px 12px", color: "#64748b" }}>
                        No homework found.
                      </td>
                    </tr>
                  ) : (
                    paginatedData.map((item, index) => (
                      <tr key={item.id}>
                        <td>{(safeCurrentPage - 1) * entries + index + 1}</td>
                        <td>
                          <div style={{ fontWeight: 600, color: "#0f172a", marginBottom: 4 }}>{item.title}</div>
                          <div style={{ color: "#64748b", fontSize: 12 }}>{item.instructions || item.topic || ""}</div>
                        </td>
                        <td>
                          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                            <div style={{ width: 28, height: 28, borderRadius: 6, background: "#eef2ff", display: "flex", alignItems: "center", justifyContent: "center" }}>
                              {getSubjectIcon(item.subject_name || "")}
                            </div>
                            <span>{item.subject_name}</span>
                          </div>
                        </td>
                        <td style={{ color: "#ef4444", fontWeight: 500 }}>{formatDateOnly(item.assigned_date)}</td>
                        <td style={{ color: "#ef4444", fontWeight: 500 }}>{formatDateOnly(item.due_date)}</td>
                        <td>
                          <span style={{ display: "inline-flex", alignItems: "center", padding: "6px 10px", borderRadius: 999, fontSize: 12, fontWeight: 700, ...getStatusStyle(item.status || "Published") }}>
                            {item.status || "Published"}
                          </span>
                        </td>
                        <td>
                          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                            <span style={{ minWidth: 46, fontWeight: 600, color: "#0f172a" }}>{Number(item.submitted_count || 0)} / {Number(item.total_count || 0)}</span>
                            <div style={{ width: 120, height: 8, borderRadius: 999, background: "#e2e8f0", overflow: "hidden" }}>
                              <div style={{ width: `${Math.min(Number(item.percentage || 0), 100)}%`, height: "100%", background: "#22c55e", borderRadius: 999 }} />
                            </div>
                          </div>
                        </td>
                        <td>
                          <div className="tbl-action-btns" style={{ justifyContent: "center" }}>
                            <TableEditButton
                              icon={Eye}
                              title="View homework"
                              style={{ color: "#2563eb", background: "#eff6ff" }}
                            />
                            <TableDeleteButton
                              icon={Trash2}
                              title="Delete homework"
                            />
                            <button className="tbl-icon-btn" title="More actions" style={{ width: 30, height: 30, borderRadius: 6 }}>
                              <MoreHorizontal size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div style={{ padding: "0 20px 16px" }}>
          <DataTableFooter
            total={filtered.length}
            rowsCount={paginatedData.length}
            pagination={{
              current: safeCurrentPage,
              total: totalPages,
              perPage: entries,
              onChange: setCurrentPage,
            }}
          />
        </div>
      </div>
    </div>
  );
};

export default HomeworkReportTab;
