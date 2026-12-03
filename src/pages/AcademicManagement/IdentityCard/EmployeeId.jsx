import React, { useState, useMemo, useCallback } from "react";
import { IdCard, Printer, Download, X } from "lucide-react";
import html2pdf from "html2pdf.js";
import { useSchedule } from "../../../context/ScheduleContext";
import API_URL, { resolveAssetUrl } from "../../../config/api";
import SearchableSelect from "../../../components/SearchableSelect";
import NepaliDatePicker from "../../../components/NepaliDatePicker";
import AlertModal from "../../../components/AlertModal";

// ── Template Registry ────────────────────────────────────────────────────────
import { employeeIdCardTemplates } from "../../../Templates/IDCard";
import Button from '../../../components/ui/Button';

const labelStyle = {
  display: "flex",
  alignItems: "center",
  gap: 3,
  fontSize: 13,
  fontWeight: 600,
  color: "#334155",
  marginBottom: 6,
};
const requiredMark = <span style={{ color: "red" }}>*</span>;

// ── Asset helpers (pure, reusable) ───────────────────────────────────────────
const resolvePhoto = (photo) => {
  if (!photo) return null;
  if (/^(https?:\/\/|data:)/i.test(photo)) return photo;
  return resolveAssetUrl(
    photo.startsWith("/") ? photo : `/uploads/teachers/${photo}`,
  );
};

const genderFallbackPhoto = (gender) =>
  (gender || "").toLowerCase() === "female"
    ? "/assets/Employee-Female-Icon.png"
    : "/assets/Employee-Male-Icon.png";

// ── ONE canonical mapper: raw teacher row → template card object ─────────────
// All field-name guessing lives here, so the rest of the component never has to
// know whether the API returns `contact_no`, `contactNo`, or `phone`.
const toCardData = (t, { hasPhoto, expiryDate }) => ({
  name: [t.first_name, t.middle_name, t.last_name].filter(Boolean).join(" "),
  employeeId: t.employee_code || t.employeeCode || String(t.id),
  designation: t.designation || "",
  department: t.department || "",
  contactNo: t.contact_no || t.contactNo || t.phone || "",
  joiningDate: t.joining_date || t.joiningDate || t.hire_date || "",
  expiryDate: expiryDate || "",
  photo: hasPhoto
    ? resolvePhoto(t.photo) || genderFallbackPhoto(t.gender)
    : null,
});

