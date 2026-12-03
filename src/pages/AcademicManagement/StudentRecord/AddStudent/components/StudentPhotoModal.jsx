import React from "react";
import { Camera, X } from "lucide-react";
import Button from "../../../../../components/ui/Button";
import API_URL from "../../../../../config/api";

const StudentPhotoModal = ({
  isOpen,
  onClose,
  photoTarget,
  uploading,
  photoInputRef,
  onFileUpload,
  onRemovePhoto,
}) => {
  if (!isOpen) return null;

  return (
    <div className="photo-modal-overlay" onClick={onClose}>
      <div
        className="photo-modal"
        onClick={(e) => e.stopPropagation()}
        style={{ width: 320 }}
      >
        <div className="photo-modal-header">
          <h3>Student Photo</h3>
          <button className="photo-modal-close" onClick={onClose}>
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
              borderRadius: "50%",
              overflow: "hidden",
              position: "relative",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: "#f8fafc",
            }}
          >
            {photoTarget?.photo ? (
              <img
                src={
                  photoTarget.photo.startsWith("http")
                    ? photoTarget.photo
                    : `${API_URL}/uploads/students/${photoTarget.photo}`
                }
                alt="Student"
                style={{
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                }}
              />
            ) : (
              <div
                className="photo-circle-placeholder"
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: "100%",
                  height: "100%",
                }}
              >
                <Camera size={40} color="#cbd5e1" />
              </div>
            )}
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
          style={{
            padding: "0 20px 20px",
            display: "flex",
            flexDirection: "column",
            gap: "8px",
          }}
        >
          <Button
            variant="primary"
            onClick={() => photoInputRef.current?.click()}
            disabled={uploading}
            style={{
              width: "100%",
              height: "36px",
              background: "var(--primary)",
              color: "#fff",
              border: "none",
              borderRadius: "6px",
              fontWeight: "600",
              cursor: "pointer",
            }}
          >
            {photoTarget?.photo ? "Change Photo" : "Upload Photo"}
          </Button>
          {photoTarget?.photo && (
            <Button
              variant="danger"
              onClick={onRemovePhoto}
              disabled={uploading}
              style={{
                width: "100%",
                height: "36px",
                background: "#ef4444",
                color: "#fff",
                border: "none",
                borderRadius: "6px",
                fontWeight: "600",
                cursor: "pointer",
              }}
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
          onChange={onFileUpload}
        />
      </div>
    </div>
  );
};

export default StudentPhotoModal;
