import React, { useState, useEffect, useRef } from "react";
import TabNavigation from "../../../../components/TabNavigation";
import TableControls from "../../../../components/TableControls";
import DataTable from "../../../../components/DataTable";
import ConfirmModal from "../../../../components/ConfirmModal";
import AlertModal from "../../../../components/AlertModal";
import API_URL from "../../../../config/api";
import { useSchedule } from "../../../../context/ScheduleContext";
import { useNavigate } from "react-router-dom";
import { Edit, Trash2, Info, Camera, X } from "lucide-react";
import Button, {
  TableEditButton,
  TableDeleteButton,
} from "../../../../components/ui/Button";

const TABS = [
  { label: "ADD EMPLOYEE", path: "/teacher/add" },
  { label: "QUICK REGISTRATION", path: "/teacher/quick-add" },
  { label: "LIST OF EMPLOYEE", path: "/teacher/list" },
];

const EmployeeListPage = () => {
  const {
    teachers: rawTeachers,
    setTeachers,
    assignedSections,
    subjectMappings,
    schedules,
  } = useSchedule();
  const teachers = [...(rawTeachers || [])].sort(
    (a, b) =>
      parseInt(a.employee_id || a.id || 0) -
      parseInt(b.employee_id || b.id || 0),
  );
  const [search, setSearch] = useState("");
  const [entries, setEntries] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [modal, setModal] = useState({
    show: false,
    type: "warning",
    title: "",
    message: "",
    onConfirm: null,
  });
  const [infoModal, setInfoModal] = useState({ show: false, data: null });
  const [previewDoc, setPreviewDoc] = useState(null);
  const [alert, setAlert] = useState({
    show: false,
    title: "",
    message: "",
    type: "info",
  });
  const navigate = useNavigate();

  const handleEditClick = async (row) => {
    try {
      const token = localStorage.getItem("erp_token");
      const res = await fetch(`${API_URL}/api/teachers/${row.id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        window.dispatchEvent(new Event("erp_data_changed"));
        const fullData = await res.json();
        navigate("/teacher/add", { state: { editData: fullData } });
      } else {
        // Fallback to partial row data
        navigate("/teacher/add", { state: { editData: row } });
      }
    } catch (err) {
      console.error("Failed to fetch full teacher record:", err);
      navigate("/teacher/add", { state: { editData: row } });
    }
  };
  const [showPhoto, setShowPhoto] = useState(true);

  // Safely resolve a photo value to a displayable URL.
  // Handles: full HTTP URL, relative /uploads path, data: URL.
  // Returns null for empty/invalid values.
  const getPhotoSrc = (photo) => {
    if (!photo || photo === "null" || photo === "undefined") return null;
    const p = String(photo).trim();
    if (p.startsWith("http://") || p.startsWith("https://")) return p;
    if (p.startsWith("data:")) {
      // Only accept non-truncated base64 data URLs (> 500 chars of payload)
      const comma = p.indexOf(",");
      if (comma > 5 && p.length - comma > 500) return p;
      return null; // truncated — discard
    }
    if (p.startsWith("/")) return `${API_URL}${p}`;
    return `${API_URL}/uploads/teachers/${p}`;
  };

  const employeePlaceholderPhoto = (gender) => {
    const key = (gender || "").toLowerCase().trim();
    return ["female", "f", "woman", "women"].includes(key)
      ? "/assets/Employee-Female-Icon.png"
      : "/assets/Employee-Male-Icon.png";
  };

  // Photo Management State
  const [photoTarget, setPhotoTarget] = useState(null);
  const [isPhotoModalOpen, setIsPhotoModalOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const photoInputRef = useRef(null);

  useEffect(() => {
    const fetchTeachers = async () => {
      try {
        const token = localStorage.getItem("erp_token") || sessionStorage.getItem("erp_token_override");
        const res = await fetch(`${API_URL}/api/teachers?exclude_left=1`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          window.dispatchEvent(new Event("erp_data_changed"));
          const data = await res.json();
          setTeachers((Array.isArray(data) ? data : []).filter((t) => String(t.status || "").toLowerCase() !== "left"));
        }
      } catch (err) {
        console.error(err);
      }
    };
    fetchTeachers();
  }, []);

  // Info modal handling
  const handleInfoClick = async (row) => {
    try {
      const token = localStorage.getItem("erp_token");
      const res = await fetch(`${API_URL}/api/teachers/${row.id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        window.dispatchEvent(new Event("erp_data_changed"));
        const fullData = await res.json();
        setInfoModal({ show: true, data: fullData });
      } else {
        setInfoModal({ show: true, data: row });
      }
    } catch (err) {
      console.error("Info fetch error:", err);
      setInfoModal({ show: true, data: row });
    }
  };

  const closeInfoModal = () => setInfoModal({ show: false, data: null });

  const handlePhotoClick = (e, teacher) => {
    e.stopPropagation();
    setPhotoTarget(teacher);
    setIsPhotoModalOpen(true);
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file || !photoTarget) return;

    try {
      setUploading(true);
      const formData = new FormData();
      formData.append("photo", file);

      const token = localStorage.getItem("erp_token");
      const res = await fetch(`${API_URL}/api/teachers/${photoTarget.id}`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });

      if (res.ok) {
        window.dispatchEvent(new Event("erp_data_changed"));
        // Fetch active teachers again to ensure we have the correct new photo URL
        const freshRes = await fetch(`${API_URL}/api/teachers?exclude_left=1`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (freshRes.ok) {
          const data = await freshRes.json();
          setTeachers((Array.isArray(data) ? data : []).filter((t) => String(t.status || "").toLowerCase() !== "left"));
        }
        setIsPhotoModalOpen(false);
      } else {
        const err = await res.json();
        setAlert({
          show: true,
          title: "Upload Failed",
          message: err.error || "Failed to upload photo",
          type: "warning",
        });
      }
    } catch (err) {
      setAlert({
        show: true,
        title: "Error",
        message: "Connection to server failed",
        type: "danger",
      });
    } finally {
      setUploading(false);
      if (photoInputRef.current) photoInputRef.current.value = "";
    }
  };

  const removePhoto = async () => {
    if (!photoTarget) return;
    try {
      setUploading(true);
      const token = localStorage.getItem("erp_token");
      const res = await fetch(`${API_URL}/api/teachers/${photoTarget.id}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ removePhoto: true }),
      });

      if (res.ok) {
        window.dispatchEvent(new Event("erp_data_changed"));
        setTeachers((prev) =>
          prev.map((t) =>
            t.id === photoTarget.id ? { ...t, photo: null } : t,
          ),
        );
        setIsPhotoModalOpen(false);
      }
    } catch (err) {
      setAlert({
        show: true,
        title: "Error",
        message: "Failed to remove photo",
        type: "danger",
      });
    } finally {
      setUploading(false);
    }
  };

  const filtered = teachers.filter(
    (t) =>
      (t.first_name || t.firstName || t.name || "")
        .toLowerCase()
        .includes(search.toLowerCase()) ||
      (t.employee_code || t.employeeCode || "")
        .toLowerCase()
        .includes(search.toLowerCase()) ||
      (t.employee_id || "").toLowerCase().includes(search.toLowerCase()),
  );

  const totalPages = Math.ceil(filtered.length / entries);
  const displayedRows = filtered.slice(
    (currentPage - 1) * entries,
    currentPage * entries,
  );

  const columns = [
    {
      key: "action",
      label: "ACTION",
      align: "center",
      width: 100,
      render: (row, idx) => (
        <div className="tbl-action-btns" style={{ justifyContent: "center" }}>
          <TableEditButton
            icon={Info}
            onClick={() => handleInfoClick(row)}
            title="Info"
            style={{ color: "#0ea5e9", background: "#e0f2fe" }}
          />
          <TableEditButton
            icon={Edit}
            onClick={() => handleEditClick(row)}
            title="Edit"
          />
          <TableDeleteButton
            icon={Trash2}
            onClick={() =>
              handleDeleteClick(row, (currentPage - 1) * entries + idx)
            }
            title="Delete"
          />
        </div>
      ),
    },
    {
      key: "photo",
      label: "PHOTO",
      align: "center",
      width: 80,
      render: (r) => (
        <div
          className="tbl-photo-circle"
          onClick={(e) => handlePhotoClick(e, r)}
          style={{
            width: 38,
            height: 38,
            borderRadius: "50%",
            margin: "0 auto",
            cursor: "pointer",
            overflow: "hidden",
            position: "relative",
            border: "1px solid #e5e7eb",
            background: "#f3f4f6",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {(() => {
            const src = getPhotoSrc(r.photo);
            return src ? (
              <img
                src={src}
                alt="P"
                style={{ width: "100%", height: "100%", objectFit: "cover" }}
                onError={(e) => {
                  const target = e.currentTarget;
                  target.onerror = null;
                  target.src = employeePlaceholderPhoto(r.gender);
                }}
              />
            ) : (
              <img
                src={employeePlaceholderPhoto(r.gender)}
                alt="Employee Placeholder"
                style={{ width: "100%", height: "100%", objectFit: "cover" }}
              />
            );
          })()}
          <div className="photo-hover-overlay">
            <Edit size={12} color="#fff" />
          </div>
        </div>
      ),
    },
    {
      key: "employee_code",
      label: "EMPLOYEE ID",
      render: (r) => r.employee_code || r.employeeCode || r.id || "—",
    },
    {
      key: "name",
      label: "NAME",
      render: (r) =>
        r.first_name
          ? `${r.first_name} ${r.middle_name || ""} ${r.last_name || ""}`.trim()
          : r.name || "—",
    },
    {
      key: "department",
      label: "DEPARTMENT",
      render: (r) => r.department || "—",
    },
    {
      key: "designation",
      label: "DESIGNATION",
      render: (r) => r.designation || "—",
    },
    {
      key: "contact_no",
      label: "CONTACT NO",
      render: (r) => r.contact_no || r.contactNo || r.phone || "—",
    },
    {
      key: "address",
      label: "ADDRESS",
      render: (r) => {
        try {
          const parts = [
            r.perm_address,
            r.perm_street,
            r.perm_ward ? `Ward ${r.perm_ward}` : "",
          ].filter(Boolean);
          return parts.join(", ") || r.address || r.pFullAddress || "—";
        } catch (e) {
          return "—";
        }
      },
    },
  ];

  const handleDeleteClick = (row, idx) => {
    const nameToCheck = row.first_name
      ? `${row.first_name} ${row.middle_name || ""} ${row.last_name || ""}`.trim()
      : row.name;
    const isUsed =
      assignedSections.some((as) => as.teacherName === nameToCheck) ||
      subjectMappings.some((sm) => sm.teacherName === nameToCheck) ||
      schedules.some((s) => s.teacherName === nameToCheck);

    if (isUsed) {
      setModal({
        show: true,
        type: "danger",
        title: "Cannot Delete",
        message: `Teacher "${nameToCheck}" is linked to existing class assignments or schedules.`,
        onConfirm: () => setModal({ ...modal, show: false }),
        confirmLabel: "Okay",
        hideCancel: true,
      });
      return;
    }

    setModal({
      show: true,
      type: "danger",
      title: "Delete Employee",
      message: `Are you sure you want to delete "${nameToCheck}"? This will remove them from the system permanently.`,
      confirmLabel: "Delete Now",
      onConfirm: async () => {
        try {
          const token = localStorage.getItem("erp_token");
          const res = await fetch(`${API_URL}/api/teachers/${row.id}`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${token}` },
          });
          if (res.ok) {
            window.dispatchEvent(new Event("erp_data_changed"));
            setTeachers((prev) => prev.filter((t) => t.id !== row.id));
          }
        } catch (err) {
          console.error("Failed to delete teacher:", err);
        }
        setModal({ ...modal, show: false });
      },
    });
  };

  return (
    <div className="module-container">
      <TabNavigation tabs={TABS} />

      <div className="form-section">
        <TableControls
          addButtonLabel="+ Add Employee"
          onAddClick={() => navigate("/teacher/add")}
          searchValue={search}
          onSearchChange={(val) => {
            setSearch(val);
            setCurrentPage(1);
          }}
          showEntries={entries}
          onEntriesChange={(val) => {
            setEntries(val);
            setCurrentPage(1);
          }}
          data={filtered}
          columns={[
            { key: "employee_code", label: "EMPLOYEE ID" },
            { key: "name", label: "NAME" },
            { key: "department", label: "DEPARTMENT" },
            { key: "designation", label: "DESIGNATION" },
            { key: "contact_no", label: "CONTACT NO" },
            { key: "perm_address", label: "ADDRESS" },
          ]}
          title="Teacher_Record"
        />
        <DataTable
          columns={columns}
          rows={displayedRows}
          showActions={false}
          stickyHeader
          stickyTop="0px"
          maxHeight="calc(-16px + 69vh)"
          totalCount={filtered.length}
          pagination={{
            current: currentPage,
            total: totalPages,
            perPage: entries,
            onChange: setCurrentPage,
          }}
        />
      </div>

      {/* Photo Management Modal */}
      {isPhotoModalOpen && (
        <div
          className="photo-modal-overlay"
          onClick={() => setIsPhotoModalOpen(false)}
        >
          <div
            className="photo-modal"
            onClick={(e) => e.stopPropagation()}
            style={{ width: 320 }}
          >
            <div className="photo-modal-header">
              <h3>Employee Photo</h3>
              <button
                className="photo-modal-close"
                onClick={() => setIsPhotoModalOpen(false)}
              >
                <X size={18} />
              </button>
            </div>
            <div className="photo-modal-body" style={{ padding: "20px 0" }}>
              <div
                className="photo-circle-frame"
                style={{
                  width: 120,
                  height: 120,
                  margin: "0 auto",
                  border: "2px solid #e5e7eb",
                  position: "relative",
                }}
              >
                {(() => {
                  const src = getPhotoSrc(photoTarget?.photo);
                  return src ? (
                    <img
                      src={src}
                      alt="P"
                      style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "cover",
                      }}
                      onError={(e) => {
                        const target = e.currentTarget;
                        target.onerror = null;
                        target.src = employeePlaceholderPhoto(
                          photoTarget?.gender,
                        );
                      }}
                    />
                  ) : (
                    <img
                      src={employeePlaceholderPhoto(photoTarget?.gender)}
                      alt="Employee Placeholder"
                      style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "cover",
                      }}
                    />
                  );
                })()}

                {uploading && (
                  <div
                    style={{
                      position: "absolute",
                      inset: 0,
                      background: "rgba(255,255,255,0.7)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 12,
                      color: "var(--primary)",
                      fontWeight: 600,
                    }}
                  >
                    Processing...
                  </div>
                )}
              </div>
              <p
                style={{
                  textAlign: "center",
                  fontSize: 13,
                  color: "#64748b",
                  marginTop: 15,
                  fontWeight: 500,
                }}
              >
                {photoTarget?.first_name} {photoTarget?.last_name}
              </p>
            </div>
            <div
              className="photo-modal-actions"
              style={{ padding: "0 20px 20px" }}
            >
              <Button
                variant="primary"
                onClick={() => photoInputRef.current?.click()}
                disabled={uploading}
                style={{ width: "100%" }}
              >
                {photoTarget?.photo ? "Change Photo" : "Upload Photo"}
              </Button>
              {photoTarget?.photo && (
                <Button
                  variant="danger"
                  onClick={removePhoto}
                  disabled={uploading}
                  style={{ width: "100%", marginTop: 8 }}
                >
                  Remove Photo
                </Button>
              )}
            </div>
            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              style={{ display: "none" }}
              onChange={handleFileUpload}
            />
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={modal.show}
        onClose={() => setModal({ ...modal, show: false })}
        onConfirm={modal.onConfirm}
        title={modal.title}
        message={modal.message}
        type={modal.type}
        confirmLabel={modal.confirmLabel}
        cancelLabel={modal.hideCancel ? "" : "Cancel"}
      />

      <AlertModal
        show={alert.show}
        title={alert.title}
        message={alert.message}
        type={alert.type}
        onClose={() => setAlert({ ...alert, show: false })}
      />

      {infoModal.show && infoModal.data && (
        <div className="photo-modal-overlay" onClick={closeInfoModal}>
          <div
            className="photo-modal"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: 520,
              maxWidth: "95vw",
              maxHeight: "90vh",
              overflowY: "auto",
            }}
          >
            <div className="photo-modal-header">
              <h3 style={{ margin: 0, color: "#1e293b" }}>
                {infoModal.data.first_name
                  ? `${infoModal.data.first_name} ${infoModal.data.middle_name || ""} ${infoModal.data.last_name || ""}`.trim()
                  : infoModal.data.name || "Employee Details"}
              </h3>
              <button className="photo-modal-close" onClick={closeInfoModal}>
                <X size={16} />
              </button>
            </div>
            <div style={{ padding: "20px" }}>
              {/* Top: Photo + Basic Info */}
              <div
                style={{
                  display: "flex",
                  gap: "20px",
                  alignItems: "flex-start",
                  marginBottom: "16px",
                }}
              >
                {/* Photo */}
                <div
                  style={{
                    width: 90,
                    height: 90,
                    borderRadius: "50%",
                    overflow: "hidden",
                    flexShrink: 0,
                    border: "2px solid #e2e8f0",
                    background: "#f1f5f9",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {(() => {
                    const p = infoModal.data.photo;
                    const src = getPhotoSrc(p);
                    return src ? (
                      <img
                        src={src}
                        alt="Employee"
                        style={{
                          width: "100%",
                          height: "100%",
                          objectFit: "cover",
                        }}
                        onError={(e) => {
                          const target = e.currentTarget;
                          target.onerror = null;
                          target.src = employeePlaceholderPhoto(
                            infoModal.data.gender,
                          );
                        }}
                      />
                    ) : (
                      <img
                        src={employeePlaceholderPhoto(infoModal.data.gender)}
                        alt="Employee Placeholder"
                        style={{
                          width: "100%",
                          height: "100%",
                          objectFit: "cover",
                        }}
                      />
                    );
                  })()}
                </div>
                {/* Details grid */}
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "auto 1fr",
                    rowGap: "6px",
                    columnGap: "12px",
                    fontSize: "13px",
                    flex: 1,
                  }}
                >
                  <span style={{ color: "#64748b", fontWeight: 600 }}>
                    Employee ID
                  </span>
                  <span>
                    {infoModal.data.employee_code ||
                      infoModal.data.employeeCode ||
                      infoModal.data.id ||
                      "—"}
                  </span>
                  <span style={{ color: "#64748b", fontWeight: 600 }}>
                    Department
                  </span>
                  <span>{infoModal.data.department || "—"}</span>
                  <span style={{ color: "#64748b", fontWeight: 600 }}>
                    Designation
                  </span>
                  <span>{infoModal.data.designation || "—"}</span>
                  <span style={{ color: "#64748b", fontWeight: 600 }}>
                    Contact
                  </span>
                  <span>
                    {infoModal.data.contact_no ||
                      infoModal.data.contactNo ||
                      infoModal.data.phone ||
                      "—"}
                  </span>
                  <span style={{ color: "#64748b", fontWeight: 600 }}>
                    Email
                  </span>
                  <span>
                    {infoModal.data.personal_email ||
                      infoModal.data.office_email ||
                      "—"}
                  </span>
                  <span style={{ color: "#64748b", fontWeight: 600 }}>
                    Address
                  </span>
                  <span>
                    {[
                      infoModal.data.perm_address,
                      infoModal.data.perm_street,
                      infoModal.data.perm_ward
                        ? `Ward ${infoModal.data.perm_ward}`
                        : "",
                    ]
                      .filter(Boolean)
                      .join(", ") || "—"}
                  </span>
                </div>
              </div>

              {/* Documents Section */}
              {(() => {
                const d = infoModal.data;
                const docs = [
                  { label: "PAN Photo", url: d.panPhoto },
                  { label: "Citizenship", url: d.citizenshipPhoto },
                  { label: "National ID", url: d.nationalIdPhoto },
                  { label: "License", url: d.licensePhoto },
                  { label: "Signature", url: d.signature },
                ].filter((doc) => doc.url);

                if (docs.length === 0)
                  return (
                    <div
                      style={{
                        marginTop: "12px",
                        padding: "12px",
                        background: "#f8fafc",
                        borderRadius: "8px",
                        textAlign: "center",
                        color: "#94a3b8",
                        fontSize: "13px",
                      }}
                    >
                      No documents uploaded
                    </div>
                  );

                return (
                  <div style={{ marginTop: "0px" }}>
                    <div
                      style={{
                        fontWeight: 700,
                        fontSize: "12px",
                        color: "#475569",
                        borderBottom: "1px solid #e2e8f0",
                        paddingBottom: "6px",
                        marginBottom: "12px",
                        textTransform: "uppercase",
                        letterSpacing: "0.06em",
                      }}
                    >
                      Documents
                    </div>
                    <div
                      style={{ display: "flex", flexWrap: "wrap", gap: "12px" }}
                    >
                      {docs.map((doc) => {
                        const fullUrl = doc.url.startsWith("http")
                          ? doc.url
                          : `${API_URL}${doc.url}`;
                        const isImage = /\.(jpg|jpeg|png|gif|webp|bmp)$/i.test(
                          doc.url,
                        );
                        return (
                          <div
                            key={doc.label}
                            onClick={() =>
                              setPreviewDoc({ url: fullUrl, label: doc.label })
                            }
                            title={`Preview ${doc.label}`}
                            style={{
                              textDecoration: "none",
                              display: "flex",
                              flexDirection: "column",
                              alignItems: "center",
                              gap: "6px",
                              cursor: "pointer",
                            }}
                          >
                            <div
                              style={{
                                width: 90,
                                height: 80,
                                borderRadius: "8px",
                                overflow: "hidden",
                                border: "1.5px solid #cbd5e1",
                                background: "#f8fafc",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                transition:
                                  "border-color 0.2s, box-shadow 0.2s",
                              }}
                              onMouseEnter={(e) => {
                                e.currentTarget.style.borderColor = "#6366f1";
                                e.currentTarget.style.boxShadow =
                                  "0 0 0 3px #e0e7ff";
                              }}
                              onMouseLeave={(e) => {
                                e.currentTarget.style.borderColor = "#cbd5e1";
                                e.currentTarget.style.boxShadow = "none";
                              }}
                            >
                              {isImage ? (
                                <img
                                  src={fullUrl}
                                  alt={doc.label}
                                  style={{
                                    width: "100%",
                                    height: "100%",
                                    objectFit: "cover",
                                  }}
                                  onError={(e) => {
                                    e.target.style.display = "none";
                                    if (e.target.parentNode)
                                      e.target.parentNode.innerHTML =
                                        '<span style="font-size:28px">📄</span>';
                                  }}
                                />
                              ) : (
                                <span style={{ fontSize: 30 }}>📄</span>
                              )}
                            </div>
                            <span
                              style={{
                                fontSize: "11px",
                                color: "#64748b",
                                fontWeight: 500,
                                textAlign: "center",
                                maxWidth: 90,
                              }}
                            >
                              {doc.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {previewDoc && (
        <div
          className="photo-modal-overlay"
          style={{ zIndex: 1100 }}
          onClick={() => setPreviewDoc(null)}
        >
          <div
            className="photo-modal"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "800px",
              maxWidth: "95vw",
              height: "80vh",
              display: "flex",
              flexDirection: "column",
            }}
          >
            <div className="photo-modal-header">
              <h3 style={{ margin: 0, color: "#1e293b" }}>
                {previewDoc.label}
              </h3>
              <button
                className="photo-modal-close"
                onClick={() => setPreviewDoc(null)}
              >
                <X size={16} />
              </button>
            </div>
            <div
              style={{
                flex: 1,
                padding: "16px",
                background: "#f8fafc",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                overflow: "hidden",
              }}
            >
              {/\.(jpg|jpeg|png|gif|webp|bmp)$/i.test(previewDoc.url) ? (
                <img
                  src={previewDoc.url}
                  alt={previewDoc.label}
                  style={{
                    maxWidth: "100%",
                    maxHeight: "100%",
                    objectFit: "contain",
                    borderRadius: "4px",
                    boxShadow: "0 4px 6px -1px rgba(0,0,0,0.1)",
                  }}
                />
              ) : (
                <iframe
                  src={previewDoc.url}
                  title={previewDoc.label}
                  style={{
                    width: "100%",
                    height: "100%",
                    border: "none",
                    borderRadius: "4px",
                  }}
                />
              )}
            </div>
          </div>
        </div>
      )}

      <style>{`
        .tbl-photo-circle:hover .photo-hover-overlay {
          opacity: 1;
        }
        .photo-hover-overlay {
          position: absolute;
          inset: 0;
          background: rgba(0,0,0,0.4);
          display: flex;
          align-items: center;
          justify-content: center;
          opacity: 0;
          transition: opacity 0.2s;
        }
        .photo-modal-overlay {
          position: fixed;
          inset: 0;
          background: rgba(0,0,0,0.5);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 1000;
          backdrop-filter: blur(2px);
        }
        .photo-modal {
          background: #fff;
          border-radius: 12px;
          box-shadow: 0 20px 25px -5px rgba(0,0,0,0.1);
          overflow: hidden;
          animation: modalSlideUp 0.3s ease-out;
        }
        @keyframes modalSlideUp {
          from { transform: translateY(20px); opacity: 0; }
          to { transform: translateY(0); opacity: 1; }
        }
        .photo-modal-header {
          padding: 16px 20px;
          border-bottom: 1px solid #f1f5f9;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }
        .photo-modal-header h3 { font-size: 16px; font-weight: 700; color: #1e293b; margin: 0; }
        .photo-modal-close { background: none; border: none; color: #94a3b8; cursor: pointer; padding: 4px; border-radius: 4px; transition: all 0.2s; }
        .photo-modal-close:hover { background: #f1f5f9; color: #475569; }
        .photo-circle-frame { border-radius: 50%; overflow: hidden; position: relative; display: flex; alignItems: center; justifyContent: center; background: #f8fafc; }
        .photo-circle-frame img { width: 100%; height: 100%; object-fit: cover; }
        .photo-circle-placeholder { display: flex; align-items: center; justify-content: center; width: 100%; height: 100%; }
      `}</style>
    </div>
  );
};

export default EmployeeListPage;