const EmployeeId = () => {
  const { teachers, schoolInfo, websiteSettings } = useSchedule();

  const [selDept, setSelDept] = useState("");
  const [startDate, setStartDate] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [selTemplateId, setSelTemplateId] = useState("");
  const [selEmployeeId, setSelEmployeeId] = useState("");
  const [qrEnabled, setQrEnabled] = useState(false);
  const [hasPhoto, setHasPhoto] = useState(true);

  const [generating, setGenerating] = useState(false);
  const [pdfUrl, setPdfUrl] = useState(null);
  const [showPreview, setShowPreview] = useState(false);
  const [alert, setAlert] = useState({ show: false });

  // ── Templates ──────────────────────────────────────────────────────────────
  const templateOptions = useMemo(
    () =>
      employeeIdCardTemplates.map((t) => ({
        value: t.templateMeta.id,
        label: t.templateMeta.label,
      })),
    [],
  );
  const selectedTemplate = useMemo(
    () =>
      employeeIdCardTemplates.find(
        (t) => t.templateMeta.id === selTemplateId,
      ) || null,
    [selTemplateId],
  );

  // ── FETCH + NORMALIZE ONCE ─────────────────────────────────────────────────
  // This is the single source of truth for employee data. Every dropdown and the
  // PDF builder read from it — no re-mapping, no repeated `(teachers || [])`.
  const normalizedEmployees = useMemo(
    () =>
      (teachers || []).map((t) => ({
        id: String(t.id),
        department: t.department || "Unassigned",
        displayName:
          `${t.first_name || ""} ${t.last_name || ""}`.trim() +
          (t.employee_code ? ` - ${t.employee_code}` : ""),
        raw: t, // keep the original row for the final card mapping
      })),
    [teachers],
  );

  const deptOptions = useMemo(() => {
    const opts = Array.from(
      new Map(
        normalizedEmployees.map((e) => [e.department, e.department]),
      ).values(),
    )
      .sort((a, b) => a.localeCompare(b))
      .map((d) => ({ value: d, label: d }));
    return [{ value: "__all__", label: "All" }, ...opts];
  }, [normalizedEmployees]);

  const employeesInDept = useMemo(() => {
    if (!selDept) return [];
    if (selDept === "__all__") return normalizedEmployees;
    return normalizedEmployees.filter((e) => e.department === selDept);
  }, [normalizedEmployees, selDept]);

  const employeeNameOptions = useMemo(
    () => employeesInDept.map((e) => ({ value: e.id, label: e.displayName })),
    [employeesInDept],
  );

  const deptLabel =
    selDept === "__all__"
      ? "All"
      : deptOptions.find((o) => o.value === selDept)?.label || "";

  const handleDeptChange = useCallback((val) => {
    setSelDept(val);
    setSelEmployeeId(""); // previous pick may be outside the new dept
  }, []);

  // ── Build the HTML for the chosen template ─────────────────────────────────
  const buildCardsHTML = useCallback(
    (targetEmployees) => {
      const rawName = (schoolInfo?.name || "").trim();
      const nameParts = rawName.split(/\s+/);

      let schoolName = schoolInfo?.displayName || "";
      if (
        !schoolName ||
        schoolName.length > 15 ||
        schoolName.toLowerCase() === rawName.toLowerCase()
      ) {
        schoolName = nameParts[0] || "";
      }

      let schoolFull = "";
      if (
        schoolName &&
        rawName.toLowerCase().startsWith(schoolName.toLowerCase())
      ) {
        schoolFull = rawName.substring(schoolName.length).trim();
      } else if (nameParts.length > 1) {
        schoolFull = nameParts.slice(1).join(" ");
      }

      // Clean, pre-shaped card objects — the template never sees raw API rows.
      const cards = targetEmployees.map((e) =>
        toCardData(e.raw, { hasPhoto, expiryDate }),
      );

      return selectedTemplate.buildHTML({
        cards,
        schoolName,
        schoolFull,
        schoolAddr: schoolInfo?.address || "",
        schoolContact: schoolInfo?.phone || "",
        schoolEmail: schoolInfo?.email || "",
        schoolWebsite:
          schoolInfo?.website ||
          websiteSettings?.domain ||
          websiteSettings?.url ||
          "",
        logoSrc: resolveAssetUrl(
          schoolInfo?.document_logo || schoolInfo?.logo || "",
        ),
        regNo: schoolInfo?.registration_no || "",
        estdDate: schoolInfo?.established_date || "",
        slogan: schoolInfo?.slogan || "",
        principalSignature: schoolInfo?.principal_signature
          ? resolveAssetUrl(
              schoolInfo.principal_signature.startsWith("/")
                ? schoolInfo.principal_signature
                : `/uploads/${schoolInfo.principal_signature}`
            )
          : null,
        qrEnabled,
      });
    },
    [
      schoolInfo,
      websiteSettings,
      selectedTemplate,
      hasPhoto,
      expiryDate,
      qrEnabled,
    ],
  );

  // ── Generate ───────────────────────────────────────────────────────────────
  const handleGenerate = async () => {
    if (!selDept)
      return setAlert({
        show: true,
        type: "danger",
        title: "Department Required",
        message: "Please select a Department before generating ID cards.",
      });
    if (!startDate || !expiryDate)
      return setAlert({
        show: true,
        type: "danger",
        title: "Dates Required",
        message: "Please select both a Start Date and an Expiry Date.",
      });
    if (!selectedTemplate)
      return setAlert({
        show: true,
        type: "danger",
        title: "Template Required",
        message: "Please select a Template before generating ID cards.",
      });

    const targetEmployees = selEmployeeId
      ? employeesInDept.filter((e) => e.id === selEmployeeId)
      : employeesInDept;

    if (targetEmployees.length === 0)
      return setAlert({
        show: true,
        type: "danger",
        title: "No Employees Found",
        message:
          "There are no employees in this Department to generate ID cards for.",
      });

    setGenerating(true);
    try {
      const htmlContent = buildCardsHTML(targetEmployees);

      const wrapper = document.createElement("div");
      wrapper.style.cssText =
        "position:absolute;top:0;left:0;width:297mm;min-height:210mm;opacity:0;pointer-events:none;visibility:hidden;";
      const container = document.createElement("div");
      container.style.cssText =
        "visibility:visible;width:297mm;min-height:210mm;";
      container.innerHTML = htmlContent;
      wrapper.appendChild(container);
      document.body.appendChild(wrapper);

      const savedScrollX = window.scrollX;
      const savedScrollY = window.scrollY;

      await Promise.all([document.fonts.ready, waitForImages(container)]);

      const blob = await html2pdf()
        .set({
          margin: 0,
          filename: `employee_id_card_${deptLabel.replace(/\s/g, "_") || "employees"}.pdf`,
          image: { type: "jpeg", quality: 1 },
          html2canvas: {
            scale: 3,
            useCORS: true,
            logging: false,
            scrollX: 0,
            scrollY: 0,
            backgroundColor: null,
          },
          jsPDF: {
            unit: "mm",
            format: "a4",
            orientation:
              selectedTemplate.templateMeta.orientation || "portrait",
          },
          pagebreak: { mode: "css" },
        })
        .from(container)
        .outputPdf("blob");

      window.scrollTo(savedScrollX, savedScrollY);
      document.body.removeChild(wrapper);

      setPdfUrl(URL.createObjectURL(blob));
      setShowPreview(true);
    } catch (err) {
      console.error("Employee ID Card PDF generation error:", err);
      setAlert({
        show: true,
        type: "danger",
        title: "Generation Error",
        message:
          "Failed to generate the ID card PDF. Check console for details.",
      });
    } finally {
      setGenerating(false);
    }
  };

  const waitForImages = async (container) => {
    const images = Array.from(container.querySelectorAll("img"));
    await Promise.all(
      images.map((img) =>
        img.complete
          ? Promise.resolve()
          : new Promise((resolve) => {
              img.onload = img.onerror = () => resolve();
            }),
      ),
    );
  };

  const closePdf = useCallback(() => {
    setShowPreview(false);
    setPdfUrl((url) => {
      if (url && url.startsWith("blob:")) URL.revokeObjectURL(url);
      return null;
    });
  }, []);

  const handleReset = () => {
    setSelDept("");
    setStartDate("");
    setExpiryDate("");
    setSelTemplateId("");
    setSelEmployeeId("");
    setQrEnabled(false);
    setHasPhoto(true);
    closePdf();
  };

  return (
    <div style={{ padding: "4px 4px 24px" }}>
      {/* ── FILTER / GENERATE FORM ─────────────────────────────────────── */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(4, 1fr)",
          gap: 16,
          marginBottom: 16,
        }}
      >
        <div>
          <label style={labelStyle}>Select Department{requiredMark}</label>
          <SearchableSelect
            value={selDept}
            options={deptOptions}
            placeholder="Select Department"
            onChange={handleDeptChange}
          />
        </div>
        <div>
          <label style={labelStyle}>Start Date{requiredMark}</label>
          <NepaliDatePicker
            value={startDate}
            onChange={setStartDate}
            placeholder="YYYY-MM-DD"
          />
        </div>
        <div>
          <label style={labelStyle}>Expiry Date{requiredMark}</label>
          <NepaliDatePicker
            value={expiryDate}
            onChange={setExpiryDate}
            placeholder="YYYY-MM-DD"
          />
        </div>
        <div>
          <label style={labelStyle}>Select Template{requiredMark}</label>
          <SearchableSelect
            value={selTemplateId}
            options={templateOptions}
            placeholder="Select Template"
            onChange={setSelTemplateId}
          />
        </div>
      </div>

      <div
        style={{
          display: "flex",
          alignItems: "flex-end",
          gap: 16,
          flexWrap: "wrap",
        }}
      >
        <div style={{ flex: "0 1 280px", width: 280, minWidth: 220 }}>
          <label style={labelStyle}>Employee Name</label>
          <SearchableSelect
            value={selEmployeeId}
            options={employeeNameOptions}
            placeholder={
              selDept
                ? "Employee Name (leave blank for all)"
                : "Select a Department first"
            }
            onChange={setSelEmployeeId}
            disabled={!selDept}
          />
        </div>

        <div>
          <div
            style={{ ...labelStyle, marginBottom: 8, justifyContent: "center" }}
          >
            QR
          </div>
          <button
            type="button"
            onClick={() => setQrEnabled((v) => !v)}
            style={{
              width: 40,
              height: 22,
              borderRadius: 11,
              border: "none",
              cursor: "pointer",
              position: "relative",
              background: qrEnabled ? "var(--primary)" : "#cbd5e1",
              transition: "background 0.15s",
            }}
            aria-pressed={qrEnabled}
          >
            <span
              style={{
                position: "absolute",
                top: 2,
                left: qrEnabled ? 20 : 2,
                width: 18,
                height: 18,
                borderRadius: "50%",
                background: "#fff",
                transition: "left 0.15s",
                boxShadow: "0 1px 2px rgba(0,0,0,0.25)",
              }}
            />
          </button>
        </div>

        <label
          style={{
            display: "flex",
            alignItems: "center",
            gap: 7,
            fontSize: 13,
            fontWeight: 600,
            color: "#334155",
            cursor: "pointer",
            paddingBottom: 4,
          }}
        >
          <input
            type="checkbox"
            checked={hasPhoto}
            onChange={(e) => setHasPhoto(e.target.checked)}
            style={{ width: 15, height: 15 }}
          />
          Employee have photo
        </label>

        <Button
          variant="outline"
          onClick={handleReset}
          style={{ marginLeft: "auto", minWidth: 90 }}
        >
          Reset
        </Button>

        <Button
          variant="primary"
          icon={IdCard}
          disabled={generating}
          onClick={handleGenerate}
          style={{
            minWidth: 150,
          }}
        >
          {generating ? "Generating..." : "Generate ID Card"}
        </Button>
      </div>

      {/* ── PDF PREVIEW ─────────────────────────────────────────────────── */}
      {showPreview && pdfUrl && (
        <div
          style={{
            border: "1px solid #e2e8f0",
            borderRadius: 8,
            marginTop: 22,
            overflow: "hidden",
            boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
          }}
        >
          <div
            style={{
              background: "#0f172a",
              color: "#fff",
              padding: "10px 16px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div
                onClick={closePdf}
                style={{
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: 28,
                  height: 28,
                  borderRadius: "50%",
                  background: "rgba(255,255,255,0.1)",
                }}
              >
                <X size={16} />
              </div>
              <span style={{ fontWeight: 700, fontSize: 13 }}>
                ID Card Preview — {employeesInDept.length} employee
                {employeesInDept.length !== 1 ? "s" : ""} ({deptLabel})
              </span>
            </div>
            <div style={{ display: "flex", gap: 10 }}>
              <button
                onClick={() => {
                  const a = document.createElement("a");
                  a.href = pdfUrl;
                  a.download = `Employee_ID_Card_${deptLabel.replace(/\s/g, "_") || "employees"}.pdf`;
                  a.click();
                }}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "6px 14px",
                  borderRadius: 4,
                  border: "1px solid rgba(255,255,255,0.2)",
                  color: "#fff",
                  fontSize: 12.5,
                  fontWeight: 600,
                  cursor: "pointer",
                  background: "rgba(255,255,255,0.1)",
                }}
              >
                <Download size={14} /> Download PDF
              </button>
              <button
                onClick={() => window.open(pdfUrl, "_blank")}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "6px 14px",
                  borderRadius: 4,
                  border: "none",
                  color: "#fff",
                  fontSize: 12.5,
                  fontWeight: 600,
                  cursor: "pointer",
                  background: "#0ea5e9",
                }}
              >
                <Printer size={14} /> Print Now
              </button>
            </div>
          </div>
          <div style={{ height: 700, background: "#334155" }}>
            <iframe
              src={pdfUrl}
              style={{ width: "100%", height: "100%", border: "none" }}
              title="Employee ID Card PDF View"
            />
          </div>
        </div>
      )}

      <AlertModal {...alert} onClose={() => setAlert({ show: false })} />
    </div>
  );
};

export default EmployeeId;
