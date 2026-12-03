import React, { useEffect, useMemo, useRef, useState } from "react";
import { Download, FileText, LoaderCircle, X } from "lucide-react";
import html2pdf from "html2pdf.js";
import SearchableSelect from "../../../../components/SearchableSelect";
import API_URL from "../../../../config/api";
import { useTeacher } from "../../../context/TeacherContext";
import { useSchedule } from "../../../../context/ScheduleContext";
import Button from '../../../../components/ui/Button';

const labelStyle: React.CSSProperties = {
  display: "block",
  fontSize: "13px",
  fontWeight: 600,
  color: "#475569",
  marginBottom: "8px",
};

const cellStyle: React.CSSProperties = {
  border: "1px solid #e2e8f0",
  padding: "10px 12px",
  fontSize: "13px",
  textAlign: "left",
  verticalAlign: "top",
};

const thStyle: React.CSSProperties = {
  ...cellStyle,
  background: "#f8fafc",
  color: "#0f172a",
  fontWeight: 700,
};

const ExamSchedulePage: React.FC = () => {
  const { token } = useTeacher();
  const { activeYear } = useSchedule();
  const [examOptions, setExamOptions] = useState<{ value: string; label: string }[]>([]);
  const [selectedExamId, setSelectedExamId] = useState<string>("");
  const [scheduleRows, setScheduleRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [emptyMessage, setEmptyMessage] = useState<string>("");
  const printRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const fetchExamTypes = async () => {
      if (!token) {
        setExamOptions([]);
        return;
      }

      try {
        const response = await fetch(
          `${API_URL}/api/exam-types?academic_year=${activeYear || ""}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );

        if (!response.ok) {
          setExamOptions([]);
          return;
        }

        const data = await response.json();
        const options = (data || []).map((exam: any) => ({
          value: String(exam.id),
          label: exam.name || exam.exam_name || "Unnamed Exam",
        }));

        setExamOptions(options);
        setSelectedExamId((current) => current || options[0]?.value || "");
      } catch (error) {
        console.error("Failed to load exam types", error);
        setExamOptions([]);
      }
    };

    fetchExamTypes();
  }, [activeYear, token]);

  useEffect(() => {
    return () => {
      if (previewUrl && previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const selectedExamName = useMemo(
    () => examOptions.find((exam) => exam.value === selectedExamId)?.label || "Exam Schedule",
    [examOptions, selectedExamId]
  );

  const formatDate = (value?: string) => {
    if (!value) return "--";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return date.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const formatTime = (value?: string) => {
    if (!value) return "--";
    return value;
  };

  const generatePdfPreview = async () => {
    if (!printRef.current) return;

    try {
      const opt = {
        margin: [10, 10, 10, 10],
        filename: `${selectedExamName.replace(/\s+/g, "_") || "exam_schedule"}.pdf`,
        image: { type: "jpeg", quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true, logging: false },
        jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
        pagebreak: { mode: "css" },
      };

      const blob = await html2pdf().set(opt).from(printRef.current).outputPdf("blob");
      const nextUrl = URL.createObjectURL(blob);

      if (previewUrl && previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(previewUrl);
      }

      setPreviewUrl(nextUrl);
      setShowPreview(true);
    } catch (error) {
      console.error("Failed to generate PDF preview", error);
      setEmptyMessage("Unable to generate PDF preview for this schedule.");
      setShowPreview(false);
    }
  };

  const handleShow = async () => {
    if (!selectedExamId) {
      setEmptyMessage("Please select an exam type first.");
      setScheduleRows([]);
      setShowPreview(false);
      setPreviewUrl(null);
      return;
    }

    setLoading(true);
    setEmptyMessage("");

    try {
      const response = await fetch(
        `${API_URL}/api/exam-schedules/report?exam_type_id=${selectedExamId}&academic_year=${activeYear || ""}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (!response.ok) {
        throw new Error("Failed to load schedule");
      }

      const data = await response.json();
      setScheduleRows(data || []);

      if (!data || data.length === 0) {
        setEmptyMessage("No schedule has been generated for this exam type yet.");
        setShowPreview(false);
        setPreviewUrl(null);
        return;
      }

      setTimeout(() => {
        generatePdfPreview();
      }, 200);
    } catch (error) {
      console.error("Failed to load exam schedule", error);
      setScheduleRows([]);
      setEmptyMessage("Could not load the exam schedule. Please try again.");
      setShowPreview(false);
      setPreviewUrl(null);
    } finally {
      setLoading(false);
    }
  };

  const closePreview = () => {
    setShowPreview(false);
    if (previewUrl && previewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(previewUrl);
    }
    setPreviewUrl(null);
  };

  return (
    <div className="module-container" style={{ padding: "var(--page-padding)" }}>
      <div style={{ marginBottom: 18 }}>
        <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: "#0f172a" }}>Exam Schedule</h2>
      </div>

      <div style={{ display: "flex", gap: 16, alignItems: "flex-end", flexWrap: "wrap", marginBottom: 18 }}>
        <div style={{ minWidth: 260, flex: 1, maxWidth: 380 }}>
          <label style={labelStyle}>Exam Type</label>
          <SearchableSelect
            options={examOptions}
            value={selectedExamId}
            onChange={setSelectedExamId}
            placeholder="Select exam type"
            hideSearch={false}
            menuPortalTarget={document.body}
          />
        </div>

        <Button
          type="button"
          onClick={handleShow}
          disabled={loading}
          variant="primary"
          style={{
            minWidth: 120,
            padding: "10px 18px",
            fontWeight: 600,
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            opacity: loading ? 0.7 : 1,
          }}
        >
          {loading ? <LoaderCircle size={16} className="spin" /> : null}
          {loading ? "Loading..." : "Show"}
        </Button>
      </div>

      {emptyMessage && (
        <div
          style={{
            marginTop: 10,
            padding: "12px 14px",
            background: "#f8fafc",
            border: "1px solid #e2e8f0",
            borderRadius: 10,
            color: "#475569",
            fontSize: 14,
          }}
        >
          {emptyMessage}
        </div>
      )}

      {showPreview && previewUrl ? (
        <div
          style={{
            marginTop: 18,
            border: "1px solid #e2e8f0",
            borderRadius: 10,
            overflow: "hidden",
            background: "#fff",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
              background: "#f8fafc",
              color: "#0f172a",
              padding: "10px 14px",
              borderBottom: "1px solid #e2e8f0",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <FileText size={16} color="#475569" />
              <strong style={{ fontSize: 13 }}>{selectedExamName}</strong>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <a
                href={previewUrl}
                download={`${selectedExamName.replace(/\s+/g, "_") || "exam_schedule"}.pdf`}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  color: "#0f172a",
                  textDecoration: "none",
                  border: "1px solid #cbd5e1",
                  borderRadius: 8,
                  padding: "6px 10px",
                  fontSize: 12,
                  fontWeight: 600,
                  background: "#fff",
                }}
              >
                <Download size={13} /> Download
              </a>
              <button
                type="button"
                onClick={closePreview}
                style={{
                  border: "1px solid #cbd5e1",
                  background: "#fff",
                  color: "#0f172a",
                  borderRadius: 8,
                  width: 30,
                  height: 30,
                  display: "grid",
                  placeItems: "center",
                  cursor: "pointer",
                }}
                aria-label="Close preview"
              >
                <X size={14} />
              </button>
            </div>
          </div>

          <iframe
            title={`${selectedExamName}-schedule-preview`}
            src={previewUrl}
            style={{ width: "100%", minHeight: 780, border: "none", display: "block" }}
          />
        </div>
      ) : null}

      <div
        ref={printRef}
        style={{
          position: "fixed",
          left: "-9999px",
          top: 0,
          width: 820,
          padding: 18,
          background: "#fff",
          color: "#0f172a",
          zIndex: -1,
        }}
      >
        <div style={{ fontSize: 28, fontWeight: 700, marginBottom: 10, textAlign: "center" }}>
          {selectedExamName}
        </div>
        <div style={{ fontSize: 13, color: "#64748b", textAlign: "center", marginBottom: 18 }}>
          Academic Year: {activeYear || "--"}
        </div>

        {scheduleRows.length > 0 ? (
          <table style={{ width: "100%", borderCollapse: "collapse", border: "1px solid #e2e8f0" }}>
            <thead>
              <tr>
                <th style={thStyle}>Class</th>
                <th style={thStyle}>Subject</th>
                <th style={thStyle}>Type</th>
                <th style={thStyle}>Date</th>
                <th style={thStyle}>Shift</th>
                <th style={thStyle}>Start</th>
                <th style={thStyle}>End</th>
              </tr>
            </thead>
            <tbody>
              {scheduleRows.map((row, index) => (
                <tr key={`${row.class_id || "class"}-${row.subject_id || index}-${row.exam_date || "date"}-${index}`}>
                  <td style={cellStyle}>{row.class_name || row.className || "--"}</td>
                  <td style={cellStyle}>{row.subject_name || row.name || "--"}</td>
                  <td style={cellStyle}>{row.subject_type || row.paper_type || "Theory"}</td>
                  <td style={cellStyle}>{formatDate(row.exam_date)}</td>
                  <td style={cellStyle}>{row.shift_name || "--"}</td>
                  <td style={cellStyle}>{formatTime(row.start_time)}</td>
                  <td style={cellStyle}>{formatTime(row.end_time)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div style={{ padding: 24, border: "1px solid #e2e8f0", color: "#64748b", textAlign: "center" }}>
            No exam schedule data available.
          </div>
        )}
      </div>
    </div>
  );
};

export default ExamSchedulePage;
