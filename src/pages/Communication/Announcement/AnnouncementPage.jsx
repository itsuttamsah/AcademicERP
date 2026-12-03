import React, { useState, useEffect, useCallback, useRef } from "react";
import DOMPurify from "dompurify";
import {
  Pin,
  Eye,
  X,
  Upload,
  FileText,
  Trash2,
  AlertTriangle,
} from "lucide-react";
import NepaliDate from "nepali-date-converter";
import API_URL from "../../../config/api";
import TableControls from "../../../components/TableControls";
import DataTable from "../../../components/DataTable";
import AlertModal from "../../../components/AlertModal";
import RichTextEditor from "../../../components/RichTextEditor";
import NepaliDatePicker from "../../../components/NepaliDatePicker";
import {
  getAuthToken,
  getCurrentUser,
  getCurrentRole,
} from "../../../utils/authUtils";
import "./Announcement.css";
import Button from '../../../components/ui/Button';

// ─────────────────────────────────────────────────────────────────────────────
const CATEGORIES = [
  "All",
  "Academic",
  "Examination",
  "Holiday",
  "Event",
  "Placement",
  "Scholarship",
  "Emergency",
  "General",
  "Fee",
];

const BASE_TARGET_OPTIONS = [
  "Entire Institution",
  "All Students",
  "All Teachers",
  "All Parents",
  "Administration",
];

const EMPTY_FORM = {
  title: "",
  category: "General",
  target_audience: "Entire Institution",
  publish_date: "",
  expiry_date: "",
  author_name: "",
  content: "",
  attachment_url: "",
  is_pinned: false,
};

const getAuthHeader = () => {
  const token = getAuthToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
};

const getTodayBs = () => {
  const nd = new NepaliDate();
  return `${nd.getYear()}-${String(nd.getMonth() + 1).padStart(2, "0")}-${String(nd.getDate()).padStart(2, "0")}`;
};

const formatNepaliDateDisplay = (value) => {
  if (!value) return "—";

  const trimmed = String(value).trim();
  if (!trimmed) return "—";

  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed) && Number(trimmed.slice(0, 4)) >= 2000) {
    return trimmed;
  }

  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return trimmed;

  const nd = new NepaliDate(d);
  return `${nd.getYear()}-${String(nd.getMonth() + 1).padStart(2, "0")}-${String(nd.getDate()).padStart(2, "0")}`;
};

