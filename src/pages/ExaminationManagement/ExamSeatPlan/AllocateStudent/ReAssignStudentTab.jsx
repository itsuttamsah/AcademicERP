import React, { useState, useEffect, useMemo, useRef } from "react";
import html2pdf from "html2pdf.js";
import {
  Building2,
  Users,
  Layout,
  Search,
  CheckCircle,
  X,
  Save,
  ArrowRight,
  RotateCcw,
  AlertTriangle,
  Download,
  FileSpreadsheet,
  Printer,
  Armchair,
  GraduationCap,
  ClipboardCheck,
  Trash2,
  FileText,
  Check,
  Eye,
  FileDown,
} from "lucide-react";
import NepaliDate from "nepali-date-converter";
import SearchableSelect from "@/components/SearchableSelect";
import ExportMenu from "@/components/ExportMenu";
import AlertModal from "@/components/AlertModal";
import ConfirmModal from "@/components/ConfirmModal";
import { useSchedule } from "@/context/ScheduleContext";
import { buildStudentSeatingListHTML } from "@/Templates/ExamSeatPlan/StudentSeatingList";
import apiClient from "@/utils/apiClient";
import { Spinner } from "@/components/ui/Spinner";
// ── Stats Card Sub-component ──────────────────────────────────────────────────
const StatCard = ({ title, value, color, bg, image }) => (
  <div style={{ ...styles.statCard, background: bg }}>
    <div style={styles.statContent}>
      <span style={{ ...styles.statVal, color: color || "#5d6d7e" }}>
        {value || 0}
      </span>
      <span style={{ ...styles.statLbl, color: color || "#5d6d7e" }}>
        {title}
      </span>
    </div>
    {image && (
      <div style={styles.statImgContainer}>
        <img src={image} alt={title} style={styles.statImg} />
      </div>
    )}
  </div>
);

