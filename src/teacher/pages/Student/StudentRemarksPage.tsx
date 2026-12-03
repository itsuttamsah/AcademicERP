import React, { useState, useEffect, useMemo } from "react";
import {
  MessageSquare,
  Plus,
  Edit2,
  Trash2,
  X,
  Bell,
  Paperclip,
  Upload,
} from "lucide-react";
import SearchableSelect from "../../../components/SearchableSelect";
import TableControls from "../../../components/TableControls";
import DataTable from "../../../components/DataTable";
import API_URL from "../../../config/api.js";
import { useTeacher } from "../../context/TeacherContext";
import NepaliDate from "nepali-date-converter";
import Button, { TableEditButton, TableDeleteButton } from '../../../components/ui/Button';
import { confirmDialog, alertDialog } from '@/components/ConfirmDialog';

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

const formatNepaliDate = (isoString: string) => {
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

// "Remark Type" — what kind of remark this is.
const CATEGORIES = [
  { value: "general", label: "General" },
  { value: "class_performance", label: "Class Performance" },
  { value: "assignment", label: "Assignment" },
  { value: "behavior", label: "Behavior" },
];

const CATEGORY_COLORS: Record<string, string> = {
  general: "#64748b",
  class_performance: "#3b82f6",
  assignment: "#8b5cf6",
  behavior: "#f59e0b",
};

// "Remark For" — merit/demerit framing for the remark as a whole.
const REMARK_FOR_OPTIONS = [
  { value: "merit", label: "Merit" },
  { value: "demerit", label: "Demerit" },
  { value: "others", label: "Others" },
];

const REMARK_FOR_COLORS: Record<string, string> = {
  merit: "#10b981",
  demerit: "#ef4444",
  others: "#64748b",
};

const POINT_VALUES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

const SORT_OPTIONS = [
  { value: "roll_no", label: "Roll No." },
  { value: "name", label: "Name (A-Z)" },
  { value: "id", label: "Student ID" },
];

const EMPTY_FORM = {
  remark: "",
  category: "general",
  subject_id: "",
  remark_for: "others",
  points: null as number | null,
  attachment_url: "",
  attachment_name: "",
};

const StudentRemarksPage: React.FC = () => {
  const { token, user } = useTeacher();
  const h = {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };

  const [classSections, setClassSections] = useState<any[]>([]);
  const [selectedCS, setSelectedCS] = useState("");
  const [sortBy, setSortBy] = useState("roll_no");
  const [students, setStudents] = useState<any[]>([]);
  const [loadingStudents, setLoadingStudents] = useState(false);

  // Table controls
  const [search, setSearch] = useState("");
  const [entries, setEntries] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  // Modal / Remarks state
  const [selectedStudentForRemarks, setSelectedStudentForRemarks] =
    useState<any>(null);
  const [remarks, setRemarks] = useState<any[]>([]);
  const [loadingRemarks, setLoadingRemarks] = useState(false);

  // Remark Editor
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState("");
  const [formError, setFormError] = useState("");

  const showMsg = (t: string) => {
    setMsg(t);
    setTimeout(() => setMsg(""), 3000);
  };

  // Fetch teaching classes (or coordinator classes for coordinators)
  useEffect(() => {
    const endpoint = user?.role === 'coordinator'
      ? '/api/teacher-portal/my-coordinator-classes'
      : '/api/teacher-portal/my-teaching-classes';
    
    fetch(`${API_URL}${endpoint}`, { headers: h })
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => {
        setClassSections(data);
        if (data.length > 0)
          setSelectedCS(`${data[0].class_id}|${data[0].section_id || ""}`);
      });
  }, [user?.role]);

  // Fetch students
  useEffect(() => {
    if (!selectedCS) {
      setStudents([]);
      return;
    }
    const [classId, sectionId] = selectedCS.split("|");
    setLoadingStudents(true);
    const qs = new URLSearchParams({
      class_id: classId,
      ...(sectionId ? { section_id: sectionId } : {}),
    });
    fetch(`${API_URL}/api/teacher-portal/students?${qs}`, { headers: h })
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => setStudents(data))
      .finally(() => setLoadingStudents(false));
  }, [selectedCS]);

  // Subjects the teacher actually teaches for this class-section — a remark
  // must be tagged with one of these (enforced server-side too).
  const [subjects, setSubjects] = useState<any[]>([]);
  useEffect(() => {
    if (!selectedCS) {
      setSubjects([]);
      return;
    }
    const [classId, sectionId] = selectedCS.split("|");
    const qs = new URLSearchParams({
      class_id: classId,
      ...(sectionId ? { section_id: sectionId } : {}),
    });
    fetch(`${API_URL}/api/teacher-portal/my-subjects?${qs}`, { headers: h })
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => setSubjects(data));
  }, [selectedCS]);

  const csOptions = classSections.map((cs) => ({
    value: `${cs.class_id}|${cs.section_id || ""}`,
    label: cs.class_name + (cs.section_name ? ` - ${cs.section_name}` : ""),
  }));

  // Filtering & Sorting
  const sortedStudents = useMemo(() => {
    let list = [...students];
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (s) =>
          `${s.first_name} ${s.last_name}`.toLowerCase().includes(q) ||
          String(s.roll_no || "").includes(q) ||
          String(s.id).includes(q),
      );
    }
    list.sort((a, b) => {
      if (sortBy === "roll_no")
        return (parseInt(a.roll_no) || 0) - (parseInt(b.roll_no) || 0);
      if (sortBy === "id") return a.id - b.id;
      return `${a.first_name} ${a.last_name}`.localeCompare(
        `${b.first_name} ${b.last_name}`,
      );
    });
    return list.map((s) => ({
      ...s,
      class_section:
        `${s.class_name || s.class || ""}${s.section_name ? ` / ${s.section_name}` : ""}`.trim() ||
        "—",
    }));
  }, [students, search, sortBy]);

  const totalPages = Math.max(1, Math.ceil(sortedStudents.length / entries));
  const displayedStudents = sortedStudents.slice(
    (currentPage - 1) * entries,
    currentPage * entries,
  );

  // Columns for DataTable
  const columns = [
    { key: "roll_no", label: "SID (Roll No)", width: 120 },
    { key: "class_section", label: "Class-Section", width: 180 },
    {
      key: "name",
      label: "Name",
      render: (s: any) => (
        <span style={{ fontWeight: 500, color: "#1e293b" }}>
          {s.first_name} {s.last_name}
        </span>
      ),
    },
    {
      key: "remarks_action",
      label: "Remarks",
      width: 140,
      align: "center" as const,
      render: (s: any) => (
        <button
          onClick={() => openRemarksModal(s)}
          style={{
            background: "var(--primary)",
            color: "#fff",
            border: "none",
            borderRadius: "4px",
            padding: "4px 12px",
            fontSize: "12px",
            fontWeight: 600,
            cursor: "pointer",
            display: "inline-flex",
            alignItems: "center",
            gap: "4px",
          }}
        >
          <MessageSquare size={13} />
          Remarks
        </button>
      ),
    },
    {
      key: "action",
      label: "Action",
      width: 100,
      align: "center" as const,
      render: (s: any) => (
        <button
          onClick={() => alert("Notification placeholder")}
          style={{
            background: "none",
            border: "none",
            cursor: "pointer",
            color: "#64748b",
          }}
          title="Notification Placeholder"
        >
          <Bell size={18} />
        </button>
      ),
    },
  ];

  // Remarks Logic
  const fetchRemarks = (studentId: string) => {
    if (!studentId) {
      setRemarks([]);
      return;
    }
    setLoadingRemarks(true);
    fetch(`${API_URL}/api/teacher-portal/remarks?student_id=${studentId}`, {
      headers: h,
    })
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => setRemarks(data))
      .finally(() => setLoadingRemarks(false));
  };

  const openRemarksModal = (student: any) => {
    setSelectedStudentForRemarks(student);
    fetchRemarks(String(student.id));
  };

  const closeRemarksModal = () => {
    setSelectedStudentForRemarks(null);
    setRemarks([]);
    setShowForm(false);
  };

  const openAdd = () => {
    setEditId(null);
    setForm({
      ...EMPTY_FORM,
      subject_id: subjects[0]?.id ? String(subjects[0].id) : "",
    });
    setFormError("");
    setShowForm(true);
  };
  const openEdit = (r: any) => {
    setEditId(r.id);
    setForm({
      remark: r.remark,
      category: r.category,
      subject_id: r.subject_id ? String(r.subject_id) : "",
      remark_for: r.remark_for || "others",
      points: r.points ?? null,
      attachment_url: r.attachment_url || "",
      attachment_name: r.attachment_name || "",
    });
    setFormError("");
    setShowForm(true);
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setFormError("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(`${API_URL}/api/teacher-portal/remarks/upload`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` }, // no Content-Type — browser sets multipart boundary
        body: fd,
      });
      if (res.ok) {
        const data = await res.json();
        setForm((prev) => ({
          ...prev,
          attachment_url: data.url,
          attachment_name: data.filename,
        }));
      } else {
        setFormError("File upload failed. Please try again.");
      }
    } catch {
      setFormError("File upload failed. Please try again.");
    } finally {
      setUploading(false);
      e.target.value = ""; // allow re-selecting the same file
    }
  };

  const removeAttachment = () =>
    setForm((prev) => ({ ...prev, attachment_url: "", attachment_name: "" }));

  const handleSave = async () => {
    if (!form.remark.trim() || !selectedStudentForRemarks || !form.subject_id)
      return;
    if (!form.points) {
      setFormError("Please select points (1-10).");
      return;
    }
    setFormError("");
    setSaving(true);
    try {
      const url = editId
        ? `${API_URL}/api/teacher-portal/remarks/${editId}`
        : `${API_URL}/api/teacher-portal/remarks`;
      const res = await fetch(url, {
        method: editId ? "PUT" : "POST",
        headers: h,
        body: JSON.stringify({
          student_id: selectedStudentForRemarks.id,
          remark: form.remark,
          category: form.category,
          subject_id: form.subject_id,
          remark_for: form.remark_for,
          points: form.points,
          attachment_url: form.attachment_url || null,
          attachment_name: form.attachment_name || null,
        }),
      });
      if (res.ok) {
        showMsg(editId ? "Remark updated" : "Remark added");
        setShowForm(false);
        fetchRemarks(String(selectedStudentForRemarks.id));
        window.dispatchEvent(new Event("erp_data_changed"));
      } else {
        const d = await res.json().catch(() => ({}));
        showMsg(d.error || "Failed to save remark");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!await confirmDialog("Delete this remark?")) return;
    await fetch(`${API_URL}/api/teacher-portal/remarks/${id}`, {
      method: "DELETE",
      headers: h,
    });
    showMsg("Remark deleted");
    fetchRemarks(String(selectedStudentForRemarks.id));
  };

  return (
    <div
      style={{
        height: "100%",
        minHeight: 0,
        display: "flex",
        flexDirection: "column",
      }}
    >
      {/* ── STICKY TOP CONTROLS ── */}
      <div
        style={{
          position: "sticky",
          top: 0,
          zIndex: 10,
          background: "#f8fafc",
          padding: "14px 20px 0",
        }}
      >
        {/* Row 1 & 2: Labels and Dropdowns */}
        <div
          style={{
            display: "flex",
            gap: 14,
            flexWrap: "wrap",
            marginBottom: "14px",
          }}
        >
          <div style={{ minWidth: 240 }}>
            <label
              style={{
                fontSize: 12,
                fontWeight: 600,
                color: "#475569",
                display: "block",
                marginBottom: 6,
              }}
            >
              Class - Section
            </label>
            <SearchableSelect
              options={csOptions}
              value={selectedCS}
              onChange={(v: any) => {
                setSelectedCS(v);
                setCurrentPage(1);
              }}
              placeholder="Select class..."
            />
          </div>
          <div style={{ minWidth: 200 }}>
            <label
              style={{
                fontSize: 12,
                fontWeight: 600,
                color: "#475569",
                display: "block",
                marginBottom: 6,
              }}
            >
              Sort By
            </label>
            <SearchableSelect
              options={SORT_OPTIONS}
              value={sortBy}
              onChange={(v: any) => {
                setSortBy(v);
                setCurrentPage(1);
              }}
              placeholder="Sort by..."
            />
          </div>
        </div>

        {/* Row 3: Table Controls */}
        <TableControls
          hideAdd
          searchValue={search}
          onSearchChange={(v: string) => {
            setSearch(v);
            setCurrentPage(1);
          }}
          showEntries={entries}
          onEntriesChange={(v: number) => {
            setEntries(v);
            setCurrentPage(1);
          }}
          data={displayedStudents}
          filename="student_remarks_list.csv"
        />
      </div>

      {/* ── SCROLLABLE TABLE AREA ── */}
      <div style={{ flex: 1, overflowY: "auto", padding: "0 20px 20px" }}>
        <style>{`
          .sticky-header-table .data-table thead th {
            position: sticky;
            top: 0;
            z-index: 5;
            background: #f8fafc; /* match header background */
          }
        `}</style>
        {loadingStudents ? (
          <div
            style={{ padding: "3rem", textAlign: "center", color: "#94a3b8" }}
          >
            Loading students...
          </div>
        ) : (
          <div className="sticky-header-table">
            <DataTable
              columns={columns}
              rows={displayedStudents}
              showActions={false}
              showFooter={true}
              pagination={{
                current: currentPage,
                total: totalPages,
                perPage: entries,
                onChange: setCurrentPage,
              }}
              totalCount={sortedStudents.length}
            />
          </div>
        )}
      </div>

      {/* ── REMARKS MODAL ── */}
      {selectedStudentForRemarks && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.4)",
            backdropFilter: "blur(2px)",
            zIndex: 1000,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <div
            style={{
              background: "#f8fafc",
              borderRadius: "12px",
              width: "100%",
              maxWidth: "650px",
              maxHeight: "85vh",
              display: "flex",
              flexDirection: "column",
              boxShadow: "0 20px 40px rgba(0,0,0,0.2)",
              overflow: "hidden",
            }}
          >
            {/* Modal Header */}
            <div
              style={{
                padding: "16px 20px",
                background: "#fff",
                borderBottom: "1px solid #e2e8f0",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <div>
                <h3
                  style={{
                    margin: 0,
                    fontSize: 16,
                    fontWeight: 700,
                    color: "#1e293b",
                  }}
                >
                  Remarks for {selectedStudentForRemarks.first_name}{" "}
                  {selectedStudentForRemarks.last_name}
                </h3>
                <p
                  style={{ margin: "2px 0 0", fontSize: 13, color: "#64748b" }}
                >
                  SID: {selectedStudentForRemarks.id} | Roll No:{" "}
                  {selectedStudentForRemarks.roll_no || "-"}
                </p>
              </div>
              <div
                style={{ display: "flex", gap: "10px", alignItems: "center" }}
              >
                {!showForm && (
                  <Button
                    variant="primary"
                    onClick={openAdd}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                      padding: "6px 12px",
                    }}
                  >
                    <Plus size={14} /> Add Remark
                  </Button>
                )}
                <button
                  onClick={closeRemarksModal}
                  style={{
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                    color: "#94a3b8",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: 32,
                    height: 32,
                    borderRadius: "50%",
                    padding: 0,
                  }}
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            {/* Modal Content */}
            <div style={{ flex: 1, overflowY: "auto", padding: "20px" }}>
              {msg && (
                <div
                  style={{
                    marginBottom: "16px",
                    padding: "10px 14px",
                    background: "#f0fdf4",
                    border: "1px solid #bbf7d0",
                    borderRadius: 4,
                    color: "#16a34a",
                    fontSize: 13,
                  }}
                >
                  {msg}
                </div>
              )}

              {showForm ? (
                <div
                  style={{
                    background: "#fff",
                    border: "1px solid #e2e8f0",
                    borderRadius: 10,
                    padding: "1.5rem",
                    boxShadow: "0 4px 6px -1px rgba(0,0,0,0.05)",
                  }}
                >
                  <h4
                    style={{
                      margin: "0 0 16px",
                      fontSize: 14,
                      fontWeight: 700,
                      color: "#1e293b",
                    }}
                  >
                    {editId ? "Edit Remark" : "New Remark"}
                  </h4>

                  {formError && (
                    <div
                      style={{
                        marginBottom: 12,
                        padding: "8px 12px",
                        background: "#fef2f2",
                        border: "1px solid #fecaca",
                        borderRadius: 4,
                        color: "#dc2626",
                        fontSize: 12.5,
                      }}
                    >
                      {formError}
                    </div>
                  )}

                  <div className="form-group" style={{ marginBottom: 12 }}>
                    <label
                      style={{
                        fontSize: 12,
                        fontWeight: 500,
                        color: "#475569",
                        display: "block",
                        marginBottom: 4,
                      }}
                    >
                      Subject *
                    </label>
                    <SearchableSelect
                      options={subjects.map((s) => ({
                        value: String(s.id),
                        label: s.subject_name,
                      }))}
                      value={form.subject_id}
                      onChange={(v: any) =>
                        setForm((prev) => ({ ...prev, subject_id: v }))
                      }
                      placeholder="Select subject..."
                    />
                    {subjects.length === 0 && (
                      <p
                        style={{
                          fontSize: 11.5,
                          color: "#dc2626",
                          margin: "4px 0 0",
                        }}
                      >
                        You don't teach any subject to this class-section yet.
                      </p>
                    )}
                  </div>

                  {/* Remarks For: Merit / Demerit / Others */}
                  <div className="form-group" style={{ marginBottom: 12 }}>
                    <label
                      style={{
                        fontSize: 12,
                        fontWeight: 500,
                        color: "#475569",
                        display: "block",
                        marginBottom: 6,
                      }}
                    >
                      Select Remarks For *
                    </label>
                    <div style={{ display: "flex", gap: 8 }}>
                      {REMARK_FOR_OPTIONS.map((opt) => {
                        const active = form.remark_for === opt.value;
                        const color = REMARK_FOR_COLORS[opt.value];
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() =>
                              setForm((prev) => ({
                                ...prev,
                                remark_for: opt.value,
                              }))
                            }
                            style={{
                              flex: 1,
                              padding: "8px 10px",
                              borderRadius: 6,
                              fontSize: 12.5,
                              fontWeight: 600,
                              cursor: "pointer",
                              border: `1.5px solid ${active ? color : "#e2e8f0"}`,
                              background: active ? `${color}14` : "#fff",
                              color: active ? color : "#64748b",
                            }}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Remark Type */}
                  <div className="form-group" style={{ marginBottom: 12 }}>
                    <label
                      style={{
                        fontSize: 12,
                        fontWeight: 500,
                        color: "#475569",
                        display: "block",
                        marginBottom: 4,
                      }}
                    >
                      Remark Type
                    </label>
                    <SearchableSelect
                      options={CATEGORIES}
                      value={form.category}
                      onChange={(v: any) =>
                        setForm((prev) => ({ ...prev, category: v }))
                      }
                      placeholder="Remark type..."
                    />
                  </div>

                  {/* Points 1-10 */}
                  <div className="form-group" style={{ marginBottom: 12 }}>
                    <label
                      style={{
                        fontSize: 12,
                        fontWeight: 500,
                        color: "#475569",
                        display: "block",
                        marginBottom: 6,
                      }}
                    >
                      Points *
                    </label>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      {POINT_VALUES.map((p) => {
                        const active = form.points === p;
                        return (
                          <button
                            key={p}
                            type="button"
                            onClick={() =>
                              setForm((prev) => ({ ...prev, points: p }))
                            }
                            style={{
                              width: 32,
                              height: 32,
                              borderRadius: "50%",
                              fontSize: 12.5,
                              fontWeight: 700,
                              cursor: "pointer",
                              border: `1.5px solid ${active ? "var(--primary)" : "#e2e8f0"}`,
                              background: active ? "var(--primary)" : "#fff",
                              color: active ? "#fff" : "#475569",
                            }}
                          >
                            {p}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Description */}
                  <div className="form-group" style={{ marginBottom: 12 }}>
                    <label
                      style={{
                        fontSize: 12,
                        fontWeight: 500,
                        color: "#475569",
                        display: "block",
                        marginBottom: 4,
                      }}
                    >
                      Description
                    </label>
                    <textarea
                      value={form.remark}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, remark: e.target.value }))
                      }
                      rows={4}
                      placeholder="Explain the remark..."
                      style={{
                        width: "100%",
                        border: "1px solid #cbd5e1",
                        borderRadius: 6,
                        padding: "8px 10px",
                        fontSize: 13.5,
                        fontFamily: "inherit",
                        resize: "vertical",
                        boxSizing: "border-box",
                      }}
                    />
                  </div>

                  {/* Attachment */}
                  <div className="form-group">
                    <label
                      style={{
                        fontSize: 12,
                        fontWeight: 500,
                        color: "#475569",
                        display: "block",
                        marginBottom: 4,
                      }}
                    >
                      Attachment (optional)
                    </label>
                    {form.attachment_url ? (
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 8,
                          padding: "8px 10px",
                          border: "1px solid #e2e8f0",
                          borderRadius: 6,
                          background: "#f8fafc",
                        }}
                      >
                        <Paperclip size={14} color="#64748b" />
                        <a
                          href={`${API_URL}${form.attachment_url}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            fontSize: 12.5,
                            color: "var(--primary)",
                            flex: 1,
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {form.attachment_name || "Attached file"}
                        </a>
                        <button
                          type="button"
                          onClick={removeAttachment}
                          style={{
                            background: "none",
                            border: "none",
                            cursor: "pointer",
                            color: "#94a3b8",
                            display: "flex",
                          }}
                        >
                          <X size={14} />
                        </button>
                      </div>
                    ) : (
                      <label
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 8,
                          padding: "8px 10px",
                          border: "1px dashed #cbd5e1",
                          borderRadius: 6,
                          cursor: uploading ? "wait" : "pointer",
                          color: "#64748b",
                          fontSize: 12.5,
                        }}
                      >
                        <Upload size={14} />
                        {uploading ? "Uploading..." : "Choose a file to attach"}
                        <input
                          type="file"
                          onChange={handleFileSelect}
                          disabled={uploading}
                          style={{ display: "none" }}
                        />
                      </label>
                    )}
                  </div>

                  <div
                    className="form-btn-row"
                    style={{
                      marginTop: 16,
                      justifyContent: "flex-end",
                      gap: 10,
                    }}
                  >
                    <Button
                      variant="outline"
                      onClick={() => setShowForm(false)}
                    >
                      Cancel
                    </Button>
                    <Button
                      variant="primary"
                      onClick={handleSave}
                      disabled={saving || uploading || !form.subject_id}
                    >
                      {saving ? "Saving..." : "Save Remark"}
                    </Button>
                  </div>
                </div>
              ) : (
                <>
                  {loadingRemarks ? (
                    <div
                      style={{
                        textAlign: "center",
                        padding: "2rem",
                        color: "#94a3b8",
                      }}
                    >
                      Loading remarks...
                    </div>
                  ) : remarks.length === 0 ? (
                    <div
                      style={{
                        textAlign: "center",
                        padding: "4rem 2rem",
                        color: "#94a3b8",
                        background: "#fff",
                        border: "1px dashed #cbd5e1",
                        borderRadius: 10,
                      }}
                    >
                      <MessageSquare
                        size={40}
                        style={{ opacity: 0.3, marginBottom: 12 }}
                      />
                      <p style={{ margin: 0 }}>
                        No remarks yet for this student.
                      </p>
                      <Button
                        variant="outline"
                        onClick={openAdd}
                        style={{ marginTop: 16 }}
                      >
                        Create the first remark
                      </Button>
                    </div>
                  ) : (
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: 12,
                      }}
                    >
                      {remarks.map((r) => (
                        <div
                          key={r.id}
                          style={{
                            background: "#fff",
                            border: "1px solid #e2e8f0",
                            borderRadius: 10,
                            padding: "14px 16px",
                            boxShadow: "0 1px 2px 0 rgba(0,0,0,0.05)",
                          }}
                        >
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "flex-start",
                              marginBottom: 8,
                            }}
                          >
                            <div
                              style={{
                                display: "flex",
                                gap: 8,
                                alignItems: "center",
                                flexWrap: "wrap",
                              }}
                            >
                              {r.remark_for && (
                                <span
                                  style={{
                                    fontSize: 11,
                                    fontWeight: 700,
                                    padding: "3px 10px",
                                    borderRadius: 20,
                                    background: `${REMARK_FOR_COLORS[r.remark_for] || REMARK_FOR_COLORS.others}18`,
                                    color:
                                      REMARK_FOR_COLORS[r.remark_for] ||
                                      REMARK_FOR_COLORS.others,
                                    textTransform: "uppercase",
                                    letterSpacing: "0.5px",
                                  }}
                                >
                                  {REMARK_FOR_OPTIONS.find(
                                    (o) => o.value === r.remark_for,
                                  )?.label || r.remark_for}
                                </span>
                              )}
                              <span
                                style={{
                                  fontSize: 11,
                                  fontWeight: 700,
                                  padding: "3px 10px",
                                  borderRadius: 20,
                                  background: `${CATEGORY_COLORS[r.category] || CATEGORY_COLORS.general}18`,
                                  color:
                                    CATEGORY_COLORS[r.category] ||
                                    CATEGORY_COLORS.general,
                                  textTransform: "uppercase",
                                  letterSpacing: "0.5px",
                                }}
                              >
                                {CATEGORIES.find((c) => c.value === r.category)
                                  ?.label || r.category}
                              </span>
                              {r.subject_name && (
                                <span
                                  style={{
                                    fontSize: 11.5,
                                    fontWeight: 600,
                                    color: "#475569",
                                  }}
                                >
                                  {r.subject_name}
                                </span>
                              )}
                              {r.points != null && (
                                <span
                                  style={{
                                    fontSize: 11,
                                    fontWeight: 700,
                                    color: "var(--primary)",
                                  }}
                                >
                                  {r.points}/10
                                </span>
                              )}
                            </div>
                            <div style={{ display: "flex", gap: 6 }}>
                              <TableEditButton
                                icon={Edit2}
                                onClick={() => openEdit(r)}
                              />
                              <TableDeleteButton
                                icon={Trash2}
                                onClick={() => handleDelete(r.id)}
                              />
                            </div>
                          </div>
                          <p
                            style={{
                              margin: 0,
                              fontSize: 13.5,
                              color: "#1e293b",
                              lineHeight: 1.6,
                            }}
                          >
                            {r.remark}
                          </p>
                          {r.attachment_url && (
                            <a
                              href={`${API_URL}${r.attachment_url}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 5,
                                marginTop: 8,
                                fontSize: 12,
                                color: "var(--primary)",
                                textDecoration: "none",
                              }}
                            >
                              <Paperclip size={12} />{" "}
                              {r.attachment_name || "View attachment"}
                            </a>
                          )}
                          <p
                            style={{
                              margin: "8px 0 0",
                              fontSize: 11,
                              color: "#94a3b8",
                              fontWeight: 500,
                            }}
                          >
                            {formatNepaliDate(r.created_at)}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default StudentRemarksPage;
