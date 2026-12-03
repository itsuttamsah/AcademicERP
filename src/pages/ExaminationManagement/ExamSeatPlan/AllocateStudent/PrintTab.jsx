import React, { useState, useEffect } from "react";
import {
  Printer,
  FileText,
  LayoutGrid,
  ClipboardList,
  ChevronDown,
  RotateCcw,
  AlertCircle,
  FileCheck,
  ClipboardCheck,
  Layout,
  Tag,
  DoorOpen,
  Users,
  Download,
  Eye,
  FileSpreadsheet,
} from "lucide-react";
import NepaliDate from "nepali-date-converter";
import html2pdf from "html2pdf.js";
import * as XLSX from "@e965/xlsx";
import SearchableSelect from "@/components/SearchableSelect";
import { useSchedule } from "@/context/ScheduleContext";
import { buildStudentSeatingListHTML } from "@/Templates/ExamSeatPlan/StudentSeatingList";
import { buildAttendanceSheetHTML } from "@/Templates/ExamSeatPlan/AttendanceSheet";
import { buildRoomFloorLayoutHTML } from "@/Templates/ExamSeatPlan/RoomFloorLayout";
import { buildDeskStickersHTML } from "@/Templates/ExamSeatPlan/DeskStickers";
import { buildDoorNoticeHTML } from "@/Templates/ExamSeatPlan/DoorNotice";
import apiClient from "@/utils/apiClient";
import { Spinner } from "@/components/ui/Spinner";

