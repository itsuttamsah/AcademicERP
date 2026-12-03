import React, { useState, useEffect, useRef } from "react";
import { Edit, Trash2 } from "lucide-react";
import JoditEditor from "jodit-react";
import API_URL from "../../../config/api";
import ConfirmModal from "../../../components/ConfirmModal";
import TableControls from "../../../components/TableControls";
import DataTable from "../../../components/DataTable";
import { useEditorConfig } from "../../../utils/editorConfig";
import "../../../index.css";
import { Spinner } from "../../../components/ui/Spinner";
import Button from "../../../components/ui/Button";

// Exact Card Design from ERP Standards
const ConfigCard = ({ title, children, style = {} }) => (
  <div
    style={{
      background: "#fff",
      borderRadius: "8px",
      border: "1px solid #e2e8f0",
      overflow: "hidden",
      ...style,
    }}
  >
    {title && (
      <div
        style={{
          padding: "12px 16px",
          background: "#f8fafc",
          borderBottom: "1px solid #e2e8f0",
        }}
      >
        <h4
          style={{
            margin: 0,
            fontSize: "13px",
            fontWeight: "700",
            color: "#334155",
            textTransform: "uppercase",
            letterSpacing: "0.5px",
          }}
        >
          {title}
        </h4>
      </div>
    )}
    <div style={{ padding: "16px" }}>{children}</div>
  </div>
);

