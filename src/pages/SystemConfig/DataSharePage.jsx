import React, { useState, useEffect, useRef, useMemo } from "react";
import { useLocation, NavLink } from "react-router-dom";
import {
  Upload,
  Download,
  Trash2,
  Search,
  FileText,
  Image,
  File,
  FileSpreadsheet,
  Folder,
  X,
  Eye,
  ChevronDown,
  Filter,
  CloudUpload,
  CheckCircle,
  AlertCircle,
  Loader,
  RefreshCw,
  FileBadge,
  Clock,
  User,
  Tag,
  HardDrive,
} from "lucide-react";
import API_URL from "../../config/api";
import TableControls from "../../components/TableControls";
import DataTableFooter from "../../components/DataTableFooter";
import AlertModal from "../../components/AlertModal";
import Button, { TableDeleteButton } from "../../components/ui/Button";

// ─── constants ─────────────────────────────────────────────────────────────────

const TABS = [
  { label: "UPLOAD FILES", path: "/system-config/data/share" },
  { label: "DOWNLOAD FILES", path: "/system-config/data/share/download" },
];

const CATEGORIES = [
  { value: "", label: "All Categories" },
  { value: "Circular", label: "Circular" },
  { value: "Exam Paper", label: "Exam Paper" },
  { value: "Notice", label: "Notice" },
  { value: "Form", label: "Form" },
  { value: "Image", label: "Image" },
  { value: "Report", label: "Report" },
  { value: "Other", label: "Other" },
];

const ALLOWED_EXTENSIONS = [
  ".pdf",
  ".doc",
  ".docx",
  ".xls",
  ".xlsx",
  ".ppt",
  ".pptx",
  ".txt",
  ".csv",
  ".jpg",
  ".jpeg",
  ".png",
  ".gif",
  ".webp",
  ".zip",
  ".rar",
  ".mp4",
  ".mp3",
];

const MAX_FILE_SIZE_MB = 20;

// ─── helpers ───────────────────────────────────────────────────────────────────

function formatBytes(bytes) {
  if (!bytes) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDate(str) {
  if (!str) return "—";
  const d = new Date(str);
  return (
    d.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }) +
    " " +
    d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })
  );
}

function getFileIcon(filename) {
  const ext = (filename || "").split(".").pop().toLowerCase();
  const iconStyle = { size: 18 };
  if (["jpg", "jpeg", "png", "gif", "webp"].includes(ext))
    return <Image {...iconStyle} style={{ color: "#8b5cf6" }} />;
  if (["pdf"].includes(ext))
    return <FileBadge {...iconStyle} style={{ color: "#ef4444" }} />;
  if (["doc", "docx"].includes(ext))
    return <FileText {...iconStyle} style={{ color: "#3b82f6" }} />;
  if (["xls", "xlsx", "csv"].includes(ext))
    return <FileSpreadsheet {...iconStyle} style={{ color: "#10b981" }} />;
  if (["ppt", "pptx"].includes(ext))
    return <FileText {...iconStyle} style={{ color: "#f97316" }} />;
  if (["zip", "rar"].includes(ext))
    return <Folder {...iconStyle} style={{ color: "#eab308" }} />;
  return <File {...iconStyle} style={{ color: "#94a3b8" }} />;
}

function getCategoryBadgeStyle(cat) {
  const map = {
    Circular: { bg: "#eff6ff", color: "#2563eb", border: "#bfdbfe" },
    "Exam Paper": { bg: "#fef3c7", color: "#92400e", border: "#fde68a" },
    Notice: { bg: "#f0fdf4", color: "#15803d", border: "#bbf7d0" },
    Form: { bg: "#fdf4ff", color: "#7e22ce", border: "#e9d5ff" },
    Image: { bg: "#fff7ed", color: "#c2410c", border: "#fed7aa" },
    Report: { bg: "#f0f9ff", color: "#0369a1", border: "#bae6fd" },
    Other: { bg: "#f8fafc", color: "#475569", border: "#e2e8f0" },
  };
  return map[cat] || map["Other"];
}

// ─── Upload Tab ────────────────────────────────────────────────────────────────