const PrintTab = () => {
  const { activeYear } = useSchedule();
  const [examId, setExamId] = useState("");
  const [shiftId, setShiftId] = useState("");
  const [choice, setChoice] = useState(""); // 'all' or 'single'
  const [roomId, setRoomId] = useState("");

  const [examOptions, setExamOptions] = useState([]);
  const [shiftOptions, setShiftOptions] = useState([]);
  const [roomOptions, setRoomOptions] = useState([]);
  const [classOptions, setClassOptions] = useState([]);
  const [allStudents, setAllStudents] = useState([]);
  const [classList, setClassList] = useState([]);
  const [schoolInfo, setSchoolInfo] = useState({
    name: "SCHOOL NAME",
    address: "ADDRESS",
  });

  const [generating, setGenerating] = useState(false);
  const [previewType, setPreviewType] = useState(null);
  const [currentHtml, setCurrentHtml] = useState("");
  const [previewUrl, setPreviewUrl] = useState(null);

  const selectedExam = examOptions.find((e) => e.value === examId);
  const selectedShift = shiftOptions.find((s) => s.value === shiftId);
  const selectedRoom = roomOptions.find((r) => r.id.toString() === roomId);

  const handlePrintPreview = () => {
    const frame = document.getElementById("bulk-preview-frame");
    if (frame && frame.contentWindow) {
      frame.contentWindow.focus();
      frame.contentWindow.print();
    }
  };

  const handleDownloadPdf = async () => {
    if (!currentHtml) return;
    const isLandscape =
      previewType === "attendance" ||
      previewType === "layout";
    const pdfFormat = previewType === "list" ? "a5" : "a4";

    const container = document.createElement("div");
    container.style.position = "fixed";
    container.style.left = "0";
    container.style.top = "0";
    container.style.width = isLandscape
      ? "297mm"
      : pdfFormat === "a5"
        ? "148.5mm"
        : "210mm";
    container.style.zIndex = "-99999";
    container.style.pointerEvents = "none";
    container.style.background = "#fff";
    container.innerHTML = currentHtml;
    document.body.appendChild(container);

    try {
      await html2pdf()
        .set({
          margin:
            previewType === "list"
              ? 0
              : previewType === "stickers"
                ? 4
                : previewType === "door-notice"
                  ? 8
                  : 6.35,
          filename: `${previewType}_report_${new Date().getTime()}.pdf`,
          image: { type: "jpeg", quality: 0.98 },
          html2canvas: {
            scale: 2,
            useCORS: true,
            logging: false,
          },
          jsPDF: {
            unit: "mm",
            format: pdfFormat,
            orientation: isLandscape ? "landscape" : "portrait",
          },
        })
        .from(container)
        .save();
    } catch (err) {
      console.error("PDF download error:", err);
    } finally {
      if (container.parentNode) {
        container.parentNode.removeChild(container);
      }
    }
  };

  // Load Lookups
  useEffect(() => {
    (async () => {
      try {
        const [eRes, sRes, cRes, stRes, clRes, configRes] = await Promise.all([
          apiClient.get(`/api/exam-types?academic_year=${activeYear || ""}`),
          apiClient.get('/api/exam-shifts'),
          apiClient.get('/api/students/active-pairings'),
          apiClient.get('/api/students'),
          apiClient.get('/api/classes'),
          apiClient.get('/api/config/school_info'),
        ]);

        setExamOptions(
          eRes.map((e) => ({
            value: e.id.toString(),
            label: e.name,
          })),
        );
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
            label: c.sectionName
              ? `${c.className} - ${c.sectionName}`
              : c.className,
            class_id: c.class_id.toString(),
          })),
        );
        setAllStudents(stRes);
        setClassList(clRes);
        if (configRes) setSchoolInfo(configRes);
      } catch (err) {
        console.error("Lookup load failed");
      }
    })();
  }, [activeYear]);

  // Load Rooms
  useEffect(() => {
    if (examId && shiftId) {
      (async () => {
        try {
          const data = await apiClient.get(`/api/exam-seat-plan/exam-rooms-full?exam_id=${examId}&shift_id=${shiftId}`);
          setRoomOptions(data);
        } catch (err) {
          console.error("Rooms load failed");
        }
      })();
    } else {
      setRoomOptions([]);
      setRoomId("");
    }
  }, [examId, shiftId]);

  const adToBs = (adStr) => {
    if (!adStr) return "";
    try {
      const date = new Date(adStr);
      if (isNaN(date.getTime())) return "";
      const nd = new NepaliDate(date);
      return nd.format("YYYY-MM-DD");
    } catch (e) {
      return "";
    }
  };

  const buildReportHTML = async (type, allocationsData) => {
    // allocationsData is an array of { room, allocations }
    let finalHtml = "";
    const schoolNameText =
      schoolInfo.name || "Suhani Secondary Boarding School";
    const schoolAddressText = schoolInfo.address || "Koteshwor-32, Kathmandu";
    const examLabelText =
      selectedExam?.label || "Second Terminal Examination 2080";
    const shiftLabelText = selectedShift?.label || "Day Shift";

    if (type === "list") {
      return buildStudentSeatingListHTML({
        roomsData: allocationsData,
        exam: selectedExam,
        shift: selectedShift,
        classOptions,
        allStudents,
      });
    }

    if (type === "attendance") {
      let dates = [];

      try {
        const config = await apiClient.get(`/api/exam-period-config?exam_id=${examId}&class_id=0`);
        if (config && config.start_date && config.end_date) {
          const start = new Date(config.start_date);
          const end = new Date(config.end_date);
          const holidaySet = new Set(config.holidays || []);
          const current = new Date(start);
          while (current <= end) {
            const dateStr = current.toISOString().split("T")[0];
            if (!holidaySet.has(dateStr)) dates.push(dateStr);
            current.setDate(current.getDate() + 1);
          }
        }
      } catch (e) {
        console.error("Config fetch error", e);
      }

      if (dates.length === 0) {
        try {
          const scheduleData = await apiClient.get(`/api/exam-schedules/report?exam_type_id=${examId}`);
          dates = [...new Set(scheduleData.map((s) => s.exam_date))].sort();
        } catch (e) {
          console.error("Schedules fetch error", e);
        }
      }
      if (dates.length === 0) dates = [new Date().toISOString().split("T")[0]];

      const roomsData = allocationsData.map(({ room, allocations }) => {
        const students = Object.values(allocations)
          .filter((seat) => seat.student_id)
          .map((seat) => {
            const student = allStudents.find(
              (s) => String(s.id) === String(seat.student_id),
            );
            const fullClassLabel = (
              classOptions.find((c) => c.value === seat.class_id)?.label || ""
            ).replace(" - ", "-");
            return {
              name: student
                ? `${student.first_name} ${student.last_name}`
                : "Unknown",
              class: fullClassLabel,
              rollNo: student ? student.roll_no : "",
              symbolNo: student
                ? student.symbol_no || student.exam_symbol || ""
                : "",
            };
          });
        const cVal = room?.class_section_id?.toString();
        const match = classOptions.find(
          (c) => c.value === cVal || c.pairing_id === cVal,
        );
        return { room, students, roomLabel: match ? match.label : "", dates };
      });

      return buildAttendanceSheetHTML({
        roomsData,
        exam: selectedExam,
        shift: selectedShift,
        schoolName: schoolNameText,
        schoolAddress: schoolAddressText,
        adToBs,
      });
    }

    if (type === "layout") {
      return buildRoomFloorLayoutHTML({
        roomsData: allocationsData,
        classOptions,
        allStudents,
        exam: selectedExam,
        shift: selectedShift,
        schoolName: schoolNameText,
        schoolAddress: schoolAddressText,
      });
    }

    if (type === "stickers") {
      const roomsData = allocationsData.map(({ room, allocations }) => {
        const students = Object.values(allocations)
          .filter((seat) => seat.student_id)
          .map((seat) => {
            const student = allStudents.find(
              (s) => String(s.id) === String(seat.student_id),
            );
            const fullClassLabel = (
              classOptions.find((c) => c.value === seat.class_id)?.label || ""
            ).replace(" - ", "-");
            return {
              name: student
                ? `${student.first_name} ${student.last_name}`
                : "Unknown",
              class: fullClassLabel,
              rollNo: student ? student.roll_no : "",
              symbolNo: student
                ? student.symbol_no || student.exam_symbol || ""
                : "",
            };
          });
        return { room, students };
      });

      return buildDeskStickersHTML({
        roomsData,
        exam: selectedExam,
        schoolName: schoolNameText,
      });
    }

    if (type === "door-notice") {
      return buildDoorNoticeHTML({
        roomsData: allocationsData,
        exam: selectedExam,
        shift: selectedShift,
        classOptions,
        allStudents,
        schoolName: schoolNameText,
        schoolAddress: schoolAddressText,
      });
    }

    if (type === "summary") {
      const roomsPerPage = 6;
      const roomBatches = [];
      for (let i = 0; i < allocationsData.length; i += roomsPerPage) {
        roomBatches.push(allocationsData.slice(i, i + roomsPerPage));
      }

      finalHtml = roomBatches
        .map(
          (batch) => `
        <div class="page" style="width: 100%; box-sizing: border-box; page-break-after: always; font-family: 'IBM Plex Sans', sans-serif; padding: 5px;">
          <div class="report-header" style="text-align: left; margin-bottom: 12px;">
            <div style="font-size: 16px; font-weight: 700; color: #0f2942;">${schoolNameText}</div>
            <div style="font-size: 13.5px; color: #334155;">${schoolAddressText}</div>
            <div style="font-size: 14px; font-weight: 600; color: #0f2942; margin-top: 2px;">${examLabelText} — Room Summary Overview</div>
            <div style="font-size: 13px; font-weight: 500; color: #475569;">Shift: ${shiftLabelText}</div>
          </div>
          <div style="display: grid; grid-template-columns: 1fr 1fr; grid-template-rows: repeat(3, 1fr); gap: 6mm; width: 100%;">
            ${batch
              .map((data) => {
                const students = Object.values(data.allocations).filter(
                  (v) => v.student_id,
                );
                const grouped = students.reduce((acc, s) => {
                  const label = (
                    classOptions.find((c) => c.value === s.class_id)?.label ||
                    ""
                  ).replace(" - ", "-");
                  const [cls, sec] = label.includes("-")
                    ? label.split("-")
                    : [label, ""];
                  const key = `${cls}|${sec}`;
                  if (!acc[key]) acc[key] = { cls, sec, count: 0 };
                  acc[key].count++;
                  return acc;
                }, {});

                return `
                <div style="border: 1px solid #cbd5e1; border-radius: 4px; padding: 6px; box-sizing: border-box; display: flex; flex-direction: column; overflow: hidden; background: #fff;">
                  <table style="width: 100%; border-collapse: collapse; font-size: 11px; table-layout: fixed;">
                    <thead>
                      <tr><th colspan="2" style="text-align: right; padding: 2px 4px; font-size: 10.5px; color: #64748b;">SHIFT:</th><th style="text-align: left; padding: 2px 4px; font-size: 10.5px; font-weight: 700; color: #0f2942;">${shiftLabelText.toUpperCase()}</th></tr>
                      <tr><th colspan="2" style="text-align: right; padding: 2px 4px; font-size: 10.5px; color: #64748b;">ROOM NO.:</th><th style="text-align: left; padding: 2px 4px; font-size: 11px; font-weight: 700; color: #0f2942;">${data.room.room_no.replace("Room No. ", "")}</th></tr>
                      <tr style="background: #f8fafc;">
                        <th style="border: 1px solid #94a3b8; padding: 3px; width: 35%; color: #0f2942;">Class</th>
                        <th style="border: 1px solid #94a3b8; padding: 3px; width: 35%; color: #0f2942;">Section</th>
                        <th style="border: 1px solid #94a3b8; padding: 3px; width: 30%; color: #0f2942;">No.</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${
                        Object.values(grouped).length === 0
                          ? '<tr><td colspan="3" style="border: 1px solid #cbd5e1; padding: 8px; text-align: center; color: #94a3b8;">No students allocated</td></tr>'
                          : Object.values(grouped)
                              .map(
                                (g) => `
                        <tr>
                          <td style="border: 1px solid #cbd5e1; padding: 3px 4px; text-align: center;">${g.cls}</td>
                          <td style="border: 1px solid #cbd5e1; padding: 3px 4px; text-align: center;">${g.sec || "—"}</td>
                          <td style="border: 1px solid #cbd5e1; padding: 3px 4px; text-align: center; font-weight: 600;">${g.count}</td>
                        </tr>
                      `,
                              )
                              .join("")
                      }
                    </tbody>
                    <tfoot>
                      <tr style="font-weight: bold; background: #f1f5f9;">
                        <td colspan="2" style="border: 1px solid #cbd5e1; padding: 3px 4px; text-align: right;">Total:</td>
                        <td style="border: 1px solid #cbd5e1; padding: 3px 4px; text-align: center;">${students.length}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              `;
              })
              .join("")}
          </div>
        </div>
      `,
        )
        .join("");
    }

    // Consolidated style sheet matching the user designs
    const injectStyles = `
      <style>
        * { box-sizing: border-box; }
        body { font-family: 'IBM Plex Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; margin: 0; padding: 0; color: #0f172a; }
        .page { width: 100%; box-sizing: border-box; page-break-after: always; padding: 4mm 6mm; }
        .page:last-child { page-break-after: avoid; }
        
        .report-header { text-align: left; margin-bottom: 8px; }
        .school-name { font-size: 15px; font-weight: 700; color: #0f2942; margin: 0 0 2px 0; }
        .school-address { font-size: 13.5px; font-weight: 400; color: #334155; margin: 0 0 2px 0; }
        .exam-title { font-size: 13.5px; font-weight: 600; color: #0f2942; margin: 0 0 2px 0; }
        .report-title { font-size: 13.5px; font-weight: 600; color: #0f2942; margin: 0 0 2px 0; }
        .meta-row { font-size: 13px; font-weight: 600; color: #334155; margin: 0 0 8px 0; }

        /* Attendance Table */
        table { width: 100%; border-collapse: collapse; font-size: 11.5px; table-layout: fixed; }
        th { border: 1px solid #94a3b8; padding: 5px 4px; text-align: center; background: #f8fafc; color: #0f2942; font-weight: 700; font-size: 11px; white-space: normal; word-break: break-word; line-height: 1.2; }
        td { border: 1px solid #cbd5e1; padding: 4px 6px; text-align: center; height: 26px; color: #1e293b; font-size: 11px; }
        .name-col, .name-td { text-align: left; padding-left: 8px; width: 165px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-weight: 500; }
        .class-col, .class-td { text-align: left; padding-left: 6px; width: 135px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .roll-col, .roll-td { width: 50px; text-align: center; }
        .symbol-col, .symbol-td { width: 85px; text-align: center; }
        .sn-col, .sn-td { width: 35px; text-align: center; }
        .date-col { width: 75px; font-size: 10.5px; font-weight: 700; color: #0f2942; text-align: center; }
        .date-cell { width: 75px; }

        /* Seating List Table */
        .list-table { width: 100%; border-collapse: collapse; font-size: 12px; }
        .list-table th { background: #f8fafc; color: #0f2942; font-weight: 700; padding: 6px 8px; border: 1px solid #94a3b8; }
        .list-table td { padding: 5px 8px; border: 1px solid #cbd5e1; color: #1e293b; height: 24px; }

        /* Door Notice – styles are self-contained in the DoorNotice template */

        /* Bench Layout */
        .columns-container { display: flex; justify-content: space-between; gap: 40px; margin-top: 12px; }
        .side-label { font-weight: bold; font-size: 13px; margin-bottom: 8px; color: #334155; }
        .column { flex: 1; display: flex; flex-direction: column; gap: 20px; }
        .bench-block { width: 100%; }
        .bench-label { text-align: center; font-size: 11.5px; font-weight: 700; margin-bottom: 4px; color: #475569; }
        .bench-row { display: flex; align-items: stretch; border: 1.5px solid #cbd5e1; border-radius: 4px; padding: 4px; background: #f8fafc; }
        .student-slot { flex: 1; text-align: center; padding: 4px; }
        .std-name { font-size: 11.5px; font-weight: 700; margin-bottom: 2px; min-height: 14px; color: #0f2942; }
        .std-divider { border-top: 1px solid #cbd5e1; margin: 2px 4px; }
        .std-class { font-size: 10px; font-weight: 600; color: #475569; min-height: 20px; display: flex; align-items: center; justify-content: center; line-height: 1.2; }
        .vertical-divider { width: 1px; background: #cbd5e1; margin: 0 2px; }

        /* Stickers */
        .stickers-page { width: 100%; page-break-after: always; }
        .stickers-grid { display: grid; grid-template-columns: repeat(3, 1fr); grid-auto-rows: 58mm; gap: 5mm; }
        .sticker-card { border: 1.5px dashed #0284c7; border-radius: 6px; padding: 7px; display: flex; flex-direction: column; justify-content: space-between; font-size: 11px; background: #f8fafc; }
        .sticker-school { font-size: 11px; font-weight: 800; color: #0369a1; text-transform: uppercase; text-align: center; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
        .sticker-exam { font-size: 9.5px; color: #64748b; text-align: center; border-bottom: 1px solid #cbd5e1; padding-bottom: 3px; margin-bottom: 3px; }
        .sticker-name { font-size: 13px; font-weight: 800; color: #0f172a; text-align: center; margin: 4px 0; }
        .sticker-row { display: flex; justify-content: space-between; font-size: 10.5px; color: #334155; padding: 1px 4px; }
      </style>
    `;

    return `<html><head>${injectStyles}</head><body>${finalHtml}</body></html>`;
  };

  const handleExportExcel = async () => {
    if (!examId || !shiftId || (choice === "single" && !roomId)) {
      alert("Please complete selections first (Exam, Shift, Choice/Room).");
      return;
    }
    setGenerating(true);
    try {
      let roomsToProcess = [];
      if (choice === "all") {
        roomsToProcess = roomOptions;
      } else {
        const single = roomOptions.find((r) => r.id.toString() === roomId);
        if (single) roomsToProcess = [single];
      }

      if (roomsToProcess.length === 0) {
        alert("No rooms found to export.");
        setGenerating(false);
        return;
      }

      const wb = XLSX.utils.book_new();
      const masterRows = [];

      for (const room of roomsToProcess) {
        let allocations = {};
        if (room.layout_type === "Blank") {
          const bClasses = Array.isArray(room.blank_classes)
            ? room.blank_classes
            : typeof room.blank_classes === "string"
              ? JSON.parse(room.blank_classes || "[]")
              : [];
          let counter = 0;
          bClasses.forEach((clsKey) => {
            const [cId, sId] = clsKey.split("_");
            const classStudents = allStudents.filter(
              (s) =>
                String(s.class_id) === String(cId) &&
                (String(s.section_id) === String(sId) ||
                  (!sId && !s.section_id)),
            );
            classStudents.forEach((s) => {
              allocations[`blank-${counter++}`] = {
                student_id: s.id.toString(),
                class_id: clsKey,
              };
            });
          });
        } else {
          allocations = await apiClient.get(`/api/exam-seat-plan/exam-room-allocations?room_id=${room.id}`).catch(() => ({}));
        }

        const roomRows = Object.entries(allocations)
          .filter(([_, seat]) => seat.student_id)
          .map(([seatKey, seat], idx) => {
            const student = allStudents.find(
              (s) => String(s.id) === String(seat.student_id),
            );
            const classObj = classOptions.find(
              (c) => c.value === seat.class_id,
            );
            return {
              "S.N.": idx + 1,
              "Room No.": room.room_no
                ? room.room_no.replace("Room No. ", "")
                : "",
              "Seat Code": seatKey,
              "Student Name": student
                ? `${student.first_name} ${student.last_name}`
                : "",
              "Class / Section": classObj ? classObj.label : "",
              "Roll No.": student ? student.roll_no || "" : "",
              "Symbol No.": student
                ? student.symbol_no || student.exam_symbol || ""
                : "",
            };
          });

        masterRows.push(...roomRows);

        if (choice === "single" || roomsToProcess.length <= 15) {
          if (roomRows.length > 0) {
            const wsRoom = XLSX.utils.json_to_sheet(roomRows);
            wsRoom["!cols"] = [
              { wch: 6 },
              { wch: 12 },
              { wch: 16 },
              { wch: 28 },
              { wch: 22 },
              { wch: 10 },
              { wch: 14 },
            ];
            const safeName = `Room_${room.room_no}`
              .replace(/[:\\/?*\[\]]/g, "")
              .substring(0, 31);
            XLSX.utils.book_append_sheet(wb, wsRoom, safeName);
          }
        }
      }

      if (masterRows.length === 0) {
        alert("No allocated students found in the selected rooms.");
        setGenerating(false);
        return;
      }

      if (choice === "all" || roomsToProcess.length > 1) {
        const allRowsNumbered = masterRows.map((r, i) => ({
          ...r,
          "S.N.": i + 1,
        }));
        const wsMaster = XLSX.utils.json_to_sheet(allRowsNumbered);
        wsMaster["!cols"] = [
          { wch: 6 },
          { wch: 12 },
          { wch: 16 },
          { wch: 28 },
          { wch: 22 },
          { wch: 10 },
          { wch: 14 },
        ];
        wb.SheetNames.unshift("All_Allocations");
        wb.Sheets["All_Allocations"] = wsMaster;
      }

      const wbout = XLSX.write(wb, { bookType: "xlsx", type: "array" });
      const blob = new Blob([wbout], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      const fileName =
        choice === "single"
          ? `Room_${selectedRoom?.room_no || roomId}_Seat_Allocation.xlsx`
          : `Exam_${selectedExam?.label || "Seat_Allocation"}_All_Rooms.xlsx`;
      link.setAttribute("download", fileName);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    } catch (err) {
      console.error("Excel export failed", err);
      alert("Excel export failed. Please try again.");
    }
    setGenerating(false);
  };

  const handlePrint = async (type) => {
    if (!examId || !shiftId || (choice === "single" && !roomId)) {
      alert("Please complete selections first.");
      return;
    }
    setGenerating(true);
    setPreviewType(type);
    try {
      let roomsToProcess = [];
      if (choice === "all") {
        roomsToProcess = roomOptions;
      } else {
        const single = roomOptions.find((r) => r.id.toString() === roomId);
        if (single) roomsToProcess = [single];
      }

      const allocationsData = await Promise.all(
        roomsToProcess.map(async (room) => {
          if (room.layout_type === "Blank") {
            // Get students from blank_classes
            const bClasses = Array.isArray(room.blank_classes)
              ? room.blank_classes
              : typeof room.blank_classes === "string"
                ? JSON.parse(room.blank_classes || "[]")
                : [];

            const simulatedAllocations = {};
            let counter = 0;
            bClasses.forEach((clsKey) => {
              const [cId, sId] = clsKey.split("_");
              const classStudents = allStudents.filter(
                (s) =>
                  String(s.class_id) === String(cId) &&
                  (String(s.section_id) === String(sId) ||
                    (!sId && !s.section_id)),
              );
              classStudents.forEach((s) => {
                simulatedAllocations[`blank-${counter++}`] = {
                  student_id: s.id.toString(),
                  class_id: clsKey,
                };
              });
            });
            return { room, allocations: simulatedAllocations };
          } else {
            const data = await apiClient.get(`/api/exam-seat-plan/exam-room-allocations?room_id=${room.id}`).catch(() => ({}));
            return { room, allocations: data || {} };
          }
        }),
      );

      const html = await buildReportHTML(type, allocationsData);
      setCurrentHtml(html);

      const blob = new Blob([html], { type: "text/html;charset=utf-8" });
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      const url = URL.createObjectURL(blob);
      setPreviewUrl(url);

      const previewFrame = document.getElementById("bulk-preview-frame");
      if (previewFrame) {
        previewFrame.src = url;
      }
    } catch (err) {
      console.error("Generation failed", err);
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.filterArea}>
        <div style={styles.filterRow}>
          <div className="form-group" style={styles.filterField}>
            <label style={styles.label}>Exam Type</label>
            <SearchableSelect
              options={examOptions}
              value={examId}
              onChange={setExamId}
              placeholder="Select Exam Type"
              menuPortalTarget={document.body}
            />
          </div>

          <div className="form-group" style={styles.filterField}>
            <label style={styles.label}>Shift</label>
            <SearchableSelect
              options={shiftOptions}
              value={shiftId}
              onChange={setShiftId}
              placeholder="Select Shift"
              menuPortalTarget={document.body}
            />
          </div>

          <div className="form-group" style={styles.filterField}>
            <label style={styles.label}>Choice</label>
            <SearchableSelect
              options={[
                { value: "all", label: "All Rooms" },
                { value: "single", label: "Single Room" },
              ]}
              value={choice}
              onChange={(val) => {
                setChoice(val);
                if (val === "all") setRoomId("");
              }}
              placeholder="Select Choice"
              menuPortalTarget={document.body}
            />
          </div>

          <div
            className="form-group"
            style={{
              ...styles.filterField,
              opacity: choice !== "single" ? 0.6 : 1,
            }}
          >
            <label style={styles.label}>Room</label>
            <SearchableSelect
              options={roomOptions.map((r) => ({
                value: r.id.toString(),
                label: r.room_no,
              }))}
              value={roomId}
              onChange={setRoomId}
              placeholder="Select Room No."
              isDisabled={choice !== "single"}
              menuPortalTarget={document.body}
            />
          </div>
        </div>

        <div
          style={{
            borderTop: "1px solid #f1f5f9",
            margin: "16px 0 0 0",
            paddingTop: "16px",
          }}
        >
          <div
            style={{
              fontSize: "11px",
              fontWeight: "700",
              color: "#94a3b8",
              textTransform: "uppercase",
              letterSpacing: "0.06em",
              marginBottom: "12px",
            }}
          >
            📄 Select Report to Generate or Export
          </div>
          <div style={styles.buttonGrid}>
            {[
              {
                type: "attendance",
                label: "Attendance Sheet",
                sub: "Signatures & date columns",
                icon: ClipboardCheck,
                color: "#1d4ed8",
                bg: "#dbeafe",
                btnBg: "linear-gradient(135deg,#1d4ed8,#2563eb)",
              },
              {
                type: "list",
                label: "Student Seating List",
                sub: "Roll / alphabetical order",
                icon: FileText,
                color: "#15803d",
                bg: "#dcfce7",
                btnBg: "linear-gradient(135deg,#15803d,#16a34a)",
              },
              {
                type: "layout",
                label: "Room Floor Layout",
                sub: "Visual bench plan",
                icon: Layout,
                color: "#a16207",
                bg: "#fef9c3",
                btnBg: "linear-gradient(135deg,#a16207,#ca8a04)",
              },
              {
                type: "stickers",
                label: "Desk Stickers",
                sub: "Printable seat labels",
                icon: Tag,
                color: "#7c3aed",
                bg: "#ede9fe",
                btnBg: "linear-gradient(135deg,#7c3aed,#8b5cf6)",
              },
              {
                type: "door-notice",
                label: "Door Notice",
                sub: "Room poster for board",
                icon: DoorOpen,
                color: "#c2410c",
                bg: "#ffedd5",
                btnBg: "linear-gradient(135deg,#c2410c,#ea580c)",
              },
              {
                type: "excel",
                label: "Excel Spreadsheet",
                sub:
                  choice === "all"
                    ? "All rooms workbook (.xlsx)"
                    : "Room allocation (.xlsx)",
                icon: FileSpreadsheet,
                color: "#0f766e",
                bg: "#ccfbf1",
                btnBg: "linear-gradient(135deg,#0f766e,#0d9488)",
                isExcel: true,
              },
              ...(choice === "all"
                ? [
                    {
                      type: "summary",
                      label: "Room Summary",
                      sub: "All rooms overview",
                      icon: Users,
                      color: "#be185d",
                      bg: "#fce7f3",
                      btnBg: "linear-gradient(135deg,#be185d,#db2777)",
                    },
                  ]
                : []),
            ].map(
              ({ type, label, sub, icon: Icon, color, bg, btnBg, isExcel }) => (
                <button
                  key={type}
                  style={styles.reportCard}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.transform = "translateY(-2px)";
                    e.currentTarget.style.boxShadow =
                      "0 8px 24px rgba(15,23,42,0.12)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.transform = "none";
                    e.currentTarget.style.boxShadow =
                      "0 2px 8px rgba(15,23,42,0.06)";
                  }}
                  onClick={() =>
                    isExcel ? handleExportExcel() : handlePrint(type)
                  }
                  disabled={generating}
                >
                  <div style={{ ...styles.reportCardIcon, background: bg }}>
                    <Icon size={20} color={color} strokeWidth={2} />
                  </div>
                  <div style={styles.reportCardText}>
                    <div style={styles.reportCardLabel}>{label}</div>
                    <div style={styles.reportCardSub}>{sub}</div>
                  </div>
                  <div style={{ ...styles.reportCardArrow, background: btnBg }}>
                    {generating && previewType === type ? (
                      <Spinner size={13} color="#fff" inline />
                    ) : isExcel ? (
                      <Download size={13} color="#fff" />
                    ) : (
                      <Printer size={13} color="#fff" />
                    )}
                  </div>
                </button>
              ),
            )}
          </div>
        </div>
      </div>

      <div style={styles.previewContainer}>
        <div style={styles.previewHeader}>
          <div style={styles.statusBox}>
            <span
              style={{
                ...styles.dot,
                background: generating ? "#f59e0b" : previewType ? "#10b981" : "#94a3b8",
              }}
            ></span>
            {generating
              ? "Processing Data..."
              : previewType
                ? `${previewType.toUpperCase()} PREVIEW`
                : "No Selection"}
          </div>
          {previewType && !generating && (
            <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
              <button
                type="button"
                onClick={handlePrintPreview}
                style={styles.headerBtnPrimary}
                title="Print this report"
              >
                <Printer size={15} />
                <span>Print</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadPdf}
                style={styles.headerBtnSecondary}
                title="Download as PDF"
              >
                <Download size={15} />
                <span>Download PDF</span>
              </button>
            </div>
          )}
        </div>
        <div
          style={{
            height: "800px",
            background: "#fff",
            position: "relative",
            padding: "8px",
            borderRadius: "0 0 6px 6px",
          }}
        >
          <iframe
            id="bulk-preview-frame"
            style={{ width: "100%", height: "100%", border: "none" }}
            title="Preview"
          ></iframe>
          {generating && (
            <div style={styles.overlay}>
              <Spinner size="lg" text="Generating bulk reports, please wait..." color="#0583ad" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const styles = {
  container: {
    padding: "20px 24px 0 24px",
    background: "#f8fafc",
    minHeight: "calc(100vh - 100px)",
    fontFamily: '"IBM Plex Sans", sans-serif',
  },
  filterArea: {
    marginBottom: "24px",
    background: "#fff",
    borderRadius: "12px",
    border: "1px solid #e2e8f0",
    padding: "20px",
    boxShadow: "0 1px 4px rgba(15,23,42,0.06)",
  },
  filterRow: {
    display: "flex",
    gap: "16px",
    alignItems: "flex-end",
    marginBottom: "0",
  },
  filterField: {
    flex: 1,
    display: "flex",
    flexDirection: "column",
    gap: "5px",
    minWidth: 0,
  },
  label: {
    fontSize: "11.5px",
    fontWeight: "700",
    color: "#475569",
    textTransform: "uppercase",
    letterSpacing: "0.04em",
  },
  select: {
    height: "38px",
    padding: "0 10px",
    borderRadius: "6px",
    border: "1px solid #cbd5e1",
    fontSize: "13px",
    background: "#fff",
    cursor: "pointer",
    outline: "none",
  },

  // Report card grid
  buttonGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))",
    gap: "12px",
    marginTop: "20px",
  },
  reportCard: {
    display: "flex",
    alignItems: "center",
    gap: "14px",
    padding: "14px 16px",
    background: "#fff",
    border: "1px solid #e2e8f0",
    borderRadius: "12px",
    cursor: "pointer",
    textAlign: "left",
    boxShadow: "0 2px 8px rgba(15,23,42,0.06)",
    transition: "transform 0.15s, box-shadow 0.15s",
    position: "relative",
    overflow: "hidden",
  },
  reportCardIcon: {
    width: "44px",
    height: "44px",
    borderRadius: "10px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  reportCardText: {
    flex: 1,
    minWidth: 0,
  },
  reportCardLabel: {
    fontSize: "13px",
    fontWeight: "700",
    color: "#0f172a",
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
  reportCardSub: {
    fontSize: "11px",
    color: "#94a3b8",
    marginTop: "2px",
  },
  reportCardArrow: {
    width: "30px",
    height: "30px",
    borderRadius: "8px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },

  previewContainer: {
    marginTop: "20px",
    borderRadius: "12px",
    border: "1px solid #e2e8f0",
    overflow: "hidden",
    background: "#f1f5f9",
    padding: "12px",
    boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)",
  },
  previewHeader: {
    padding: "12px 20px",
    background: "#0f172a",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    borderRadius: "8px 8px 0 0",
  },
  statusBox: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    fontSize: "13px",
    fontWeight: "600",
    color: "#fff",
  },
  dot: { width: "8px", height: "8px", borderRadius: "50%", flexShrink: 0 },
  overlay: {
    position: "absolute",
    inset: 0,
    background: "rgba(255,255,255,0.85)",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: "15px",
    borderRadius: "8px",
  },
  headerBtnPrimary: {
    display: "flex",
    alignItems: "center",
    gap: "6px",
    background: "#0583ad",
    color: "#fff",
    border: "none",
    borderRadius: "6px",
    padding: "6px 14px",
    fontSize: "12px",
    fontWeight: "600",
    cursor: "pointer",
    transition: "background 0.15s",
  },
  headerBtnSecondary: {
    display: "flex",
    alignItems: "center",
    gap: "6px",
    background: "rgba(255,255,255,0.15)",
    color: "#fff",
    border: "1px solid rgba(255,255,255,0.3)",
    borderRadius: "6px",
    padding: "6px 14px",
    fontSize: "12px",
    fontWeight: "600",
    cursor: "pointer",
    transition: "background 0.15s",
  },
};

export default PrintTab;
