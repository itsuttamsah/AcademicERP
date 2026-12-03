import React, {
  useState,
  useEffect,
  useMemo,
  useRef,
  useCallback,
} from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  Inbox,
  Download,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import NepaliDate from "nepali-date-converter";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";
import API_URL from "../../../../config/api";
import { marksheetTemplates } from "../../../../Templates/Marksheet";
import { useTeacher } from "../../../../teacher/context/TeacherContext";
import { useSchedule } from "../../../../context/ScheduleContext";
import {
  MobilePageHeader,
  MobileSearchInput,
  MobileSelect,
} from "../../../components";
import type { MobileSelectOption } from "../../../components";
import { Spinner } from "../../../../components/ui/Spinner";

const A4_WIDTH_PX = 794;
const DEFAULT_CONTENT_HEIGHT = 1180;

const Marksheet: React.FC = () => {
  const navigate = useNavigate();
  const { token } = useTeacher();
  const { schoolInfo = {}, activeYear } = useSchedule();

  const [assignedClasses, setAssignedClasses] = useState<any[]>([]);
  const [selectedClassIndex, setSelectedClassIndex] = useState(0);
  const [loadingClass, setLoadingClass] = useState(true);

  const [examTypes, setExamTypes] = useState<any[]>([]);
  const [selectedExam, setSelectedExam] = useState("");
  const [loadingMarks, setLoadingMarks] = useState(false);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [search, setSearch] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Marksheet data
  const [studentsList, setStudentsList] = useState<any[]>([]);
  const [selectedStudentIndex, setSelectedStudentIndex] = useState<number>(0);
  const [activeTemplate, setActiveTemplate] = useState<any>(
    marksheetTemplates[0],
  );
  const [currentGenConfig, setCurrentGenConfig] = useState<any>({});
  const [resolvedSchoolInfo, setResolvedSchoolInfo] = useState<any>({});

  // Dynamic responsive scaling based on container width
  const containerRef = useRef<HTMLDivElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [scale, setScale] = useState(0.48);
  const [contentHeight, setContentHeight] = useState(DEFAULT_CONTENT_HEIGHT);

  // Compute exact scale using container's actual visible client width
  const updateScaleFromContainer = useCallback(() => {
    if (!containerRef.current) return;
    const containerWidth = containerRef.current.clientWidth;
    if (!containerWidth) return;

    // 16px horizontal spacing (8px each side)
    const availableWidth = Math.max(260, containerWidth - 16);
    const computed = Math.min(1.0, availableWidth / A4_WIDTH_PX);
    setScale(Number(computed.toFixed(4)));
  }, []);

  useEffect(() => {
    updateScaleFromContainer();

    if (!containerRef.current) return;
    const observer = new ResizeObserver(() => {
      updateScaleFromContainer();
    });
    observer.observe(containerRef.current);

    window.addEventListener("resize", updateScaleFromContainer);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", updateScaleFromContainer);
    };
  }, [updateScaleFromContainer]);

  const assignedClass = assignedClasses[selectedClassIndex] || null;

  // 1. Fetch assigned classes (class teacher only)
  useEffect(() => {
    const fetchClass = async () => {
      setLoadingClass(true);
      try {
        const res = await fetch(
          `${API_URL}/api/teacher-portal/my-classes?class_teacher_only=true`,
          {
            headers: { Authorization: `Bearer ${token}` },
          },
        );
        if (res.ok) {
          const classes = await res.json();
          if (Array.isArray(classes) && classes.length > 0) {
            setAssignedClasses(classes);
            setSelectedClassIndex(0);
          } else {
            setAssignedClasses([]);
          }
        }
      } catch (err) {
        console.error("Failed to load assigned class", err);
      } finally {
        setLoadingClass(false);
      }
    };

    if (token) fetchClass();
  }, [token]);

  // 2. Fetch exam types
  useEffect(() => {
    const fetchExamTypes = async () => {
      try {
        const res = await fetch(
          `${API_URL}/api/exam-types?academic_year=${activeYear || ""}`,
          {
            headers: { Authorization: `Bearer ${token}` },
          },
        );
        if (res.ok) {
          const examsData = await res.json();
          const list = Array.isArray(examsData) ? examsData : [];
          setExamTypes(list);
          if (list.length > 0) {
            // Prefer the first published exam by default, or fallback to first
            const firstPublished = list.find(
              (e) =>
                e.is_marks_published === 1 ||
                e.is_marks_published === true ||
                e.is_marks_published === "1",
            );
            setSelectedExam(String((firstPublished || list[0]).id));
          }
        }
      } catch (err) {
        console.error("Failed to load exam types", err);
      }
    };

    if (token) fetchExamTypes();
  }, [token, activeYear]);

  const formatLogoUrl = (url?: string) => {
    if (!url) return "";
    if (
      url.startsWith("http://") ||
      url.startsWith("https://") ||
      url.startsWith("data:")
    )
      return url;
    return `${API_URL}${url.startsWith("/") ? "" : "/"}${url}`;
  };

  // 3. Fetch marks and build template data
  useEffect(() => {
    const fetchMarksheet = async () => {
      if (!assignedClass || !selectedExam || !token) {
        setStudentsList([]);
        return;
      }

      setLoadingMarks(true);
      setErrorMessage(null);
      setStudentsList([]);
      setSelectedStudentIndex(0);

      // Enforce published marks condition: marksheet will be generated ONLY after publish marks clicked in Exam Type
      const currentExamObj = examTypes.find(
        (e) => String(e.id) === String(selectedExam),
      );
      const isPublished = Boolean(
        currentExamObj &&
          (currentExamObj.is_marks_published === 1 ||
            currentExamObj.is_marks_published === true ||
            currentExamObj.is_marks_published === "1"),
      );

      if (!isPublished) {
        const examName =
          currentExamObj?.display_name ||
          currentExamObj?.name ||
          "this exam";
        setErrorMessage(
          `Marks for "${examName}" have not been published yet. Marksheet will be generated only after "Publish Marks" is clicked at Exam Type.`,
        );
        setLoadingMarks(false);
        return;
      }

      const classId = assignedClass.class_id;
      const sectionId = assignedClass.section_id || "";
      const headers = { Authorization: `Bearer ${token}` };

      try {
        // Access gate check (enforcing platform=mobile)
        const accessRes = await fetch(
          `${API_URL}/api/teacher-portal/tabulation-access?exam_type_id=${selectedExam}&class_id=${classId}&section_id=${sectionId}&platform=mobile`,
          { headers },
        );
        const access = accessRes.ok
          ? await accessRes.json()
          : { allowed: false, reason: "error" };

        if (!access.allowed) {
          setErrorMessage(
            access.reason === "not_published"
              ? "Marks for this exam have not been published yet. Marksheet will be generated only after 'Publish Marks' is clicked at Exam Type."
              : "Marksheet is only accessible to the assigned class teacher.",
          );
          setLoadingMarks(false);
          return;
        }

        const examRemarksUrl = `${API_URL}/api/teacher-portal/exam-remarks?class_id=${classId}&exam_id=${selectedExam}&section_id=${sectionId || ""}&academic_year=${activeYear || ""}`;

        const [markSetupRes, tabulationRes, templateRes, configRes, remarksRes] =
          await Promise.all([
            fetch(
              `${API_URL}/api/mark-setups?class_id=${classId}&exam_type_id=${selectedExam}&section_id=${sectionId || ""}`,
              { headers },
            ),
            fetch(
              `${API_URL}/api/tabulation?class_id=${classId}&exam_id=${selectedExam}&section_id=${sectionId || ""}`,
              { headers },
            ),
            fetch(
              `${API_URL}/api/exam-setup/template-mappings?exam_id=${selectedExam}`,
              { headers },
            ),
            fetch(`${API_URL}/api/exam-setup/general-config`, { headers }),
            fetch(examRemarksUrl, { headers }).catch(() => null),
          ]);

        const marksSetupData = markSetupRes.ok
          ? await markSetupRes.json()
          : null;
        const tabulationData = tabulationRes.ok
          ? await tabulationRes.json()
          : null;
        const genConfig = configRes.ok ? await configRes.json() : {};
        const remarksData = remarksRes && remarksRes.ok ? await remarksRes.json() : {};
        setCurrentGenConfig(genConfig);

        if (!marksSetupData) {
          setErrorMessage(
            "Mark setup has not been configured for this class and exam.",
          );
          setLoadingMarks(false);
          return;
        }

        if (!tabulationData?.students?.length) {
          setErrorMessage("No marksheet data is available for this exam yet.");
          setLoadingMarks(false);
          return;
        }

        // Full school info resolution: Context schoolInfo takes priority, then tabulationData.school_info
        const mergedSchoolInfo = {
          name:
            schoolInfo?.name ||
            tabulationData?.school_info?.name ||
            "School Name",
          displayName:
            schoolInfo?.displayName ||
            tabulationData?.school_info?.displayName ||
            "",
          address:
            schoolInfo?.address || tabulationData?.school_info?.address || "",
          phone: schoolInfo?.phone || tabulationData?.school_info?.phone || "",
          email: schoolInfo?.email || tabulationData?.school_info?.email || "",
          website:
            schoolInfo?.website || tabulationData?.school_info?.website || "",
          logo: formatLogoUrl(
            schoolInfo?.logo || tabulationData?.school_info?.logo,
          ),
          document_logo: formatLogoUrl(
            schoolInfo?.document_logo ||
              tabulationData?.school_info?.document_logo,
          ),
          slogan:
            schoolInfo?.slogan || tabulationData?.school_info?.slogan || "",
          affiliatedTo:
            schoolInfo?.affiliatedTo ||
            tabulationData?.school_info?.affiliatedTo ||
            "",
        };
        setResolvedSchoolInfo(mergedSchoolInfo);

        // Template lookup
        const mappings = templateRes.ok ? await templateRes.json() : {};
        const assignedTemplateId = mappings?.[classId]?.marksheet;
        const template =
          marksheetTemplates.find(
            (t) =>
              t.templateMeta.id === assignedTemplateId ||
              (assignedTemplateId === "standard" &&
                t.templateMeta.id === "marksheet_normal"),
          ) || marksheetTemplates[0];
        setActiveTemplate(template);

        const className =
          assignedClass.class_name || assignedClass.name || "Class";
        const sectionName = assignedClass.section_name || "";

        // Sort students by roll number (roll-wise order, identical to admin MarksheetPage)
        const sortedStudents = [...tabulationData.students].sort(
          (a: any, b: any) => {
            const rollA = parseInt(a.roll_no, 10);
            const rollB = parseInt(b.roll_no, 10);
            if (!isNaN(rollA) && !isNaN(rollB)) return rollA - rollB;
            return String(a.roll_no || "").localeCompare(
              String(b.roll_no || ""),
            );
          },
        );

        // Map student data with full fields exactly as expected by NormalMarksheet.js
        const studentData = sortedStudents.map((st: any) => {
          const dobVal = st.dob_bs
            ? (st.dob_bs instanceof Date
                ? st.dob_bs.toISOString()
                : String(st.dob_bs)
              )
                .split(/[ T]/)[0]
                .replace(/\//g, "-")
            : "";

          return {
            id: st.id,
            dbId: st.id,
            studentId: String(
              st.id || st.registration_no || st.student_id || "",
            ).trim(),
            registrationNo: st.registration_no || "",
            name: `${st.first_name || ""} ${st.last_name || ""}`.trim(),
            classId,
            className,
            sectionName: st.section_name || sectionName,
            rollNo: st.roll_no || "",
            fathersName: st.father_name || "",
            dob: dobVal,
            subjects: (st.subjects || []).map((sub: any) => ({
              subject_name: sub.subject_name,
              full_th: sub.full_th,
              full_pr: sub.full_pr,
              pass_th: sub.pass_th,
              pass_pr: sub.pass_pr,
              obtain_th: sub.obtain_th,
              obtain_pr: sub.obtain_pr,
              obtained: sub.obtained,
              highest_in_class: sub.highest_in_class ?? null,
              result: sub.result,
              grade: sub.grade,
              grade_point: sub.grade_point,
            })),
            totalFull: st.total_full,
            totalPass: st.total_pass ?? null,
            totalObtained: st.total_obtained,
            percentage: st.percentage,
            overallResult: st.result,
            division: st.division ?? null,
            gpa: st.gpa ?? null,
            rankInSection: st.rank_in_section ?? null,
            outOfSection: st.total_in_section ?? null,
            rankInClass: st.rank_in_class ?? null,
            outOfClass: st.total_in_class ?? null,
            highestInClass: st.highest_in_class ?? null,
            highestInSection: st.highest_in_section ?? null,
            highestGpaInClass: st.highest_gpa_in_class ?? null,
            highestGpaInSection: st.highest_gpa_in_section ?? null,
            schoolDays: st.working_days ?? null,
            presentDays: st.present_days ?? null,
            absentDays: st.absent_days ?? null,
            remarks: remarksData[st.id] || remarksData[st.student_id] || st.remarks || st.comment || "",
            comment: remarksData[st.id] || remarksData[st.student_id] || st.comment || st.remarks || "",
          };
        });

        setStudentsList(studentData);
      } catch (err) {
        console.error("Marksheet generation failed", err);
        setErrorMessage("Failed to load marksheet data.");
      } finally {
        setLoadingMarks(false);
      }
    };

    fetchMarksheet();
  }, [assignedClass, selectedExam, token, activeYear, schoolInfo]);

  // Filter students based on search query
  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return studentsList;
    return studentsList.filter((s) => {
      const name = (s.name || "").toLowerCase();
      const roll = String(s.rollNo || "").toLowerCase();
      const reg = String(s.registrationNo || s.studentId || "").toLowerCase();
      return name.includes(q) || roll.includes(q) || reg.includes(q);
    });
  }, [studentsList, search]);

  useEffect(() => {
    if (
      selectedStudentIndex >= filteredStudents.length &&
      filteredStudents.length > 0
    ) {
      setSelectedStudentIndex(0);
    }
  }, [filteredStudents, selectedStudentIndex]);

  const examOptions: MobileSelectOption[] = useMemo(
    () =>
      examTypes.map((exam) => {
        const isPub =
          exam.is_marks_published === 1 ||
          exam.is_marks_published === true ||
          exam.is_marks_published === "1";
        const baseName =
          exam.display_name || exam.name || exam.exam_name || `Exam ${exam.id}`;
        return {
          value: String(exam.id),
          label: `${baseName} ${isPub ? "✓ Published" : "(Not Published)"}`,
        };
      }),
    [examTypes],
  );

  const classOptions: MobileSelectOption[] = useMemo(
    () =>
      assignedClasses.map((c, idx) => ({
        value: String(idx),
        label: `${c.class_name || c.name || "Class"}${c.section_name ? ` - ${c.section_name}` : ""}`,
      })),
    [assignedClasses],
  );

  const selectedExamName =
    examTypes.find((e) => String(e.id) === String(selectedExam))
      ?.display_name ||
    examTypes.find((e) => String(e.id) === String(selectedExam))?.name ||
    "Examination";

  const classLabel = assignedClass
    ? `${assignedClass.class_name || assignedClass.name}${
        assignedClass.section_name ? ` - ${assignedClass.section_name}` : ""
      }`
    : "No Class";

  const displayedStudents = useMemo(() => {
    if (filteredStudents.length === 0) return [];
    if (selectedStudentIndex === -1) {
      return filteredStudents;
    }
    const target =
      filteredStudents[selectedStudentIndex] || filteredStudents[0];
    return target ? [target] : [];
  }, [filteredStudents, selectedStudentIndex]);

  // Generate HTML using NormalMarksheet.js authentic template, with small CSS overrides to ensure full height visibility
  const renderedHtml = useMemo(() => {
    if (displayedStudents.length === 0 || !activeTemplate?.buildHTML) return "";

    const raw = activeTemplate.buildHTML({
      students: displayedStudents,
      schoolInfo: resolvedSchoolInfo,
      examName: selectedExamName,
      issueDate: new NepaliDate(new Date()).format("YYYY-MM-DD"),
      genConfig: currentGenConfig,
      examId: selectedExam,
    });

    // Keep 100% of NormalMarksheet.js original CSS and design, only ensure complete height & signatures visibility
    return raw.replace(
      "</style>",
      `
        html, body {
          margin: 0 !important;
          padding: 0 !important;
          background: #ffffff !important;
          width: ${A4_WIDTH_PX}px !important;
          overflow-x: hidden !important;
        }
        .a4-page {
          box-shadow: none !important;
          margin: 0 auto !important;
          width: ${A4_WIDTH_PX}px !important;
          height: auto !important;
          min-height: 1123px !important;
        }
        .marksheet {
          height: auto !important;
          min-height: 1080px !important;
        }
        .signature-section {
          margin: 88px 20px 10px !important;
        }
      </style>`,
    );
  }, [
    displayedStudents,
    activeTemplate,
    resolvedSchoolInfo,
    selectedExamName,
    currentGenConfig,
    selectedExam,
  ]);

  // Update content height when iframe loads so the complete marksheet (including signatures) is never cut off
  const handleIframeLoad = () => {
    try {
      const doc = iframeRef.current?.contentDocument;
      if (doc) {
        const pageEl = doc.querySelector(".a4-page") as HTMLElement;
        const unscaledHeight = pageEl
          ? pageEl.offsetHeight || pageEl.scrollHeight
          : DEFAULT_CONTENT_HEIGHT;
        if (unscaledHeight > 300) {
          setContentHeight(unscaledHeight + 16);
        }
      }
    } catch (e) {
      console.warn("Could not read iframe height", e);
    }
  };

  // Student Navigation handlers
  const handlePrevStudent = () => {
    if (filteredStudents.length <= 1) return;
    if (selectedStudentIndex === -1) {
      setSelectedStudentIndex(0);
    } else {
      setSelectedStudentIndex((prev) =>
        prev > 0 ? prev - 1 : filteredStudents.length - 1,
      );
    }
  };

  const handleNextStudent = () => {
    if (filteredStudents.length <= 1) return;
    if (selectedStudentIndex === -1) {
      setSelectedStudentIndex(0);
    } else {
      setSelectedStudentIndex((prev) =>
        prev < filteredStudents.length - 1 ? prev + 1 : 0,
      );
    }
  };

  // PDF Download (matching Admin panel)
  const handleDownloadPDF = async () => {
    if (displayedStudents.length === 0 || !activeTemplate?.buildHTML) return;

    setIsGeneratingPdf(true);
    const wrapper = document.createElement("div");
    wrapper.style.cssText =
      "position:absolute;left:-9999px;top:-9999px;width:794px;visibility:hidden;overflow:hidden;";
    const container = document.createElement("div");
    container.style.cssText = "visibility:visible;";
    container.innerHTML = renderedHtml;
    wrapper.appendChild(container);
    document.body.appendChild(wrapper);

    try {
      const pageEls = container.querySelectorAll(".a4-page");
      if (!pageEls.length) throw new Error("No pages found");

      const pdf = new jsPDF({
        unit: "mm",
        format: "a4",
        orientation: "portrait",
      });
      const pageWidthMm = pdf.internal.pageSize.getWidth();
      const pageHeightMm = pdf.internal.pageSize.getHeight();

      for (let i = 0; i < pageEls.length; i++) {
        const canvas = await html2canvas(pageEls[i] as HTMLElement, {
          scale: 1.5,
          useCORS: true,
          logging: false,
          scrollX: 0,
          scrollY: 0,
        });
        const imgData = canvas.toDataURL("image/jpeg", 0.95);
        if (i > 0) pdf.addPage();
        pdf.addImage(imgData, "JPEG", 0, 0, pageWidthMm, pageHeightMm);
      }

      const currentStudent =
        selectedStudentIndex >= 0
          ? filteredStudents[selectedStudentIndex]
          : null;
      const fileName = currentStudent
        ? `Marksheet_${currentStudent.name.replace(/\s+/g, "_")}_Roll_${currentStudent.rollNo || "NA"}.pdf`
        : `Marksheet_${classLabel.replace(/\s+/g, "_")}_${selectedExamName.replace(/\s+/g, "_")}.pdf`;

      pdf.save(fileName);
    } catch (err) {
      console.error("PDF download failed", err);
      alert("Failed to generate PDF. Please try again.");
    } finally {
      document.body.removeChild(wrapper);
      setIsGeneratingPdf(false);
    }
  };

  const totalPageCount = displayedStudents.length;
  const currentTotalHeight = Math.max(
    contentHeight,
    totalPageCount * contentHeight,
  );

  // Scaled pixel dimensions
  const scaledWidth = Math.ceil(A4_WIDTH_PX * scale);
  const scaledHeight = Math.ceil(currentTotalHeight * scale);

  return (
    <div className="mob-dash ms-page">
      <style>{`
        .ms-page {
          height: 100vh;
          height: 100dvh;
          display: flex;
          flex-direction: column;
          overflow: hidden;
          background: #f1f5f9;
          flex: none;
        }
        .ms-nav-bar {
          background: #ffffff;
          border-bottom: 1px solid #e2e8f0;
          padding: 8px 12px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          box-shadow: 0 1px 3px rgba(0,0,0,0.03);
        }
        .ms-icon-btn {
          width: 36px;
          height: 36px;
          border-radius: 8px;
          border: 1px solid #cbd5e1;
          background: #ffffff;
          color: #334155;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: all 0.15s ease;
          flex-shrink: 0;
        }
        .ms-icon-btn:hover:not(:disabled) {
          background: #f8fafc;
          border-color: #94a3b8;
        }
        .ms-icon-btn:disabled {
          opacity: 0.35;
          cursor: not-allowed;
        }
        .ms-student-select {
          flex: 1;
          height: 36px;
          padding: 0 10px;
          border-radius: 8px;
          border: 1px solid #cbd5e1;
          background: #f8fafc;
          font-size: 13px;
          font-weight: 700;
          color: #0f172a;
          outline: none;
          text-overflow: ellipsis;
          white-space: nowrap;
          overflow: hidden;
          min-width: 0;
        }
        .ms-primary-btn {
          height: 36px;
          padding: 0 14px;
          border-radius: 8px;
          border: none;
          background: #0284c7;
          color: #ffffff;
          font-size: 12.5px;
          font-weight: 700;
          display: flex;
          align-items: center;
          gap: 6px;
          cursor: pointer;
          box-shadow: 0 2px 6px rgba(2, 132, 199, 0.25);
          flex-shrink: 0;
        }
        .ms-primary-btn:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }
        .marksheet-viewport {
          flex: 1;
          overflow-y: auto;
          overflow-x: hidden;
          -webkit-overflow-scrolling: touch;
          background: #e2e8f0;
          padding: 8px 0 24px;
          display: flex;
          flex-direction: column;
          align-items: center;
          width: 100%;
        }
        .marksheet-card-wrapper {
          box-shadow: 0 4px 20px rgba(15, 23, 42, 0.15);
          border-radius: 4px;
          background: #ffffff;
          overflow: hidden;
          flex-shrink: 0;
          margin: 0 auto;
          position: relative;
        }
      `}</style>

      {/* Header controls Zone */}
      <div style={{ flexShrink: 0, position: "relative", zIndex: 40 }}>
        <MobilePageHeader
          title="Class Marksheet"
          subtitle={`${classLabel} • ${selectedExamName}`}
          onBack={() => navigate("/mobile-app/dashboard")}
          stickyControls={
            <div
              style={{ display: "flex", flexDirection: "column", gap: "10px" }}
            >
              <div style={{ display: "flex", gap: "10px", width: "100%", boxSizing: "border-box" }}>
                {assignedClasses.length > 1 ? (
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <MobileSelect
                      options={classOptions}
                      value={String(selectedClassIndex)}
                      onChange={(val) => setSelectedClassIndex(Number(val))}
                      placeholder="Select Class"
                      label="Class & Section"
                    />
                  </div>
                ) : (
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <label
                      style={{
                        display: "block",
                        fontSize: "12px",
                        fontWeight: 600,
                        color: "#475569",
                        marginBottom: "4px",
                      }}
                    >
                      Class & Section
                    </label>
                    <div
                      style={{
                        height: "42px",
                        padding: "0 12px",
                        background: "#f1f5f9",
                        borderRadius: "10px",
                        border: "1.5px solid #cbd5e1",
                        display: "flex",
                        alignItems: "center",
                        fontSize: "13px",
                        fontWeight: 700,
                        color: "#334155",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {classLabel}
                    </div>
                  </div>
                )}

                <div style={{ flex: 1, minWidth: 0 }}>
                  <MobileSelect
                    options={examOptions}
                    value={selectedExam}
                    onChange={setSelectedExam}
                    placeholder="Select Exam"
                    label="Exam Type"
                  />
                </div>
              </div>

              {studentsList.length > 0 && (
                <MobileSearchInput
                  value={search}
                  onChange={setSearch}
                  placeholder="Search student by name or roll no…"
                />
              )}
            </div>
          }
        />
      </div>

      {/* Main View Area */}
      {loadingClass ? (
        <div
          style={{
            padding: "48px",
            textAlign: "center",
            color: "#64748b",
            fontSize: "14px",
          }}
        >
          Loading assigned classes...
        </div>
      ) : !assignedClass ? (
        <div
          style={{
            padding: "56px 24px",
            textAlign: "center",
            color: "#94a3b8",
          }}
        >
          <Inbox size={56} color="#cbd5e1" style={{ margin: "0 auto 16px" }} />
          <div
            style={{ fontSize: "15px", fontWeight: "700", color: "#64748b" }}
          >
            No Class Teacher Assignment
          </div>
          <div style={{ fontSize: "12.5px", marginTop: "6px" }}>
            Marksheets are only accessible to assigned class teachers.
          </div>
        </div>
      ) : loadingMarks ? (
        <Spinner size="lg" text="Loading marksheet records..." container />
      ) : errorMessage ? (
        <div
          style={{
            padding: "56px 24px",
            textAlign: "center",
            color: "#94a3b8",
          }}
        >
          <AlertCircle
            size={56}
            color="#f59e0b"
            style={{ margin: "0 auto 16px" }}
          />
          <div
            style={{ fontSize: "15px", fontWeight: "700", color: "#0f172a" }}
          >
            Notice
          </div>
          <div
            style={{
              fontSize: "13px",
              marginTop: "6px",
              color: "#64748b",
              lineHeight: "1.5",
            }}
          >
            {errorMessage}
          </div>
        </div>
      ) : filteredStudents.length === 0 ? (
        <div
          style={{
            padding: "56px 24px",
            textAlign: "center",
            color: "#94a3b8",
          }}
        >
          <Inbox size={56} color="#cbd5e1" style={{ margin: "0 auto 16px" }} />
          <div
            style={{ fontSize: "15px", fontWeight: "700", color: "#64748b" }}
          >
            No Students Found
          </div>
          <div style={{ fontSize: "12.5px", marginTop: "6px" }}>
            {search
              ? "No students match your search filter."
              : "No marks recorded for this exam yet."}
          </div>
        </div>
      ) : (
        <>
          {/* Focused Navigation Bar */}
          <div className="ms-nav-bar">
            <button
              type="button"
              className="ms-icon-btn"
              onClick={handlePrevStudent}
              disabled={
                selectedStudentIndex === -1 || filteredStudents.length <= 1
              }
              aria-label="Previous Student"
              title="Previous Student"
            >
              <ChevronLeft size={18} />
            </button>

            <select
              className="ms-student-select"
              value={selectedStudentIndex}
              onChange={(e) => setSelectedStudentIndex(Number(e.target.value))}
            >
              <option value={-1}>
                All Students ({filteredStudents.length})
              </option>
              {filteredStudents.map((st, idx) => (
                <option key={st.id || idx} value={idx}>
                  {idx + 1}. {st.name} {st.rollNo ? `(Roll: ${st.rollNo})` : ""}
                </option>
              ))}
            </select>

            <button
              type="button"
              className="ms-icon-btn"
              onClick={handleNextStudent}
              disabled={
                selectedStudentIndex === -1 || filteredStudents.length <= 1
              }
              aria-label="Next Student"
              title="Next Student"
            >
              <ChevronRight size={18} />
            </button>

            <button
              type="button"
              className="ms-primary-btn"
              onClick={handleDownloadPDF}
              disabled={isGeneratingPdf}
              title="Download PDF"
            >
              {isGeneratingPdf ? (
                <Spinner size="xs" text="PDF..." inline color="currentColor" />
              ) : (
                <>
                  <Download size={14} />
                  <span>PDF</span>
                </>
              )}
            </button>
          </div>

          {/* Full Marksheet Viewport: 100% visible left to right, scrollable up and down */}
          <div className="marksheet-viewport" ref={containerRef}>
            <div
              className="marksheet-card-wrapper"
              style={{
                width: `${scaledWidth}px`,
                height: `${scaledHeight}px`,
              }}
            >
              <iframe
                ref={iframeRef}
                srcDoc={renderedHtml}
                onLoad={handleIframeLoad}
                title="Marksheet Document"
                scrolling="no"
                style={{
                  width: `${A4_WIDTH_PX}px`,
                  height: `${currentTotalHeight}px`,
                  transform: `scale(${scale})`,
                  transformOrigin: "top left",
                  border: "none",
                  display: "block",
                  background: "#ffffff",
                }}
              />
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default Marksheet;
