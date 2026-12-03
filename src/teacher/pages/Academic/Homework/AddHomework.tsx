import React, { useState, useEffect } from "react";
import SearchableSelect from "../../../../components/SearchableSelect";
import NepaliDatePicker from "../../../../components/NepaliDatePicker";
import AlertModal from "../../../../components/AlertModal";
import API_URL from "../../../../config/api";
import { useTeacher } from "../../../context/TeacherContext";
import NepaliDate from "nepali-date-converter";
import Button from '../../../../components/ui/Button';

const getTodayNepaliDate = () => {
  const today = new NepaliDate();
  const year = today.getYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const date = String(today.getDate()).padStart(2, '0');
  return `${year}-${month}-${date}`;
};

const AddHomework: React.FC<{ onBack?: () => void; editingHomework?: any }> = ({ onBack, editingHomework }) => {
  const { token } = useTeacher();
  const todayNepaliDate = getTodayNepaliDate();
  
  const [formData, setFormData] = useState({
    class_id: "",
    section_id: "",
    subject_id: "",
    topic: "",
    homework_type: "practice",
    title: "",
    instructions: "",
    assigned_date: todayNepaliDate,
    due_date: "",
    require_submission: true,
    submission_type: "online",
    max_marks: 10,
    allow_late_submission: true,
  });

  const [classes, setClasses] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [resourceFiles, setResourceFiles] = useState<File[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [resultModal, setResultModal] = useState<{ show: boolean; type?: string; title?: string; message?: string }>({ show: false });
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  // Initialize form data when editing
  useEffect(() => {
    if (editingHomework) {
      setFormData({
        class_id: String(editingHomework.class_id || ""),
        section_id: String(editingHomework.section_id || ""),
        subject_id: String(editingHomework.subject_id || ""),
        topic: editingHomework.topic || "",
        homework_type: editingHomework.homework_type || "practice",
        title: editingHomework.title || "",
        instructions: editingHomework.instructions || "",
        assigned_date: editingHomework.assigned_date || todayNepaliDate,
        due_date: editingHomework.due_date || "",
        require_submission: Boolean(editingHomework.require_submission ?? true),
        submission_type: editingHomework.submission_type || "online",
        max_marks: Number(editingHomework.max_marks || 10),
        allow_late_submission: Boolean(editingHomework.allow_late_submission ?? true),
      });
    }
  }, [editingHomework, todayNepaliDate]);

  // Fetch assigned classes
  useEffect(() => {
    const fetchClasses = async () => {
      if (!token) return;
      setLoading(true);
      try {
        const res = await fetch(`${API_URL}/api/teacher-portal/my-classes`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          setClasses(await res.json());
        }
      } catch (error) {
        console.error("Failed to load classes", error);
      } finally {
        setLoading(false);
      }
    };

    fetchClasses();
  }, [token]);

  // Fetch subjects for selected class
  useEffect(() => {
    const fetchSubjects = async () => {
      if (!formData.class_id || !token) {
        setSubjects([]);
        return;
      }

      try {
        const res = await fetch(
          `${API_URL}/api/teacher-portal/class-subjects?class_id=${formData.class_id}&section_id=${formData.section_id || ""}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        if (res.ok) {
          setSubjects(await res.json());
        } else {
          setSubjects([]);
        }
      } catch (error) {
        console.error("Failed to load subjects", error);
        setSubjects([]);
      }
    };

    fetchSubjects();
  }, [formData.class_id, formData.section_id, token]);

  const handleSave = async (isDraft: boolean) => {
    if (!formData.class_id || !formData.subject_id || !formData.title || !formData.due_date) {
      setResultModal({
        show: true,
        type: "danger",
        title: "Incomplete Form",
        message: "Please fill in all required fields"
      });
      return;
    }

    setSaving(true);
    try {
      const payload = {
        ...formData,
        class_id: Number(formData.class_id),
        section_id: formData.section_id ? Number(formData.section_id) : null,
        subject_id: Number(formData.subject_id),
        max_marks: Number(formData.max_marks || 0),
        require_submission: Boolean(formData.require_submission),
        allow_late_submission: Boolean(formData.allow_late_submission),
      };

      const isEditing = !!editingHomework?.id;
      const apiUrl = isEditing 
        ? `${API_URL}/api/homework/${editingHomework.id}` 
        : `${API_URL}/api/homework`;
      const method = isEditing ? "PUT" : "POST";

      const requestConfig: RequestInit = {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
        },
      };

      if (resourceFiles.length > 0) {
        const form = new FormData();
        form.append("data", JSON.stringify(payload));
        resourceFiles.forEach((file) => form.append("resource_files", file));
        requestConfig.body = form;
      } else {
        requestConfig.headers = {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        };
        requestConfig.body = JSON.stringify(payload);
      }

      const res = await fetch(`${apiUrl}${!isEditing && isDraft ? "?draft=true" : ""}`, requestConfig);

      if (res.ok) {
        const message = isEditing 
          ? "Homework updated successfully"
          : isDraft 
          ? "Homework saved as draft" 
          : "Homework assigned successfully";

        setResultModal({
          show: true,
          type: "success",
          title: isEditing ? "Updated" : (isDraft ? "Saved" : "Assigned"),
          message: message
        });

        setFormData({
          class_id: "",
          section_id: "",
          subject_id: "",
          topic: "",
          homework_type: "practice",
          title: "",
          instructions: "",
          assigned_date: getTodayNepaliDate(),
          due_date: "",
          require_submission: true,
          submission_type: "online",
          max_marks: 10,
          allow_late_submission: true,
        });
        setResourceFiles([]);
        
        // Close form after showing success
        setTimeout(() => {
          if (!isDraft || isEditing) onBack?.();
        }, 1500);
      } else {
        const errorText = await res.text();
        console.error("Failed to save homework", errorText);
        setResultModal({
          show: true,
          type: "danger",
          title: "Error",
          message: errorText || "Failed to save homework"
        });
      }
    } catch (error) {
      console.error("Error saving homework", error);
      setResultModal({
        show: true,
        type: "danger",
        title: "Error",
        message: "Error saving homework"
      });
    } finally {
      setSaving(false);
    }
  };

  const classOptions = classes.map((c: any) => ({
    value: `${c.class_id}:${c.section_id ?? ""}`,
    label: `${c.class_name}${c.section_name ? ` - ${c.section_name}` : ""}`,
  }));

  const subjectOptions = subjects.map((s: any) => ({
    value: String(s.id || s.subject_id),
    label: s.name || s.subject_name,
  }));

  const handleClassChange = (val: string) => {
    const [classId, sectionId = ""] = val.split(":");
    setFormData((prev) => ({
      ...prev,
      class_id: classId || "",
      section_id: sectionId || "",
      subject_id: "",
    }));
  };

  const handleResourceSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const chosen = Array.from(event.target.files || []);
    setResourceFiles((prev) => {
      const seen = new Set(prev.map((file) => `${file.name}-${file.size}-${file.lastModified}`));
      const merged = [...prev];
      chosen.forEach((file) => {
        const key = `${file.name}-${file.size}-${file.lastModified}`;
        if (!seen.has(key)) {
          seen.add(key);
          merged.push(file);
        }
      });
      return merged;
    });
    event.target.value = "";
  };

  const removeResourceFile = (index: number) => {
    setResourceFiles((prev) => prev.filter((_, idx) => idx !== index));
  };

  const homeworkTypeOptions = [
    { value: "practice", label: "Practice" },
    { value: "assignment", label: "Assignment" },
    { value: "project", label: "Project" },
    { value: "research", label: "Research" },
  ];

  const submissionTypeOptions = [
    { value: "online", label: "Online" },
    { value: "offline", label: "Offline" },
    { value: "both", label: "Both" },
  ];

  const toggleForm = (field: "require_submission" | "allow_late_submission", value: boolean) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const resetForm = () => {
    setFormData({
      class_id: "",
      section_id: "",
      subject_id: "",
      topic: "",
      homework_type: "practice",
      title: "",
      instructions: "",
      assigned_date: getTodayNepaliDate(),
      due_date: "",
      require_submission: true,
      submission_type: "online",
      max_marks: 10,
      allow_late_submission: true,
    });
    setResourceFiles([]);
  };

  const ToggleSwitch: React.FC<{ checked: boolean; onChange: (value: boolean) => void }> = ({ checked, onChange }) => (
    <button
      type="button"
      aria-pressed={checked}
      className={`hw-toggle ${checked ? "on" : ""}`}
      onClick={() => onChange(!checked)}
    >
      <span className="hw-toggle-thumb" />
    </button>
  );

  return (
    <div className="hw-form-page">
      {editingHomework && (
        <div style={{ padding: "16px", marginBottom: "12px", background: "#e3f2fd", border: "1px solid #90caf9", borderRadius: "6px", color: "#1976d2", fontSize: "14px", fontWeight: 500 }}>
          ✏ Editing: <strong>{editingHomework.title}</strong>
        </div>
      )}
      <div className="hw-form-grid">
        <div className="hw-panel">
          <div className="hw-panel-header">Assignment Details</div>
          <div className="hw-panel-body">
            <div className="hw-form-row">
              <div className="hw-form-field">
                <label>
                  Class-Section <span className="req">*</span>
                </label>
                <SearchableSelect
                  options={classOptions}
                  value={formData.class_id && formData.section_id ? `${formData.class_id}:${formData.section_id}` : formData.class_id ? `${formData.class_id}:` : ""}
                  onChange={handleClassChange}
                  placeholder="Select Class-Section"
                  hideSearch={false}
                />
              </div>

              <div className="hw-form-field">
                <label>
                  Subject <span className="req">*</span>
                </label>
                <SearchableSelect
                  options={subjectOptions}
                  value={formData.subject_id}
                  onChange={(val) => setFormData({ ...formData, subject_id: val })}
                  placeholder="Select Subject"
                  hideSearch={false}
                  disabled={!formData.class_id}
                />
              </div>
            </div>

            <div className="hw-form-row">
              <div className="hw-form-field">
                <label>Topic</label>
                <input
                  type="text"
                  value={formData.topic}
                  onChange={(e) => setFormData({ ...formData, topic: e.target.value })}
                  placeholder="Algebra - Linear Equations"
                />
              </div>

              <div className="hw-form-field">
                <label>
                  Homework Type <span className="req">*</span>
                </label>
                <SearchableSelect
                  className="hw-type-select"
                  options={homeworkTypeOptions}
                  value={formData.homework_type}
                  onChange={(val) => setFormData({ ...formData, homework_type: String(val) })}
                  placeholder="Select Homework Type"
                  hideSearch={true}
                  variant="neutral"
                  size="small"
                />
              </div>
            </div>

            <div className="hw-form-field full-width">
              <label>
                Homework Title <span className="req">*</span>
              </label>
              <input
                type="text"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="Solve exercises 1-10 from Chapter 4"
              />
            </div>

            <div className="hw-form-field full-width">
              <label>Instructions</label>
              <textarea
                value={formData.instructions}
                onChange={(e) => setFormData({ ...formData, instructions: e.target.value })}
                placeholder="Complete questions 1-10. Show all working and write final answers clearly."
                rows={4}
              />
            </div>
          </div>
        </div>

        <div className="hw-panel">
          <div className="hw-panel-header">Resources</div>
          <div className="hw-panel-body">
            <div className="hw-file-label">Attach Files</div>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              onChange={handleResourceSelect}
              style={{ display: "none" }}
              accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.ppt,.pptx,.xls,.xlsx,.txt"
            />
            <div className="hw-dropzone" onClick={() => fileInputRef.current?.click()}>
              <div className="hw-dropzone-icon">⇪</div>
              <div className="hw-dropzone-title">Drag &amp; drop files here</div>
              <div className="hw-dropzone-subtitle">
                or <span>Browse Files</span>
              </div>
              <div className="hw-dropzone-meta">PDF, DOCX, JPG, PNG • Max 10 MB</div>
            </div>

            {resourceFiles.length > 0 && (
              <div className="hw-upload-list">
                {resourceFiles.map((file, index) => (
                  <div key={`${file.name}-${file.size}-${index}`} className="hw-upload-item">
                    <div className="hw-file-badge">{(file.name.split(".").pop() || "FILE").slice(0, 3).toUpperCase()}</div>
                    <div className="hw-file-meta">
                      <div className="hw-file-name">{file.name}</div>
                      <div className="hw-file-size">{(file.size / 1024 / 1024).toFixed(2)} MB</div>
                    </div>
                    <button type="button" className="hw-file-remove" onClick={() => removeResourceFile(index)} aria-label="Remove resource">×</button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="hw-form-grid lower-grid">
        <div className="hw-panel">
          <div className="hw-panel-header">Schedule</div>
          <div className="hw-panel-body">
            <div className="hw-form-row schedule-row">
              <div className="hw-form-field">
                <label>
                  Assigned Date <span className="req">*</span>
                </label>
                <NepaliDatePicker
                  value={formData.assigned_date}
                  onChange={(value) => setFormData({ ...formData, assigned_date: value })}
                  mode="bs"
                  placeholder="Select Assigned Date"
                  usePortal={true}
                  style={{ width: "100%" }}
                />
              </div>

              <div className="hw-form-field">
                <label>
                  Due Date <span className="req">*</span>
                </label>
                <NepaliDatePicker
                  value={formData.due_date}
                  onChange={(value) => setFormData({ ...formData, due_date: value })}
                  mode="bs"
                  placeholder="Select Due Date"
                  usePortal={true}
                  style={{ width: "100%" }}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="hw-panel">
          <div className="hw-panel-header">Submission Settings</div>
          <div className="hw-panel-body">
            <div className="hw-toggle-row">
              <span>Require Student Submission</span>
              <ToggleSwitch checked={formData.require_submission} onChange={(val) => toggleForm("require_submission", val)} />
            </div>

            <div className="hw-submission-block">
              <div className="hw-submission-label">Submission Type</div>
              <div className="hw-radio-group inline-row">
                {submissionTypeOptions.map((opt) => (
                  <label key={opt.value} className="hw-radio-item">
                    <input
                      type="radio"
                      value={opt.value}
                      checked={formData.submission_type === opt.value}
                      onChange={(e) => setFormData({ ...formData, submission_type: e.target.value })}
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="hw-bottom-row">
              <div className="hw-form-field compact-field">
                <label>Maximum Marks</label>
                <input
                  type="number"
                  value={formData.max_marks}
                  onChange={(e) => setFormData({ ...formData, max_marks: parseInt(e.target.value) || 0 })}
                  min={0}
                  max={100}
                />
              </div>

              <div className="hw-toggle-row compact-toggle">
                <span>Allow Late Submission</span>
                <ToggleSwitch checked={formData.allow_late_submission} onChange={(val) => toggleForm("allow_late_submission", val)} />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="hw-form-actions">
        <div className="hw-form-actions-left">
          <Button type="button" variant="outline" onClick={resetForm} disabled={saving}>
            Reset
          </Button>
          <Button type="button" variant="outline" onClick={onBack} disabled={saving}>
            Back to List
          </Button>
        </div>

        <div className="hw-form-actions-right">
          {!editingHomework && (
            <button type="button" className="btn btn-primary hw-btn-save" onClick={() => handleSave(true)} disabled={saving}>
              {saving ? "Saving..." : "Save Draft"}
            </button>
          )}
          <button type="button" className="btn btn-success hw-btn-assign" onClick={() => handleSave(false)} disabled={saving}>
            {saving ? (editingHomework ? "Updating..." : "Assigning...") : (editingHomework ? "Update Homework" : "Assign Homework")}
          </button>
        </div>
      </div>

      <AlertModal
        show={resultModal.show}
        title={resultModal.title || ""}
        message={resultModal.message || ""}
        type={resultModal.type as any || "success"}
        onClose={() => setResultModal({ show: false })}
        confirmText={resultModal.type === "success" ? "Okay" : "Close"}
        showCancel={false}
      />
    </div>
  );
};

export default AddHomework;