const UploadTab = () => {
  const fileInputRef = useRef(null);
  const dropRef = useRef(null);

  const [dragging, setDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [fileError, setFileError] = useState("");
  const [form, setForm] = useState({
    title: "",
    description: "",
    category: "",
  });
  const [uploading, setUploading] = useState(false);
  const [recentUploads, setRecentUploads] = useState([]);
  const [loadingRecent, setLoadingRecent] = useState(false);
  const [alert, setAlert] = useState({ show: false });
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [search, setSearch] = useState("");
  const [entries, setEntries] = useState(10);
  const [page, setPage] = useState(1);
  const [uploadProgress, setUploadProgress] = useState(0);

  useEffect(() => {
    fetchMyUploads();
  }, []);

  const fetchMyUploads = async () => {
    setLoadingRecent(true);
    try {
      const token = localStorage.getItem("erp_token");
      const res = await fetch(`${API_URL}/api/shared-files?mine=true`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) setRecentUploads(await res.json());
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingRecent(false);
    }
  };

  const validateFile = (file) => {
    if (!file) return "No file selected.";
    const ext = "." + file.name.split(".").pop().toLowerCase();
    if (!ALLOWED_EXTENSIONS.includes(ext))
      return `File type not allowed. Allowed: ${ALLOWED_EXTENSIONS.join(", ")}`;
    if (file.size > MAX_FILE_SIZE_MB * 1024 * 1024)
      return `File too large. Max size: ${MAX_FILE_SIZE_MB} MB`;
    return "";
  };

  const onFileChange = (file) => {
    const err = validateFile(file);
    setFileError(err);
    setSelectedFile(err ? null : file);
    if (!err && !form.title)
      setForm((f) => ({ ...f, title: file.name.replace(/\.[^/.]+$/, "") }));
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) onFileChange(file);
  };

  const handleUpload = async () => {
    if (!selectedFile) {
      setFileError("Please select a file.");
      return;
    }
    if (!form.title.trim()) {
      setAlert({
        show: true,
        title: "Missing Title",
        message: "Please enter a title for the file.",
        type: "danger",
        onClose: () => setAlert({ show: false }),
      });
      return;
    }
    if (!form.category) {
      setAlert({
        show: true,
        title: "Missing Category",
        message: "Please select a category.",
        type: "danger",
        onClose: () => setAlert({ show: false }),
      });
      return;
    }

    setUploading(true);
    setUploadProgress(0);
    try {
      const token = localStorage.getItem("erp_token");
      const fd = new FormData();
      fd.append("file", selectedFile);
      fd.append("title", form.title.trim());
      fd.append("description", form.description.trim());
      fd.append("category", form.category);

      // Simulate progress with XHR for real progress tracking
      const xhr = new XMLHttpRequest();
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable)
          setUploadProgress(Math.round((e.loaded / e.total) * 100));
      };

      const result = await new Promise((resolve, reject) => {
        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300)
            resolve(JSON.parse(xhr.responseText));
          else reject(JSON.parse(xhr.responseText));
        };
        xhr.onerror = () => reject({ error: "Network error" });
        xhr.open("POST", `${API_URL}/api/shared-files/upload`);
        xhr.setRequestHeader("Authorization", `Bearer ${token}`);
        xhr.send(fd);
      });

      setAlert({
        show: true,
        title: "Upload Successful",
        message: `"${form.title}" has been uploaded successfully.`,
        type: "success",
        onClose: () => setAlert({ show: false }),
      });
      setSelectedFile(null);
      setForm({ title: "", description: "", category: "" });
      if (fileInputRef.current) fileInputRef.current.value = "";
      fetchMyUploads();
    } catch (e) {
      setAlert({
        show: true,
        title: "Upload Failed",
        message: e.error || "Failed to upload file.",
        type: "danger",
        onClose: () => setAlert({ show: false }),
      });
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  };

  const handleDeleteClick = (row) => {
    setDeleteTarget(row);
    setAlert({
      show: true,
      title: "Delete File",
      type: "danger",
      message: `Are you sure you want to delete "${row.title}"?\nThis action cannot be undone.`,
      showCancel: true,
      confirmText: "Delete",
      cancelText: "Cancel",
      onConfirm: () => confirmDelete(row),
      onClose: () => {
        setAlert({ show: false });
        setDeleteTarget(null);
      },
    });
  };

  const confirmDelete = async (row) => {
    try {
      const token = localStorage.getItem("erp_token");
      const res = await fetch(`${API_URL}/api/shared-files/${row.id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        window.dispatchEvent(new Event("erp_data_changed"));
        setRecentUploads((prev) => prev.filter((f) => f.id !== row.id));
        setAlert({
          show: true,
          title: "Deleted",
          message: "File deleted successfully.",
          type: "success",
          onClose: () => setAlert({ show: false }),
        });
      } else {
        const err = await res.json();
        setAlert({
          show: true,
          title: "Delete Failed",
          message: err.error || "Could not delete file.",
          type: "danger",
          onClose: () => setAlert({ show: false }),
        });
      }
    } catch (e) {
      setAlert({
        show: true,
        title: "Error",
        message: "Connection failed.",
        type: "danger",
        onClose: () => setAlert({ show: false }),
      });
    }
  };

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return recentUploads.filter(
      (f) =>
        (f.title || "").toLowerCase().includes(q) ||
        (f.original_filename || "").toLowerCase().includes(q) ||
        (f.category || "").toLowerCase().includes(q),
    );
  }, [recentUploads, search]);

  const totalPages = Math.ceil(filtered.length / entries);
  const paginated =
    entries === 999999
      ? filtered
      : filtered.slice((page - 1) * entries, page * entries);

  return (
    <div style={{ padding: "20px 24px" }}>
      {/* ── Upload Card ─────────────────────────────────────────── */}
      <div
        style={{
          background: "#fff",
          border: "1.5px solid #e2e8f0",
          borderRadius: 6,
          marginBottom: 24,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            padding: "14px 20px",
            borderBottom: "1px solid #e2e8f0",
            background: "#f8fafc",
            display: "flex",
            alignItems: "center",
            gap: 8,
          }}
        >
          <CloudUpload size={17} style={{ color: "var(--primary)" }} />
          <span
            style={{
              fontWeight: 700,
              fontSize: 13,
              color: "#1e293b",
              letterSpacing: "0.03em",
            }}
          >
            UPLOAD NEW FILE
          </span>
        </div>
        <div style={{ padding: "20px 24px" }}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 340px",
              gap: 24,
            }}
          >
            {/* Drop Zone */}
            <div>
              <div
                ref={dropRef}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                style={{
                  border: `2px dashed ${dragging ? "var(--primary)" : selectedFile ? "#10b981" : "#cbd5e1"}`,
                  borderRadius: 6,
                  background: dragging
                    ? "#f0f9ff"
                    : selectedFile
                      ? "#f0fdf4"
                      : "#f8fafc",
                  padding: "32px 20px",
                  textAlign: "center",
                  cursor: "pointer",
                  transition: "all 0.2s",
                  minHeight: 140,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                }}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  style={{ display: "none" }}
                  accept={ALLOWED_EXTENSIONS.join(",")}
                  onChange={(e) => onFileChange(e.target.files[0])}
                />
                {selectedFile ? (
                  <>
                    <div
                      style={{
                        width: 44,
                        height: 44,
                        background: "#dcfce7",
                        borderRadius: "50%",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <CheckCircle size={24} style={{ color: "#10b981" }} />
                    </div>
                    <div
                      style={{
                        fontWeight: 600,
                        fontSize: 14,
                        color: "#15803d",
                      }}
                    >
                      {selectedFile.name}
                    </div>
                    <div style={{ fontSize: 12, color: "#64748b" }}>
                      {formatBytes(selectedFile.size)}
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedFile(null);
                        setFileError("");
                        if (fileInputRef.current)
                          fileInputRef.current.value = "";
                      }}
                      style={{
                        background: "#fee2e2",
                        border: "none",
                        borderRadius: 4,
                        padding: "4px 12px",
                        fontSize: 12,
                        color: "#dc2626",
                        cursor: "pointer",
                        fontWeight: 500,
                        marginTop: 4,
                      }}
                    >
                      Remove
                    </button>
                  </>
                ) : (
                  <>
                    <div
                      style={{
                        width: 48,
                        height: 48,
                        background: "#e0f2fe",
                        borderRadius: "50%",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Upload size={22} style={{ color: "var(--primary)" }} />
                    </div>
                    <div
                      style={{
                        fontWeight: 600,
                        fontSize: 14,
                        color: "#1e293b",
                      }}
                    >
                      {dragging ? "Drop file here" : "Click or drag file here"}
                    </div>
                    <div
                      style={{
                        fontSize: 12,
                        color: "#94a3b8",
                        lineHeight: 1.6,
                      }}
                    >
                      PDF, Word, Excel, Images, ZIP and more
                      <br />
                      Max size: {MAX_FILE_SIZE_MB} MB
                    </div>
                  </>
                )}
              </div>
              {fileError && (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    color: "#dc2626",
                    fontSize: 12,
                    marginTop: 6,
                  }}
                >
                  <AlertCircle size={13} /> {fileError}
                </div>
              )}
            </div>

            {/* Form Fields */}
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <div className="form-group">
                <label>
                  Title <span className="req">*</span>
                </label>
                <input
                  type="text"
                  value={form.title}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, title: e.target.value }))
                  }
                  placeholder="Enter file title"
                />
              </div>
              <div className="form-group">
                <label>
                  Category <span className="req">*</span>
                </label>
                <select
                  value={form.category}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, category: e.target.value }))
                  }
                >
                  <option value="">— Select Category —</option>
                  {CATEGORIES.filter((c) => c.value).map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>Description</label>
                <textarea
                  value={form.description}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, description: e.target.value }))
                  }
                  placeholder="Optional short description..."
                  style={{ minHeight: 68, resize: "vertical" }}
                />
              </div>

              {/* Progress Bar */}
              {uploading && uploadProgress > 0 && (
                <div>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      fontSize: 12,
                      color: "#64748b",
                      marginBottom: 4,
                    }}
                  >
                    <span>Uploading…</span>
                    <span>{uploadProgress}%</span>
                  </div>
                  <div
                    style={{
                      height: 6,
                      background: "#e2e8f0",
                      borderRadius: 99,
                    }}
                  >
                    <div
                      style={{
                        height: "100%",
                        width: `${uploadProgress}%`,
                        background: "var(--primary)",
                        borderRadius: 99,
                        transition: "width 0.2s",
                      }}
                    />
                  </div>
                </div>
              )}

              <button
                onClick={handleUpload}
                disabled={uploading || !selectedFile}
                style={{
                  background:
                    uploading || !selectedFile ? "#94a3b8" : "var(--primary)",
                  color: "#fff",
                  border: "none",
                  borderRadius: 4,
                  height: 36,
                  fontWeight: 600,
                  fontSize: 13,
                  cursor:
                    uploading || !selectedFile ? "not-allowed" : "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 7,
                  transition: "background 0.2s",
                }}
              >
                {uploading ? (
                  <>
                    <Loader size={15} className="spin-anim" /> Uploading…
                  </>
                ) : (
                  <>
                    <CloudUpload size={15} /> Upload File
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ── My Uploads Table ─────────────────────────────────────── */}
      <div
        style={{
          background: "#fff",
          border: "1.5px solid #e2e8f0",
          borderRadius: 6,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            padding: "14px 20px",
            borderBottom: "1px solid #e2e8f0",
            background: "#f8fafc",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <HardDrive size={16} style={{ color: "var(--primary)" }} />
            <span
              style={{
                fontWeight: 700,
                fontSize: 13,
                color: "#1e293b",
                letterSpacing: "0.03em",
              }}
            >
              MY UPLOADED FILES
            </span>
            <span
              style={{
                background: "var(--primary)",
                color: "#fff",
                borderRadius: 99,
                fontSize: 11,
                fontWeight: 700,
                padding: "1px 8px",
              }}
            >
              {recentUploads.length}
            </span>
          </div>
          <button
            onClick={fetchMyUploads}
            style={{
              background: "none",
              border: "none",
              cursor: "pointer",
              color: "#64748b",
              display: "flex",
              alignItems: "center",
              gap: 4,
              fontSize: 12,
            }}
          >
            <RefreshCw size={13} /> Refresh
          </button>
        </div>
        <div style={{ padding: "0 20px 4px" }}>
          <TableControls
            searchValue={search}
            onSearchChange={(v) => {
              setSearch(v);
              setPage(1);
            }}
            showEntries={entries}
            onEntriesChange={(n) => {
              setEntries(n);
              setPage(1);
            }}
            hideAdd
            hideExport
            hidePrint
          />
          <div className="data-table-wrap">
            <div className="data-table-container">
              <table className="data-table" style={{ minWidth: 680 }}>
                <thead>
                  <tr>
                    <th style={{ width: 36, textAlign: "center" }}>#</th>
                    <th>FILE</th>
                    <th style={{ width: 110 }}>CATEGORY</th>
                    <th style={{ width: 80, textAlign: "right" }}>SIZE</th>
                    <th style={{ width: 150 }}>UPLOADED ON</th>
                    <th style={{ width: 90, textAlign: "center" }}>ACTION</th>
                  </tr>
                </thead>
                <tbody>
                  {loadingRecent ? (
                    <tr>
                      <td
                        colSpan={6}
                        style={{
                          textAlign: "center",
                          padding: 28,
                          color: "#94a3b8",
                        }}
                      >
                        <Loader
                          size={18}
                          className="spin-anim"
                          style={{ display: "inline-block" }}
                        />
                      </td>
                    </tr>
                  ) : paginated.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        style={{
                          textAlign: "center",
                          padding: 32,
                          color: "#94a3b8",
                          fontSize: 13,
                        }}
                      >
                        No files uploaded yet
                      </td>
                    </tr>
                  ) : (
                    paginated.map((f, i) => (
                      <tr key={f.id}>
                        <td
                          style={{
                            textAlign: "center",
                            color: "#94a3b8",
                            fontSize: 12,
                          }}
                        >
                          {(page - 1) * entries + i + 1}
                        </td>
                        <td>
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 9,
                            }}
                          >
                            {getFileIcon(f.original_filename)}
                            <div>
                              <div
                                style={{
                                  fontWeight: 600,
                                  fontSize: 13,
                                  color: "#1e293b",
                                }}
                              >
                                {f.title}
                              </div>
                              <div style={{ fontSize: 11, color: "#94a3b8" }}>
                                {f.original_filename}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td>
                          {f.category &&
                            (() => {
                              const s = getCategoryBadgeStyle(f.category);
                              return (
                                <span
                                  style={{
                                    background: s.bg,
                                    color: s.color,
                                    border: `1px solid ${s.border}`,
                                    borderRadius: 4,
                                    fontSize: 11,
                                    fontWeight: 600,
                                    padding: "2px 8px",
                                  }}
                                >
                                  {f.category}
                                </span>
                              );
                            })()}
                        </td>
                        <td
                          style={{
                            textAlign: "right",
                            fontSize: 12,
                            color: "#64748b",
                          }}
                        >
                          {formatBytes(f.file_size)}
                        </td>
                        <td style={{ fontSize: 12, color: "#64748b" }}>
                          {formatDate(f.uploaded_at)}
                        </td>
                        <td style={{ textAlign: "center" }}>
                          <div
                            className="tbl-action-btns"
                            style={{ justifyContent: "center" }}
                          >
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              icon={Download}
                              title="Download"
                              onClick={() =>
                                forceDownload(
                                  `${API_URL}/uploads/shared/${f.stored_filename}`,
                                  f.original_filename,
                                )
                              }
                              style={{ color: "#2563eb" }}
                            />
                            <TableDeleteButton
                              title="Delete"
                              onClick={() => handleDeleteClick(f)}
                            />
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
          <DataTableFooter
            total={filtered.length}
            rowsCount={paginated.length}
            pagination={
              totalPages > 1
                ? {
                    current: page,
                    total: totalPages,
                    perPage: entries,
                    onChange: setPage,
                  }
                : null
            }
          />
        </div>
      </div>

      <AlertModal
        {...alert}
        show={alert.show}
        onClose={alert.onClose}
        onConfirm={alert.onConfirm}
      />
    </div>
  );
};

async function forceDownload(url, filename) {
  try {
    const res = await fetch(url);
    const blob = await res.blob();
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = blobUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(blobUrl);
  } catch (e) {
    console.error("Download failed:", e);
  }
}

// ─── Download Tab ──────────────────────────────────────────────────────────────

const DownloadTab = () => {
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [entries, setEntries] = useState(10);
  const [page, setPage] = useState(1);
  const [alert, setAlert] = useState({ show: false });
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [previewFile, setPreviewFile] = useState(null);
  const [catOpen, setCatOpen] = useState(false);
  const catRef = useRef(null);

  // Get username from token (best-effort)
  const currentUser = useMemo(() => {
    try {
      const token = localStorage.getItem("erp_token");
      if (!token) return null;
      const payload = JSON.parse(atob(token.split(".")[1]));
      return payload.username || payload.name || payload.email || null;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    fetchFiles();
  }, []);
  useEffect(() => {
    const fn = (e) => {
      if (catRef.current && !catRef.current.contains(e.target))
        setCatOpen(false);
    };
    document.addEventListener("mousedown", fn);
    return () => document.removeEventListener("mousedown", fn);
  }, []);

  const fetchFiles = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem("erp_token");
      const res = await fetch(`${API_URL}/api/shared-files`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) setFiles(await res.json());
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = (row) => {
    setDeleteTarget(row);
    setAlert({
      show: true,
      title: "Delete File",
      type: "danger",
      message: `Are you sure you want to delete "${row.title}"?\nThis action cannot be undone.`,
      showCancel: true,
      confirmText: "Delete",
      cancelText: "Cancel",
      onConfirm: () => confirmDelete(row),
      onClose: () => {
        setAlert({ show: false });
        setDeleteTarget(null);
      },
    });
  };

  const confirmDelete = async (row) => {
    try {
      const token = localStorage.getItem("erp_token");
      const res = await fetch(`${API_URL}/api/shared-files/${row.id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        window.dispatchEvent(new Event("erp_data_changed"));
        setFiles((prev) => prev.filter((f) => f.id !== row.id));
        setAlert({
          show: true,
          title: "Deleted",
          message: "File deleted.",
          type: "success",
          onClose: () => setAlert({ show: false }),
        });
      } else {
        const err = await res.json();
        setAlert({
          show: true,
          title: "Error",
          message: err.error || "Delete failed.",
          type: "danger",
          onClose: () => setAlert({ show: false }),
        });
      }
    } catch {
      setAlert({
        show: true,
        title: "Error",
        message: "Connection failed.",
        type: "danger",
        onClose: () => setAlert({ show: false }),
      });
    }
  };

  const canDelete = (row) => {
    // Admin can delete all; uploader can delete own
    try {
      const token = localStorage.getItem("erp_token");
      const payload = JSON.parse(atob(token.split(".")[1]));
      return (
        payload.role === "admin" ||
        payload.role === "superadmin" ||
        row.uploaded_by_username === currentUser
      );
    } catch {
      return false;
    }
  };

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return files.filter((f) => {
      const matchQ =
        !q ||
        (f.title || "").toLowerCase().includes(q) ||
        (f.original_filename || "").toLowerCase().includes(q) ||
        (f.uploaded_by_name || "").toLowerCase().includes(q) ||
        (f.description || "").toLowerCase().includes(q);
      const matchCat = !categoryFilter || f.category === categoryFilter;
      return matchQ && matchCat;
    });
  }, [files, search, categoryFilter]);

  const totalPages = Math.ceil(filtered.length / entries);
  const paginated =
    entries === 999999
      ? filtered
      : filtered.slice((page - 1) * entries, page * entries);

  const isImage = (f) =>
    ["jpg", "jpeg", "png", "gif", "webp"].includes(
      (f.original_filename || "").split(".").pop().toLowerCase(),
    );
  const isPdf = (f) => f.original_filename?.toLowerCase().endsWith(".pdf");

  return (
    <div style={{ padding: "20px 24px" }}>
      {/* ── Stats Row ───────────────────────────────────────────── */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(4, 1fr)",
          gap: 14,
          marginBottom: 20,
        }}
      >
        {[
          {
            label: "Total Files",
            value: files.length,
            icon: <Folder size={18} />,
            color: "#0583ad",
            bg: "#e0f2fe",
          },
          {
            label: "Total Size",
            value: formatBytes(
              files.reduce((s, f) => s + (f.file_size || 0), 0),
            ),
            icon: <HardDrive size={18} />,
            color: "#7c3aed",
            bg: "#ede9fe",
          },
          {
            label: "Documents",
            value: files.filter((f) =>
              ["pdf", "doc", "docx"].includes(
                (f.original_filename || "").split(".").pop().toLowerCase(),
              ),
            ).length,
            icon: <FileText size={18} />,
            color: "#0891b2",
            bg: "#cffafe",
          },
          {
            label: "Images",
            value: files.filter((f) => isImage(f)).length,
            icon: <Image size={18} />,
            color: "#7e22ce",
            bg: "#f3e8ff",
          },
        ].map((s, i) => (
          <div
            key={i}
            style={{
              background: "#fff",
              border: "1.5px solid #e2e8f0",
              borderRadius: 6,
              padding: "14px 16px",
              display: "flex",
              alignItems: "center",
              gap: 12,
            }}
          >
            <div
              style={{
                width: 38,
                height: 38,
                borderRadius: 8,
                background: s.bg,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: s.color,
                flexShrink: 0,
              }}
            >
              {s.icon}
            </div>
            <div>
              <div
                style={{
                  fontSize: 20,
                  fontWeight: 800,
                  color: "#1e293b",
                  lineHeight: 1.1,
                }}
              >
                {s.value}
              </div>
              <div
                style={{
                  fontSize: 11,
                  color: "#94a3b8",
                  fontWeight: 500,
                  marginTop: 2,
                }}
              >
                {s.label}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* ── Files Table ─────────────────────────────────────────── */}
      <div
        style={{
          background: "#fff",
          border: "1.5px solid #e2e8f0",
          borderRadius: 6,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            padding: "14px 20px",
            borderBottom: "1px solid #e2e8f0",
            background: "#f8fafc",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Download size={16} style={{ color: "var(--primary)" }} />
            <span
              style={{
                fontWeight: 700,
                fontSize: 13,
                color: "#1e293b",
                letterSpacing: "0.03em",
              }}
            >
              ALL SHARED FILES
            </span>
            <span
              style={{
                background: "var(--primary)",
                color: "#fff",
                borderRadius: 99,
                fontSize: 11,
                fontWeight: 700,
                padding: "1px 8px",
              }}
            >
              {filtered.length}
            </span>
          </div>
          <button
            onClick={fetchFiles}
            style={{
              background: "none",
              border: "none",
              cursor: "pointer",
              color: "#64748b",
              display: "flex",
              alignItems: "center",
              gap: 4,
              fontSize: 12,
            }}
          >
            <RefreshCw size={13} /> Refresh
          </button>
        </div>

        <div style={{ padding: "0 20px 4px" }}>
          {/* Controls Row */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "10px 0",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              {/* Show Entries */}
              <ShowEntriesDropdown
                value={entries}
                onChange={(v) => {
                  setEntries(v);
                  setPage(1);
                }}
              />
              {/* Search */}
              <div className="tbl-search">
                <input
                  type="text"
                  placeholder="Search files, uploader..."
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                />
                <div className="tbl-search-icon">
                  <Search size={16} />
                </div>
              </div>
              {/* Category Filter */}
              <div ref={catRef} style={{ position: "relative" }}>
                <button
                  onClick={() => setCatOpen((o) => !o)}
                  style={{
                    height: 32,
                    padding: "0 10px",
                    border: `1px solid ${categoryFilter ? "var(--primary)" : "#cbd5e1"}`,
                    borderRadius: 4,
                    background: categoryFilter ? "#e0f2fe" : "#fff",
                    color: categoryFilter ? "var(--primary)" : "#475569",
                    fontSize: 13,
                    fontWeight: 500,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    transition: "all 0.15s",
                  }}
                >
                  <Filter size={13} />
                  {categoryFilter || "Category"}
                  <ChevronDown size={12} />
                </button>
                {catOpen && (
                  <div
                    style={{
                      position: "absolute",
                      top: "100%",
                      left: 0,
                      marginTop: 2,
                      background: "#fff",
                      border: "1px solid #e2e8f0",
                      borderRadius: 4,
                      boxShadow: "0 4px 12px rgba(0,0,0,0.08)",
                      zIndex: 100,
                      minWidth: 150,
                    }}
                  >
                    {CATEGORIES.map((c) => (
                      <div
                        key={c.value}
                        onClick={() => {
                          setCategoryFilter(c.value);
                          setCatOpen(false);
                          setPage(1);
                        }}
                        style={{
                          padding: "8px 14px",
                          fontSize: 13,
                          cursor: "pointer",
                          color:
                            categoryFilter === c.value
                              ? "var(--primary)"
                              : "#1e293b",
                          background:
                            categoryFilter === c.value
                              ? "#f0f9ff"
                              : "transparent",
                          fontWeight: categoryFilter === c.value ? 600 : 400,
                        }}
                        onMouseEnter={(e) => {
                          if (categoryFilter !== c.value)
                            e.currentTarget.style.background = "#f8fafc";
                        }}
                        onMouseLeave={(e) => {
                          if (categoryFilter !== c.value)
                            e.currentTarget.style.background = "transparent";
                        }}
                      >
                        {c.label}
                      </div>
                    ))}
                  </div>
                )}
              </div>
              {categoryFilter && (
                <button
                  onClick={() => setCategoryFilter("")}
                  style={{
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                    color: "#94a3b8",
                    display: "flex",
                    alignItems: "center",
                  }}
                >
                  <X size={14} />
                </button>
              )}
            </div>
          </div>

          <div className="data-table-wrap">
            <div className="data-table-container">
              <table className="data-table" style={{ minWidth: 780 }}>
                <thead>
                  <tr>
                    <th style={{ width: 36, textAlign: "center" }}>#</th>
                    <th>FILE</th>
                    <th style={{ width: 110 }}>CATEGORY</th>
                    <th style={{ width: 120 }}>UPLOADED BY</th>
                    <th style={{ width: 80, textAlign: "right" }}>SIZE</th>
                    <th style={{ width: 150 }}>DATE</th>
                    <th style={{ width: 110, textAlign: "center" }}>ACTION</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td
                        colSpan={7}
                        style={{ textAlign: "center", padding: 32 }}
                      >
                        <Loader
                          size={18}
                          className="spin-anim"
                          style={{ display: "inline-block", color: "#94a3b8" }}
                        />
                      </td>
                    </tr>
                  ) : paginated.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        style={{
                          textAlign: "center",
                          padding: 40,
                          color: "#94a3b8",
                          fontSize: 13,
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            flexDirection: "column",
                            alignItems: "center",
                            gap: 8,
                          }}
                        >
                          <Folder size={32} style={{ color: "#e2e8f0" }} />
                          No files found
                        </div>
                      </td>
                    </tr>
                  ) : (
                    paginated.map((f, i) => (
                      <tr key={f.id}>
                        <td
                          style={{
                            textAlign: "center",
                            color: "#94a3b8",
                            fontSize: 12,
                          }}
                        >
                          {(page - 1) * entries + i + 1}
                        </td>
                        <td>
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 9,
                            }}
                          >
                            {getFileIcon(f.original_filename)}
                            <div>
                              <div
                                style={{
                                  fontWeight: 600,
                                  fontSize: 13,
                                  color: "#1e293b",
                                }}
                              >
                                {f.title}
                              </div>
                              {f.description && (
                                <div
                                  style={{
                                    fontSize: 11,
                                    color: "#94a3b8",
                                    marginTop: 1,
                                    maxWidth: 260,
                                    overflow: "hidden",
                                    textOverflow: "ellipsis",
                                    whiteSpace: "nowrap",
                                  }}
                                >
                                  {f.description}
                                </div>
                              )}
                              <div
                                style={{
                                  fontSize: 11,
                                  color: "#cbd5e1",
                                  marginTop: 1,
                                }}
                              >
                                {f.original_filename}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td>
                          {f.category &&
                            (() => {
                              const s = getCategoryBadgeStyle(f.category);
                              return (
                                <span
                                  style={{
                                    background: s.bg,
                                    color: s.color,
                                    border: `1px solid ${s.border}`,
                                    borderRadius: 4,
                                    fontSize: 11,
                                    fontWeight: 600,
                                    padding: "2px 8px",
                                  }}
                                >
                                  {f.category}
                                </span>
                              );
                            })()}
                        </td>
                        <td>
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 6,
                            }}
                          >
                            <div
                              style={{
                                width: 24,
                                height: 24,
                                borderRadius: "50%",
                                background: "#e0f2fe",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                flexShrink: 0,
                              }}
                            >
                              <User
                                size={12}
                                style={{ color: "var(--primary)" }}
                              />
                            </div>
                            <div>
                              <div
                                style={{
                                  fontSize: 12,
                                  fontWeight: 500,
                                  color: "#1e293b",
                                }}
                              >
                                {f.uploaded_by_name ||
                                  f.uploaded_by_username ||
                                  "—"}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td
                          style={{
                            textAlign: "right",
                            fontSize: 12,
                            color: "#64748b",
                          }}
                        >
                          {formatBytes(f.file_size)}
                        </td>
                        <td style={{ fontSize: 12, color: "#64748b" }}>
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 4,
                            }}
                          >
                            <Clock size={11} style={{ color: "#cbd5e1" }} />
                            {formatDate(f.uploaded_at)}
                          </div>
                        </td>
                        <td style={{ textAlign: "center" }}>
                          <div
                            className="tbl-action-btns"
                            style={{ justifyContent: "center" }}
                          >
                            {(isImage(f) || isPdf(f)) && (
                              <Button
                                type="button"
                                variant="edit"
                                size="icon"
                                icon={Eye}
                                title="Preview"
                                onClick={() => setPreviewFile(f)}
                                style={{ color: "#0583ad" }}
                              />
                            )}
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              icon={Download}
                              title="Download"
                              onClick={() =>
                                forceDownload(
                                  `${API_URL}/uploads/shared/${f.stored_filename}`,
                                  f.original_filename,
                                )
                              }
                              style={{ color: "#2563eb" }}
                            />
                            {canDelete(f) && (
                              <TableDeleteButton
                                title="Delete"
                                onClick={() => handleDelete(f)}
                              />
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
          <DataTableFooter
            total={filtered.length}
            rowsCount={paginated.length}
            pagination={
              totalPages > 1
                ? {
                    current: page,
                    total: totalPages,
                    perPage: entries,
                    onChange: setPage,
                  }
                : null
            }
          />
        </div>
      </div>

      {/* ── Preview Modal ───────────────────────────────────────── */}
      {previewFile && (
        <div
          onClick={() => setPreviewFile(null)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.7)",
            backdropFilter: "blur(4px)",
            zIndex: 99999,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 24,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: "#fff",
              borderRadius: 10,
              overflow: "hidden",
              maxWidth: 860,
              width: "100%",
              maxHeight: "90vh",
              display: "flex",
              flexDirection: "column",
              boxShadow: "0 25px 50px rgba(0,0,0,0.3)",
            }}
          >
            <div
              style={{
                padding: "14px 20px",
                borderBottom: "1px solid #e2e8f0",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                background: "#f8fafc",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                {getFileIcon(previewFile.original_filename)}
                <span
                  style={{ fontWeight: 600, fontSize: 14, color: "#1e293b" }}
                >
                  {previewFile.title}
                </span>
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  onClick={() =>
                    forceDownload(
                      `${API_URL}/uploads/shared/${previewFile.stored_filename}`,
                      previewFile.original_filename,
                    )
                  }
                  style={{
                    background: "var(--primary)",
                    color: "#fff",
                    border: "none",
                    borderRadius: 4,
                    padding: "6px 14px",
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: 5,
                  }}
                >
                  <Download size={13} /> Download
                </button>
                <button
                  onClick={() => setPreviewFile(null)}
                  style={{
                    background: "#f1f5f9",
                    border: "none",
                    borderRadius: 4,
                    width: 32,
                    height: 32,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "#64748b",
                  }}
                >
                  <X size={16} />
                </button>
              </div>
            </div>
            <div
              style={{
                flex: 1,
                overflow: "auto",
                background: "#f8fafc",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                minHeight: 300,
              }}
            >
              {isImage(previewFile) ? (
                <img
                  src={`${API_URL}/uploads/shared/${previewFile.stored_filename}`}
                  alt={previewFile.title}
                  style={{
                    maxWidth: "100%",
                    maxHeight: "70vh",
                    objectFit: "contain",
                  }}
                />
              ) : (
                <iframe
                  src={`${API_URL}/uploads/shared/${previewFile.stored_filename}`}
                  title={previewFile.title}
                  style={{ width: "100%", height: "70vh", border: "none" }}
                />
              )}
            </div>
          </div>
        </div>
      )}

      <AlertModal
        {...alert}
        show={alert.show}
        onClose={alert.onClose}
        onConfirm={alert.onConfirm}
      />
    </div>
  );
};