// ─────────────────────────────────────────────────────────────────────────────
const AnnouncementPage = () => {
  // ── Data state ────────────────────────────────────────────────────────────
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);

  // ── Filter / pagination state ─────────────────────────────────────────────
  const [activeCategory, setActiveCategory] = useState("All");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);

  // ── In-page Form state ────────────────────────────────────────────────────
  const [showForm, setShowForm] = useState(false);
  const [editRow, setEditRow] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef(null);

  // ── Modal states for View / Delete ──────────────────────────────────────
  const [viewRow, setViewRow] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [alert, setAlert] = useState({
    show: false,
    title: "",
    message: "",
    type: "success",
  });

  // ─────────────────────────────────────────────────────────────────────────
  const showAlert = (title, message, type = "success") =>
    setAlert({ show: true, title, message, type });

  // ── Fetch from API ────────────────────────────────────────────────────────
  const fetchAnnouncements = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page,
        limit: perPage,
        ...(activeCategory !== "All" ? { category: activeCategory } : {}),
        ...(search ? { search } : {}),
      });
      const res = await fetch(`${API_URL}/api/announcements?${params}`, {
        headers: getAuthHeader(),
      });
      if (!res.ok) throw new Error("Failed to load");
      const json = await res.json();
      setRows(json.data || []);
      setTotal(json.total || 0);
    } catch (err) {
      console.error("[AnnouncementPage]", err);
    } finally {
      setLoading(false);
    }
  }, [page, perPage, activeCategory, search]);

  const [targetOptions, setTargetOptions] = useState(BASE_TARGET_OPTIONS);
  const myRole = getCurrentRole();
  const isTeacherOrCoordinator =
    myRole === "teacher" || myRole === "coordinator";
  const isAccountant = myRole === "accountant";
  const isAdmin = myRole === "admin";
  const availableCategories = isAccountant
    ? ["Fee"]
    : CATEGORIES.filter((c) => c !== "All");

  // Ownership rule (mirrors the backend's PUT/DELETE checks exactly, so the
  // buttons a user sees always match what they're actually allowed to do):
  //  - Admin-created (created_by_teacher_id is null) -> only Admin can edit/delete.
  //  - Teacher/Coordinator/Accountant-created -> only that same creator (matched
  //    by their own teacher_id) can edit/delete it, nobody else — including Admin.
  const canManageAnnouncement = useCallback(
    (row) => {
      if (!row) return false;
      if (
        row.created_by_teacher_id === null ||
        row.created_by_teacher_id === undefined
      ) {
        return isAdmin;
      }
      const myTeacherId = getCurrentUser()?.teacher_id;
      return (
        myTeacherId != null &&
        String(myTeacherId) === String(row.created_by_teacher_id)
      );
    },
    [isAdmin],
  );

  useEffect(() => {
    if (isTeacherOrCoordinator) {
      // Teacher can only target their own classes — no institution/teacher-
      // wide broadcast options, matching the write-scoping enforced server-side.
      let classUrl = `${API_URL}/api/teacher-portal/my-teaching-classes`;
      if (myRole === "coordinator")
        classUrl = `${API_URL}/api/teacher-portal/my-coordinator-classes`;

      fetch(classUrl, { headers: getAuthHeader() })
        .then((res) => res.json())
        .then((classes) => {
          if (Array.isArray(classes)) {
            const names = [
              ...new Set(classes.map((c) => c.class_name).filter(Boolean)),
            ];
            setTargetOptions(names);
          }
        })
        .catch((err) =>
          console.error("[AnnouncementPage] Teaching classes load error:", err),
        );
      return;
    }
    fetch(`${API_URL}/api/classes`, { headers: getAuthHeader() })
      .then((res) => res.json())
      .then((classes) => {
        if (Array.isArray(classes) && classes.length > 0) {
          const names = classes
            .map((c) => c.name || c.className)
            .filter(Boolean);
          setTargetOptions([...BASE_TARGET_OPTIONS, ...names]);
        }
      })
      .catch((err) =>
        console.error("[AnnouncementPage] Classes load error:", err),
      );
  }, [isTeacherOrCoordinator, myRole]);

  useEffect(() => {
    fetchAnnouncements();
  }, [fetchAnnouncements]);
  useEffect(() => {
    setPage(1);
  }, [activeCategory, search, perPage]);

  // ── Form open / close ─────────────────────────────────────────────────────
  const openAdd = () => {
    setEditRow(null);
    setForm({
      ...EMPTY_FORM,
      category: isAccountant ? "Fee" : "General",
      publish_date: getTodayBs(),
      target_audience: isTeacherOrCoordinator
        ? targetOptions[0] || ""
        : EMPTY_FORM.target_audience,
    });
    setFormError("");
    setShowForm(true);
  };

  const openEdit = (row) => {
    setEditRow(row);
    setForm({
      title: row.title || "",
      category: row.category || "General",
      target_audience: row.target_audience || "Entire Institution",
      publish_date: row.publish_date || "",
      expiry_date: row.expiry_date || "",
      author_name: row.author_name || "",
      content: row.content || "",
      attachment_url: row.attachment_url || "",
      is_pinned: !!row.is_pinned,
    });
    setFormError("");
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditRow(null);
    setForm(EMPTY_FORM);
    setFormError("");
  };

  const handleResetForm = () => {
    if (editRow) {
      openEdit(editRow);
    } else {
      setForm({ ...EMPTY_FORM, publish_date: getTodayBs() });
    }
    setFormError("");
  };

  // ── File & Photo Upload Handler ──────────────────────────────────────────
  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setFormError("");
    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch(`${API_URL}/api/announcements/upload`, {
        method: "POST",
        headers: getAuthHeader(),
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");

      setForm((f) => ({ ...f, attachment_url: data.url }));
    } catch (err) {
      console.error("[FileUpload]", err);
      setFormError(err.message || "Photo upload failed");
    } finally {
      setUploading(false);
    }
  };

  // ── Save (create / update) ────────────────────────────────────────────────
  const handleSave = async () => {
    if (!form.title.trim()) {
      setFormError("Title is required.");
      return;
    }
    if (!form.publish_date) {
      setFormError("Publish date is required.");
      return;
    }
    if (!form.content.trim()) {
      setFormError("Content is required.");
      return;
    }

    setSaving(true);
    setFormError("");
    try {
      const url = editRow
        ? `${API_URL}/api/announcements/${editRow.id}`
        : `${API_URL}/api/announcements`;
      const method = editRow ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json", ...getAuthHeader() },
        body: JSON.stringify({ ...form, is_pinned: form.is_pinned ? 1 : 0 }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Save failed");
      closeForm();
      fetchAnnouncements();
      showAlert(
        "Success",
        editRow
          ? "Announcement updated successfully."
          : "Announcement published successfully.",
      );
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  // ── Pin toggle ────────────────────────────────────────────────────────────
  const handlePin = async (row) => {
    try {
      const res = await fetch(`${API_URL}/api/announcements/${row.id}/pin`, {
        method: "PUT",
        headers: getAuthHeader(),
      });
      if (!res.ok) throw new Error("Pin toggle failed");
      fetchAnnouncements();
    } catch (err) {
      showAlert("Error", err.message, "error");
    }
  };

  // ── Delete ────────────────────────────────────────────────────────────────
  const handleDeleteConfirmed = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      const res = await fetch(
        `${API_URL}/api/announcements/${confirmDelete.id}`,
        {
          method: "DELETE",
          headers: getAuthHeader(),
        },
      );
      if (!res.ok) throw new Error("Delete failed");
      setConfirmDelete(null);
      fetchAnnouncements();
      showAlert("Deleted", "Announcement has been deleted.");
    } catch (err) {
      showAlert("Error", err.message, "error");
    } finally {
      setDeleting(false);
    }
  };

  // ── Export columns ────────────────────────────────────────────────────────
  const exportColumns = [
    { key: "title", label: "Title" },
    { key: "category", label: "Category" },
    { key: "target_audience", label: "Target Audience" },
    { key: "publish_date", label: "Publish Date" },
    { key: "expiry_date", label: "Expiry Date" },
    { key: "author_name", label: "Author" },
    { key: "views_count", label: "Views" },
  ];

  // ── Table columns ─────────────────────────────────────────────────────────
  const columns = [
    {
      key: "sno",
      label: "S.NO.",
      width: 56,
      align: "center",
      render: (_, idx) => (page - 1) * perPage + idx + 1,
    },

    ...(isAdmin
      ? [
          {
            key: "is_pinned",
            label: "PIN",
            width: 50,
            align: "center",
            render: (row) => (
              <button
                className={`ann-pin-btn ${row.is_pinned ? "pinned" : ""}`}
                title={row.is_pinned ? "Unpin" : "Pin"}
                onClick={(e) => {
                  e.stopPropagation();
                  handlePin(row);
                }}
              >
                <Pin size={15} />
              </button>
            ),
          },
        ]
      : []),

    {
      key: "title",
      label: "TITLE",
      render: (row) => (
        <div style={{ cursor: "pointer" }} onClick={() => setViewRow(row)}>
          <div
            style={{ fontWeight: 600, color: "#0f172a", fontSize: "13.5px" }}
          >
            {row.title}
          </div>
          {row.is_pinned === 1 && (
            <span
              style={{ fontSize: "11px", color: "#2563eb", fontWeight: 700 }}
            >
              📌 Pinned
            </span>
          )}
        </div>
      ),
    },

    {
      key: "category",
      label: "CATEGORY",
      width: 120,
      render: (row) => (
        <span className={`ann-badge ${row.category}`}>{row.category}</span>
      ),
    },

    { key: "target_audience", label: "TARGET", width: 150 },

    { key: "publish_date", label: "PUBLISH DATE", width: 110, align: "center", render: (row) => formatNepaliDateDisplay(row.publish_date) },

    {
      key: "expiry_date",
      label: "EXPIRY DATE",
      width: 110,
      align: "center",
      render: (row) =>
        row.expiry_date || <span style={{ color: "#94a3b8" }}>—</span>,
    },

    { key: "author_name", label: "AUTHOR", width: 130 },

    {
      key: "views_count",
      label: "VIEWS",
      width: 60,
      align: "center",
      render: (row) => (
        <span style={{ color: "#64748b", fontWeight: 600 }}>
          {row.views_count || 0}
        </span>
      ),
    },
  ];

  // ─────────────────────────────────────────────────────────────────────────
  // ── IN-PAGE FORM VIEW (When Add / Edit is clicked, matching Class tab) ───
  // ─────────────────────────────────────────────────────────────────────────
  if (showForm) {
    const isImage =
      form.attachment_url &&
      /\.(jpg|jpeg|png|webp|gif)$/i.test(form.attachment_url);

    return (
      <div className="module-container">
        <div className="form-section">
          {formError && <div className="ann-error">{formError}</div>}

          {/* Form Fields Grid */}
          <div className="ann-form-grid">
            {/* Title */}
            <div className="ann-field span-2">
              <label>Title *</label>
              <input
                type="text"
                placeholder="Enter announcement title..."
                value={form.title}
                onChange={(e) =>
                  setForm((f) => ({ ...f, title: e.target.value }))
                }
              />
            </div>

            {/* Category */}
            <div className="ann-field">
              <label>Category *</label>
              <select
                value={form.category}
                onChange={(e) =>
                  setForm((f) => ({ ...f, category: e.target.value }))
                }
              >
                {availableCategories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            {/* Target Audience */}
            <div className="ann-field">
              <label>Target Audience *</label>
              <select
                value={form.target_audience}
                onChange={(e) =>
                  setForm((f) => ({ ...f, target_audience: e.target.value }))
                }
              >
                {targetOptions.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            {/* Publish Date */}
            <div className="ann-field">
              <label>
                Publish Date *{" "}
                <span className="ann-field-hint">(B.S.)</span>
              </label>
              <NepaliDatePicker
                value={form.publish_date}
                onChange={(value) =>
                  setForm((f) => ({ ...f, publish_date: value }))
                }
                placeholder="2083-04-10"
                usePortal={true}
                mode="bs"
                style={{ width: "100%" }}
              />
            </div>

            {/* Expiry Date */}
            <div className="ann-field">
              <label>
                Expiry Date <span className="ann-field-hint">(Optional, B.S.)</span>
              </label>
              <NepaliDatePicker
                value={form.expiry_date}
                onChange={(value) =>
                  setForm((f) => ({ ...f, expiry_date: value }))
                }
                placeholder="2083-04-30"
                usePortal={true}
                mode="bs"
                style={{ width: "100%" }}
              />
            </div>

            {/* Author */}
            <div className="ann-field span-2">
              <label>Author / Issued By</label>
              <input
                type="text"
                placeholder="e.g. Principal Office, Exam Controller"
                value={form.author_name}
                onChange={(e) =>
                  setForm((f) => ({ ...f, author_name: e.target.value }))
                }
              />
            </div>

            {/* Pin Checkbox — admin only */}
            {isAdmin && (
              <div className="ann-field">
                <label>&nbsp;</label>
                <label className="ann-checkbox-row">
                  <input
                    type="checkbox"
                    checked={form.is_pinned}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, is_pinned: e.target.checked }))
                    }
                  />
                  Pin to top of list
                </label>
              </div>
            )}

            {/* Content Body with WYSIWYG Rich Text Editor */}
            <div className="ann-field span-2">
              <label>Content *</label>
              <RichTextEditor
                value={form.content}
                onChange={(val) => setForm((f) => ({ ...f, content: val }))}
                placeholder="Write announcement body here..."
              />
            </div>

            {/* Photo & Attachment Upload Section */}
            <div className="ann-field span-1">
              <label>Photo / Attachment</label>
              <input
                type="file"
                ref={fileInputRef}
                style={{ display: "none" }}
                accept="image/*,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                onChange={handleFileUpload}
              />

              <div
                className="ann-upload-box"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="ann-upload-icon" size={24} />
                <div className="ann-upload-text">
                  {uploading ? (
                    "Uploading File..."
                  ) : (
                    <>
                      Click or drag photo / attachment file to{" "}
                      <strong>Upload</strong>
                    </>
                  )}
                </div>
              </div>

              {form.attachment_url && (
                <div className="ann-preview-container">
                  {isImage ? (
                    <img
                      src={
                        form.attachment_url.startsWith("http")
                          ? form.attachment_url
                          : `${API_URL}${form.attachment_url}`
                      }
                      alt="Attachment Preview"
                      className="ann-preview-thumb"
                    />
                  ) : (
                    <FileText size={32} color="#2563eb" />
                  )}
                  <div className="ann-preview-info">
                    <span className="ann-preview-filename">
                      {form.attachment_url.split("/").pop()}
                    </span>
                    <span className="ann-preview-url">
                      {form.attachment_url}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="ann-preview-remove"
                    title="Remove Attachment"
                    onClick={() =>
                      setForm((f) => ({ ...f, attachment_url: "" }))
                    }
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Form Actions Footer */}
          <div className="ann-form-actions">
            <Button
              type="button"
              variant="outline"
              onClick={closeForm}
            >
              Back To List
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={handleResetForm}
            >
              Reset Form
            </Button>
            <button
              type="button"
              className="ann-btn-save"
              onClick={handleSave}
              disabled={saving}
            >
              {saving
                ? "Publishing..."
                : editRow
                  ? "Update Announcement"
                  : "Publish Announcement"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────────────────
  // ── ANNOUNCEMENTS TABLE LIST VIEW ─────────────────────────────────────────
  // ─────────────────────────────────────────────────────────────────────────
  return (
    <div className="module-container">
      <div className="form-section">
        {/* ── Category Tabs ────────────────────────────────────────────────── */}
        <div className="ann-tabs">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              className={`ann-tab ${activeCategory === cat ? "active" : ""}`}
              onClick={() => setActiveCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* ── Table Controls ───────────────────────────────────────────────── */}
        <TableControls
          addButtonLabel="+ Add Announcement"
          onAddClick={openAdd}
          searchValue={search}
          onSearchChange={setSearch}
          showEntries={perPage}
          onEntriesChange={setPerPage}
          data={rows}
          columns={exportColumns}
          title="Announcements"
        />

        {/* ── Data Table ───────────────────────────────────────────────────── */}
        <DataTable
          columns={columns}
          rows={loading ? [] : rows}
          onEdit={openEdit}
          onDelete={(row) => setConfirmDelete(row)}
          canEdit={canManageAnnouncement}
          canDelete={canManageAnnouncement}
          showActions={true}
          totalCount={total}
          pagination={{
            current: page,
            total: Math.max(1, Math.ceil(total / perPage)),
            onChange: setPage,
          }}
        />

        {/* ── View Modal ───────────────────────────────────────────────────── */}
        {viewRow && (
          <div className="ann-modal-overlay" onClick={() => setViewRow(null)}>
            <div
              className="ann-modal ann-modal-lg"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="ann-modal-header">
                <h2>Announcement Details</h2>
                <button
                  className="ann-modal-close"
                  onClick={() => setViewRow(null)}
                >
                  <X size={18} />
                </button>
              </div>
              <div className="ann-modal-body">
                <h3
                  style={{
                    fontSize: "17px",
                    fontWeight: "700",
                    color: "#0f172a",
                    marginBottom: "16px",
                  }}
                >
                  {viewRow.is_pinned ? "📌 " : ""}
                  {viewRow.title}
                </h3>

                <div className="ann-view-meta">
                  <div className="ann-view-meta-item">
                    <span className="ann-view-meta-label">Category</span>
                    <span className="ann-view-meta-value">
                      <span className={`ann-badge ${viewRow.category}`}>
                        {viewRow.category}
                      </span>
                    </span>
                  </div>
                  <div className="ann-view-meta-item">
                    <span className="ann-view-meta-label">Target Audience</span>
                    <span className="ann-view-meta-value">
                      {viewRow.target_audience}
                    </span>
                  </div>
                  <div className="ann-view-meta-item">
                    <span className="ann-view-meta-label">Published By</span>
                    <span className="ann-view-meta-value">
                      {viewRow.author_name || "—"}
                    </span>
                  </div>
                  <div className="ann-view-meta-item">
                    <span className="ann-view-meta-label">Publish Date</span>
                    <span className="ann-view-meta-value">
                      {formatNepaliDateDisplay(viewRow.publish_date)}
                    </span>
                  </div>
                  <div className="ann-view-meta-item">
                    <span className="ann-view-meta-label">Expiry Date</span>
                    <span className="ann-view-meta-value">
                      {viewRow.expiry_date ? formatNepaliDateDisplay(viewRow.expiry_date) : "No expiry"}
                    </span>
                  </div>
                  <div className="ann-view-meta-item">
                    <span className="ann-view-meta-label">Total Views</span>
                    <span className="ann-view-meta-value">
                      {viewRow.views_count || 0}
                    </span>
                  </div>
                </div>

                <div className="ann-field" style={{ marginBottom: 0 }}>
                  <label>Content</label>
                  <div
                    className="ann-view-content"
                    dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(viewRow.content || '') }}
                  />
                </div>

                {viewRow.attachment_url && (
                  <div style={{ marginTop: "14px", fontSize: "13.5px" }}>
                    <strong>Attachment:</strong>{" "}
                    <a
                      href={
                        viewRow.attachment_url.startsWith("http")
                          ? viewRow.attachment_url
                          : `${API_URL}${viewRow.attachment_url}`
                      }
                      target="_blank"
                      rel="noreferrer"
                      style={{ color: "#2563eb" }}
                    >
                      View Attachment / Photo
                    </a>
                  </div>
                )}
              </div>
              <div className="ann-modal-footer">
                <button
                  className="ann-btn-cancel"
                  onClick={() => setViewRow(null)}
                >
                  Close
                </button>
                {canManageAnnouncement(viewRow) && (
                  <button
                    className="ann-btn-save"
                    onClick={() => {
                      setViewRow(null);
                      openEdit(viewRow);
                    }}
                  >
                    Edit Announcement
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ── Delete Confirm Modal ─────────────────────────────────────────── */}
        {confirmDelete && (
          <div
            className="ann-modal-overlay"
            onClick={() => !deleting && setConfirmDelete(null)}
          >
            <div
              className="ann-modal"
              style={{ maxWidth: 440 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="ann-modal-header">
                <h2>Delete Announcement</h2>
                <button
                  className="ann-modal-close"
                  onClick={() => setConfirmDelete(null)}
                >
                  <X size={18} />
                </button>
              </div>
              <div
                className="ann-modal-body"
                style={{ textAlign: "center", padding: "28px 24px" }}
              >
                <AlertTriangle
                  size={40}
                  color="#f59e0b"
                  style={{ marginBottom: 12 }}
                />
                <p
                  style={{
                    fontSize: "15px",
                    color: "#1e293b",
                    fontWeight: 600,
                    marginBottom: 6,
                  }}
                >
                  Are you sure you want to delete this announcement?
                </p>
                <p style={{ fontSize: "13.5px", color: "#64748b" }}>
                  <strong>"{confirmDelete.title}"</strong>
                  <br />
                  This action cannot be undone.
                </p>
              </div>
              <div className="ann-modal-footer">
                <button
                  className="ann-btn-cancel"
                  onClick={() => setConfirmDelete(null)}
                  disabled={deleting}
                >
                  Cancel
                </button>
                <button
                  className="ann-btn-save"
                  style={{ background: "#dc2626" }}
                  onClick={handleDeleteConfirmed}
                  disabled={deleting}
                >
                  {deleting ? "Deleting..." : "Yes, Delete"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ── Alert Modal ──────────────────────────────────────────────────── */}
        <AlertModal
          show={alert.show}
          title={alert.title}
          message={alert.message}
          type={alert.type}
          onClose={() => setAlert((a) => ({ ...a, show: false }))}
        />
      </div>
    </div>
  );
};

export default AnnouncementPage;
