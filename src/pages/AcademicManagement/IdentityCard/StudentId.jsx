import React, { useState, useMemo, useEffect, useRef } from "react";
import { IdCard, Printer, Download, X } from "lucide-react";
import html2pdf from "html2pdf.js";
import { useSchedule } from "../../../context/ScheduleContext";
import API_URL, { resolveAssetUrl } from "../../../config/api";
import SearchableSelect from "../../../components/SearchableSelect";
import NepaliDatePicker from "../../../components/NepaliDatePicker";
import AlertModal from "../../../components/AlertModal";

// ── Template Registry ────────────────────────────────────────────────────────
// All available ID card templates are imported from this single registry.
// To add a new template, just add a file in src/Templates/IDCard/ and
// register it in the index.js — it will auto-appear in the dropdown below.
import { idCardTemplates } from "../../../Templates/IDCard";
import Button from "../../../components/ui/Button";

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

const resolvePhoto = (photo) => {
  if (!photo) return null;
  if (
    photo.startsWith("http://") ||
    photo.startsWith("https://") ||
    photo.startsWith("data:")
  ) {
    return photo;
  }
  return resolveAssetUrl(
    photo.startsWith("/") ? photo : `/uploads/students/${photo}`,
  );
};

const StudentId = () => {
  const { classes, sections, assignedSections, students, schoolInfo } =
    useSchedule();

  const [selCs, setSelCs] = useState("");
  const [startDate, setStartDate] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [selTemplateId, setSelTemplateId] = useState("");
  const [selStudentId, setSelStudentId] = useState("");
  const [qrEnabled, setQrEnabled] = useState(false);
  const [hasPhoto, setHasPhoto] = useState(true);

  const [generating, setGenerating] = useState(false);
  const [pdfUrl, setPdfUrl] = useState(null);
  const [showPreview, setShowPreview] = useState(false);
  const [alert, setAlert] = useState({ show: false });

  // ── Build dropdown options from the template registry ──
  const templateOptions = idCardTemplates.map((t) => ({
    value: t.templateMeta.id,
    label: t.templateMeta.label,
  }));
  const selectedTemplate =
    idCardTemplates.find((t) => t.templateMeta.id === selTemplateId) || null;

  // ── Live card preview (must come AFTER selectedTemplate is declared) ──
  const previewRef = useRef(null);

  useEffect(() => {
    if (!selectedTemplate || !previewRef.current) return;
    const demoSchoolName = schoolInfo?.name?.trim().split(/\s+/)[0] || "School";
    const demoSchoolFull =
      schoolInfo?.name?.trim().split(/\s+/).slice(1).join(" ") ||
      "of Excellence";
    const demoHtml = selectedTemplate.buildHTML({
      cards: [
        {
          name: "STUDENT NAME",
          className: "10",
          sectionName: "A",
          studentId: "2024-001",
          fatherName: "Father Name",
          contactNo: "98XXXXXXXX",
          photo: null,
          expiryDate: expiryDate || "2025-12-31",
        },
      ],
      schoolName: demoSchoolName,
      schoolFull: demoSchoolFull,
      schoolAddr: schoolInfo?.address || "School Address",
      schoolContact: schoolInfo?.phone || "01-XXXXXXX",
      schoolEmail: schoolInfo?.email || "",
      logoSrc:
        schoolInfo?.document_logo || schoolInfo?.logo
          ? resolveAssetUrl(schoolInfo.document_logo || schoolInfo.logo)
          : "",
      regNo: schoolInfo?.registration_no || "",
      estdDate: schoolInfo?.established_date || "",
      slogan: schoolInfo?.slogan || "Learn. Achieve. Inspire.",
      principalSignature: null,
      qrEnabled: false,
    });
    const doc = previewRef.current.contentDocument;
    if (doc) {
      doc.open();
      doc.write(
        `<!DOCTYPE html><html><head><meta charset="UTF-8"><style>body{margin:0;padding:8px;background:#f1f5f9;display:flex;justify-content:center;align-items:flex-start;}</style></head><body>${demoHtml}</body></html>`,
      );
      doc.close();
    }
  }, [selectedTemplate, schoolInfo, expiryDate]);

  // Build dropdown from ALL classes and assigned section pairs, including
  // classes that do NOT have any sections assigned, sorted in ascending academic order:
  // Play Group → Nursery → LKG → UKG → 1 / I → 2 / II → ... → 12 / XII
  const classSectionOptions = useMemo(() => {
    const ROMAN_MAP = {
      I: 1,
      II: 2,
      III: 3,
      IV: 4,
      V: 5,
      VI: 6,
      VII: 7,
      VIII: 8,
      IX: 9,
      X: 10,
      XI: 11,
      XII: 12,
    };

    const CLASS_ORDER = [
      "Play Group",
      "PlayGroup",
      "PG",
      "Pre Nursery",
      "Pre-Nursery",
      "Nursery",
      "N.K.G",
      "NKG",
      "L.K.G",
      "LKG",
      "Lower KG",
      "Lower K.G.",
      "U.K.G",
      "UKG",
      "Upper KG",
      "Upper K.G.",
      "1",
      "2",
      "3",
      "4",
      "5",
      "6",
      "7",
      "8",
      "9",
      "10",
      "11",
      "12",
      "Class 1",
      "Class 2",
      "Class 3",
      "Class 4",
      "Class 5",
      "Class 6",
      "Class 7",
      "Class 8",
      "Class 9",
      "Class 10",
      "Class 11",
      "Class 12",
      "Class I",
      "Class II",
      "Class III",
      "Class IV",
      "Class V",
      "Class VI",
      "Class VII",
      "Class VIII",
      "Class IX",
      "Class X",
      "Class XI",
      "Class XII",
      "Grade 1",
      "Grade 2",
      "Grade 3",
      "Grade 4",
      "Grade 5",
      "Grade 6",
      "Grade 7",
      "Grade 8",
      "Grade 9",
      "Grade 10",
      "Grade 11",
      "Grade 12",
      "Grade I",
      "Grade II",
      "Grade III",
      "Grade IV",
      "Grade V",
      "Grade VI",
      "Grade VII",
      "Grade VIII",
      "Grade IX",
      "Grade X",
      "Grade XI",
      "Grade XII",
      "I",
      "II",
      "III",
      "IV",
      "V",
      "VI",
      "VII",
      "VIII",
      "IX",
      "X",
      "XI",
      "XII",
    ];

    const getClassRank = (name) => {
      if (!name) return 999;
      const clean = String(name).trim();
      const lower = clean.toLowerCase();

      // 1. Direct match in CLASS_ORDER list
      const idx = CLASS_ORDER.findIndex((o) => o.toLowerCase() === lower);
      if (idx !== -1) return idx;

      // 2. Check Roman numerals
      const stripped = clean.replace(/^(class|grade)\s+/i, "").trim();
      const upperStripped = stripped.toUpperCase();
      if (ROMAN_MAP[upperStripped]) {
        return 100 + ROMAN_MAP[upperStripped];
      }

      // 3. Extract numeric digits
      const num = parseInt(clean.replace(/\D/g, ""), 10);
      if (!isNaN(num)) {
        return 100 + num;
      }

      return 999;
    };

    const combined = [];

    (classes || []).forEach((c) => {
      const clsName = c.class_name || c.name || "";
      const secs = (assignedSections || []).filter(
        (sa) => String(sa.class_id) === String(c.id) && sa.section_id,
      );

      if (secs.length > 0) {
        secs.forEach((sa) => {
          const secName = sa.sectionName || sa.section_name || "";
          combined.push({
            value: `${c.id}|${sa.section_id}`,
            label: secName ? `${clsName}-${secName}` : clsName,
            _clsName: clsName,
            _secName: secName,
          });
        });
      } else {
        // Class has NO sections — include class-only option
        combined.push({
          value: `${c.id}|`,
          label: clsName,
          _clsName: clsName,
          _secName: "",
        });
      }
    });

    return combined
      .sort((a, b) => {
        const rankDiff = getClassRank(a._clsName) - getClassRank(b._clsName);
        if (rankDiff !== 0) return rankDiff;
        return (a._secName || "").localeCompare(b._secName || "");
      })
      .map(({ value, label }) => ({ value, label }));
  }, [classes, assignedSections]);

  // Students that belong to the selected class-section — feeds the optional
  // "Student Name" narrow-down field.
  const studentsInClassSection = useMemo(() => {
    if (!selCs) return [];
    const [cId, sId] = selCs.split("|");
    return (students || []).filter((s) => {
      if (String(s.class_id) !== String(cId)) return false;
      if (sId && sId !== "null" && sId !== "undefined") {
        return String(s.section_id || "") === String(sId);
      }
      return true;
    });
  }, [students, selCs]);

  const studentNameOptions = useMemo(
    () =>
      studentsInClassSection.map((s) => ({
        value: String(s.id),
        label:
          `${s.first_name || ""} ${s.last_name || ""}`.trim() +
          (s.registration_no ? ` - ${s.registration_no}` : ""),
      })),
    [studentsInClassSection],
  );

  const csLabel =
    classSectionOptions.find((o) => o.value === selCs)?.label || "";

  // Reset the narrowed-down student whenever the class-section changes,
  // since a previously picked student may no longer be in the new list.
  const handleClassSectionChange = (val) => {
    setSelCs(val);
    setSelStudentId("");
  };

  // ── Prepare school + card data for the selected template ──
  const buildCardsHTML = (targetStudents) => {
    const cls = classes?.find((c) => String(c.id) === selCs?.split("|")[0]);

    const rawName = schoolInfo?.name || "";
    const nameParts = rawName.trim().split(/\s+/);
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

    const cards = targetStudents.map((s) => {
      const secObj = sections?.find(
        (sec) => String(sec.id) === String(s.section_id),
      );
      const clsObj = classes?.find((c) => String(c.id) === String(s.class_id));
      const fallbackPhoto =
        (s.gender || "").toLowerCase() === "female"
          ? "/assets/Student-Girl-Icon.png"
          : "/assets/Student-Boy-Icon.png";

      const resolvedPhoto = resolvePhoto(s.photo);

      return {
        name: [s.first_name, s.middle_name, s.last_name]
          .filter(Boolean)
          .join(" "),
        className: clsObj?.class_name || clsObj?.name || s.class_name || "",
        sectionName:
          secObj?.section_name || secObj?.name || s.section_name || "",
        studentId: s.registration_no || s.id,
        fatherName: s.father_name || "",
        contactNo: s.father_contact || s.contact_no || "",
        photo: hasPhoto ? resolvedPhoto || fallbackPhoto : null,
        expiryDate: expiryDate || "",
      };
    });

    return selectedTemplate.buildHTML({
      cards,
      schoolName,
      schoolFull,
      schoolAddr: schoolInfo?.address || "",
      schoolContact: schoolInfo?.phone || "",
      schoolEmail: schoolInfo?.email || "",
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
              : `/uploads/${schoolInfo.principal_signature}`,
          )
        : null,
      qrEnabled,
    });
  };

  const handleGenerate = async () => {
    if (!selCs) {
      setAlert({
        show: true,
        type: "danger",
        title: "Class-Section Required",
        message: "Please select a Class-Section before generating ID cards.",
      });
      return;
    }
    if (!startDate || !expiryDate) {
      setAlert({
        show: true,
        type: "danger",
        title: "Dates Required",
        message: "Please select both a Start Date and an Expiry Date.",
      });
      return;
    }
    if (!selectedTemplate) {
      setAlert({
        show: true,
        type: "danger",
        title: "Template Required",
        message: "Please select a Template before generating ID cards.",
      });
      return;
    }

    const targetStudents = selStudentId
      ? studentsInClassSection.filter((s) => String(s.id) === selStudentId)
      : studentsInClassSection;

    if (targetStudents.length === 0) {
      setAlert({
        show: true,
        type: "danger",
        title: "No Students Found",
        message:
          "There are no students in this Class-Section to generate ID cards for.",
      });
      return;
    }

    setGenerating(true);
    try {
      const htmlContent = buildCardsHTML(targetStudents);

      // Use a hidden off-screen wrapper so html2canvas can render the full page
      // without affecting the visible app layout.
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
          filename: `id_card_${csLabel.replace(/\s/g, "_") || "students"}.pdf`,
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

      const url = URL.createObjectURL(blob);
      setPdfUrl(url);
      setShowPreview(true);
    } catch (err) {
      console.error("ID Card PDF generation error:", err);
      setAlert({
        show: true,
        type: "danger",
        title: "Generation Error",
        message:
          "Failed to generate the ID card PDF. Check console for details.",
      });
    }
    setGenerating(false);
  };

  const waitForImages = async (container) => {
    const images = Array.from(container.querySelectorAll("img"));
    await Promise.all(
      images.map((img) => {
        if (img.complete) return Promise.resolve();
        return new Promise((resolve) => {
          img.onload = img.onerror = () => resolve();
        });
      }),
    );
  };

  const closePdf = () => {
    setShowPreview(false);
    if (pdfUrl && pdfUrl.startsWith("blob:")) URL.revokeObjectURL(pdfUrl);
    setPdfUrl(null);
  };

  const handleReset = () => {
    setSelCs("");
    setStartDate("");
    setExpiryDate("");
    setSelTemplateId("");
    setSelStudentId("");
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
          <label style={labelStyle}>Select Class-Section{requiredMark}</label>
          <SearchableSelect
            value={selCs}
            options={classSectionOptions}
            placeholder="Select Class-Section"
            onChange={handleClassSectionChange}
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
          <label style={labelStyle}>Student Name</label>
          <SearchableSelect
            value={selStudentId}
            options={studentNameOptions}
            placeholder={
              selCs
                ? "Student Name (leave blank for all)"
                : "Select a Class-Section first"
            }
            onChange={setSelStudentId}
            disabled={!selCs}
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
              background: qrEnabled ? "var(--primary)" : "#cbd5e1",
              position: "relative",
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
          Student have photo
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

      {/* ── LIVE TEMPLATE PREVIEW ───────────────────────────────────────── */}
      {selectedTemplate && !showPreview && (
        <div
          style={{
            marginTop: 20,
            borderRadius: 10,
            overflow: "hidden",
            border: "1.5px solid #e2e8f0",
            boxShadow: "0 4px 16px rgba(0,0,0,0.07)",
          }}
        >
          <div
            style={{
              background: "linear-gradient(90deg,#1e293b,#334155)",
              color: "#fff",
              padding: "10px 16px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <span style={{ fontWeight: 700, fontSize: 13 }}>
              🪪 Template Preview — {selectedTemplate.templateMeta.label}
            </span>
            <span style={{ fontSize: 11, color: "#94a3b8" }}>
              Sample card with dummy data
            </span>
          </div>
          <div style={{ background: "#f1f5f9", padding: 16 }}>
            <iframe
              ref={previewRef}
              title="Template Preview"
              style={{
                width: "100%",
                height: 320,
                border: "none",
                borderRadius: 6,
                background: "transparent",
              }}
            />
          </div>
        </div>
      )}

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
                ID Card Preview — {studentsInClassSection.length} student
                {studentsInClassSection.length !== 1 ? "s" : ""} ({csLabel})
              </span>
            </div>
            <div style={{ display: "flex", gap: 10 }}>
              <button
                onClick={() => {
                  const a = document.createElement("a");
                  a.href = pdfUrl;
                  a.download = `ID_Card_${csLabel.replace(/\s/g, "_") || "students"}.pdf`;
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
              title="ID Card PDF View"
            />
          </div>
        </div>
      )}

      <AlertModal {...alert} onClose={() => setAlert({ show: false })} />
    </div>
  );
};

export default StudentId;