// ── Main ReAssignStudentTab Component ───────────────────────────────────────────
const ReAssignStudentTab = () => {
  const { activeYear } = useSchedule();
  const [examId, setExamId] = useState("");
  const [reExamId, setReExamId] = useState("");
  const [shiftId, setShiftId] = useState("");
  const [roomId, setRoomId] = useState("");

  const [examOptions, setExamOptions] = useState([]);
  const [reExamOptions, setReExamOptions] = useState([]);
  const [shiftOptions, setShiftOptions] = useState([]);
  const [roomOptions, setRoomOptions] = useState([]);
  const [classOptions, setClassOptions] = useState([]);
  const [classList, setClassList] = useState([]); // Real classes list for lookup
  const [allStudents, setAllStudents] = useState([]);
  const [eligibleStudentIds, setEligibleStudentIds] = useState(new Set());
  const [schoolInfo, setSchoolInfo] = useState({
    name: "SCHOOL NAME",
    address: "ADDRESS",
  });
  const [examDates, setExamDates] = useState([]);

  const [allocation, setAllocation] = useState({});
  const [globallyAssignedIds, setGloballyAssignedIds] = useState(new Set());
  const [loadingAllocation, setLoadingAllocation] = useState(false);
  const [alert, setAlert] = useState({
    show: false,
    title: "",
    message: "",
    type: "success",
  });
  const [modal, setModal] = useState({
    show: false,
    title: "",
    message: "",
    action: null,
  });

  const [previewType, setPreviewType] = useState(null); // 'list', 'layout', 'attendance'
  const [pdfUrl, setPdfUrl] = useState(null);
  const [previewSearchTerm, setPreviewSearchTerm] = useState("");
  const [generating, setGenerating] = useState(false);

  // Conversion helper: AD to BS
  const adToBs = (adStr) => {
    if (!adStr) return "";
    try {
      const date = new Date(adStr);
      if (isNaN(date.getTime())) return "";
      const nd = new NepaliDate(date);
      // Use numeric format for clarity in reports (e.g. 2083-01-17)
      return nd.format("YYYY-MM-DD");
    } catch (e) {
      return "";
    }
  };

  // Assets
  const assets = {
    seats: "/assets/illustrations/seats.png",
    students: "/assets/illustrations/students.png",
    allocated: "/assets/illustrations/allocated.png",
    remaining: "/assets/illustrations/remaining.png",
  };

  // Initial Data Load
  useEffect(() => {
    (async () => {
      try {
        const [eRes, reRes, sRes, cRes, stRes, configRes, clRes] =
          await Promise.all([
            apiClient.get(`/api/exam-types?academic_year=${activeYear || ""}`),
            apiClient.get('/api/re-exam-types'),
            apiClient.get('/api/exam-shifts'),
            apiClient.get('/api/students/active-pairings'),
            apiClient.get('/api/students'),
            apiClient.get('/api/config/school_info'),
            apiClient.get('/api/classes'),
          ]);

        const types = eRes.map((e) => ({
          value: e.id.toString(),
          label: e.name,
        }));
        setExamOptions(types);

        const reTypes = reRes.map((e) => ({
          value: e.id.toString(),
          label: e.name,
        }));
        setReExamOptions(reTypes);

        setShiftOptions(
          sRes.map((s) => ({
            value: s.id.toString(),
            label: s.name,
          })),
        );

        setClassOptions(
          cRes.map((c) => ({
            value: `${c.class_id}_${c.section_id || ""}`,
            pairing_id: c.id?.toString(),
            label:
              c.sectionName && c.sectionName !== "No Section"
                ? `${c.className} - ${c.sectionName}`
                : c.className,
            class_id: c.class_id.toString(),
          })),
        );

        setAllStudents(stRes);
        if (configRes) setSchoolInfo(configRes);
        if (clRes) setClassList(clRes);
      } catch (err) {
        console.error("Lookup load failed", err);
      }
    })();
  }, [activeYear]);

  // Load Rooms & Current Status + globally assigned students
  useEffect(() => {
    if (!examId || !shiftId || !reExamId) {
      setRoomOptions([]);
      setRoomId("");
      setGloballyAssignedIds(new Set());
      return;
    }
    (async () => {
      try {
        const [rooms, ids] = await Promise.all([
          apiClient.get(`/api/exam-seat-plan/re-exam-rooms?exam_id=${examId}&re_exam_id=${reExamId}&shift_id=${shiftId}`),
          apiClient.get(`/api/exam-seat-plan/re-exam-allocated-students?re_exam_id=${reExamId}&shift_id=${shiftId}`),
        ]);
        setRoomOptions(
          rooms.filter((r) => {
            const type = r.layout_type?.toLowerCase().trim();
            return type !== "blank" && type !== "blank room";
          }),
        );
        setGloballyAssignedIds(new Set(ids));
      } catch (err) {
        console.error("Rooms load failed", err);
      }
    })();
  }, [examId, shiftId, reExamId]);

  // Load Eligible Students when Re-Exam changes
  useEffect(() => {
    if (reExamId) {
      (async () => {
        try {
          const rows = await apiClient.get(`/api/exam-seat-plan/re-exam-eligible-students?re_exam_id=${reExamId}`);
          window.dispatchEvent(new Event("erp_data_changed"));
          setEligibleStudentIds(
            new Set(
              rows.map((student) => student.id?.toString()).filter(Boolean),
            ),
          );
        } catch (err) {
          setEligibleStudentIds(new Set());
        }
      })();
    } else {
      setEligibleStudentIds(new Set());
    }
  }, [reExamId]);

  // Load Allocation
  useEffect(() => {
    if (!roomId) {
      setAllocation({});
      return;
    }
    (async () => {
      setLoadingAllocation(true);
      try {
        const data = await apiClient.get(`/api/exam-seat-plan/re-exam-room-allocations?room_id=${roomId}`);
        setAllocation(data);
      } catch (err) {
        setAllocation({});
      } finally {
        setLoadingAllocation(false);
      }
    })();
  }, [roomId]);

  const selectedRoom = useMemo(
    () => roomOptions.find((r) => r.id.toString() === roomId),
    [roomOptions, roomId],
  );
  const selectedExam = useMemo(
    () => examOptions.find((e) => e.value === examId),
    [examOptions, examId],
  );
  const selectedShift = useMemo(
    () => shiftOptions.find((s) => s.value === shiftId),
    [shiftOptions, shiftId],
  );

  const currentRoomStudentIds = useMemo(() => {
    return new Set(
      Object.values(allocation)
        .filter((seat) => seat.student_id)
        .map((seat) => seat.student_id.toString()),
    );
  }, [allocation]);

  const usedStudentIds = useMemo(() => {
    const ids = new Set(globallyAssignedIds);
    currentRoomStudentIds.forEach((id) => ids.add(id));
    return ids;
  }, [globallyAssignedIds, currentRoomStudentIds]);

  const { allocatedRooms, notAllocatedRooms } = useMemo(() => {
    const allocated = [];
    const notAllocated = [];
    roomOptions.forEach((r) => {
      const currentCount =
        r.id.toString() === roomId
          ? currentRoomStudentIds.size
          : r.allocation_count || 0;
      const remaining = r.capacity - currentCount;
      if (remaining <= 0) allocated.push(r);
      else notAllocated.push({ ...r, remaining });
    });
    return { allocatedRooms: allocated, notAllocatedRooms: notAllocated };
  }, [roomOptions, roomId, currentRoomStudentIds]);

  const handleUpdateSeat = (key, data) => {
    setAllocation((prev) => ({ ...prev, [key]: data }));
  };

  const handleSave = async () => {
    if (!roomId) return;
    try {
      await apiClient.post('/api/exam-seat-plan/re-exam-room-allocations', { room_id: roomId, allocations: allocation });
      window.dispatchEvent(new Event("erp_data_changed"));
      setAlert({
        show: true,
        title: "Success",
        message: "Allocation saved!",
        type: "success",
      });
      // Refresh globally assigned IDs after saving
      const ids = await apiClient.get(`/api/exam-seat-plan/re-exam-allocated-students?re_exam_id=${reExamId}&shift_id=${shiftId}`);
      setGloballyAssignedIds(new Set(ids));
    } catch (err) {
      setAlert({
        show: true,
        title: "Save Failed",
        message: err?.message || "Failed to save allocation. Please try again.",
        type: "danger",
      });
    }
  };

  const buildReportHTML = (type, filter = "", dates = []) => {
    // Get students assigned to this room from allocation state
    const assignedStudents = Object.values(allocation)
      .filter((seat) => seat.student_id)
      .map((seat) => {
        const student = allStudents.find(
          (s) => String(s.id) === String(seat.student_id),
        );

        // Use the seat's class_id to get the full Class-Section label from classOptions
        // and format "Class - Section" to "Class-Section"
        const fullClassLabel = (
          classOptions.find((c) => c.value === seat.class_id)?.label || ""
        ).replace(" - ", "-");

        return {
          name: student
            ? `${student.first_name} ${student.last_name}`
            : "Unknown",
          class: fullClassLabel,
          rollNo: student ? student.roll_no : "",
          registrationNo: student ? student.registration_no : "",
        };
      });

    // Apply Filter if any
    const filteredStudents = assignedStudents.filter(
      (s) =>
        s.name.toLowerCase().includes(filter.toLowerCase()) ||
        s.rollNo?.toString().includes(filter),
    );

    const roomClassName = (() => {
      const cVal = selectedRoom?.class_section_id?.toString();
      const match = classOptions.find(
        (c) => c.value === cVal || c.pairing_id === cVal,
      );
      return match ? match.label : "";
    })();

    if (type === "attendance") {
      const studentsPerPage = 19;
      const pages = [];
      for (let i = 0; i < filteredStudents.length; i += studentsPerPage) {
        pages.push(filteredStudents.slice(i, i + studentsPerPage));
      }

      return `
         <html>
           <head>
             <style>
               @page { size: A4 landscape; margin: 6.35mm; }
               body { font-family: 'IBM Plex Sans', sans-serif; margin: 0; padding: 0; }
               .page { 
                 width: 277mm; 
                  
                 padding: 5mm; 
                 box-sizing: border-box; 
                 position: relative;
                 page-break-after: always;
               }
               .header { text-align: center; margin-bottom: 5px; }
               .school-name { font-size: 24px; font-weight: bold; margin: 0; text-transform: uppercase; }
               .address { font-size: 14px; font-family: 'Monotype Corsiva', cursive, serif; margin: 2px 0; }
               .exam-type { font-size: 16px; font-weight: bold; margin: 2px 0; }
               .record-title { font-size: 15px; font-weight: bold; margin: 5px 0; }
               
               .meta-row { display: flex; justify-content: space-between; margin-bottom: 5px; font-weight: bold; font-size: 13px; }
               
               table { width: 100%; border-collapse: collapse; font-size: 12px; }
               th, td { border: 1px solid #000; padding: 6px 4px; text-align: center; }
               .name-col { text-align: left; padding-left: 8px; width: 220px; }
               .class-col { width: 60px; }
               .roll-col { width: 60px; }
               .sn-col { width: 35px; }
               .date-col { width: 75px; font-size: 10px; }
             </style>
           </head>
           <body>
             ${pages
               .map(
                 (pageStudents, pageIdx) => `
               <div class="page">
                 <div class="header">
                   <p class="school-name">${schoolInfo.name}</p>
                   <p class="address">${schoolInfo.address}</p>
                   <p class="exam-type">${selectedExam?.label || "Final Examination"}</p>
                   <p class="record-title">Student Attendance Record</p>
                 </div>
                 
                 <div class="meta-row">
                   <span>Room no. ${selectedRoom?.room_no || "N/A"} | ${roomClassName}</span>
                   <span>Shift: ${selectedShift?.label || "Morning"}</span>
                 </div>
                 
                 <table>
                   <thead>
                     <tr>
                       <th class="sn-col">S.N</th>
                       <th class="name-col">Name of Student</th>
                       <th class="class-col">Class</th>
                       <th class="roll-col">Roll No.</th>
                       ${dates.map((d) => `<th class="date-col">${adToBs(d)}</th>`).join("")}
                     </tr>
                   </thead>
                   <tbody>
                     ${pageStudents
                       .map(
                         (s, idx) => `
                       <tr>
                         <td>${pageIdx * studentsPerPage + idx + 1}</td>
                         <td class="name-col">${s.name}</td>
                         <td>${s.class}</td>
                         <td>${s.rollNo}</td>
                         ${dates.map(() => `<td></td>`).join("")}
                       </tr>
                     `,
                       )
                       .join("")}
                   </tbody>
                 </table>
               </div>
             `,
               )
               .join("")}
           </body>
         </html>
       `;
    }

    if (type === "list") {
      return buildStudentSeatingListHTML({
        roomsData: [{ room: selectedRoom, students: filteredStudents }],
        exam: selectedExam,
        shift: selectedShift,
        classOptions,
        allStudents,
      });
    }

    if (type === "layout") {
      const slotsCount = selectedRoom?.students_per_bench || 3;
      const leftBenches = Array.from({ length: selectedRoom?.rows_left || 0 });
      const rightBenches = Array.from({
        length: selectedRoom?.rows_right || 0,
      });
      const singleBenches = Array.from({
        length: selectedRoom?.rows_single || 0,
      });

      const getStudentAt = (side, benchNum, slot) => {
        const key = `${side}-${benchNum}-${slot}`;
        const seatData = allocation[key];
        if (!seatData || !seatData.student_id) return null;
        const s = allStudents.find(
          (st) => String(st.id) === String(seatData.student_id),
        );
        if (!s) return null;
        const fullLabel =
          classOptions.find((c) => c.value === seatData.class_id)?.label || "";
        const rollNoStr = s.roll_no ? ` (${s.roll_no})` : "";
        return {
          name: `${s.first_name} ${s.last_name}`,
          classSec: `${fullLabel.replace(" - ", "-")}${rollNoStr}`,
        };
      };

      const renderBenchBlock = (side, benchNum) => `
          <div class="bench-block">
            <div class="bench-label">Bench: ${benchNum}</div>
            <div class="bench-row">
              ${Array.from({ length: slotsCount })
                .map((_, slot) => {
                  const std = getStudentAt(side, benchNum, slot);
                  return `
                  <div class="student-slot">
                    <div class="std-name">${std?.name || ""}</div>
                    <div class="std-divider"></div>
                    <div class="std-class">${std?.classSec || ""}</div>
                  </div>
                `;
                })
                .join('<div class="vertical-divider"></div>')}
            </div>
          </div>
        `;

      // Get unique classes in this room for header
      const roomClasses = [
        ...new Set(
          Object.values(allocation)
            .filter((v) => v.class_id)
            .map((v) => {
              const label =
                classOptions.find((c) => c.value === v.class_id)?.label || "";
              return label.split(" - ")[0]; // Just Class Name
            }),
        ),
      ].join(" & ");

      return `
          <html>
            <head>
              <style>
                @page { size: A4 landscape; margin: 6.35mm; }
                body { font-family: 'IBM Plex Sans', sans-serif; padding: 20px; background: #fff; }
                .layout-header { text-align: center; font-size: 15px; font-weight: bold; font-style: italic; margin-bottom: 30px; color: #444; }
                
                .columns-container { display: flex; justify-content: space-between; gap: 50px; }
                .side-label { font-weight: bold; font-style: italic; font-size: 14px; margin-bottom: 10px; color: #333; }
                .column { flex: 1; display: flex; flex-direction: column; gap: 40px; }
                
                .bench-block { width: 100%; }
                .bench-label { text-align: center; font-size: 12px; font-weight: bold; font-style: italic; margin-bottom: 5px; color: #555; }
                .bench-row { display: flex; align-items: stretch; border: 1.5px solid #95a5a6; border-radius: 4px; padding: 5px; }
                
                .student-slot { flex: 1; text-align: center; padding: 5px; }
                .std-name { font-size: 12px; font-weight: bold; margin-bottom: 3px; min-height: 14px; }
                .std-divider { border-top: 1.5px solid #bdc3c7; margin: 2px 5px; }
                .std-class { font-size: 10px; font-weight: bold; color: #444; min-height: 24px; display: flex; align-items: center; justify-content: center; line-height: 1.2; }
                
                .vertical-divider { width: 1.5px; background: #95a5a6; margin: 0 2px; }
                
                .left-col { text-align: left; }
                .right-col { text-align: right; }
              </style>
            </head>
            <body>
              <div class="layout-header">
                Room no. ${selectedRoom?.room_no || "N/A"} | ${(() => {
                  const cVal = selectedRoom?.class_section_id?.toString();
                  const match = classOptions.find(
                    (c) => c.value === cVal || c.pairing_id === cVal,
                  );
                  return match ? match.label : "";
                })()} | ${selectedShift?.label || "Shift"}
              </div>

              <div class="columns-container">
                ${
                  selectedRoom?.layout_type === "Single Side"
                    ? `
                  <div class="column">
                    <div class="side-label">Single Column</div>
                    ${singleBenches.map((_, i) => renderBenchBlock("single", i + 1)).join("")}
                  </div>
                `
                    : `
                  <div class="column">
                    <div class="side-label left-col">Left</div>
                    ${leftBenches.map((_, i) => renderBenchBlock("left", i + 1)).join("")}
                  </div>
                  <div class="column">
                    <div class="side-label right-col">Right</div>
                    ${rightBenches.map((_, i) => renderBenchBlock("right", (selectedRoom?.rows_left || 0) + i + 1)).join("")}
                  </div>
                `
                }
              </div>
            </body>
          </html>
        `;
    }

    // Basic Fallback
    return `<html><body>[ Format for ${type} ]</body></html>`;
  };

  const generateReport = async (type, filter = "") => {
    const searchFilter = typeof filter === "string" ? filter : "";
    setGenerating(true);
    setPreviewType(type);

    try {
      let dates = [];
      if (type === "attendance") {
        let config = null;
        try {
          config = await apiClient.get(`/api/exam-period-config?exam_id=${examId}&class_id=0`);
        } catch (e) {
          console.error("Config fetch error", e);
        }

        if (config && config.start_date && config.end_date) {
          const start = new Date(config.start_date);
          const end = new Date(config.end_date);
          const holidaySet = new Set(config.holidays || []);

          const current = new Date(start);
          while (current <= end) {
            const dateStr = current.toISOString().split("T")[0];
            if (!holidaySet.has(dateStr)) {
              dates.push(dateStr);
            }
            current.setDate(current.getDate() + 1);
          }
        } else {
          try {
            const scheduleData = await apiClient.get(`/api/exam-schedules/report?exam_type_id=${examId}`);
            window.dispatchEvent(new Event("erp_data_changed"));
            dates = [...new Set(scheduleData.map((s) => s.exam_date))].sort();
          } catch (e) {
            console.error("Schedules fetch error", e);
          }
        }
      }

      const htmlContent = buildReportHTML(type, searchFilter, dates);
      const container = document.createElement("div");
      container.style.position = "fixed";
      container.style.left = "0";
      container.style.top = "0";
      container.style.width = type === "list" ? "148.5mm" : (type === "attendance" || type === "layout") ? "297mm" : "210mm";
      container.style.zIndex = "-99999";
      container.style.pointerEvents = "none";
      container.style.background = "#fff";
      container.innerHTML = htmlContent;
      document.body.appendChild(container);

      const blob = await html2pdf()
        .set({
          margin: 6.35,
          filename: `exam_${type}_${new Date().getTime()}.pdf`,
          image: { type: "jpeg", quality: 0.98 },
          html2canvas: { scale: 3, useCORS: true },
          jsPDF: {
            unit: "mm",
            format: type === "list" ? "a5" : "a4",
            orientation:
              type === "attendance" || type === "layout"
                ? "landscape"
                : "portrait",
          },
        })
        .from(container)
        .outputPdf("blob");

      document.body.removeChild(container);

      if (pdfUrl) URL.revokeObjectURL(pdfUrl);
      const url = URL.createObjectURL(blob);
      setPdfUrl(url);
    } catch (err) {
      console.error("PDF Generation Error:", err);
    } finally {
      setGenerating(false);
    }
  };

  const closePreview = () => {
    if (pdfUrl) URL.revokeObjectURL(pdfUrl);
    setPdfUrl(null);
    setPreviewType(null);
    setPreviewSearchTerm("");
  };

  const renderBench = (benchNumber, side, totalLeft) => {
    const isFirstRow =
      (side === "left" && benchNumber === 1) ||
      (side === "right" && benchNumber === totalLeft + 1) ||
      (side === "single" && benchNumber === 1);
    const slotsCount = selectedRoom?.students_per_bench || 3;

    const orientation =
      side === "left"
        ? selectedRoom?.orientation_left || "horizontal"
        : side === "right"
          ? selectedRoom?.orientation_right || "horizontal"
          : "horizontal";
    const isVertical = orientation === "vertical";

    return (
      <div
        key={`${side}-${benchNumber}`}
        style={{
          ...styles.bench,
          width: isVertical ? "fit-content" : "100%",
          margin: isVertical ? "0 auto 20px auto" : "0 0 20px 0",
        }}
      >
        <div
          style={{
            ...styles.benchHeader,
            justifyContent: isVertical ? "center" : "space-between",
          }}
        >
          <div style={styles.headerLabelLeft}>
            {isFirstRow && !isVertical && (side === "left" || side === "single")
              ? "Left Side"
              : ""}
          </div>
          <div style={{ ...styles.headerLabelCenter, textAlign: "center" }}>
            Bench {benchNumber}
          </div>
          <div style={styles.headerLabelRight}>
            {isFirstRow &&
            !isVertical &&
            (side === "right" || side === "single")
              ? "Right Side"
              : ""}
          </div>
        </div>
        <div
          style={{
            ...styles.benchGrid,
            gridTemplateColumns: isVertical
              ? "1fr"
              : `repeat(${slotsCount}, 1fr)`,
          }}
        >
          {Array.from({ length: slotsCount }).map((_, slot) => {
            const seatKey = `${side}-${benchNumber}-${slot}`;
            const seatData = allocation[seatKey] || {
              class_id: "",
              student_id: "",
            };

            const [cId, sId] = seatData.class_id
              ? seatData.class_id.split("_")
              : [null, null];

            const availableStudents = allStudents.filter((s) => {
              const matchesClass = s.class_id?.toString() === cId;
              const matchesSection =
                s.section_id?.toString() === sId || (!sId && !s.section_id);
              const isAvailable =
                !usedStudentIds.has(s.id.toString()) ||
                s.id.toString() === seatData.student_id?.toString();
              const isEligible = eligibleStudentIds.has(s.id?.toString());
            });

            return (
              <div key={slot} style={styles.seatSlot}>
                <div style={styles.selectContainer}>
                  <select
                    style={styles.smallSelect}
                    value={seatData.class_id}
                    onChange={(e) =>
                      handleUpdateSeat(seatKey, {
                        class_id: e.target.value,
                        student_id: "",
                      })
                    }
                  >
                    <option value="">Select Class</option>
                    {classOptions.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div style={styles.selectContainer}>
                  <select
                    style={styles.smallSelect}
                    value={seatData.student_id}
                    disabled={!seatData.class_id}
                    onChange={(e) =>
                      handleUpdateSeat(seatKey, {
                        ...seatData,
                        student_id: e.target.value,
                      })
                    }
                  >
                    <option value="">Select Student</option>
                    {availableStudents.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.first_name} {s.last_name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="animate-fadeIn" style={styles.container}>
      <AlertModal
        show={alert.show}
        title={alert.title}
        message={alert.message}
        type={alert.type}
        onClose={() => setAlert({ ...alert, show: false })}
      />

      {/* Stats */}
      <div style={styles.statsGrid}>
        <StatCard
          title="Total No of Seats"
          value={selectedRoom?.capacity}
          bg="#fdf6e3"
          image={assets.seats}
        />
        <StatCard
          title="Total No of Students"
          value={allStudents.length}
          bg="#e6f4f1"
          image={assets.students}
        />
        <StatCard
          title="Allocated in Room"
          value={currentRoomStudentIds.size}
          bg="#e2ebeb"
          image={assets.allocated}
        />
        <StatCard
          title="Remaining Seats"
          value={Math.max(
            (selectedRoom?.capacity || 0) - currentRoomStudentIds.size,
            0,
          )}
          bg="#506d6d"
          color="#fff"
          image={assets.remaining}
        />
      </div>

      {/* Filters */}
      <div style={styles.filterRow}>
        <div className="form-group" style={styles.filterGroup}>
          <label style={styles.filterLabel}>Exam Type</label>
          <SearchableSelect
            options={examOptions}
            value={examId}
            onChange={setExamId}
            placeholder="Choose Examination..."
            menuPortalTarget={document.body}
          />
        </div>
        <div className="form-group" style={styles.filterGroup}>
          <label style={styles.filterLabel}>Re-Exam Type</label>
          <SearchableSelect
            options={reExamOptions}
            value={reExamId}
            onChange={setReExamId}
            placeholder="Choose Re-Examination..."
            menuPortalTarget={document.body}
          />
        </div>
        <div className="form-group" style={styles.filterGroup}>
          <label style={styles.filterLabel}>Shift</label>
          <SearchableSelect
            options={shiftOptions}
            value={shiftId}
            onChange={setShiftId}
            placeholder="Select Shift"
            menuPortalTarget={document.body}
          />
        </div>
        <div className="form-group" style={styles.filterGroup}>
          <label style={styles.filterLabel}>Room</label>
          <SearchableSelect
            options={roomOptions.map((r) => ({
              value: r.id.toString(),
              label: r.room_no,
            }))}
            value={roomId}
            onChange={setRoomId}
            placeholder="Select Room"
            menuPortalTarget={document.body}
          />
        </div>
      </div>

      <div style={styles.mainLayout}>
        {/* Seating Grid */}
        <div style={styles.gridContainer}>
          {!roomId ? (
            <div style={styles.emptyState}>
              <Armchair size={64} color="#e2e8f0" />
              <p>Select filters to view seating plan.</p>
            </div>
          ) : selectedRoom?.layout_type?.toLowerCase().includes("blank") ? (
            <div style={styles.emptyState}>
              <AlertTriangle size={64} color="#f87171" />
              <p style={{ fontWeight: "bold", color: "#b91c1c" }}>
                This room is configured as a 'Blank' layout.
              </p>
              <p>
                No benches or seats are available for allocation in this room.
              </p>
            </div>
          ) : (
            <div style={styles.seatingLayout}>
              {selectedRoom?.layout_type === "Single Side" ? (
                <div style={styles.sideColumn}>
                  {Array.from(
                    { length: selectedRoom?.rows_single || 0 },
                    (_, i) => renderBench(i + 1, "single", 0),
                  )}
                </div>
              ) : (
                <>
                  <div style={styles.sideColumn}>
                    {Array.from(
                      { length: selectedRoom?.rows_left || 0 },
                      (_, i) =>
                        renderBench(i + 1, "left", selectedRoom?.rows_left),
                    )}
                  </div>
                  <div style={styles.sideColumn}>
                    {Array.from(
                      { length: selectedRoom?.rows_right || 0 },
                      (_, i) =>
                        renderBench(
                          (selectedRoom?.rows_left || 0) + i + 1,
                          "right",
                          selectedRoom?.rows_left,
                        ),
                    )}
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* Sidebar */}
        <div style={styles.sidebar}>
          <div style={styles.roomListCard}>
            <div style={styles.listHeaderTeal}>Allocated Room</div>
            <div style={styles.listBody}>
              {allocatedRooms.map((r) => {
                const sanitized = r.room_no
                  ?.toString()
                  .replace(/Room No\.?\s*/gi, "")
                  .trim();
                return (
                  <div key={r.id} style={styles.roomItem}>
                    Room No. {sanitized}
                  </div>
                );
              })}
            </div>
          </div>

          <div style={styles.roomListCard}>
            <div style={styles.listHeaderDark}>Not Allocated Room</div>
            <div style={styles.listBody}>
              {notAllocatedRooms.map((r) => {
                const sanitized = r.room_no
                  ?.toString()
                  .replace(/Room No\.?\s*/gi, "")
                  .trim();
                return (
                  <div key={r.id} style={styles.roomItem}>
                    <span>Room No. {sanitized}</span>
                    <span style={styles.roomBadge}>{r.remaining}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div style={styles.footer}>
        <div style={{ display: "flex", gap: "10px" }}>
          <button style={styles.btnGray} onClick={() => generateReport("list")}>
            Print List
          </button>
          <button
            style={styles.btnDarkTeal}
            onClick={() => generateReport("layout")}
          >
            Print Layout
          </button>
          <button
            style={styles.btnGreen}
            onClick={() => generateReport("attendance")}
          >
            Attendance
          </button>
        </div>
        <div style={{ display: "flex", gap: "10px" }}>
          <button style={styles.btnOutline} onClick={() => setAllocation({})}>
            Reset
          </button>
          <button style={styles.btnPrimary} onClick={handleSave}>
            Save
          </button>
        </div>
      </div>

      {/* Advanced PDF Preview (iFrame Based) */}
      {previewType && pdfUrl && (
        <div style={styles.previewSection} className="animate-slideUp">
          {/* Professional Dark Header */}
          <div style={styles.previewHeaderDark}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "15px",
                flex: 1,
              }}
            >
              <button style={styles.btnCircleClose} onClick={closePreview}>
                <X size={18} />
              </button>
              <span style={styles.previewTitle}>
                {previewType.toUpperCase()} — {selectedRoom?.room_no || "Room"}
              </span>
            </div>

            <div
              style={{
                ...styles.searchContainer,
                flex: 1,
                display: "flex",
                justifyContent: "center",
              }}
            >
              <div style={{ position: "relative", width: "320px" }}>
                <input
                  type="text"
                  placeholder="Type Name or Roll No & Press Enter..."
                  style={styles.headerSearch}
                  value={previewSearchTerm}
                  onChange={(e) => setPreviewSearchTerm(e.target.value)}
                  onKeyPress={(e) =>
                    e.key === "Enter" &&
                    generateReport(previewType, previewSearchTerm)
                  }
                />
                <Search
                  size={16}
                  color="#fff"
                  style={{
                    position: "absolute",
                    right: "12px",
                    top: "11px",
                    cursor: "pointer",
                    opacity: 0.6,
                  }}
                  onClick={() => generateReport(previewType, previewSearchTerm)}
                />
              </div>
            </div>

            <div
              style={{
                display: "flex",
                gap: "12px",
                flex: 1,
                justifyContent: "flex-end",
              }}
            >
              <button
                style={styles.btnDownloadDark}
                onClick={() => {
                  const a = document.createElement("a");
                  a.href = pdfUrl;
                  a.download = `Exam_${previewType}_${selectedRoom?.room_no}.pdf`;
                  a.click();
                }}
              >
                <Download size={16} /> Download PDF
              </button>
              <button
                style={styles.btnPrintCyan}
                onClick={() => window.open(pdfUrl, "_blank")}
              >
                <Printer size={16} /> Print Now
              </button>
            </div>
          </div>

          <div style={{ height: "800px", background: "#64748B" }}>
            {generating ? (
              <div style={styles.emptyState}>
                <Spinner size="lg" text="Generating Report..." color="#cbd5e1" textStyle={{ color: "#fff" }} />
              </div>
            ) : (
              <iframe
                src={pdfUrl}
                style={{ width: "100%", height: "100%", border: "none" }}
                title="Print Preview"
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
};

const styles = {
  container: {
    fontFamily: '"IBM Plex Sans", sans-serif',
    background: "#fff",
    padding: "var(--page-padding)",
    minHeight: "calc(100vh - 100px)",
  },
  statsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(4, 1fr)",
    gap: "20px",
    marginBottom: "30px",
  },
  statCard: {
    borderRadius: "25px",
    padding: "15px 25px",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    height: "140px",
    boxShadow: "0 4px 6px -1px rgba(0,0,0,0.05)",
  },
  statContent: { display: "flex", flexDirection: "column", gap: "5px" },
  statVal: { fontSize: "64px", fontWeight: "800", lineHeight: "1" },
  statLbl: { fontSize: "15px", fontWeight: "500", opacity: 0.8 },
  statImgContainer: {
    height: "100%",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  statImg: { height: "100px", objectFit: "contain" },

  filterRow: {
    display: "flex",
    gap: "20px",
    alignItems: "flex-end",
    marginBottom: "30px",
  },
  filterGroup: { flex: 1, minWidth: 0 },
  filterLabel: {
    fontSize: "12px",
    fontWeight: "600",
    color: "#64748b",
    marginBottom: "6px",
    display: "block",
  },

  mainLayout: {
    display: "grid",
    gridTemplateColumns: "1fr 250px",
    gap: "20px",
    marginBottom: "30px",
  },
  gridContainer: {
    background: "#fff",
    padding: "15px",
    minHeight: "500px",
    border: "2px solid #e2e8f0",
    borderRadius: "4px",
  },

  seatingLayout: { display: "flex", gap: "40px" },
  sideColumn: {
    flex: 1,
    display: "flex",
    flexDirection: "column",
    gap: "30px",
  },
  bench: { background: "#fff" },

  benchHeader: {
    display: "flex",
    width: "100%",
    marginBottom: "8px",
    alignItems: "center",
  },
  headerLabelLeft: {
    flex: 1,
    textAlign: "left",
    fontSize: "12px",
    color: "#475569",
    fontWeight: "500",
  },
  headerLabelCenter: {
    flex: 1,
    textAlign: "center",
    fontSize: "12px",
    color: "var(--text-mid)",
    fontWeight: "800",
  },
  headerLabelRight: {
    flex: 1,
    textAlign: "right",
    fontSize: "12px",
    color: "#475569",
    fontWeight: "500",
  },

  benchGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(3, 1fr)",
    border: "1.5px solid #000",
  },
  seatSlot: {
    background: "#fff",
    padding: "8px",
    borderRight: "1.5px solid #000",
    display: "flex",
    flexDirection: "column",
    gap: "8px",
  },
  selectContainer: {
    border: "1px solid #cbd5e1",
    borderRadius: "4px",
    padding: "1px",
  },
  smallSelect: {
    width: "100%",
    height: "26px",
    fontSize: "11px",
    border: "none",
    background: "transparent",
    outline: "none",
    color: "#334155",
  },

  sidebar: { display: "flex", flexDirection: "column", gap: "20px" },
  roomListCard: {
    background: "#fff",
    border: "1.5px solid #cbd5e1",
    borderRadius: "6px",
    overflow: "hidden",
  },
  listHeaderTeal: {
    background: "#35a4bc",
    color: "#fff",
    padding: "10px",
    fontWeight: "800",
    textAlign: "center",
    fontSize: "14px",
  },
  listHeaderDark: {
    background: "#4b5563",
    color: "#fff",
    padding: "10px",
    fontWeight: "800",
    textAlign: "center",
    fontSize: "14px",
  },
  listBody: { padding: "2px", maxHeight: "400px", overflowY: "auto" },
  roomItem: {
    padding: "10px 15px",
    borderBottom: "1px solid #f1f5f9",
    fontSize: "13px",
    color: "#1f2937",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    fontWeight: "600",
  },
  roomBadge: {
    background: "#f87171",
    color: "#fff",
    fontSize: "11px",
    fontWeight: "900",
    width: "22px",
    height: "22px",
    borderRadius: "50%",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },

  footer: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "20px 0",
  },
  btnGray: {
    height: "38px",
    padding: "0 25px",
    background: "#64748b",
    color: "#fff",
    border: "none",
    borderRadius: "4px",
    cursor: "pointer",
    fontWeight: "500",
    fontSize: "14px",
    fontFamily: '"IBM Plex Sans", sans-serif',
  },
  btnDarkTeal: {
    height: "38px",
    padding: "0 25px",
    background: "#005f73",
    color: "#fff",
    border: "none",
    borderRadius: "4px",
    cursor: "pointer",
    fontWeight: "500",
    fontSize: "14px",
    fontFamily: '"IBM Plex Sans", sans-serif',
  },
  btnGreen: {
    height: "38px",
    padding: "0 25px",
    background: "#00ba63",
    color: "#fff",
    border: "none",
    borderRadius: "4px",
    cursor: "pointer",
    fontWeight: "500",
    fontSize: "14px",
    fontFamily: '"IBM Plex Sans", sans-serif',
  },
  btnOutline: {
    height: "38px",
    padding: "0 40px",
    background: "#f8fafc",
    border: "1.5px solid #cbd5e1",
    color: "var(--text-mid)",
    borderRadius: "4px",
    cursor: "pointer",
    fontWeight: "500",
    fontSize: "14px",
    fontFamily: '"IBM Plex Sans", sans-serif',
  },
  btnPrimary: {
    height: "38px",
    padding: "0 50px",
    background: "#35a4bc",
    color: "#fff",
    border: "none",
    borderRadius: "4px",
    cursor: "pointer",
    fontWeight: "500",
    fontSize: "14px",
    fontFamily: '"IBM Plex Sans", sans-serif',
  },

  emptyState: {
    height: "400px",
    width: "100%",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    color: "#94a3b8",
    gap: "20px",
  },

  // Preview Styles
  previewSection: {
    marginTop: "40px",
    background: "#f1f5f9",
    borderRadius: "12px",
    border: "2px solid #cbd5e1",
    overflow: "hidden",
    boxShadow: "0 20px 50px rgba(0,0,0,0.1)",
  },
  previewHeaderDark: {
    padding: "12px 25px",
    background: "#0f172a",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
  },
  btnCircleClose: {
    width: "32px",
    height: "32px",
    borderRadius: "50%",
    background: "rgba(255,255,255,0.1)",
    border: "none",
    color: "#fff",
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  previewTitle: { color: "#fff", fontWeight: "500", fontSize: "15px" },
  searchContainer: { position: "relative", width: "400px" },
  headerSearch: {
    width: "100%",
    height: "38px",
    background: "rgba(255,255,255,0.05)",
    border: "1px solid rgba(255,255,255,0.1)",
    borderRadius: "8px",
    padding: "0 40px 0 15px",
    color: "#fff",
    fontSize: "13px",
    outline: "none",
  },
  btnDownloadDark: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    padding: "0 20px",
    height: "38px",
    background: "var(--text-mid)",
    color: "#fff",
    border: "1px solid #334155",
    borderRadius: "6px",
    fontWeight: "500",
    cursor: "pointer",
    fontSize: "13px",
  },
  btnPrintCyan: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    padding: "0 20px",
    height: "38px",
    background: "#0ea5e9",
    color: "#fff",
    border: "none",
    borderRadius: "6px",
    fontWeight: "500",
    cursor: "pointer",
    fontSize: "13px",
  },

  previewToolbar: {
    padding: "8px 25px",
    background: "#334155",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    borderBottom: "1px solid #475569",
  },
  pageIndicator: {
    background: "var(--text-mid)",
    border: "1px solid #475569",
    color: "#fff",
    padding: "2px 8px",
    borderRadius: "4px",
    fontSize: "12px",
  },

  previewBody: {
    padding: "40px",
    display: "flex",
    justifyContent: "center",
    background: "#64748b",
    minHeight: "800px",
    overflowX: "auto",
  },
  pdfPaper: {
    width: "210mm",
    minHeight: "297mm",
    background: "#fff",
    boxShadow: "0 10px 25px rgba(0,0,0,0.3)",
    padding: "20mm",
  },
  pdfHeader: { textAlign: "center", marginBottom: "30px" },
};

export default ReAssignStudentTab;