const VisionSetup = () => {
  const [isListView, setIsListView] = useState(true);
  const [visions, setVisions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [formData, setFormData] = useState({
    heading: "",
    content: "",
    order_no: 1,
    image_url: "",
  });
  const [imageFile, setImageFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [editingId, setEditingId] = useState(null);

  // Page Info (Hero Section) State
  const pageSlug = "vision-page";
  const [pageInfo, setPageInfo] = useState({ title: "", hero_image: "" });
  const [heroFile, setHeroFile] = useState(null);
  const [heroPreview, setHeroPreview] = useState(null);
  const [updatingPage, setUpdatingPage] = useState(false);

  const [search, setSearch] = useState("");
  const [modal, setModal] = useState({
    show: false,
    type: "success",
    title: "",
    message: "",
  });
  const editor = useRef(null);
  const contentRef = useRef("");
  const formDataRef = useRef(formData);
  useEffect(() => {
    formDataRef.current = formData;
  }, [formData]);

  const editorConfig = useEditorConfig("Write vision details...", 350);

  const fetchVisions = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_URL}/api/website/pages/vision`, {
        headers:
          localStorage.getItem("erp_token") || localStorage.getItem("token")
            ? {
                Authorization: `Bearer ${localStorage.getItem("erp_token") || localStorage.getItem("token")}`,
              }
            : {},
      });
      if (res.ok) {
        const data = await res.json();
        setVisions(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error("Fetch error:", err);
    } finally {
      setLoading(false);
    }
  };

  const loadPageInfo = async () => {
    try {
      const res = await fetch(`${API_URL}/api/website/pages/${pageSlug}`, {
        headers:
          localStorage.getItem("erp_token") || localStorage.getItem("token")
            ? {
                Authorization: `Bearer ${localStorage.getItem("erp_token") || localStorage.getItem("token")}`,
              }
            : {},
      });
      if (res.ok) {
        const data = await res.json();
        setPageInfo({
          title: data.title || "",
          hero_image: data.hero_image || "",
        });
        if (data.hero_image) setHeroPreview(`${API_URL}${data.hero_image}`);
      }
    } catch (err) {}
  };

  useEffect(() => {
    fetchVisions();
    loadPageInfo();
  }, []);

  const handleUpdatePageInfo = async () => {
    setUpdatingPage(true);
    const data = new FormData();
    data.append("title", pageInfo.title);
    if (heroFile) data.append("hero_image", heroFile);

    try {
      const token = localStorage.getItem("erp_token");
      const res = await fetch(`${API_URL}/api/website/pages/${pageSlug}`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}` },
        body: data,
      });
      if (res.ok) {
        setModal({
          show: true,
          type: "success",
          title: "Success",
          message: "Hero section updated!",
        });
        loadPageInfo();
      }
    } catch (err) {
      setModal({
        show: true,
        type: "danger",
        title: "Error",
        message: "Failed to update.",
      });
    } finally {
      setUpdatingPage(false);
    }
  };

  const handleSave = async (e) => {
    if (e) e.preventDefault();
    if (!formData.heading) {
      setModal({
        show: true,
        type: "warning",
        title: "Required",
        message: "Heading is required.",
      });
      return;
    }

    setSaving(true);
    const data = new FormData();
    data.append("heading", formData.heading);
    data.append("order_no", formData.order_no);
    data.append("content", contentRef.current || "");
    if (imageFile) data.append("image", imageFile);

    try {
      const token = localStorage.getItem("erp_token");
      const url = editingId
        ? `${API_URL}/api/website/pages/vision/${editingId}`
        : `${API_URL}/api/website/pages/vision`;
      const method = editingId ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { Authorization: `Bearer ${token}` },
        body: data,
      });

      if (res.ok) {
        setModal({
          show: true,
          type: "success",
          title: "Success",
          message: "Vision saved successfully!",
        });
        setIsListView(true);
        fetchVisions();
        resetForm();
      } else {
        const errData = await res.json();
        setModal({
          show: true,
          type: "danger",
          title: "Error",
          message: errData.error || "Failed to save.",
        });
      }
    } catch (err) {
      setModal({
        show: true,
        type: "danger",
        title: "Error",
        message: "Network error.",
      });
    } finally {
      setSaving(false);
    }
  };

  const editVision = (v) => {
    setEditingId(v.id);
    setFormData({
      heading: v.heading,
      content: v.content,
      order_no: v.order_no,
      image_url: v.image_url,
    });
    contentRef.current = v.content || "";
    setPreviewUrl(v.image_url ? `${API_URL}${v.image_url}` : null);
    setIsListView(false);
  };

  const deleteVision = async (v) => {
    setModal({
      show: true,
      type: "danger",
      title: "Delete Vision",
      message: `Are you sure you want to delete "${v.heading}"?`,
      confirmLabel: "Delete Now",
      onConfirm: async () => {
        try {
          const token = localStorage.getItem("erp_token");
          const res = await fetch(
            `${API_URL}/api/website/pages/vision/${v.id}`,
            {
              method: "DELETE",
              headers: { Authorization: `Bearer ${token}` },
            },
          );
          if (res.ok) fetchVisions();
        } catch (err) {
          console.error(err);
        }
        setModal({ ...modal, show: false });
      },
    });
  };

  const resetForm = () => {
    setEditingId(null);
    setFormData({
      heading: "",
      content: "",
      order_no: visions.length + 1,
      image_url: "",
    });
    setImageFile(null);
    setPreviewUrl(null);
  };

  const columns = [
    { key: "order_no", label: "ORDER", align: "center", width: 80 },
    { key: "heading", label: "HEADING", align: "left" },
  ];

  const filteredVisions = visions.filter((v) =>
    `${v.heading || ""}`.toLowerCase().includes((search || "").toLowerCase()),
  );

  if (loading && visions.length === 0)
    return <Spinner text="Loading vision & mission..." container />;

  return (
    <div className="module-container" style={{ padding: 0 }}>
      {isListView ? (
        <div>
          {/* PAGE HERO CONFIGURATION CARD */}
          <div
            style={{
              background: "#fff",
              border: "1px solid var(--gray-border)",
              borderRadius: "4px",
              padding: "16px 20px",
            }}
          >
            <h4
              style={{
                margin: "0 0 15px",
                fontSize: "11px",
                fontWeight: "800",
                color: "#475569",
                textTransform: "uppercase",
              }}
            >
              PAGE HERO BANNER SETUP
            </h4>
            <div style={{ display: "flex", gap: "15px", alignItems: "center" }}>
              <input
                type="text"
                value={pageInfo.title}
                onChange={(e) =>
                  setPageInfo({ ...pageInfo, title: e.target.value })
                }
                placeholder="Banner Title (e.g. Our Vision & Mission)"
                style={{
                  flex: 1,
                  height: "36px",
                  border: "1px solid var(--gray-border)",
                  borderRadius: "4px",
                  padding: "0 12px",
                  fontSize: "13px",
                }}
              />
              <div
                style={{
                  width: "120px",
                  height: "36px",
                  border: "1px solid var(--gray-border)",
                  borderRadius: "4px",
                  background: "#f8fafc",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  overflow: "hidden",
                  position: "relative",
                }}
              >
                {heroPreview ? (
                  <img
                    src={heroPreview}
                    alt="Hero"
                    style={{
                      width: "100%",
                      height: "100%",
                      objectFit: "cover",
                    }}
                  />
                ) : (
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="#94a3b8"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                    <circle cx="8.5" cy="8.5" r="1.5" />
                    <polyline points="21 15 16 10 5 21" />
                  </svg>
                )}
                <input
                  type="file"
                  onChange={(e) => {
                    const f = e.target.files[0];
                    if (f) {
                      setHeroFile(f);
                      setHeroPreview(URL.createObjectURL(f));
                    }
                  }}
                  accept="image/*"
                  style={{
                    position: "absolute",
                    opacity: 0,
                    cursor: "pointer",
                    inset: 0,
                  }}
                />
              </div>
              <Button
                onClick={handleUpdatePageInfo}
                variant="primary"
                style={{ height: "36px", padding: "0 20px" }}
                disabled={updatingPage}
              >
                {updatingPage ? "Updating..." : "Update Hero"}
              </Button>
            </div>
          </div>

          <div style={{ padding: "0 0px 0px" }}>
            <TableControls
              addButtonLabel="+ Add Vision"
              onAddClick={() => {
                resetForm();
                setIsListView(false);
              }}
              searchValue={search}
              onSearchChange={setSearch}
              showEntries={10}
              onEntriesChange={() => {}}
              data={filteredVisions}
              columns={columns}
              title="Vision_List"
            />
            <DataTable
              columns={columns}
              rows={filteredVisions}
              onEdit={editVision}
              onDelete={deleteVision}
              totalCount={filteredVisions.length}
            />
          </div>
        </div>
      ) : (
        <div
          className="form-section animate-fadeIn"
          style={{ padding: "20px" }}
        >
          <div style={{ display: "flex", gap: "30px", marginBottom: "20px" }}>
            {/* LEFT INPUTS AREA */}
            <div style={{ flex: 1 }}>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 150px",
                  gap: "15px",
                  marginBottom: "15px",
                }}
              >
                <div className="form-group">
                  <label
                    style={{
                      fontSize: "12px",
                      fontWeight: "600",
                      color: "#64748b",
                    }}
                  >
                    Heading <span className="req">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.heading}
                    onChange={(e) =>
                      setFormData({ ...formData, heading: e.target.value })
                    }
                    placeholder="e.g. Our Vision"
                  />
                </div>
                <div className="form-group">
                  <label
                    style={{
                      fontSize: "12px",
                      fontWeight: "600",
                      color: "#64748b",
                    }}
                  >
                    Order No.
                  </label>
                  <input
                    type="number"
                    value={formData.order_no}
                    onChange={(e) =>
                      setFormData({ ...formData, order_no: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className="form-group" style={{ marginTop: "10px" }}>
                <label
                  style={{
                    fontSize: "12px",
                    fontWeight: "600",
                    color: "#64748b",
                    marginBottom: "8px",
                    display: "block",
                  }}
                >
                  Description
                </label>
                <div
                  style={{
                    border: "1px solid var(--gray-border)",
                    borderRadius: "4px",
                    overflow: "hidden",
                  }}
                >
                  <JoditEditor
                    ref={editor}
                    key={editingId ?? "new"}
                    value={formData.content || ""}
                    config={editorConfig}
                    onBlur={(newContent) => {
                      contentRef.current = newContent;
                      setFormData((prev) => ({ ...prev, content: newContent }));
                    }}
                  />
                </div>
              </div>
            </div>

            {/* RIGHT PHOTO AREA */}
            <div style={{ width: "250px", textAlign: "center" }}>
              <div
                style={{
                  width: "100%",
                  height: "180px",
                  border: "1px solid var(--gray-border)",
                  borderRadius: "4px",
                  marginBottom: "12px",
                  background: "#f8fafc",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  overflow: "hidden",
                  cursor: "pointer",
                }}
                onClick={() =>
                  document.getElementById("vision-photo-input").click()
                }
              >
                {previewUrl ? (
                  <img
                    src={previewUrl}
                    alt="Preview"
                    style={{
                      width: "100%",
                      height: "100%",
                      objectFit: "cover",
                    }}
                  />
                ) : (
                  <div style={{ color: "#94a3b8" }}>
                    <p
                      style={{ fontSize: "10px", fontWeight: "700", margin: 0 }}
                    >
                      NO IMAGE
                    </p>
                  </div>
                )}
              </div>

              <div style={{ position: "relative" }}>
                <Button
                  variant="outline"
                  style={{
                    width: "100%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "8px",
                    fontSize: "13px",
                    cursor: "pointer",
                  }}
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                    <circle cx="12" cy="13" r="4" />
                  </svg>
                  Upload Image
                </Button>
                <input
                  id="vision-photo-input"
                  type="file"
                  onChange={(e) => {
                    const f = e.target.files[0];
                    if (f) {
                      setImageFile(f);
                      setPreviewUrl(URL.createObjectURL(f));
                    }
                  }}
                  accept="image/*"
                  style={{
                    position: "absolute",
                    top: 0,
                    left: 0,
                    width: "100%",
                    height: "100%",
                    opacity: 0,
                    cursor: "pointer",
                  }}
                />
              </div>
              <p
                style={{
                  fontSize: "11px",
                  color: "#64748b",
                  textAlign: "center",
                  marginTop: "10px",
                  lineHeight: "1.4",
                }}
              >
                Will be displayed alongside the vision text.
              </p>
            </div>
          </div>

          <div className="form-btn-row">
            <button
              type="button"
              className="btn btn-success"
              onClick={() => setIsListView(true)}
            >
              Back To List
            </button>
            <Button type="button" variant="outline" onClick={resetForm}>
              Reset
            </Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? "Saving..." : editingId ? "Update" : "Save"}
            </Button>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={modal.show}
        onClose={() => setModal({ ...modal, show: false })}
        onConfirm={
          modal.onConfirm || (() => setModal({ ...modal, show: false }))
        }
        title={modal.title}
        message={modal.message}
        type={modal.type}
        confirmLabel={modal.confirmLabel || "Okay"}
        cancelLabel={modal.onConfirm ? "Cancel" : ""}
      />
    </div>
  );
};

export default VisionSetup;