// ─── Show Entries helper ───────────────────────────────────────────────────────

const ShowEntriesDropdown = ({ value, onChange }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    const fn = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", fn);
    return () => document.removeEventListener("mousedown", fn);
  }, []);
  return (
    <div className="show-entries-segmented" style={{ overflow: "visible" }}>
      <div className="prefix">Show</div>
      <div
        className="dropdown-wrap"
        ref={ref}
        onClick={() => setOpen((o) => !o)}
        style={{ cursor: "pointer" }}
      >
        <div className="display">
          <span className="val">{value === 999999 ? "All" : value}</span>
          <ChevronDown size={14} className="icon" />
          <span className="suffix">entries</span>
        </div>
        {open && (
          <div
            style={{
              position: "absolute",
              top: "100%",
              left: "-1px",
              right: "-1px",
              zIndex: 100,
              background: "#fff",
              border: "1px solid #cbd5e1",
              borderRadius: "0 0 2px 2px",
              boxShadow: "0 4px 6px -1px rgba(0,0,0,0.1)",
            }}
          >
            {[10, 25, 50, 100, 999999].map((n) => (
              <div
                key={n}
                onClick={(e) => {
                  e.stopPropagation();
                  onChange(n);
                  setOpen(false);
                }}
                style={{
                  padding: "8px 12px",
                  fontSize: 13,
                  cursor: "pointer",
                  color: value === n ? "#fff" : "#1e293b",
                  background: value === n ? "#64748b" : "transparent",
                  transition: "background 0.1s",
                }}
                onMouseEnter={(e) => {
                  if (value !== n) e.currentTarget.style.background = "#f1f5f9";
                }}
                onMouseLeave={(e) => {
                  if (value !== n)
                    e.currentTarget.style.background = "transparent";
                }}
              >
                {n === 999999 ? "All" : n}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

// ─── Main Page ─────────────────────────────────────────────────────────────────

const DataSharePage = () => {
  const location = useLocation();
  const isDownload = location.pathname.includes("/download");

  return (
    <div>
      {/* Tab Navigation */}
      <div className="tab-nav">
        {TABS.map((tab, i) => (
          <NavLink
            key={i}
            to={tab.path}
            end
            className={({ isActive }) =>
              `tab-nav-link${isActive ? " active" : ""}`
            }
          >
            {tab.label}
          </NavLink>
        ))}
      </div>

      {/* Tab Content */}
      {isDownload ? <DownloadTab /> : <UploadTab />}
    </div>
  );
};

export default DataSharePage;
