import React, { useState, useEffect, useMemo, useRef } from "react";
import ReactDOM from "react-dom";
import html2pdf from "html2pdf.js";
import * as XLSX from "@e965/xlsx";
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
  ArrowLeftRight,
  Wand2,
  DoorOpen,
  DoorClosed,
  ListChecks,
  Sparkles,
  ChevronRight,
  ChevronDown,
  ChevronLeft,
  Maximize2,
  Minimize2,
  Tag,
  Layers,
  SlidersHorizontal,
  UserCheck,
  UserPlus,
  PanelRightClose,
  PanelRightOpen,
  ArrowUpDown,
} from "lucide-react";
import NepaliDate from "nepali-date-converter";
import SearchableSelect from "@/components/SearchableSelect";
import ExportMenu from "@/components/ExportMenu";
import AlertModal from "@/components/AlertModal";
import ConfirmModal from "@/components/ConfirmModal";
import { useSchedule } from "@/context/ScheduleContext";
import { buildStudentSeatingListHTML } from "@/Templates/ExamSeatPlan/StudentSeatingList";
import { buildAttendanceSheetHTML } from "@/Templates/ExamSeatPlan/AttendanceSheet";
import { buildRoomFloorLayoutHTML } from "@/Templates/ExamSeatPlan/RoomFloorLayout";
import { buildDeskStickersHTML } from "@/Templates/ExamSeatPlan/DeskStickers";
import { buildDoorNoticeHTML } from "@/Templates/ExamSeatPlan/DoorNotice";
import apiClient from "@/utils/apiClient";
import { Spinner } from "@/components/ui/Spinner";
// ── Class color palette ───────────────────────────────────────────────────────
const CLASS_COLORS = [
  { bg: "#dbeafe", border: "#3b82f6", text: "#1e3a8a" },
  { bg: "#dcfce7", border: "#22c55e", text: "#14532d" },
  { bg: "#fef9c3", border: "#eab308", text: "#713f12" },
  { bg: "#fce7f3", border: "#ec4899", text: "#831843" },
  { bg: "#ede9fe", border: "#8b5cf6", text: "#4c1d95" },
  { bg: "#ffedd5", border: "#f97316", text: "#7c2d12" },
  { bg: "#cffafe", border: "#06b6d4", text: "#164e63" },
  { bg: "#f0fdf4", border: "#86efac", text: "#166534" },
  { bg: "#fdf2f8", border: "#c084fc", text: "#6b21a8" },
  { bg: "#fef2f2", border: "#f87171", text: "#991b1b" },
];

const getClassColor = (classColorMap, classBaseId) => {
  if (!classBaseId) return null;
  if (!classColorMap[classBaseId]) {
    const idx = Object.keys(classColorMap).length % CLASS_COLORS.length;
    classColorMap[classBaseId] = CLASS_COLORS[idx];
  }
  return classColorMap[classBaseId];
};

// ── Metric Chip Sub-component ─────────────────────────────────────────────────
const MetricChip = ({ icon: Icon, label, value, tone }) => (
  <div
    style={{
      ...styles.metricChip,
      ...(tone === "accent" ? styles.metricChipAccent : {}),
    }}
  >
    <div
      style={{
        ...styles.metricIconWrap,
        ...(tone === "accent" ? styles.metricIconWrapAccent : {}),
      }}
    >
      <Icon size={16} strokeWidth={2.25} />
    </div>
    <div style={styles.metricTextWrap}>
      <span style={styles.metricValue}>{value || 0}</span>
      <span style={styles.metricLabel}>{label}</span>
    </div>
  </div>
);

// ── Main AssignStudentTab Component ───────────────────────────────────────────
const AssignStudentTab = () => {
  const { activeYear } = useSchedule();
  const [examId, setExamId] = useState("");
  const [shiftId, setShiftId] = useState("");
  const [roomId, setRoomId] = useState("");

  const [examOptions, setExamOptions] = useState([]);
  const [shiftOptions, setShiftOptions] = useState([]);
  const [roomOptions, setRoomOptions] = useState([]);
  const [classOptions, setClassOptions] = useState([]);
  const [shiftPlans, setShiftPlans] = useState([]);
  const [classList, setClassList] = useState([]);
  const [allStudents, setAllStudents] = useState([]);
  const [schoolInfo, setSchoolInfo] = useState({
    name: "SCHOOL NAME",
    address: "ADDRESS",
  });
  const [examDates, setExamDates] = useState([]);

  const [allocation, setAllocation] = useState({});
  const [globallyAssignedIds, setGloballyAssignedIds] = useState(new Set());
  const [eligibleStudentIds, setEligibleStudentIds] = useState(new Set());
  const [eligibleStudentsLoaded, setEligibleStudentsLoaded] = useState(false);
  const [roomDetailsCounts, setRoomDetailsCounts] = useState({});
  const [isNameDefinedMode, setIsNameDefinedMode] = useState(false);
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

  // ── Advanced Features State ────────────────────────────────────────────────
  const [autoFillStrategy, setAutoFillStrategy] = useState("interleaved"); // 'interleaved' | 'sequential' | 'random'
  const [showStrategyModal, setShowStrategyModal] = useState(false);
  const [batchAssigning, setBatchAssigning] = useState(false);

  // ── Studio Sidebar & Quick Assign State ─────────────────────────────────────
  const [sidebarTab, setSidebarTab] = useState("roster"); // 'roster' | 'quotas' | 'rooms'
  const [showStudioSidebar, setShowStudioSidebar] = useState(true);
  const [activeSeatPicker, setActiveSeatPicker] = useState(null); // { seatKey, seatLabel, benchNumber, slot }
  const [pickerSearch, setPickerSearch] = useState("");
  const [pickerClassFilter, setPickerClassFilter] = useState("");
  const [sidebarSearch, setSidebarSearch] = useState("");
  const [sidebarClassFilter, setSidebarClassFilter] = useState("");
  const [showExportMenu, setShowExportMenu] = useState(false);
  const exportDropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (
        exportDropdownRef.current &&
        !exportDropdownRef.current.contains(e.target)
      ) {
        setShowExportMenu(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // ── Swap mode state ───────────────────────────────────────────────────────
  const [swapMode, setSwapMode] = useState(false);
  const [swapSource, setSwapSource] = useState(null); // seatKey string

  // ── Expanded seat plan view ───────────────────────────────────────────────
  const [expandedView, setExpandedView] = useState(false);

  // ── Detail panel (draggable quota tracker) ────────────────────────────────
  const [showDetailPanel, setShowDetailPanel] = useState(false);
  const [panelPos, setPanelPos] = useState({ x: 80, y: 160 });
  const detailPanelRef = useRef(null);
  const dragRef = useRef(null); // tracks drag origin

  // ── Color map (built at render time, stable per session via ref) ──────────
  const classColorMapRef = useRef({});

  const [previewType, setPreviewType] = useState(null);
  const [previewHtml, setPreviewHtml] = useState("");
  const [previewBlobUrl, setPreviewBlobUrl] = useState(null);
  const [previewSearchTerm, setPreviewSearchTerm] = useState("");
  const [generating, setGenerating] = useState(false);
  const [downloading, setDownloading] = useState(false);

  // Conversion helper: AD to BS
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

  const assets = {
    seats: "/assets/illustrations/seats.png",
    students: "/assets/illustrations/students.png",
    allocated: "/assets/illustrations/allocated.png",
    remaining: "/assets/illustrations/remaining.png",
  };
  // NOTE: illustrations retired in this redesign (replaced by icon-based metric chips).
  // `assets` kept here only in case other parts of the app import it from this file;
  // safe to delete if unused elsewhere.

  // ── Initial Data Load ─────────────────────────────────────────────────────
  useEffect(() => {
    (async () => {
      try {
        const [eRes, sRes, cRes, stRes, configRes, clRes] = await Promise.all([
          apiClient.get(`/api/exam-types?academic_year=${activeYear || ""}`),
          apiClient.get('/api/exam-shifts'),
          apiClient.get('/api/students/active-pairings'),
          apiClient.get('/api/students'),
          apiClient.get('/api/config/school_info'),
          apiClient.get('/api/classes'),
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

  // ── Load Rooms + globally assigned + room details ─────────────────────────
  useEffect(() => {
    if (!examId || !shiftId) {
      setRoomOptions([]);
      setRoomId("");
      setGloballyAssignedIds(new Set());
      setRoomDetailsCounts({});
      setIsNameDefinedMode(false);
      return;
    }
    (async () => {
      try {
        const [rooms, ids, details] = await Promise.all([
          apiClient.get(`/api/exam-seat-plan/exam-rooms-full?exam_id=${examId}&shift_id=${shiftId}`),
          apiClient.get(`/api/exam-seat-plan/exam-allocated-students?exam_id=${examId}&shift_id=${shiftId}`),
          apiClient.get(`/api/exam-seat-plan/room-details?exam_id=${examId}&shift_id=${shiftId}`),
        ]);
        setRoomOptions(
          rooms.filter((r) => {
            const type = r.layout_type?.toLowerCase().trim();
            return type !== "blank" && type !== "blank room";
          }),
        );
        setGloballyAssignedIds(new Set(ids));
        const counts = {};
        if (Array.isArray(details) && details.length > 0) {
          details.forEach((d) => {
            if (!counts[d.room_id]) counts[d.room_id] = {};
            counts[d.room_id][d.class_section_id] = d.student_count;
          });
        }
        setRoomDetailsCounts(counts);
      } catch (err) {
        console.error("Rooms load failed");
      }
    })();
  }, [examId, shiftId]);

  // ── Load Shift Plans ──────────────────────────────────────────────────────
  useEffect(() => {
    if (!examId) {
      setShiftPlans([]);
      return;
    }
    (async () => {
      try {
        const data = await apiClient.get(`/api/exam-seat-plan/shift-plans?exam_id=${examId}`);
        setShiftPlans(data);
      } catch (err) {
        console.error(err);
      }
    })();
  }, [examId]);

  // ── Load Eligible Students ────────────────────────────────────────────────
  useEffect(() => {
    if (!examId || !shiftId) {
      setEligibleStudentIds(new Set());
      setEligibleStudentsLoaded(false);
      return;
    }
    (async () => {
      setEligibleStudentsLoaded(false);
      try {
        const rows = await apiClient.get(`/api/exam-seat-plan/exam-eligible-students?exam_id=${examId}&shift_id=${shiftId}`);
        window.dispatchEvent(new Event("erp_data_changed"));
        setEligibleStudentIds(
          new Set(rows.map((s) => s.id?.toString()).filter(Boolean)),
        );
      } catch (err) {
        setEligibleStudentIds(new Set());
      } finally {
        setEligibleStudentsLoaded(true);
      }
    })();
  }, [examId, shiftId]);

  // ── Auto-detect Name Defined mode for the SELECTED room only ──────────────
  // (previously this was forced on if ANY room in the exam/shift had quotas,
  // which incorrectly blocked Auto-Fill on rooms with no quotas of their own)
  useEffect(() => {
    if (!roomId) {
      setIsNameDefinedMode(false);
      return;
    }
    const roomHasQuotas = !!(
      roomDetailsCounts[roomId] &&
      Object.keys(roomDetailsCounts[roomId]).length > 0
    );
    setIsNameDefinedMode(roomHasQuotas);
  }, [roomId, roomDetailsCounts]);

  // ── Load Allocation for selected room ─────────────────────────────────────
  useEffect(() => {
    if (!roomId) {
      setAllocation({});
      setSwapSource(null);
      setSwapMode(false);
      return;
    }
    (async () => {
      setLoadingAllocation(true);
      try {
        const data = await apiClient.get(`/api/exam-seat-plan/exam-room-allocations?room_id=${roomId}`);
        setAllocation(data);
      } catch (err) {
        setAllocation({});
      } finally {
        setLoadingAllocation(false);
      }
    })();
  }, [roomId]);

  // ── Derived ───────────────────────────────────────────────────────────────
  const filteredClassOptions = useMemo(() => {
    if (!shiftId || shiftPlans.length === 0) return classOptions;
    const currentPlan = shiftPlans.find(
      (p) => p.shift_id.toString() === shiftId.toString(),
    );
    if (!currentPlan || !currentPlan.class_ids) return classOptions;
    return classOptions.filter((c) =>
      currentPlan.class_ids.includes(c.class_id),
    );
  }, [classOptions, shiftId, shiftPlans]);

  const selectedRoomDetails = useMemo(() => {
    if (!roomId) return {};
    return roomDetailsCounts[roomId] || {};
  }, [roomDetailsCounts, roomId]);

  // ── O(1) Fast Lookups for High-Performance Rendering ──────────────────────
  const studentsById = useMemo(() => {
    const map = new Map();
    for (let i = 0; i < allStudents.length; i++) {
      map.set(String(allStudents[i].id), allStudents[i]);
    }
    return map;
  }, [allStudents]);

  const classOptionsByValue = useMemo(() => {
    const map = new Map();
    for (let i = 0; i < classOptions.length; i++) {
      map.set(classOptions[i].value, classOptions[i]);
    }
    return map;
  }, [classOptions]);

  const shiftClassValuesSet = useMemo(() => {
    return new Set(filteredClassOptions.map((c) => c.value));
  }, [filteredClassOptions]);

  // ── Count already-saved students per class-section pairing in this room ──
  // Keyed by pairing_id (matches selectedRoomDetails keys)
  const savedCountByPairingId = useMemo(() => {
    const counts = {};
    Object.values(allocation).forEach((seat) => {
      if (!seat.student_id || !seat.class_id) return;
      const opt = classOptionsByValue.get(seat.class_id);
      if (!opt || !opt.pairing_id) return;
      counts[opt.pairing_id] = (counts[opt.pairing_id] || 0) + 1;
    });
    return counts;
  }, [allocation, classOptionsByValue]);

  const classValueToSectionMap = useMemo(() => {
    const map = {};
    classOptions.forEach((opt) => {
      if (opt.value && opt.pairing_id) map[opt.value] = opt.pairing_id;
    });
    return map;
  }, [classOptions]);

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

  // ── Memoized Unassigned Roster List for Studio Sidebar (O(N) single pass) ──
  const unassignedRosterList = useMemo(() => {
    if (!showStudioSidebar || sidebarTab !== "roster") return [];
    const q = (sidebarSearch || "").trim().toLowerCase();
    const list = [];
    for (let i = 0; i < allStudents.length; i++) {
      const s = allStudents[i];
      if (usedStudentIds.has(s.id.toString())) continue;
      if (eligibleStudentsLoaded && !eligibleStudentIds.has(s.id?.toString()))
        continue;

      const sClassVal = `${s.class_id}_${s.section_id || ""}`;
      if (sidebarClassFilter) {
        if (sClassVal !== sidebarClassFilter) continue;
      } else if (
        shiftClassValuesSet.size > 0 &&
        !shiftClassValuesSet.has(sClassVal)
      ) {
        continue;
      }

      if (q) {
        const name = `${s.first_name || ""} ${s.last_name || ""}`.toLowerCase();
        const roll = String(s.roll_no || "").toLowerCase();
        const sym = String(s.symbol_no || s.exam_symbol || "").toLowerCase();
        if (!name.includes(q) && !roll.includes(q) && !sym.includes(q))
          continue;
      }
      list.push(s);
    }
    return list;
  }, [
    allStudents,
    usedStudentIds,
    eligibleStudentsLoaded,
    eligibleStudentIds,
    sidebarClassFilter,
    shiftClassValuesSet,
    sidebarSearch,
    showStudioSidebar,
    sidebarTab,
  ]);

  // ── Memoized Picker Candidates for Quick Assign Popover (O(N) single pass) ─
  const pickerCandidates = useMemo(() => {
    if (!activeSeatPicker) return [];
    const q = (pickerSearch || "").trim().toLowerCase();
    const list = [];
    for (let i = 0; i < allStudents.length; i++) {
      const s = allStudents[i];
      if (usedStudentIds.has(s.id.toString())) continue;
      if (eligibleStudentsLoaded && !eligibleStudentIds.has(s.id?.toString()))
        continue;

      const sClassVal = `${s.class_id}_${s.section_id || ""}`;
      if (pickerClassFilter) {
        if (sClassVal !== pickerClassFilter) continue;
      } else if (
        shiftClassValuesSet.size > 0 &&
        !shiftClassValuesSet.has(sClassVal)
      ) {
        continue;
      }

      if (q) {
        const name = `${s.first_name || ""} ${s.last_name || ""}`.toLowerCase();
        const roll = String(s.roll_no || "").toLowerCase();
        const sym = String(s.symbol_no || s.exam_symbol || "").toLowerCase();
        if (!name.includes(q) && !roll.includes(q) && !sym.includes(q))
          continue;
      }
      list.push(s);
    }
    return list;
  }, [
    activeSeatPicker,
    allStudents,
    usedStudentIds,
    eligibleStudentsLoaded,
    eligibleStudentIds,
    pickerClassFilter,
    shiftClassValuesSet,
    pickerSearch,
  ]);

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

  // ── Color legend (stable across renders) ─────────────────────────────────
  const colorLegend = useMemo(() => {
    const map = classColorMapRef.current;
    // Pre-seed colors for current filtered classes
    filteredClassOptions.forEach((opt) => {
      getClassColor(map, opt.class_id);
    });
    return filteredClassOptions.map((opt) => ({
      label: opt.label,
      color: getClassColor(map, opt.class_id),
    }));
  }, [filteredClassOptions]);

  // ── Auto-open/close detail panel with Name Defined mode ──────────────────
  useEffect(() => {
    if (
      isNameDefinedMode &&
      roomId &&
      Object.keys(selectedRoomDetails).length > 0
    ) {
      setShowDetailPanel(true);
    } else if (!isNameDefinedMode) {
      setShowDetailPanel(false);
    }
  }, [isNameDefinedMode, roomId, selectedRoomDetails]);

  // ── Handlers ──────────────────────────────────────────────────────────────
  const handleUpdateSeat = (key, data) => {
    // ── Name Defined quota enforcement ──────────────────────────────────────
    // Only check when a student is being assigned (not cleared) in Name Defined mode
    if (isNameDefinedMode && data.student_id && data.class_id) {
      const opt = classOptions.find((c) => c.value === data.class_id);
      if (
        opt &&
        opt.pairing_id &&
        selectedRoomDetails[opt.pairing_id] !== undefined
      ) {
        const quota = selectedRoomDetails[opt.pairing_id];
        // Count current seats for this class-section EXCLUDING the key being updated
        const currentCount = Object.entries(allocation).filter(
          ([k, seat]) =>
            k !== key && seat.student_id && seat.class_id === data.class_id,
        ).length;
        if (currentCount >= quota) {
          setAlert({
            show: true,
            title: "Quota Exceeded",
            message: `The quota for ${opt.label} in this room is ${quota} student${quota !== 1 ? "s" : ""}. All ${quota} seat${quota !== 1 ? "s" : ""} are already filled. Adjust Room Details if you need more.`,
            type: "danger",
          });
          return; // block the assignment
        }
      }
    }
    setAllocation((prev) => ({ ...prev, [key]: data }));
  };

  // Helper: Place student into first empty seat in current room
  const handleQuickPlaceStudent = (student) => {
    if (!roomId) {
      setAlert({
        show: true,
        title: "No Room Selected",
        message: "Please select a room first.",
        type: "danger",
      });
      return;
    }

    const slotsCount = selectedRoom?.students_per_bench || 3;
    let targetKey = null;
    let targetLabel = "";

    if (selectedRoom?.layout_type === "Single Side") {
      for (let i = 1; i <= (selectedRoom?.rows_single || 0); i++) {
        for (let slot = 0; slot < slotsCount; slot++) {
          const key = `single-${i}-${slot}`;
          if (!allocation[key]?.student_id) {
            targetKey = key;
            targetLabel = `S${i}-${String.fromCharCode(65 + slot)}`;
            break;
          }
        }
        if (targetKey) break;
      }
    } else {
      const maxRows = Math.max(
        selectedRoom?.rows_left || 0,
        selectedRoom?.rows_right || 0,
      );
      const rightOffset = selectedRoom?.rows_left || 0;
      for (let i = 1; i <= maxRows; i++) {
        if (i <= (selectedRoom?.rows_left || 0)) {
          for (let slot = 0; slot < slotsCount; slot++) {
            const key = `left-${i}-${slot}`;
            if (!allocation[key]?.student_id) {
              targetKey = key;
              targetLabel = `L${i}-${String.fromCharCode(65 + slot)}`;
              break;
            }
          }
        }
        if (targetKey) break;
        if (i <= (selectedRoom?.rows_right || 0)) {
          for (let slot = 0; slot < slotsCount; slot++) {
            const key = `right-${rightOffset + i}-${slot}`;
            if (!allocation[key]?.student_id) {
              targetKey = key;
              targetLabel = `R${i}-${String.fromCharCode(65 + slot)}`;
              break;
            }
          }
        }
        if (targetKey) break;
      }
    }

    if (!targetKey) {
      setAlert({
        show: true,
        title: "Room Full",
        message: "This room has no empty seats remaining.",
        type: "warning",
      });
      return;
    }

    const classVal = `${student.class_id}_${student.section_id || ""}`;
    handleUpdateSeat(targetKey, {
      class_id: classVal,
      student_id: student.id.toString(),
    });
    setAlert({
      show: true,
      title: "Student Placed",
      message: `${student.first_name} placed into seat ${targetLabel}. Remember to save!`,
      type: "success",
    });
  };

  // Click handler for seats: handles swap mode or opens quick assign picker
  const handleSeatClick = (seatKey, seatLabel, benchNumber, slot) => {
    if (swapMode) {
      if (!swapSource) {
        setSwapSource(seatKey);
        return;
      }
      if (swapSource === seatKey) {
        setSwapSource(null);
        return;
      }
      // Do swap
      setAllocation((prev) => {
        const next = { ...prev };
        const a = next[swapSource] || { class_id: "", student_id: "" };
        const b = next[seatKey] || { class_id: "", student_id: "" };
        next[swapSource] = b;
        next[seatKey] = a;
        return next;
      });
      setSwapSource(null);
      return;
    }

    const seatData = allocation[seatKey];
    if (!seatData || !seatData.student_id) {
      setActiveSeatPicker({ seatKey, seatLabel, benchNumber, slot });
      setPickerSearch("");
      setPickerClassFilter("");
    }
  };

  const handleExportExcel = () => {
    if (!selectedRoom) {
      setAlert({
        show: true,
        title: "No Room Selected",
        message: "Please select a room before exporting to Excel.",
        type: "warning",
      });
      return;
    }
    const assignedStudents = Object.entries(allocation)
      .filter(([_, seat]) => seat.student_id)
      .map(([seatKey, seat], idx) => {
        const student = allStudents.find(
          (s) => String(s.id) === String(seat.student_id),
        );
        const classObj = classOptions.find((c) => c.value === seat.class_id);
        return {
          "S.N.": idx + 1,
          "Seat Code": seatKey,
          "Room No.": selectedRoom.room_no,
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

    if (assignedStudents.length === 0) {
      setAlert({
        show: true,
        title: "No Data",
        message: "No allocated students in this room to export.",
        type: "warning",
      });
      return;
    }

    try {
      const ws = XLSX.utils.json_to_sheet(assignedStudents);

      // Auto-fit column widths
      ws["!cols"] = [
        { wch: 6 }, // S.N.
        { wch: 16 }, // Seat Code
        { wch: 12 }, // Room No.
        { wch: 28 }, // Student Name
        { wch: 22 }, // Class / Section
        { wch: 10 }, // Roll No.
        { wch: 14 }, // Symbol No.
      ];

      const wb = XLSX.utils.book_new();
      const safeRoomName = `Room_${selectedRoom.room_no}`
        .replace(/[:\\/?*\[\]]/g, "")
        .substring(0, 31);
      XLSX.utils.book_append_sheet(wb, ws, safeRoomName);

      const wbout = XLSX.write(wb, { bookType: "xlsx", type: "array" });
      const blob = new Blob([wbout], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute(
        "download",
        `Room_${selectedRoom.room_no}_Seat_Allocation.xlsx`,
      );
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    } catch (err) {
      console.error("Excel export error:", err);
      setAlert({
        show: true,
        title: "Export Error",
        message: "Failed to download Excel file. Please try again.",
        type: "danger",
      });
    }
  };

  // ── Auto-fill: INTERLEAVED Left/Right rows ────────────────────────────────
  const handleAutoFill = () => {
    if (!selectedRoom || filteredClassOptions.length === 0) {
      setAlert({
        show: true,
        title: "Notice",
        message: "No classes available for this shift.",
        type: "danger",
      });
      return;
    }

    if (
      isNameDefinedMode &&
      (!selectedRoomDetails || Object.keys(selectedRoomDetails).length === 0)
    ) {
      setAlert({
        show: true,
        title: "Name Defined data missing",
        message:
          "No Room Details counts defined for this room. Set room targets in Room Details or turn off Name Defined mode.",
        type: "danger",
      });
      return;
    }

    // Group available students by class-section value
    const availableStudentsByClassValue = {};
    filteredClassOptions.forEach((opt) => {
      const [cId, sId] = opt.value.split("_");
      const students = allStudents.filter((s) => {
        const matchesClass = s.class_id?.toString() === cId;
        const matchesSection =
          s.section_id?.toString() === sId || (!sId && !s.section_id);
        const isAvailable = !usedStudentIds.has(s.id.toString());
        const isEligible =
          !eligibleStudentsLoaded || eligibleStudentIds.has(s.id?.toString());
        const alreadyInRoom = currentRoomStudentIds.has(s.id.toString());
        return (
          matchesClass &&
          matchesSection &&
          isAvailable &&
          isEligible &&
          !alreadyInRoom
        );
      });
      if (students.length > 0) {
        availableStudentsByClassValue[opt.value] = students;
      }
    });

    // Sort or shuffle students according to selected strategy
    Object.keys(availableStudentsByClassValue).forEach((clsKey) => {
      const list = availableStudentsByClassValue[clsKey];
      if (autoFillStrategy === "random") {
        for (let i = list.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [list[i], list[j]] = [list[j], list[i]];
        }
      } else {
        // Sequential roll number sort
        list.sort((a, b) => {
          const rA = parseInt(a.roll_no, 10);
          const rB = parseInt(b.roll_no, 10);
          if (!isNaN(rA) && !isNaN(rB)) return rA - rB;
          return String(a.roll_no || "").localeCompare(String(b.roll_no || ""));
        });
      }
    });

    const classesWithStudents = Object.keys(availableStudentsByClassValue);
    if (classesWithStudents.length === 0) {
      setAlert({
        show: true,
        title: "Notice",
        message: "No available students left for the selected shift classes.",
        type: "danger",
      });
      return;
    }

    // ── Build seat key order ─────────────────────────────────
    const emptySeatKeys = [];
    const slotsCount = selectedRoom.students_per_bench || 3;

    if (selectedRoom.layout_type === "Single Side") {
      for (let i = 1; i <= (selectedRoom.rows_single || 0); i++) {
        for (let slot = 0; slot < slotsCount; slot++) {
          const key = `single-${i}-${slot}`;
          if (!allocation[key]?.student_id) emptySeatKeys.push(key);
        }
      }
    } else {
      // INTERLEAVED: left-1 slots → right-1 slots → left-2 slots → right-2 slots ...
      const maxRows = Math.max(
        selectedRoom.rows_left || 0,
        selectedRoom.rows_right || 0,
      );
      const leftOffset = 0;
      const rightOffset = selectedRoom.rows_left || 0;
      for (let i = 1; i <= maxRows; i++) {
        if (i <= (selectedRoom.rows_left || 0)) {
          for (let slot = 0; slot < slotsCount; slot++) {
            const key = `left-${i}-${slot}`;
            if (!allocation[key]?.student_id) emptySeatKeys.push(key);
          }
        }
        if (i <= (selectedRoom.rows_right || 0)) {
          for (let slot = 0; slot < slotsCount; slot++) {
            const key = `right-${rightOffset + i}-${slot}`;
            if (!allocation[key]?.student_id) emptySeatKeys.push(key);
          }
        }
      }
    }

    if (emptySeatKeys.length === 0) {
      setAlert({
        show: true,
        title: "Notice",
        message: "Room is already full.",
        type: "danger",
      });
      return;
    }

    const newAllocation = { ...allocation };
    const requestedClassCounts = {};
    const currentClassCounts = {};

    filteredClassOptions.forEach((opt) => {
      const classValue = opt.value;
      const pairingId = opt.pairing_id;
      const currentCount = Object.values(allocation).filter(
        (seat) => seat.class_id === classValue && seat.student_id,
      ).length;
      currentClassCounts[classValue] = currentCount;
      if (isNameDefinedMode && pairingId) {
        requestedClassCounts[classValue] = selectedRoomDetails[pairingId] || 0;
      }
    });

    const fillList = classesWithStudents
      .map((clsKey) => ({
        classValue: clsKey,
        remaining: isNameDefinedMode
          ? Math.max(
              (requestedClassCounts[clsKey] || 0) - currentClassCounts[clsKey],
              0,
            )
          : availableStudentsByClassValue[clsKey]?.length || 0,
      }))
      .filter((item) => item.remaining > 0);

    if (isNameDefinedMode && fillList.every((item) => item.remaining === 0)) {
      setAlert({
        show: true,
        title: "Room Details allocation met",
        message:
          "All defined room details seats are already assigned for this room.",
        type: "success",
      });
      return;
    }

    const getAdjacentSeatKeys = (seatKey) => {
      const [side, benchStr, slotStr] = seatKey.split("-");
      const benchNum = parseInt(benchStr, 10);
      const slotNum = parseInt(slotStr, 10);
      const adjacent = [];
      if (slotNum > 0) adjacent.push(`${side}-${benchNum}-${slotNum - 1}`);
      if (slotNum < slotsCount - 1)
        adjacent.push(`${side}-${benchNum}-${slotNum + 1}`);
      adjacent.push(`${side}-${benchNum - 1}-${slotNum}`);
      adjacent.push(`${side}-${benchNum + 1}-${slotNum}`);
      return adjacent;
    };

    const getBaseClass = (classValue) => classValue?.split("_")[0] || "";

    for (const key of emptySeatKeys) {
      if (fillList.length === 0) break;

      const neighborBaseClasses = getAdjacentSeatKeys(key)
        .map((adjKey) => newAllocation[adjKey]?.class_id)
        .filter(Boolean)
        .map(getBaseClass);

      const rankedCandidates = fillList
        .map((item, index) => ({
          ...item,
          index,
          baseClass: getBaseClass(item.classValue),
          students: availableStudentsByClassValue[item.classValue] || [],
        }))
        .filter((item) => item.students.length > 0)
        .sort((a, b) => {
          // If interleaved strategy, avoid neighbor class conflicts
          if (autoFillStrategy === "interleaved") {
            const aConflict = neighborBaseClasses.includes(a.baseClass) ? 1 : 0;
            const bConflict = neighborBaseClasses.includes(b.baseClass) ? 1 : 0;
            if (aConflict !== bConflict) return aConflict - bConflict;
          }
          return b.remaining - a.remaining;
        });

      if (rankedCandidates.length === 0) break;

      const chosen = rankedCandidates[0];
      const student = chosen.students.shift();
      if (!student) break;

      newAllocation[key] = {
        class_id: chosen.classValue,
        student_id: student.id.toString(),
      };
      fillList[chosen.index].remaining -= 1;
      if (fillList[chosen.index].remaining === 0) {
        fillList.splice(chosen.index, 1);
      }
    }

    setAllocation(newAllocation);
    setAlert({
      show: true,
      title: "Success",
      message: `Auto-filled seats using ${autoFillStrategy} pattern. Remember to save!`,
      type: "success",
    });
  };

  // ── Batch Auto-Assign across all rooms in shift ───────────────────────────
  const handleBatchAutoAssign = async () => {
    if (!examId || !shiftId) {
      setAlert({
        show: true,
        title: "Selection Missing",
        message: "Please select both Exam and Shift first.",
        type: "danger",
      });
      return;
    }

    setBatchAssigning(true);
    try {
      const data = await apiClient.post('/api/exam-seat-plan/auto-assign', {
        exam_id: examId,
        shift_id: shiftId,
        strategy: autoFillStrategy,
      });

      window.dispatchEvent(new Event("erp_data_changed"));
      setAlert({
        show: true,
        title: "Batch Allocation Complete",
        message:
          data.message ||
          `Successfully distributed students across all rooms.`,
        type: "success",
      });

      // Refresh global allocations, room options (counters), and active room
      const [ids, rooms] = await Promise.all([
        apiClient.get(`/api/exam-seat-plan/exam-allocated-students?exam_id=${examId}&shift_id=${shiftId}`),
        apiClient.get(`/api/exam-seat-plan/exam-rooms-full?exam_id=${examId}&shift_id=${shiftId}`),
      ]);

      setGloballyAssignedIds(new Set(ids));
      setRoomOptions(
        rooms.filter((r) => {
          const type = r.layout_type?.toLowerCase().trim();
          return type !== "blank" && type !== "blank room";
        }),
      );

      if (roomId) {
        const roomAlloc = await apiClient.get(`/api/exam-seat-plan/exam-room-allocations?room_id=${roomId}`);
        setAllocation(roomAlloc);
      }
    } catch (err) {
      setAlert({
        show: true,
        title: "Error",
        message: err?.message || "Connection or server error occurred.",
        type: "danger",
      });
    } finally {
      setBatchAssigning(false);
    }
  };

  const handleSave = async () => {
    if (!roomId) return;
    try {
      await apiClient.post('/api/exam-seat-plan/exam-room-allocations', { room_id: roomId, allocations: allocation });
      window.dispatchEvent(new Event("erp_data_changed"));
      setAlert({
        show: true,
        title: "Success",
        message: "Allocation saved!",
        type: "success",
      });
      const ids = await apiClient.get(`/api/exam-seat-plan/exam-allocated-students?exam_id=${examId}&shift_id=${shiftId}`);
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

  // ── Report Builder ────────────────────────────────────────────────────────
  const buildReportHTML = (type, filter = "", dates = []) => {
    const assignedStudents = Object.values(allocation)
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
          registrationNo: student ? student.registration_no : "",
          symbolNo: student
            ? student.symbol_no || student.exam_symbol || ""
            : "",
        };
      });

    const filteredStudents = assignedStudents.filter(
      (s) =>
        s.name.toLowerCase().includes(filter.toLowerCase()) ||
        s.rollNo?.toString().includes(filter) ||
        s.symbolNo?.toString().includes(filter),
    );

    // Common school header text
    const schoolNameText =
      schoolInfo.name || "Suhani Secondary Boarding School";
    const schoolAddressText = schoolInfo.address || "Koteshwor-32, Kathmandu";
    const examLabelText =
      selectedExam?.label || "Second Terminal Examination 2080";
    const shiftLabelText = selectedShift?.label || "Day Shift";
    const roomNumberText = selectedRoom?.room_no
      ? selectedRoom.room_no.replace("Room No. ", "")
      : "Room 1";

    // ── 1. ATTENDANCE SHEET (matches user design media_1788772926441.png) ─────
    if (type === "attendance") {
      return buildAttendanceSheetHTML({
        students: filteredStudents,
        dates,
        exam: selectedExam,
        shift: selectedShift,
        room: selectedRoom,
        roomLabel: (() => {
          const cVal = selectedRoom?.class_section_id?.toString();
          const match = classOptions.find(
            (c) => c.value === cVal || c.pairing_id === cVal,
          );
          return match ? match.label : "";
        })(),
        schoolName: schoolNameText,
        schoolAddress: schoolAddressText,
        adToBs,
      });
    }

    // ── 2. STUDENT SEATING LIST ───────────────────────────────────────────────
    if (type === "list") {
      return buildStudentSeatingListHTML({
        roomsData: [
          {
            room: selectedRoom,
            students: filteredStudents,
          },
        ],
        exam: selectedExam,
        shift: selectedShift,
        classOptions,
        allStudents,
      });
    }

    // ── 3. ROOM FLOOR LAYOUT ──────────────────────────────────────────────────
    if (type === "layout") {
      return buildRoomFloorLayoutHTML({
        roomsData: [{ room: selectedRoom, allocations: allocation }],
        classOptions,
        allStudents,
        exam: selectedExam,
        shift: selectedShift,
        schoolName: schoolNameText,
        schoolAddress: schoolAddressText,
      });
    }

    // ── 4. DESK STICKERS ──────────────────────────────────────────────────────
    if (type === "stickers") {
      return buildDeskStickersHTML({
        roomsData: [{ room: selectedRoom, students: filteredStudents }],
        exam: selectedExam,
        schoolName: schoolNameText,
      });
    }

    // ── 5. EXAMINATION ROOM NOTICE / DOOR NOTICE ─────
    if (type === "door-notice") {
      return buildDoorNoticeHTML({
        roomsData: [{ room: selectedRoom, allocations: allocation }],
        exam: selectedExam,
        shift: selectedShift,
        classOptions,
        allStudents,
        schoolName: schoolNameText,
        schoolAddress: schoolAddressText,
      });
    }

    return `<html><body>[ Format for ${type} ]</body></html>`;
  };

  const generateReport = async (type, filter = "") => {
    if (!selectedRoom) {
      setAlert({
        show: true,
        title: "No Room Selected",
        message: "Please select an examination room first.",
        type: "warning",
      });
      return;
    }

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
          console.error("Failed fetching exam period config", e);
        }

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
        } else {
          try {
            const scheduleData = await apiClient.get(`/api/exam-schedules/report?exam_type_id=${examId}`);
            dates = [...new Set(scheduleData.map((s) => s.exam_date))].sort();
          } catch (e) {
            console.error("Failed fetching exam schedules", e);
          }
        }

        if (dates.length === 0) {
          dates = [new Date().toISOString().split("T")[0]];
        }
      }

      const htmlContent = buildReportHTML(type, searchFilter, dates);
      setPreviewHtml(htmlContent);

      const blob = new Blob([htmlContent], { type: "text/html;charset=utf-8" });
      if (previewBlobUrl) URL.revokeObjectURL(previewBlobUrl);
      const url = URL.createObjectURL(blob);
      setPreviewBlobUrl(url);
    } catch (err) {
      console.error("Report Preview Generation Error:", err);
      setAlert({
        show: true,
        title: "Generation Error",
        message: "Could not generate report preview: " + (err?.message || ""),
        type: "danger",
      });
    } finally {
      setGenerating(false);
    }
  };

  const handlePrintPreview = () => {
    const frame = document.getElementById("assign-report-preview-frame");
    if (frame && frame.contentWindow) {
      frame.contentWindow.focus();
      frame.contentWindow.print();
    } else {
      window.print();
    }
  };

  const handleDownloadPdf = async () => {
    if (!previewHtml) return;
    setDownloading(true);
    const isLandscape =
      previewType === "attendance" ||
      previewType === "layout";
    const pdfFormat = previewType === "list" ? "a5" : "a4";

    const container = document.createElement("div");
    container.style.position = "fixed";
    container.style.left = "-9999px";
    container.style.top = "0";
    container.style.width = isLandscape ? "297mm" : pdfFormat === "a5" ? "148.5mm" : "210mm";
    container.style.zIndex = "-99999";
    container.style.background = "#fff";
    container.innerHTML = previewHtml;
    document.body.appendChild(container);

    try {
      await html2pdf()
        .set({
          margin:
            previewType === "list"
              ? 6
              : previewType === "stickers"
                ? 4
                : previewType === "door-notice"
                  ? 8
                  : 6.35,
          filename: `exam_${previewType}_${selectedRoom?.room_no || "Room"}_${Date.now()}.pdf`,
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
      console.error("PDF Download error:", err);
      setAlert({
        show: true,
        title: "Download Error",
        message: "Failed to download PDF: " + (err?.message || ""),
        type: "danger",
      });
    } finally {
      if (container.parentNode) {
        container.parentNode.removeChild(container);
      }
      setDownloading(false);
    }
  };

  const closePreview = () => {
    if (previewBlobUrl) URL.revokeObjectURL(previewBlobUrl);
    setPreviewBlobUrl(null);
    setPreviewHtml("");
    setPreviewType(null);
    setPreviewSearchTerm("");
    setDownloading(false);
  };

  // ── Bench Renderer ────────────────────────────────────────────────────────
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
          margin: isVertical ? "0 auto 16px auto" : "0 0 16px 0",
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
              ? "Left side"
              : ""}
          </div>
          <div style={{ ...styles.headerLabelCenter, textAlign: "center" }}>
            Bench {benchNumber}
          </div>
          <div style={styles.headerLabelRight}>
            {isFirstRow &&
            !isVertical &&
            (side === "right" || side === "single")
              ? "Right side"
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

            const hasConflict = (() => {
              if (!seatData.class_id || !seatData.student_id) return false;
              const myCId = seatData.class_id.split("_")[0];
              const checkKey = (k) => {
                if (
                  !allocation[k] ||
                  !allocation[k].class_id ||
                  !allocation[k].student_id
                )
                  return false;
                return allocation[k].class_id.split("_")[0] === myCId;
              };
              if (slot > 0 && checkKey(`${side}-${benchNumber}-${slot - 1}`))
                return true;
              if (
                slot < slotsCount - 1 &&
                checkKey(`${side}-${benchNumber}-${slot + 1}`)
              )
                return true;
              if (checkKey(`${side}-${benchNumber - 1}-${slot}`)) return true;
              if (checkKey(`${side}-${benchNumber + 1}-${slot}`)) return true;
              return false;
            })();

            // ── Color coding ──────────────────────────────────────────────
            const baseClassId = seatData.class_id
              ? seatData.class_id.split("_")[0]
              : null;
            const classColor = seatData.student_id
              ? getClassColor(classColorMapRef.current, baseClassId)
              : null;

            // ── Swap highlighting ─────────────────────────────────────────
            const isSwapSelected = swapMode && swapSource === seatKey;

            let slotBg = "#fff";
            let slotBorder = "1.5px solid #cbd5e1";
            if (classColor && seatData.student_id) {
              slotBg = classColor.bg;
              slotBorder = `1.5px solid ${classColor.border}`;
            }
            if (hasConflict) {
              slotBg = "#fef2f2";
              slotBorder = "2px solid #dc2626";
            }
            if (isSwapSelected) {
              slotBg = "#fffbeb";
              slotBorder = "2px solid #d97706";
            }

            const slotStyle = {
              ...styles.seatSlot,
              background: slotBg,
              border: slotBorder,
              cursor: swapMode ? "pointer" : "default",
              outline: isSwapSelected ? "2px solid #f59e0b" : "none",
              outlineOffset: "-2px",
              position: "relative",
            };

            // Symbol number lookup — O(1) Map
            const studentObj = seatData.student_id
              ? studentsById.get(String(seatData.student_id))
              : null;
            const symbolNo = studentObj
              ? studentObj.symbol_no || studentObj.exam_symbol || ""
              : "";

            const seatLabel = `${side === "left" ? "L" : side === "right" ? "R" : "S"}${benchNumber}-${String.fromCharCode(65 + slot)}`;

            if (!seatData.student_id) {
              return (
                <div
                  key={slot}
                  onClick={() =>
                    handleSeatClick(seatKey, seatLabel, benchNumber, slot)
                  }
                  style={{
                    ...styles.seatCardEmpty,
                    ...(isSwapSelected ? styles.seatCardSwapTarget : {}),
                  }}
                  title={`Bench ${benchNumber}, Seat ${slot + 1} (${seatLabel}): Click to assign student`}
                >
                  <div style={styles.seatCardEmptyHeader}>
                    <span style={styles.seatCodeBadge}>{seatLabel}</span>
                    <span style={styles.seatEmptyDot} />
                  </div>
                  <div style={styles.seatCardEmptyBody}>
                    <Armchair size={17} strokeWidth={1.75} color="#94a3b8" />
                    <span style={styles.seatEmptyLabel}>+ Empty</span>
                  </div>
                </div>
              );
            }

            const classObj = classOptionsByValue.get(seatData.class_id);
            const classLabel = classObj ? classObj.label : "Class";
            const studentName = studentObj
              ? `${studentObj.first_name} ${studentObj.last_name}`
              : "Student";
            const initials = studentObj
              ? `${studentObj.first_name?.[0] || ""}${studentObj.last_name?.[0] || ""}`.toUpperCase()
              : "ST";
            const rollNo = studentObj?.roll_no
              ? `Roll: ${studentObj.roll_no}`
              : "";

            return (
              <div
                key={slot}
                onClick={() =>
                  handleSeatClick(seatKey, seatLabel, benchNumber, slot)
                }
                style={{
                  ...styles.seatCardOccupied,
                  background: classColor ? classColor.bg : "#f8fafc",
                  border: `1.5px solid ${hasConflict ? "#f87171" : isSwapSelected ? "#f59e0b" : classColor?.border || "#cbd5e1"}`,
                  boxShadow: isSwapSelected
                    ? "0 0 0 2px #f59e0b, 0 4px 12px rgba(245,158,11,0.2)"
                    : "0 1px 3px rgba(15,23,42,0.06)",
                }}
                title={`${studentName} (${classLabel}) · Bench ${benchNumber}, Seat ${slot + 1}`}
              >
                {/* Header: Seat Code + Class Pill + Hover Quick Actions */}
                <div style={styles.seatCardHeader}>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "5px",
                      overflow: "hidden",
                    }}
                  >
                    <span style={styles.seatCodeBadge}>{seatLabel}</span>
                    <span
                      style={{
                        ...styles.seatClassPill,
                        background: classColor ? classColor.border : "#64748b",
                        color: "#fff",
                      }}
                    >
                      {classLabel}
                    </span>
                  </div>
                  <div style={styles.seatActionsRow}>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSwapMode(true);
                        setSwapSource(seatKey);
                      }}
                      style={styles.seatMiniBtn}
                      title="Swap this seat"
                    >
                      <ArrowLeftRight size={11} color="#475569" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleUpdateSeat(seatKey, {
                          class_id: "",
                          student_id: "",
                        });
                      }}
                      style={{ ...styles.seatMiniBtn, color: "#dc2626" }}
                      title="Unseat student"
                    >
                      <X size={11} />
                    </button>
                  </div>
                </div>

                {/* Body: Avatar Initials + Student Full Name */}
                <div style={styles.seatCardBody}>
                  <div
                    style={{
                      ...styles.seatAvatar,
                      background: classColor ? classColor.border : "#0583ad",
                      color: "#fff",
                    }}
                  >
                    {initials}
                  </div>
                  <div style={styles.seatNameInfo}>
                    <div style={styles.seatStudentName} title={studentName}>
                      {studentName}
                    </div>
                    <div style={styles.seatMetaRow}>
                      {rollNo && (
                        <span style={styles.seatMetaItem}>{rollNo}</span>
                      )}
                      {symbolNo && (
                        <span style={styles.seatSymbolBadge}>#{symbolNo}</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Conflict Banner if adjacent students have same class */}
                {hasConflict && (
                  <div
                    style={styles.seatConflictPill}
                    title="Warning: Adjacent seats share same class"
                  >
                    <AlertTriangle size={10} color="#b91c1c" />
                    <span>Same Class Alert</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  // ── Render ────────────────────────────────────────────────────────────────
  // Lock body scroll + Escape key when expanded
  useEffect(() => {
    if (expandedView) {
      document.body.style.overflow = "hidden";
      const onKey = (e) => {
        if (e.key === "Escape") setExpandedView(false);
      };
      window.addEventListener("keydown", onKey);
      return () => {
        window.removeEventListener("keydown", onKey);
        document.body.style.overflow = "";
      };
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [expandedView]);

  return (
    <div className="animate-fadeIn" style={styles.container}>
      <AlertModal
        show={alert.show}
        title={alert.title}
        message={alert.message}
        type={alert.type}
        onClose={() => setAlert({ ...alert, show: false })}
      />
      <ConfirmModal
        isOpen={modal.show}
        title={modal.title}
        message={modal.message}
        type="warning"
        confirmLabel="Yes, Auto-Assign"
        cancelLabel="Cancel"
        onConfirm={() => {
          const act = modal.action;
          setModal({ show: false, title: "", message: "", action: null });
          if (typeof act === "function") act();
        }}
        onClose={() =>
          setModal({ show: false, title: "", message: "", action: null })
        }
      />

      {/* ── Control bar: Tier 1 (Selectors & Primary Actions) + Tier 2 (Allocation Operations) ── */}
      <div style={styles.controlBar}>
        {/* Tier 1: Selection Dropdowns & Room Counters & Primary Actions */}
        <div style={styles.controlBarTop}>
          <div style={styles.controlBarSelectors}>
            <div style={styles.filterGroup}>
              <label style={styles.filterLabel}>Exam</label>
              <SearchableSelect
                options={examOptions}
                value={examId}
                onChange={setExamId}
                placeholder="Choose examination"
                menuPortalTarget={document.body}
              />
            </div>
            <div style={styles.filterGroup}>
              <label style={styles.filterLabel}>Shift</label>
              <SearchableSelect
                options={shiftOptions}
                value={shiftId}
                onChange={setShiftId}
                placeholder="Select shift"
                menuPortalTarget={document.body}
              />
            </div>
            <div style={styles.filterGroup}>
              <label style={styles.filterLabel}>Room</label>
              <SearchableSelect
                options={roomOptions.map((r) => ({
                  value: r.id.toString(),
                  label: r.room_no,
                }))}
                value={roomId}
                onChange={setRoomId}
                placeholder="Select room"
                menuPortalTarget={document.body}
              />
            </div>
          </div>

          <div style={styles.controlBarMetrics}>
            <MetricChip
              icon={Armchair}
              label="Seats"
              value={selectedRoom?.capacity}
            />
            <MetricChip
              icon={CheckCircle}
              label="Allocated"
              value={currentRoomStudentIds.size}
              tone="green"
            />
            <MetricChip
              icon={DoorOpen}
              label="Remaining"
              value={Math.max(
                (selectedRoom?.capacity || 0) - currentRoomStudentIds.size,
                0,
              )}
              tone="accent"
            />

            {/* Reports & Export Menu */}
            <div
              style={{ position: "relative", display: "inline-flex" }}
              ref={exportDropdownRef}
            >
              <button
                type="button"
                onClick={() => setShowExportMenu((prev) => !prev)}
                style={styles.exportTriggerBtn}
                disabled={
                  !roomId ||
                  Object.values(allocation).filter((s) => s.student_id)
                    .length === 0
                }
                title="Print reports or export allocations"
              >
                <Printer size={14} />
                <span>Reports & Export</span>
                <ChevronDown
                  size={12}
                  style={{
                    transform: showExportMenu ? "rotate(180deg)" : "none",
                    transition: "0.2s",
                    marginLeft: "2px",
                  }}
                />
              </button>

              {showExportMenu && (
                <div style={styles.exportDropdownMenu}>
                  {/* Header */}
                  <div style={styles.exportDropdownHeader}>
                    <Printer size={13} color="#0583ad" />
                    <span>Reports &amp; Export</span>
                  </div>

                  {/* PDF Reports Section */}
                  <div style={styles.exportMenuSectionTitle}>
                    📄 PDF Reports
                  </div>

                  <button
                    style={styles.exportMenuItem}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = "#f0f9ff";
                      e.currentTarget.style.borderColor = "#bae6fd";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = "transparent";
                      e.currentTarget.style.borderColor = "transparent";
                    }}
                    onClick={() => {
                      generateReport("attendance");
                      setShowExportMenu(false);
                    }}
                  >
                    <div
                      style={{
                        ...styles.exportIconBadge,
                        background: "#dbeafe",
                      }}
                    >
                      <ClipboardCheck size={13} color="#1d4ed8" />
                    </div>
                    <div style={styles.exportItemText}>
                      <div style={styles.exportItemTitle}>Attendance Sheet</div>
                      <div style={styles.exportItemSub}>
                        Signatures &amp; roll verification
                      </div>
                    </div>
                    <ChevronRight
                      size={12}
                      color="#cbd5e1"
                      style={{ marginLeft: "auto", flexShrink: 0 }}
                    />
                  </button>

                  <button
                    style={styles.exportMenuItem}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = "#f0fdf4";
                      e.currentTarget.style.borderColor = "#bbf7d0";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = "transparent";
                      e.currentTarget.style.borderColor = "transparent";
                    }}
                    onClick={() => {
                      generateReport("list");
                      setShowExportMenu(false);
                    }}
                  >
                    <div
                      style={{
                        ...styles.exportIconBadge,
                        background: "#dcfce7",
                      }}
                    >
                      <FileText size={13} color="#15803d" />
                    </div>
                    <div style={styles.exportItemText}>
                      <div style={styles.exportItemTitle}>
                        Student Seating List
                      </div>
                      <div style={styles.exportItemSub}>
                        Alphabetical / roll order list
                      </div>
                    </div>
                    <ChevronRight
                      size={12}
                      color="#cbd5e1"
                      style={{ marginLeft: "auto", flexShrink: 0 }}
                    />
                  </button>

                  <button
                    style={styles.exportMenuItem}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = "#fffbeb";
                      e.currentTarget.style.borderColor = "#fde68a";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = "transparent";
                      e.currentTarget.style.borderColor = "transparent";
                    }}
                    onClick={() => {
                      generateReport("layout");
                      setShowExportMenu(false);
                    }}
                  >
                    <div
                      style={{
                        ...styles.exportIconBadge,
                        background: "#fef9c3",
                      }}
                    >
                      <Layout size={13} color="#a16207" />
                    </div>
                    <div style={styles.exportItemText}>
                      <div style={styles.exportItemTitle}>
                        Room Floor Layout
                      </div>
                      <div style={styles.exportItemSub}>
                        Visual bench seating plan
                      </div>
                    </div>
                    <ChevronRight
                      size={12}
                      color="#cbd5e1"
                      style={{ marginLeft: "auto", flexShrink: 0 }}
                    />
                  </button>

                  <button
                    style={styles.exportMenuItem}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = "#faf5ff";
                      e.currentTarget.style.borderColor = "#e9d5ff";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = "transparent";
                      e.currentTarget.style.borderColor = "transparent";
                    }}
                    onClick={() => {
                      generateReport("stickers");
                      setShowExportMenu(false);
                    }}
                  >
                    <div
                      style={{
                        ...styles.exportIconBadge,
                        background: "#ede9fe",
                      }}
                    >
                      <Tag size={13} color="#7c3aed" />
                    </div>
                    <div style={styles.exportItemText}>
                      <div style={styles.exportItemTitle}>Desk Stickers</div>
                      <div style={styles.exportItemSub}>
                        Printable seat labels
                      </div>
                    </div>
                    <ChevronRight
                      size={12}
                      color="#cbd5e1"
                      style={{ marginLeft: "auto", flexShrink: 0 }}
                    />
                  </button>

                  <button
                    style={styles.exportMenuItem}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = "#fff7ed";
                      e.currentTarget.style.borderColor = "#fed7aa";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = "transparent";
                      e.currentTarget.style.borderColor = "transparent";
                    }}
                    onClick={() => {
                      generateReport("door-notice");
                      setShowExportMenu(false);
                    }}
                  >
                    <div
                      style={{
                        ...styles.exportIconBadge,
                        background: "#ffedd5",
                      }}
                    >
                      <DoorOpen size={13} color="#c2410c" />
                    </div>
                    <div style={styles.exportItemText}>
                      <div style={styles.exportItemTitle}>Door Notice</div>
                      <div style={styles.exportItemSub}>
                        Room poster for notice board
                      </div>
                    </div>
                    <ChevronRight
                      size={12}
                      color="#cbd5e1"
                      style={{ marginLeft: "auto", flexShrink: 0 }}
                    />
                  </button>

                  <div style={styles.exportMenuDivider} />

                  {/* Data Export Section */}
                  <div style={styles.exportMenuSectionTitle}>
                    📊 Data Export
                  </div>

                  <button
                    style={styles.exportMenuItem}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = "#f0fdfa";
                      e.currentTarget.style.borderColor = "#99f6e4";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = "transparent";
                      e.currentTarget.style.borderColor = "transparent";
                    }}
                    onClick={() => {
                      handleExportExcel();
                      setShowExportMenu(false);
                    }}
                  >
                    <div
                      style={{
                        ...styles.exportIconBadge,
                        background: "#ccfbf1",
                      }}
                    >
                      <FileSpreadsheet size={13} color="#0f766e" />
                    </div>
                    <div style={styles.exportItemText}>
                      <div style={styles.exportItemTitle}>
                        Excel Spreadsheet
                        <span style={styles.exportBadgeNew}>XLSX</span>
                      </div>
                      <div style={styles.exportItemSub}>
                        Download .xlsx allocation file
                      </div>
                    </div>
                    <Download
                      size={12}
                      color="#0f766e"
                      style={{ marginLeft: "auto", flexShrink: 0 }}
                    />
                  </button>
                </div>
              )}
            </div>

            {/* Quick Save Allocation button */}
            <button
              type="button"
              style={{
                ...styles.btnSaveMain,
                opacity: !roomId ? 0.6 : 1,
                cursor: !roomId ? "not-allowed" : "pointer",
              }}
              onClick={handleSave}
              disabled={!roomId}
              title="Save current room seat allocations"
            >
              <Save size={14} strokeWidth={2.2} />
              <span>Save Allocation</span>
            </button>

            {/* Toggle Studio Sidebar */}
            <button
              type="button"
              onClick={() => setShowStudioSidebar((prev) => !prev)}
              style={{
                ...styles.studioToggleBtn,
                background: showStudioSidebar ? "#eff6ff" : "#fff",
                borderColor: showStudioSidebar ? "#bfdbfe" : "#cbd5e1",
                color: showStudioSidebar ? "#1d4ed8" : "#475569",
              }}
              title={
                showStudioSidebar
                  ? "Hide studio side panel"
                  : "Show studio side panel"
              }
            >
              {showStudioSidebar ? (
                <PanelRightClose size={15} />
              ) : (
                <PanelRightOpen size={15} />
              )}
              <span>{showStudioSidebar ? "Hide Panel" : "Studio Panel"}</span>
            </button>

            {/* Fullscreen Expand Button */}
            <button
              type="button"
              title={
                expandedView
                  ? "Exit expanded view"
                  : "Expand seat plan for screenshot"
              }
              onClick={() => setExpandedView((prev) => !prev)}
              style={styles.expandBtn}
            >
              {expandedView ? (
                <Minimize2 size={16} strokeWidth={2.2} />
              ) : (
                <Maximize2 size={16} strokeWidth={2.2} />
              )}
            </button>
          </div>
        </div>

        {/* Tier 2: Allocation Settings & Batch Auto-Assign Operations */}
        <div style={styles.controlBarToolbar}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              flexWrap: "wrap",
            }}
          >
            <span
              style={{
                fontSize: "11px",
                fontWeight: "700",
                color: "#64748b",
                textTransform: "uppercase",
                letterSpacing: "0.04em",
                marginRight: "2px",
              }}
            >
              Tools:
            </span>

            {/* Mode Switcher */}
            <button
              type="button"
              style={{
                ...styles.modeToggle,
                ...(isNameDefinedMode
                  ? styles.modeToggleOn
                  : styles.modeToggleOff),
              }}
              onClick={() => setIsNameDefinedMode((prev) => !prev)}
              title={
                isNameDefinedMode
                  ? "Auto-fill follows Room Details counts"
                  : "Auto-fill allocates freely"
              }
            >
              <Sparkles size={13} strokeWidth={2.25} />
              <span>
                Mode:{" "}
                <strong>
                  {isNameDefinedMode ? "Name Defined" : "Standard"}
                </strong>
              </span>
            </button>

            {/* Auto-fill Strategy Picker */}
            <div style={{ position: "relative", display: "inline-flex" }}>
              <button
                type="button"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  height: "32px",
                  padding: "0 11px",
                  borderRadius: "6px",
                  fontSize: "12px",
                  fontWeight: "600",
                  cursor: "pointer",
                  background: "#fff",
                  border: "1px solid #cbd5e1",
                  color: "#334155",
                  transition: "all 0.15s",
                }}
                onClick={() => setShowStrategyModal((prev) => !prev)}
                title="Change seat allocation algorithm"
              >
                <SlidersHorizontal size={13} color="#0583ad" />
                <span>
                  Strategy:{" "}
                  <strong>
                    {autoFillStrategy === "interleaved"
                      ? "Interleaved"
                      : autoFillStrategy === "sequential"
                        ? "Sequential"
                        : "Randomized"}
                  </strong>
                </span>
              </button>

              {showStrategyModal && (
                <div
                  style={{
                    position: "absolute",
                    top: "38px",
                    left: 0,
                    zIndex: 9999,
                    background: "#fff",
                    border: "1px solid #e2e8f0",
                    borderRadius: "8px",
                    boxShadow:
                      "0 10px 25px -5px rgba(0,0,0,0.1), 0 8px 10px -6px rgba(0,0,0,0.1)",
                    padding: "6px",
                    minWidth: "230px",
                    display: "flex",
                    flexDirection: "column",
                    gap: "2px",
                  }}
                >
                  {[
                    {
                      id: "interleaved",
                      label: "Interleaved (Anti-Cheating)",
                      desc: "Alternate classes side-by-side & front-to-back",
                    },
                    {
                      id: "sequential",
                      label: "Sequential Roll Numbers",
                      desc: "Fill bench-by-bench in roll number order",
                    },
                    {
                      id: "random",
                      label: "Shuffled / Randomized",
                      desc: "Randomize students to prevent adjacent collusion",
                    },
                  ].map((item) => (
                    <div
                      key={item.id}
                      onClick={() => {
                        setAutoFillStrategy(item.id);
                        setShowStrategyModal(false);
                      }}
                      style={{
                        padding: "8px 10px",
                        borderRadius: "6px",
                        cursor: "pointer",
                        background:
                          autoFillStrategy === item.id
                            ? "#eff6ff"
                            : "transparent",
                        borderLeft:
                          autoFillStrategy === item.id
                            ? "3px solid #0583ad"
                            : "3px solid transparent",
                      }}
                    >
                      <div
                        style={{
                          fontSize: "12px",
                          fontWeight: "700",
                          color:
                            autoFillStrategy === item.id
                              ? "#0583ad"
                              : "#1e293b",
                        }}
                      >
                        {item.label}
                      </div>
                      <div
                        style={{
                          fontSize: "11px",
                          color: "#64748b",
                          marginTop: "2px",
                        }}
                      >
                        {item.desc}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Auto-Fill This Room */}
            <button
              type="button"
              onClick={handleAutoFill}
              disabled={!roomId}
              style={{
                ...styles.toolbarActionBtn,
                opacity: !roomId ? 0.5 : 1,
                cursor: !roomId ? "not-allowed" : "pointer",
              }}
              title="Auto-fill empty seats in current room"
            >
              <Wand2 size={13} color="#0583ad" />
              <span>Auto-Fill Room</span>
            </button>

            {/* Swap Seats Mode Toggle */}
            <button
              type="button"
              onClick={() => {
                setSwapMode((prev) => !prev);
                setSwapSource(null);
              }}
              disabled={!roomId}
              style={{
                ...styles.toolbarActionBtn,
                background: swapMode ? "#fffbeb" : "#fff",
                borderColor: swapMode ? "#f59e0b" : "#cbd5e1",
                color: swapMode ? "#92400e" : "#334155",
                opacity: !roomId ? 0.5 : 1,
                cursor: !roomId ? "not-allowed" : "pointer",
              }}
              title="Click seat 1, then click seat 2 to swap students"
            >
              <ArrowLeftRight
                size={13}
                color={swapMode ? "#d97706" : "#64748b"}
              />
              <span>
                {swapMode
                  ? swapSource
                    ? "Pick 2nd Seat to Swap"
                    : "Swap Mode Active"
                  : "Swap Seats"}
              </span>
            </button>

            {/* Clear Current Room */}
            <button
              type="button"
              onClick={() => {
                if (!roomId) return;
                setModal({
                  show: true,
                  title: "Clear Room Allocation?",
                  message: `Remove all students assigned to ${selectedRoom?.room_no || "this room"}? Remember to click Save afterwards to commit changes.`,
                  action: () => setAllocation({}),
                });
              }}
              disabled={!roomId || Object.keys(allocation).length === 0}
              style={{
                ...styles.toolbarActionBtn,
                color: "#dc2626",
                borderColor: "#fecaca",
                opacity:
                  !roomId || Object.keys(allocation).length === 0 ? 0.5 : 1,
                cursor:
                  !roomId || Object.keys(allocation).length === 0
                    ? "not-allowed"
                    : "pointer",
              }}
              title="Clear all allocated seats in this room"
            >
              <Trash2 size={13} color="#dc2626" />
              <span>Clear Room</span>
            </button>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            {/* Room Details Draggable Panel Toggle */}
            <button
              type="button"
              onClick={() => setShowDetailPanel((prev) => !prev)}
              style={{
                ...styles.toolbarActionBtn,
                background: showDetailPanel ? "#fef3c7" : "#fff",
                borderColor: showDetailPanel ? "#f59e0b" : "#cbd5e1",
                color: showDetailPanel ? "#92400e" : "#334155",
              }}
              title="Show/hide floating room quota tracker panel"
            >
              <ListChecks
                size={13}
                color={showDetailPanel ? "#d97706" : "#64748b"}
              />
              <span>Room Details</span>
            </button>
            {/* Batch Auto-Assign All Rooms button */}
            <button
              type="button"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                height: "32px",
                padding: "0 14px",
                borderRadius: "6px",
                fontSize: "12.5px",
                fontWeight: "600",
                cursor:
                  !examId || !shiftId || batchAssigning
                    ? "not-allowed"
                    : "pointer",
                background: "#047857",
                border: "none",
                color: "#fff",
                opacity: !examId || !shiftId || batchAssigning ? 0.6 : 1,
                boxShadow: "0 1px 2px rgba(4,120,87,0.15)",
                transition: "background 0.15s",
              }}
              disabled={!examId || !shiftId || batchAssigning}
              onClick={() => {
                setModal({
                  show: true,
                  title: "Auto-Assign Entire Shift?",
                  message: `This will distribute eligible students across ALL non-blank rooms in this shift using the "${autoFillStrategy}" pattern. Any existing allocations for this shift's rooms will be replaced. Continue?`,
                  action: handleBatchAutoAssign,
                });
              }}
              title="Auto-distribute all students across every room in this shift"
            >
              {batchAssigning ? (
                <Spinner size="xs" inline color="currentColor" />
              ) : (
                <Layers size={14} />
              )}
              <span>
                {batchAssigning ? "Distributing..." : "Auto-Assign All Rooms"}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* ── Expanded view portal — rendered to document.body ────────────── */}
      {expandedView &&
        ReactDOM.createPortal(
          <div style={styles.expandPortalWrap}>
            {/* Backdrop */}
            <div
              style={styles.expandOverlay}
              onClick={() => setExpandedView(false)}
            />
            {/* Modal panel */}
            <div style={styles.expandModal}>
              {/* Header bar */}
              <div style={styles.expandedHeader}>
                <div style={styles.expandedHeaderRow}>
                  <div style={styles.expandedHeaderLeft}>
                    <span style={styles.expandedRoomBadge}>
                      <Layout size={13} strokeWidth={2.3} />
                      {selectedRoom?.room_no || "Room"}
                    </span>
                    <span style={styles.expandedExamLabel}>
                      {selectedExam?.label || "—"} ·{" "}
                      {selectedShift?.label || "—"}
                    </span>
                  </div>
                  <div style={styles.expandedStats}>
                    <span style={styles.expandedStat}>
                      <Armchair
                        size={13}
                        strokeWidth={2.2}
                        style={{ color: "#64748b" }}
                      />
                      <strong>{selectedRoom?.capacity || 0}</strong> seats
                    </span>
                    <span style={styles.expandedStatDivider} />
                    <span style={styles.expandedStat}>
                      <CheckCircle
                        size={13}
                        strokeWidth={2.2}
                        style={{ color: "#0d9488" }}
                      />
                      <strong style={{ color: "#0d9488" }}>
                        {currentRoomStudentIds.size}
                      </strong>{" "}
                      allocated
                    </span>
                    <span style={styles.expandedStatDivider} />
                    <span style={styles.expandedStat}>
                      <DoorOpen
                        size={13}
                        strokeWidth={2.2}
                        style={{ color: "#f59e0b" }}
                      />
                      <strong style={{ color: "#d97706" }}>
                        {Math.max(
                          (selectedRoom?.capacity || 0) -
                            currentRoomStudentIds.size,
                          0,
                        )}
                      </strong>{" "}
                      remaining
                    </span>
                  </div>
                  <button
                    type="button"
                    style={styles.expandedCloseBtn}
                    onClick={() => setExpandedView(false)}
                    title="Exit expanded view (Esc)"
                  >
                    <Minimize2 size={15} strokeWidth={2.2} />
                    Exit
                  </button>
                </div>
              </div>
              {/* Scrollable seat plan body */}
              <div style={styles.expandModalBody}>
                {!roomId ? (
                  <div style={styles.emptyState}>
                    <Armchair size={56} color="#cbd5e1" strokeWidth={1.5} />
                    <p style={styles.emptyStateTitle}>No room selected</p>
                    <p style={styles.emptyStateSub}>
                      Choose an exam, shift, and room above to view the seating
                      floor plan.
                    </p>
                  </div>
                ) : selectedRoom?.layout_type
                    ?.toLowerCase()
                    .includes("blank") ? (
                  <div style={styles.emptyState}>
                    <AlertTriangle
                      size={56}
                      color="#f87171"
                      strokeWidth={1.5}
                    />
                    <p style={{ ...styles.emptyStateTitle, color: "#b91c1c" }}>
                      This room has a 'Blank' layout
                    </p>
                    <p style={styles.emptyStateSub}>
                      No benches are configured, so seats can't be allocated
                      here.
                    </p>
                  </div>
                ) : (
                  <>
                    <div style={styles.blackboardBanner}>
                      <div style={styles.blackboardFrame}>
                        <GraduationCap size={15} color="#38bdf8" />
                        <span>
                          TEACHER'S PODIUM / BLACKBOARD (FRONT OF ROOM)
                        </span>
                      </div>
                    </div>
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
                                renderBench(
                                  i + 1,
                                  "left",
                                  selectedRoom?.rows_left,
                                ),
                            )}
                          </div>
                          <div style={styles.aisleGap} aria-hidden="true">
                            <span style={styles.aisleLabel}>Aisle</span>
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
                  </>
                )}
              </div>
            </div>
          </div>,
          document.body,
        )}

      {/* ── Main Canvas & Integrated Studio Sidebar ── */}
      <div
        style={{
          ...styles.mainLayout,
          gridTemplateColumns: showStudioSidebar
            ? "minmax(0, 1fr) 330px"
            : "minmax(0, 1fr)",
        }}
      >
        {/* Left / Main Column: Seating Hall Canvas */}
        <div style={styles.gridContainer}>
          {!roomId ? (
            <div style={styles.emptyState}>
              <Armchair size={56} color="#cbd5e1" strokeWidth={1.5} />
              <p style={styles.emptyStateTitle}>No room selected</p>
              <p style={styles.emptyStateSub}>
                Choose an exam, shift, and room above to view the seating floor
                plan.
              </p>
            </div>
          ) : selectedRoom?.layout_type?.toLowerCase().includes("blank") ? (
            <div style={styles.emptyState}>
              <AlertTriangle size={56} color="#f87171" strokeWidth={1.5} />
              <p style={{ ...styles.emptyStateTitle, color: "#b91c1c" }}>
                This room has a 'Blank' layout
              </p>
              <p style={styles.emptyStateSub}>
                No benches are configured, so seats can't be allocated here.
              </p>
            </div>
          ) : (
            <>
              {/* Blackboard / Teacher Podium Banner */}
              <div style={styles.blackboardBanner}>
                <div style={styles.blackboardFrame}>
                  <GraduationCap size={15} color="#38bdf8" />
                  <span>TEACHER'S PODIUM / BLACKBOARD (FRONT OF ROOM)</span>
                </div>
              </div>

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
                    <div style={styles.aisleGap} aria-hidden="true">
                      <span style={styles.aisleLabel}>Aisle</span>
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
            </>
          )}
        </div>

        {/* Right Column: Studio Sidebar (Roster, Quotas, Rooms) */}
        {showStudioSidebar && (
          <div style={styles.studioSidebar}>
            {/* Tabs Header */}
            <div style={styles.studioTabsHeader}>
              <button
                type="button"
                onClick={() => setSidebarTab("roster")}
                style={{
                  ...styles.studioTabBtn,
                  ...(sidebarTab === "roster" ? styles.studioTabBtnActive : {}),
                }}
              >
                <Users size={13} />
                <span>Roster</span>
                <span style={styles.studioTabBadge}>
                  {Math.max(
                    eligibleStudentIds.size - globallyAssignedIds.size,
                    0,
                  )}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setSidebarTab("quotas")}
                style={{
                  ...styles.studioTabBtn,
                  ...(sidebarTab === "quotas" ? styles.studioTabBtnActive : {}),
                }}
              >
                <ListChecks size={13} />
                <span>Quotas</span>
              </button>

              <button
                type="button"
                onClick={() => setSidebarTab("rooms")}
                style={{
                  ...styles.studioTabBtn,
                  ...(sidebarTab === "rooms" ? styles.studioTabBtnActive : {}),
                }}
              >
                <Building2 size={13} />
                <span>Rooms</span>
                <span style={styles.studioTabBadge}>{roomOptions.length}</span>
              </button>
            </div>

            {/* Tab 1: Unassigned Roster */}
            {sidebarTab === "roster" && (
              <div style={styles.studioTabBody}>
                <div
                  style={{
                    padding: "10px 12px",
                    borderBottom: "1px solid #f1f5f9",
                    display: "flex",
                    flexDirection: "column",
                    gap: "8px",
                  }}
                >
                  <div style={{ position: "relative" }}>
                    <Search
                      size={13}
                      color="#94a3b8"
                      style={{ position: "absolute", left: "9px", top: "9px" }}
                    />
                    <input
                      type="text"
                      placeholder="Search unassigned student..."
                      value={sidebarSearch}
                      onChange={(e) => setSidebarSearch(e.target.value)}
                      style={styles.sidebarSearchInput}
                    />
                    {sidebarSearch && (
                      <X
                        size={12}
                        color="#94a3b8"
                        style={{
                          position: "absolute",
                          right: "9px",
                          top: "9px",
                          cursor: "pointer",
                        }}
                        onClick={() => setSidebarSearch("")}
                      />
                    )}
                  </div>

                  <select
                    value={sidebarClassFilter}
                    onChange={(e) => setSidebarClassFilter(e.target.value)}
                    style={styles.sidebarSelectInput}
                  >
                    <option value="">All Shift Classes</option>
                    {filteredClassOptions.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div style={styles.sidebarRosterList}>
                  {unassignedRosterList.length === 0 ? (
                    <div style={styles.sidebarEmptyState}>
                      <CheckCircle size={28} color="#10b981" />
                      <p
                        style={{
                          margin: "6px 0 0 0",
                          fontSize: "12px",
                          fontWeight: "600",
                          color: "#15803d",
                        }}
                      >
                        All students allocated!
                      </p>
                      <span style={{ fontSize: "11px", color: "#64748b" }}>
                        No unassigned students in this filter
                      </span>
                    </div>
                  ) : (
                    <>
                      {unassignedRosterList.slice(0, 60).map((s) => {
                        const sClassVal = `${s.class_id}_${s.section_id || ""}`;
                        const classOpt = classOptionsByValue.get(sClassVal);
                        const classLabel = classOpt
                          ? classOpt.label
                          : `Class ${s.class_id}`;
                        const initials =
                          `${s.first_name?.[0] || ""}${s.last_name?.[0] || ""}`.toUpperCase();

                        return (
                          <div key={s.id} style={styles.rosterCard}>
                            <div
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "8px",
                                minWidth: 0,
                                flex: 1,
                              }}
                            >
                              <div style={styles.rosterAvatar}>{initials}</div>
                              <div style={{ minWidth: 0, flex: 1 }}>
                                <div
                                  style={styles.rosterStudentName}
                                  title={`${s.first_name} ${s.last_name}`}
                                >
                                  {s.first_name} {s.last_name}
                                </div>
                                <div style={styles.rosterStudentMeta}>
                                  <span style={styles.rosterClassBadge}>
                                    {classLabel}
                                  </span>
                                  {s.roll_no && <span>Roll: {s.roll_no}</span>}
                                  {(s.symbol_no || s.exam_symbol) && (
                                    <span>#{s.symbol_no || s.exam_symbol}</span>
                                  )}
                                </div>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleQuickPlaceStudent(s)}
                              style={styles.rosterPlaceBtn}
                              title="Place into first open seat in current room"
                            >
                              <UserPlus size={12} />
                              <span>Place</span>
                            </button>
                          </div>
                        );
                      })}
                      {unassignedRosterList.length > 60 && (
                        <div
                          style={{
                            padding: "8px",
                            textAlign: "center",
                            fontSize: "11px",
                            color: "#64748b",
                            fontStyle: "italic",
                          }}
                        >
                          Showing 60 of {unassignedRosterList.length} students.
                          Use search to find specific students.
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            )}

            {/* Tab 2: Quotas Progress */}
            {sidebarTab === "quotas" && (
              <div style={styles.studioTabBody}>
                <div
                  style={{ padding: "12px", borderBottom: "1px solid #f1f5f9" }}
                >
                  <div
                    style={{
                      fontSize: "12px",
                      fontWeight: "700",
                      color: "#1e293b",
                    }}
                  >
                    Room Quotas Tracker
                  </div>
                  <div
                    style={{
                      fontSize: "11px",
                      color: "#64748b",
                      marginTop: "2px",
                    }}
                  >
                    {isNameDefinedMode
                      ? "Targets configured in Room Details"
                      : "Standard auto-allocation mode"}
                  </div>
                </div>

                <div
                  style={{
                    padding: "10px 12px",
                    display: "flex",
                    flexDirection: "column",
                    gap: "10px",
                  }}
                >
                  {filteredClassOptions
                    .filter((opt) => selectedRoomDetails[opt.pairing_id])
                    .map((opt) => {
                      const quota = selectedRoomDetails[opt.pairing_id] || 0;
                      const used = savedCountByPairingId[opt.pairing_id] || 0;
                      const remaining = Math.max(quota - used, 0);
                      const pct =
                        quota > 0
                          ? Math.min(Math.round((used / quota) * 100), 100)
                          : 0;
                      const isFull = used >= quota;
                      const isOver = used > quota;

                      return (
                        <div key={opt.value} style={styles.quotaRowCard}>
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                              marginBottom: "4px",
                            }}
                          >
                            <span
                              style={{
                                fontSize: "12px",
                                fontWeight: "600",
                                color: "#1e293b",
                              }}
                            >
                              {opt.label}
                            </span>
                            <span
                              style={{
                                fontSize: "11px",
                                fontWeight: "700",
                                color: isOver
                                  ? "#dc2626"
                                  : isFull
                                    ? "#16a34a"
                                    : "#0583ad",
                                fontFamily: '"IBM Plex Mono", monospace',
                              }}
                            >
                              {used} / {quota} ({pct}%)
                            </span>
                          </div>
                          <div style={styles.quotaProgressBarBg}>
                            <div
                              style={{
                                ...styles.quotaProgressBarFill,
                                width: `${pct}%`,
                                background: isOver
                                  ? "#dc2626"
                                  : isFull
                                    ? "#16a34a"
                                    : "#0583ad",
                              }}
                            />
                          </div>
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              marginTop: "4px",
                              fontSize: "10.5px",
                              color: "#64748b",
                            }}
                          >
                            <span>
                              {remaining === 0
                                ? "Quota met"
                                : `${remaining} seats remaining`}
                            </span>
                            {isFull && (
                              <span
                                style={{ color: "#16a34a", fontWeight: "700" }}
                              >
                                Complete
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}

                  {Object.keys(selectedRoomDetails).length === 0 && (
                    <div style={styles.sidebarEmptyState}>
                      <ListChecks size={28} color="#cbd5e1" />
                      <p
                        style={{
                          margin: "6px 0 0 0",
                          fontSize: "12px",
                          color: "#64748b",
                        }}
                      >
                        No specific class targets defined for this room in Room
                        Details.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Tab 3: Shift Rooms Overview */}
            {sidebarTab === "rooms" && (
              <div style={styles.studioTabBody}>
                <div
                  style={{ padding: "12px", borderBottom: "1px solid #f1f5f9" }}
                >
                  <div
                    style={{
                      fontSize: "12px",
                      fontWeight: "700",
                      color: "#1e293b",
                    }}
                  >
                    Shift Rooms Overview
                  </div>
                  <div
                    style={{
                      fontSize: "11px",
                      color: "#64748b",
                      marginTop: "2px",
                    }}
                  >
                    Click any room to switch viewing & allocation
                  </div>
                </div>

                <div
                  style={{
                    padding: "8px 10px",
                    display: "flex",
                    flexDirection: "column",
                    gap: "6px",
                  }}
                >
                  {roomOptions.map((r) => {
                    const isCurrent = r.id.toString() === roomId;
                    const allocatedCount = isCurrent
                      ? currentRoomStudentIds.size
                      : r.allocation_count || 0;
                    const remaining = Math.max(r.capacity - allocatedCount, 0);
                    const isFull = remaining === 0;

                    return (
                      <div
                        key={r.id}
                        onClick={() => setRoomId(r.id.toString())}
                        style={{
                          ...styles.roomSwitchCard,
                          borderColor: isCurrent ? "#0583ad" : "#e2e8f0",
                          background: isCurrent ? "#f0f9ff" : "#fff",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "8px",
                          }}
                        >
                          <div
                            style={{
                              ...styles.roomSwitchIconWrap,
                              background: isCurrent ? "#0583ad" : "#f1f5f9",
                              color: isCurrent ? "#fff" : "#64748b",
                            }}
                          >
                            <Building2 size={13} />
                          </div>
                          <div>
                            <div
                              style={{
                                fontSize: "12.5px",
                                fontWeight: "700",
                                color: isCurrent ? "#0369a1" : "#1e293b",
                              }}
                            >
                              Room {r.room_no}
                            </div>
                            <div
                              style={{ fontSize: "10.5px", color: "#64748b" }}
                            >
                              {r.layout_type} · {r.capacity} seats
                            </div>
                          </div>
                        </div>

                        <span
                          style={{
                            fontSize: "11px",
                            fontWeight: "700",
                            padding: "2px 8px",
                            borderRadius: "10px",
                            background: isFull ? "#dcfce7" : "#fee2e2",
                            color: isFull ? "#166534" : "#991b1b",
                            fontFamily: '"IBM Plex Mono", monospace',
                          }}
                        >
                          {isFull ? "Full" : `${remaining} left`}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── Quick Seat Assign Popover Modal — rendered into document.body portal so it appears above expanded view ── */}
      {activeSeatPicker &&
        ReactDOM.createPortal(
          <div
            style={styles.pickerOverlay}
            onClick={() => setActiveSeatPicker(null)}
          >
            <div
              style={styles.pickerModal}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={styles.pickerHeader}>
                <div
                  style={{ display: "flex", alignItems: "center", gap: "8px" }}
                >
                  <div style={styles.pickerSeatBadge}>
                    {activeSeatPicker.seatLabel}
                  </div>
                  <div>
                    <h4
                      style={{
                        margin: 0,
                        fontSize: "14px",
                        fontWeight: "700",
                        color: "#0f172a",
                      }}
                    >
                      Assign to Bench {activeSeatPicker.benchNumber} · Seat{" "}
                      {activeSeatPicker.slot + 1}
                    </h4>
                    <span style={{ fontSize: "11.5px", color: "#64748b" }}>
                      Choose an unassigned student for this seat
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveSeatPicker(null)}
                  style={styles.pickerCloseBtn}
                >
                  <X size={16} />
                </button>
              </div>

              {/* Search & Filter Bar */}
              <div style={styles.pickerFilterBar}>
                <div style={{ position: "relative", flex: 1 }}>
                  <Search
                    size={14}
                    color="#94a3b8"
                    style={{ position: "absolute", left: "10px", top: "9px" }}
                  />
                  <input
                    type="text"
                    placeholder="Search student name, roll or symbol..."
                    value={pickerSearch}
                    onChange={(e) => setPickerSearch(e.target.value)}
                    autoFocus
                    style={styles.pickerSearchInput}
                  />
                  {pickerSearch && (
                    <X
                      size={12}
                      color="#94a3b8"
                      style={{
                        position: "absolute",
                        right: "10px",
                        top: "10px",
                        cursor: "pointer",
                      }}
                      onClick={() => setPickerSearch("")}
                    />
                  )}
                </div>

                <select
                  value={pickerClassFilter}
                  onChange={(e) => setPickerClassFilter(e.target.value)}
                  style={styles.pickerClassSelect}
                >
                  <option value="">All Shift Classes</option>
                  {filteredClassOptions.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Candidate List */}
              <div style={styles.pickerListContainer}>
                {pickerCandidates.length === 0 ? (
                  <div style={styles.pickerEmptyState}>
                    <Users size={32} color="#cbd5e1" />
                    <p
                      style={{
                        margin: "6px 0 0 0",
                        fontSize: "13px",
                        color: "#64748b",
                      }}
                    >
                      No eligible unassigned students found
                    </p>
                  </div>
                ) : (
                  pickerCandidates.slice(0, 40).map((s) => {
                    const classVal = `${s.class_id}_${s.section_id || ""}`;
                    const classOpt = classOptionsByValue.get(classVal);
                    const classLabel = classOpt
                      ? classOpt.label
                      : `Class ${s.class_id}`;
                    const initials =
                      `${s.first_name?.[0] || ""}${s.last_name?.[0] || ""}`.toUpperCase();

                    return (
                      <div
                        key={s.id}
                        style={styles.pickerItem}
                        onClick={() => {
                          handleUpdateSeat(activeSeatPicker.seatKey, {
                            class_id: classVal,
                            student_id: s.id.toString(),
                          });
                          setActiveSeatPicker(null);
                        }}
                      >
                        <div style={styles.pickerItemLeft}>
                          <div style={styles.pickerAvatar}>{initials}</div>
                          <div>
                            <div style={styles.pickerStudentName}>
                              {s.first_name} {s.last_name}
                            </div>
                            <div style={styles.pickerStudentMeta}>
                              <span style={styles.pickerClassBadge}>
                                {classLabel}
                              </span>
                              {s.roll_no && <span>Roll: {s.roll_no}</span>}
                              {(s.symbol_no || s.exam_symbol) && (
                                <span>#{s.symbol_no || s.exam_symbol}</span>
                              )}
                            </div>
                          </div>
                        </div>
                        <button type="button" style={styles.pickerAssignBtn}>
                          Assign
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>,
          document.body,
        )}

      {/* ── Draggable Room Details quota panel (scoped to current room) ── */}
      {showDetailPanel &&
        roomId &&
        ReactDOM.createPortal(
          <div
            ref={detailPanelRef}
            style={{
              position: "fixed",
              left: panelPos.x,
              top: panelPos.y,
              zIndex: 10000,
              width: "330px",
              background: "#fff",
              borderRadius: "10px",
              boxShadow:
                "0 12px 36px rgba(15,23,42,0.2), 0 2px 6px rgba(15,23,42,0.08)",
              border: "1px solid #cbd5e1",
              overflow: "hidden",
              userSelect: "none",
            }}
          >
            {/* Header — drag handle */}
            <div
              onMouseDown={(e) => {
                e.preventDefault();
                const panelEl = detailPanelRef.current;
                let curX = panelPos.x;
                let curY = panelPos.y;
                const startX = e.clientX - curX;
                const startY = e.clientY - curY;
                let raf = null;

                const onMove = (ev) => {
                  curX = ev.clientX - startX;
                  curY = ev.clientY - startY;
                  if (!raf) {
                    raf = requestAnimationFrame(() => {
                      if (panelEl) {
                        panelEl.style.left = `${curX}px`;
                        panelEl.style.top = `${curY}px`;
                      }
                      raf = null;
                    });
                  }
                };

                const onUp = () => {
                  if (raf) cancelAnimationFrame(raf);
                  document.removeEventListener("mousemove", onMove);
                  document.removeEventListener("mouseup", onUp);
                  setPanelPos({ x: curX, y: curY });
                };

                document.addEventListener("mousemove", onMove);
                document.addEventListener("mouseup", onUp);
              }}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "10px 14px",
                background: "#0583ad",
                cursor: "grab",
                borderBottom: "1px solid rgba(0,0,0,0.1)",
              }}
            >
              <div
                style={{ display: "flex", alignItems: "center", gap: "7px" }}
              >
                <ListChecks size={15} color="#e0f2fe" strokeWidth={2.2} />
                <span
                  style={{
                    fontSize: "13px",
                    fontWeight: "700",
                    color: "#fff",
                    fontFamily: '"IBM Plex Sans", sans-serif',
                  }}
                >
                  Room Details
                </span>
                {selectedRoom?.room_no && (
                  <span
                    style={{
                      fontSize: "11px",
                      fontWeight: "600",
                      color: "#bae6fd",
                      background: "rgba(255,255,255,0.18)",
                      borderRadius: "4px",
                      padding: "1px 7px",
                      fontFamily: '"IBM Plex Mono", monospace',
                    }}
                  >
                    Room {selectedRoom.room_no}
                  </span>
                )}
              </div>
              <button
                type="button"
                onMouseDown={(e) => e.stopPropagation()}
                onClick={() => setShowDetailPanel(false)}
                style={{
                  background: "rgba(255,255,255,0.15)",
                  border: "none",
                  borderRadius: "50%",
                  width: "24px",
                  height: "24px",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#fff",
                  flexShrink: 0,
                }}
                title="Close panel"
              >
                <X size={13} strokeWidth={2.5} />
              </button>
            </div>

            {/* Table content */}
            {Object.keys(selectedRoomDetails).length === 0 ? (
              <div
                style={{
                  padding: "20px 14px",
                  textAlign: "center",
                  color: "#64748b",
                  fontSize: "12.5px",
                }}
              >
                No class quotas configured for Room{" "}
                {selectedRoom?.room_no || ""} in Room Details.
              </div>
            ) : (
              <div style={{ overflowY: "auto", maxHeight: "340px" }}>
                <table
                  style={{
                    width: "100%",
                    borderCollapse: "collapse",
                    fontSize: "12px",
                    fontFamily: '"IBM Plex Sans", sans-serif',
                  }}
                >
                  <thead>
                    <tr
                      style={{
                        background: "#f8fafc",
                        borderBottom: "1.5px solid #e2e8f0",
                      }}
                    >
                      <th
                        style={{
                          padding: "8px 12px",
                          textAlign: "left",
                          fontWeight: "700",
                          color: "#475569",
                          fontSize: "11px",
                          letterSpacing: "0.03em",
                        }}
                      >
                        Class — Section
                      </th>
                      <th
                        style={{
                          padding: "8px 10px",
                          textAlign: "center",
                          fontWeight: "700",
                          color: "#475569",
                          fontSize: "11px",
                          letterSpacing: "0.03em",
                          width: "85px",
                        }}
                      >
                        Assigned
                      </th>
                      <th
                        style={{
                          padding: "8px 10px",
                          textAlign: "center",
                          fontWeight: "700",
                          color: "#475569",
                          fontSize: "11px",
                          letterSpacing: "0.03em",
                          width: "85px",
                        }}
                      >
                        Remaining
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredClassOptions
                      .filter(
                        (opt) =>
                          selectedRoomDetails[opt.pairing_id] !== undefined,
                      )
                      .map((opt, idx) => {
                        const quota = selectedRoomDetails[opt.pairing_id] || 0;
                        const used = savedCountByPairingId[opt.pairing_id] || 0;
                        const remaining = Math.max(quota - used, 0);
                        const isFull = remaining === 0;
                        const isOver = used > quota;
                        return (
                          <tr
                            key={opt.value}
                            style={{
                              borderBottom: "1px solid #f1f5f9",
                              background: idx % 2 === 0 ? "#fff" : "#fafafa",
                            }}
                          >
                            <td
                              style={{
                                padding: "7px 12px",
                                color: "#1e293b",
                                fontWeight: "500",
                              }}
                            >
                              {opt.label}
                            </td>
                            <td
                              style={{
                                padding: "7px 10px",
                                textAlign: "center",
                              }}
                            >
                              <span
                                style={{
                                  display: "inline-block",
                                  background: used > 0 ? "#eff6ff" : "#f8fafc",
                                  color: used > 0 ? "#1d4ed8" : "#94a3b8",
                                  border: `1px solid ${used > 0 ? "#bfdbfe" : "#e2e8f0"}`,
                                  borderRadius: "4px",
                                  padding: "1px 7px",
                                  fontWeight: "700",
                                  fontSize: "11.5px",
                                  minWidth: "26px",
                                  fontFamily: '"IBM Plex Mono", monospace',
                                }}
                              >
                                {used}
                              </span>
                              <span
                                style={{
                                  color: "#cbd5e1",
                                  fontSize: "11px",
                                  margin: "0 2px",
                                }}
                              >
                                /
                              </span>
                              <span
                                style={{
                                  color: "#64748b",
                                  fontSize: "11.5px",
                                  fontFamily: '"IBM Plex Mono", monospace',
                                }}
                              >
                                {quota}
                              </span>
                            </td>
                            <td
                              style={{
                                padding: "7px 10px",
                                textAlign: "center",
                              }}
                            >
                              <span
                                style={{
                                  display: "inline-block",
                                  background: isFull
                                    ? "#f0fdf4"
                                    : isOver
                                      ? "#fef2f2"
                                      : "#fff7ed",
                                  color: isFull
                                    ? "#15803d"
                                    : isOver
                                      ? "#dc2626"
                                      : "#c2410c",
                                  border: `1px solid ${isFull ? "#86efac" : isOver ? "#fca5a5" : "#fed7aa"}`,
                                  borderRadius: "4px",
                                  padding: "1px 7px",
                                  fontWeight: "700",
                                  fontSize: "11.5px",
                                  minWidth: "26px",
                                  fontFamily: '"IBM Plex Mono", monospace',
                                }}
                              >
                                {remaining}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                  {/* Footer summary row */}
                  {(() => {
                    const relevantOpts = filteredClassOptions.filter(
                      (opt) =>
                        selectedRoomDetails[opt.pairing_id] !== undefined,
                    );
                    const totalQuota = relevantOpts.reduce(
                      (s, opt) =>
                        s + (selectedRoomDetails[opt.pairing_id] || 0),
                      0,
                    );
                    const totalUsed = relevantOpts.reduce(
                      (s, opt) =>
                        s + (savedCountByPairingId[opt.pairing_id] || 0),
                      0,
                    );
                    const totalRemaining = Math.max(totalQuota - totalUsed, 0);
                    return (
                      <tfoot>
                        <tr
                          style={{
                            borderTop: "1.5px solid #e2e8f0",
                            background: "#f8fafc",
                          }}
                        >
                          <td
                            style={{
                              padding: "7px 12px",
                              fontWeight: "700",
                              color: "#334155",
                              fontSize: "12px",
                            }}
                          >
                            Total
                          </td>
                          <td
                            style={{
                              padding: "7px 10px",
                              textAlign: "center",
                              fontWeight: "700",
                              color: "#1d4ed8",
                              fontSize: "12px",
                              fontFamily: '"IBM Plex Mono", monospace',
                            }}
                          >
                            {totalUsed}
                            <span style={{ color: "#cbd5e1", margin: "0 2px" }}>
                              /
                            </span>
                            <span style={{ color: "#64748b" }}>
                              {totalQuota}
                            </span>
                          </td>
                          <td
                            style={{
                              padding: "7px 10px",
                              textAlign: "center",
                              fontWeight: "700",
                              color:
                                totalRemaining === 0 ? "#15803d" : "#c2410c",
                              fontSize: "12px",
                              fontFamily: '"IBM Plex Mono", monospace',
                            }}
                          >
                            {totalRemaining}
                          </td>
                        </tr>
                      </tfoot>
                    );
                  })()}
                </table>
              </div>
            )}

            {/* Drag hint */}
            <div
              style={{
                padding: "5px 12px",
                background: "#f8fafc",
                borderTop: "1px solid #f1f5f9",
                textAlign: "center",
              }}
            >
              <span
                style={{
                  fontSize: "10.5px",
                  color: "#94a3b8",
                  fontStyle: "italic",
                }}
              >
                Drag header to move
              </span>
            </div>
          </div>,
          document.body,
        )}

      {/* Report Print Preview Modal */}
      {previewType &&
        ReactDOM.createPortal(
          <div
            style={{
              position: "fixed",
              inset: 0,
              backgroundColor: "rgba(15, 23, 42, 0.7)",
              backdropFilter: "blur(4px)",
              zIndex: 99999,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "20px",
            }}
            onClick={(e) => {
              if (e.target === e.currentTarget) closePreview();
            }}
          >
            <div
              style={{
                width: "96vw",
                maxWidth: "1400px",
                height: "92vh",
                backgroundColor: "#fff",
                borderRadius: "12px",
                boxShadow: "0 25px 60px -15px rgba(0, 0, 0, 0.5)",
                display: "flex",
                flexDirection: "column",
                overflow: "hidden",
                border: "1px solid #cbd5e1",
              }}
            >
              <div style={styles.previewHeaderDark}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "14px",
                    flex: 1,
                    minWidth: 0,
                  }}
                >
                  <button
                    style={styles.btnCircleClose}
                    onClick={closePreview}
                    title="Close Preview (Esc)"
                  >
                    <X size={18} />
                  </button>
                  <span style={styles.previewTitle}>
                    {previewType === "attendance"
                      ? "ATTENDANCE SHEET"
                      : previewType === "list"
                        ? "STUDENT SEATING LIST"
                        : previewType === "layout"
                          ? "ROOM FLOOR LAYOUT"
                          : previewType === "stickers"
                            ? "DESK STICKERS"
                            : previewType === "door-notice"
                              ? "EXAMINATION ROOM NOTICE"
                              : previewType.toUpperCase()}{" "}
                    — {selectedRoom?.room_no || "Room"}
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
                      placeholder="Search Student or Roll No..."
                      style={styles.headerSearch}
                      value={previewSearchTerm}
                      onChange={(e) => setPreviewSearchTerm(e.target.value)}
                      onKeyDown={(e) =>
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
                      onClick={() =>
                        generateReport(previewType, previewSearchTerm)
                      }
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
                    onClick={handleDownloadPdf}
                    disabled={downloading}
                  >
                    {downloading ? (
                      <Spinner size="xs" text="Preparing PDF..." inline color="currentColor" />
                    ) : (
                      <>
                        <Download size={16} />
                        <span>Download PDF</span>
                      </>
                    )}
                  </button>
                  <button
                    style={styles.btnPrintCyan}
                    onClick={handlePrintPreview}
                  >
                    <Printer size={16} />
                    <span>Print Now</span>
                  </button>
                </div>
              </div>
              <div
                style={{
                  flex: 1,
                  background: "#525659",
                  position: "relative",
                  overflow: "hidden",
                }}
              >
                {generating ? (
                  <div style={styles.emptyState}>
                    <Spinner size="lg" text="Generating Report Preview..." color="#38bdf8" textStyle={{ color: "#fff", marginTop: "12px" }} />
                  </div>
                ) : (
                  <iframe
                    id="assign-report-preview-frame"
                    src={previewBlobUrl || "about:blank"}
                    style={{
                      width: "100%",
                      height: "100%",
                      border: "none",
                      backgroundColor: "#fff",
                    }}
                    title="Print Preview"
                  />
                )}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
};

const styles = {
  // ── Page shell ────────────────────────────────────────────────────────────
  container: {
    fontFamily: '"IBM Plex Sans", sans-serif',
    background: "#f8fafc",
    padding: "var(--page-padding)",
    minHeight: "calc(100vh - 100px)",
  },

  // ── Control bar ───────────────────────────────────────────────────────────
  controlBar: {
    display: "flex",
    flexDirection: "column",
    gap: "12px",
    background: "#fff",
    border: "1px solid #e2e8f0",
    borderRadius: "10px",
    padding: "12px 18px",
    marginBottom: "14px",
    boxShadow: "0 1px 3px rgba(15,23,42,0.04)",
    position: "sticky",
    top: "0",
    zIndex: 5,
  },
  controlBarTop: {
    display: "flex",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "flex-end",
    gap: "14px",
    width: "100%",
  },
  controlBarSelectors: {
    display: "flex",
    gap: "12px",
    alignItems: "flex-end",
    flexWrap: "wrap",
    flex: "1 1 480px",
  },
  controlBarMetrics: {
    display: "flex",
    gap: "8px",
    alignItems: "flex-end",
    flexWrap: "wrap",
  },
  controlBarToolbar: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "10px",
    paddingTop: "10px",
    borderTop: "1px solid #f1f5f9",
    width: "100%",
  },

  filterGroup: { minWidth: "150px", flex: "1 1 150px" },
  filterLabel: {
    fontSize: "11px",
    fontWeight: "700",
    color: "#64748b",
    marginBottom: "5px",
    display: "block",
    textTransform: "uppercase",
    letterSpacing: "0.04em",
  },

  modeToggle: {
    display: "flex",
    alignItems: "center",
    gap: "5px",
    height: "32px",
    padding: "0 12px",
    borderRadius: "6px",
    fontSize: "12px",
    fontWeight: "600",
    cursor: "pointer",
    fontFamily: '"IBM Plex Sans", sans-serif',
    whiteSpace: "nowrap",
    border: "1px solid transparent",
    transition: "background 0.15s, color 0.15s",
  },
  modeToggleOn: {
    background: "#0d9488",
    color: "#fff",
    borderColor: "#0d9488",
  },
  modeToggleOff: {
    background: "#f8fafc",
    color: "#475569",
    borderColor: "#cbd5e1",
  },

  // ── Metric chips ──────────────────────────────────────────────────────────
  metricChip: {
    display: "flex",
    alignItems: "center",
    gap: "9px",
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
    borderRadius: "8px",
    padding: "7px 12px",
    minWidth: "108px",
  },
  metricChipAccent: { background: "#ecfdf5", borderColor: "#a7f3d0" },
  metricIconWrap: {
    width: "26px",
    height: "26px",
    borderRadius: "6px",
    background: "#e2e8f0",
    color: "#475569",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  metricIconWrapAccent: { background: "#0d9488", color: "#fff" },
  metricTextWrap: {
    display: "flex",
    flexDirection: "column",
    lineHeight: "1.15",
  },
  metricValue: {
    fontFamily: '"IBM Plex Mono", monospace',
    fontSize: "17px",
    fontWeight: "700",
    color: "#0f172a",
  },
  metricLabel: {
    fontSize: "10.5px",
    fontWeight: "600",
    color: "#64748b",
    textTransform: "uppercase",
    letterSpacing: "0.03em",
  },

  // ── Status row ────────────────────────────────────────────────────────────
  statusRow: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: "10px 18px",
    padding: "9px 4px",
    marginBottom: "14px",
    fontSize: "12.5px",
  },
  statusNote: {
    display: "flex",
    alignItems: "center",
    gap: "6px",
    color: "#475569",
    fontWeight: "500",
  },
  targetPills: { display: "flex", flexWrap: "wrap", gap: "6px" },
  targetPill: {
    background: "#fff",
    border: "1px solid #cbd5e1",
    borderRadius: "6px",
    padding: "3px 9px",
    fontSize: "12px",
    color: "#334155",
    fontWeight: "500",
    transition: "background 0.2s, border-color 0.2s, color 0.2s",
    cursor: "default",
    userSelect: "none",
  },

  legendRow: { display: "flex", flexWrap: "wrap", gap: "6px" },
  legendItem: {
    padding: "3px 10px",
    borderRadius: "12px",
    fontSize: "11.5px",
    fontWeight: "600",
  },

  // ── Main layout: floor plan + status rail ───────────────────────────────
  mainLayout: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr) 220px",
    gap: "16px",
    marginBottom: "16px",
  },

  gridContainer: {
    background: "#fff",
    padding: "20px 24px",
    minHeight: "520px",
    border: "1px solid #e2e8f0",
    borderRadius: "10px",
    boxShadow: "0 1px 2px rgba(15,23,42,0.04)",
  },

  podiumIndicator: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    marginBottom: "24px",
    maxWidth: "420px",
    marginLeft: "auto",
    marginRight: "auto",
  },
  podiumLine: { flex: 1, height: "1px", background: "#cbd5e1" },
  podiumLabel: {
    fontSize: "10.5px",
    fontWeight: "700",
    color: "#94a3b8",
    textTransform: "uppercase",
    letterSpacing: "0.08em",
    whiteSpace: "nowrap",
  },

  seatingLayout: { display: "flex", gap: "0" },
  aisleGap: {
    width: "36px",
    flexShrink: 0,
    borderLeft: "1px dashed #e2e8f0",
    borderRight: "1px dashed #e2e8f0",
    margin: "0 8px",
  },
  sideColumn: {
    flex: 1,
    display: "flex",
    flexDirection: "column",
    gap: "22px",
    minWidth: 0,
  },

  bench: { background: "#fff" },
  benchHeader: {
    display: "flex",
    width: "100%",
    marginBottom: "6px",
    alignItems: "center",
  },
  headerLabelLeft: {
    flex: 1,
    textAlign: "left",
    fontSize: "10.5px",
    color: "#94a3b8",
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: "0.04em",
  },
  headerLabelCenter: {
    flex: 1,
    textAlign: "center",
    fontSize: "11px",
    color: "#475569",
    fontWeight: "700",
    fontFamily: '"IBM Plex Mono", monospace',
  },
  headerLabelRight: {
    flex: 1,
    textAlign: "right",
    fontSize: "10.5px",
    color: "#94a3b8",
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: "0.04em",
  },

  benchGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(3, 1fr)",
    border: "1.5px solid #94a3b8",
    borderRadius: "8px",
    overflow: "hidden",
  },
  seatSlot: {
    background: "#fff",
    padding: "7px",
    borderRight: "1px solid #e2e8f0",
    display: "flex",
    flexDirection: "column",
    gap: "6px",
    transition: "background 0.12s, border-color 0.12s",
  },
  selectContainer: {
    border: "1px solid #cbd5e1",
    borderRadius: "5px",
    padding: "1px",
    background: "#fff",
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
  symbolBadge: {
    position: "absolute",
    top: "4px",
    right: "6px",
    fontSize: "9.5px",
    fontWeight: "700",
    opacity: 0.8,
    fontFamily: '"IBM Plex Mono", monospace',
  },

  // ── Room status rail ─────────────────────────────────────────────────────
  sidebar: { display: "flex", flexDirection: "column", gap: "14px" },
  roomListCard: {
    background: "#fff",
    border: "1px solid #e2e8f0",
    borderRadius: "10px",
    overflow: "hidden",
    boxShadow: "0 1px 2px rgba(15,23,42,0.04)",
  },
  listHeader: {
    display: "flex",
    alignItems: "center",
    gap: "6px",
    background: "#f1f5f9",
    color: "#475569",
    padding: "9px 12px",
    fontWeight: "700",
    fontSize: "11.5px",
    textTransform: "uppercase",
    letterSpacing: "0.03em",
  },
  listHeaderOpen: { background: "#ecfdf5", color: "#0d9488" },
  listHeaderCount: {
    marginLeft: "auto",
    fontFamily: '"IBM Plex Mono", monospace',
    fontSize: "11px",
    background: "rgba(15,23,42,0.06)",
    borderRadius: "10px",
    padding: "1px 7px",
  },
  listBody: { padding: "4px", maxHeight: "320px", overflowY: "auto" },
  listEmpty: {
    padding: "14px 10px",
    textAlign: "center",
    fontSize: "12px",
    color: "#94a3b8",
  },
  roomItem: {
    padding: "8px 10px",
    borderRadius: "6px",
    fontSize: "12.5px",
    color: "#1e293b",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    fontWeight: "600",
  },
  roomBadge: {
    background: "#fee2e2",
    color: "#b91c1c",
    fontSize: "10.5px",
    fontWeight: "800",
    minWidth: "20px",
    height: "20px",
    borderRadius: "10px",
    padding: "0 6px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontFamily: '"IBM Plex Mono", monospace',
  },

  // ── Footer actions ───────────────────────────────────────────────────────
  footer: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "12px",
    padding: "14px 18px",
    background: "#fff",
    border: "1px solid #e2e8f0",
    borderRadius: "10px",
    position: "sticky",
    bottom: "0",
    boxShadow: "0 -1px 2px rgba(15,23,42,0.04)",
  },
  footerGroup: {
    display: "flex",
    gap: "8px",
    alignItems: "center",
    flexWrap: "wrap",
  },

  btnGhost: {
    display: "flex",
    alignItems: "center",
    gap: "6px",
    height: "36px",
    padding: "0 14px",
    background: "#fff",
    border: "1px solid #e2e8f0",
    color: "#475569",
    borderRadius: "4px",
    cursor: "pointer",
    fontWeight: "600",
    fontSize: "13px",
    fontFamily: '"IBM Plex Sans", sans-serif',
  },
  btnGhostSwapActive: {
    background: "#fffbeb",
    border: "1px solid #d97706",
    color: "#92400e",
  },
  btnDanger: {
    display: "flex",
    alignItems: "center",
    gap: "6px",
    height: "36px",
    padding: "0 14px",
    background: "#fff",
    border: "1px solid #fecaca",
    color: "#dc2626",
    borderRadius: "4px",
    cursor: "pointer",
    fontWeight: "600",
    fontSize: "13px",
    fontFamily: '"IBM Plex Sans", sans-serif',
  },
  btnSecondary: {
    display: "flex",
    alignItems: "center",
    gap: "6px",
    height: "36px",
    padding: "0 16px",
    background: "#051f5eff",
    color: "#fff",
    border: "none",
    borderRadius: "4px",
    cursor: "pointer",
    fontWeight: "600",
    fontSize: "13px",
    fontFamily: '"IBM Plex Sans", sans-serif',
  },
  btnPrimary: {
    display: "flex",
    alignItems: "center",
    gap: "6px",
    height: "36px",
    padding: "0 18px",
    background: "#0583ad",
    color: "#fff",
    border: "none",
    borderRadius: "4px",
    cursor: "pointer",
    fontWeight: "700",
    fontSize: "13px",
    fontFamily: '"IBM Plex Sans", sans-serif',
  },

  // ── Empty state ──────────────────────────────────────────────────────────
  emptyState: {
    height: "420px",
    width: "100%",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    color: "#94a3b8",
    gap: "10px",
    textAlign: "center",
  },
  emptyStateTitle: {
    fontSize: "15px",
    fontWeight: "700",
    color: "#475569",
    margin: 0,
  },
  emptyStateSub: {
    fontSize: "13px",
    color: "#94a3b8",
    margin: 0,
    maxWidth: "320px",
  },

  // ── PDF preview ──────────────────────────────────────────────────────────
  previewSection: {
    marginTop: "20px",
    background: "#f1f5f9",
    borderRadius: "12px",
    border: "1px solid #cbd5e1",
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
    background: "#1e293b",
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
    background: "#0d9488",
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
    background: "#1e293b",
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

  // ── Expand button in control bar ─────────────────────────────────────────
  expandBtn: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    width: "36px",
    height: "36px",
    padding: 0,
    background: "#f1f5f9",
    border: "1px solid #e2e8f0",
    borderRadius: "8px",
    cursor: "pointer",
    color: "#475569",
    transition: "background 0.15s, color 0.15s, border-color 0.15s",
    flexShrink: 0,
  },

  // ── Portal wrapper (full screen, above everything) ────────────────────────
  expandPortalWrap: {
    position: "fixed",
    inset: 0,
    zIndex: 9999,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },

  // ── Backdrop ──────────────────────────────────────────────────────────────
  expandOverlay: {
    position: "absolute",
    inset: 0,
    background: "rgba(15,23,42,0.6)",
    backdropFilter: "blur(3px)",
    cursor: "pointer",
  },

  // ── Modal panel ───────────────────────────────────────────────────────────
  expandModal: {
    position: "relative",
    zIndex: 1,
    width: "min(94vw, 1360px)",
    maxHeight: "95vh",
    background: "#fff",
    borderRadius: "14px",
    boxShadow: "0 32px 80px rgba(15,23,42,0.35)",
    display: "flex",
    flexDirection: "column",
    overflow: "hidden",
  },

  // ── Expanded view internal header ─────────────────────────────────────────
  expandedHeader: {
    display: "flex",
    flexDirection: "column",
    gap: 0,
    borderBottom: "1px solid #e2e8f0",
    background: "#fff",
    flexShrink: 0,
  },
  expandedHeaderRow: {
    display: "flex",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "12px",
    padding: "12px 24px",
    borderBottom: "1px solid #f1f5f9",
  },
  expandedHeaderLeft: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    flex: "1 1 auto",
  },
  expandedRoomBadge: {
    display: "inline-flex",
    alignItems: "center",
    gap: "5px",
    background: "#0583ad",
    color: "#fff",
    padding: "4px 12px",
    borderRadius: "20px",
    fontSize: "13px",
    fontWeight: "700",
    fontFamily: '"IBM Plex Mono", monospace',
  },
  expandedExamLabel: {
    fontSize: "13px",
    fontWeight: "600",
    color: "#475569",
  },
  expandedStats: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
    borderRadius: "8px",
    padding: "6px 14px",
    fontSize: "12.5px",
    color: "#334155",
  },
  expandedStat: {
    display: "inline-flex",
    alignItems: "center",
    gap: "5px",
  },
  expandedStatDivider: {
    width: "1px",
    height: "14px",
    background: "#cbd5e1",
    display: "inline-block",
  },
  expandedCloseBtn: {
    display: "inline-flex",
    alignItems: "center",
    gap: "6px",
    padding: "0 14px",
    height: "32px",
    background: "#fff",
    border: "1px solid #e2e8f0",
    borderRadius: "7px",
    cursor: "pointer",
    fontSize: "12px",
    fontWeight: "600",
    color: "#64748b",
    fontFamily: '"IBM Plex Sans", sans-serif',
    marginLeft: "auto",
    flexShrink: 0,
    transition: "background 0.13s, border-color 0.13s",
  },

  // ── Expanded toolbar (row 2) ──────────────────────────────────────────────
  expandedToolbar: {
    display: "flex",
    alignItems: "center",
    gap: "6px",
    padding: "8px 24px",
    background: "#f8fafc",
  },
  expBtn: {
    display: "inline-flex",
    alignItems: "center",
    gap: "5px",
    padding: "0 13px",
    height: "32px",
    background: "#fff",
    border: "1px solid #e2e8f0",
    borderRadius: "6px",
    cursor: "pointer",
    fontSize: "12.5px",
    fontWeight: "600",
    color: "#334155",
    fontFamily: '"IBM Plex Sans", sans-serif',
    whiteSpace: "nowrap",
    flexShrink: 0,
    transition: "background 0.12s, border-color 0.12s",
  },
  expBtnDisabled: {
    opacity: 0.4,
    cursor: "not-allowed",
    background: "#f8fafc",
  },
  expBtnDanger: {
    color: "#dc2626",
    border: "1px solid #fecaca",
    background: "#fff",
  },
  expBtnSave: {
    color: "#fff",
    background: "#0583ad",
    border: "1px solid #0583ad",
    fontWeight: "700",
  },
  expRoomCounter: {
    fontSize: "12px",
    fontWeight: "600",
    color: "#94a3b8",
    fontFamily: '"IBM Plex Mono", monospace',
    padding: "0 4px",
    whiteSpace: "nowrap",
  },
  expDivider: {
    width: "1px",
    height: "20px",
    background: "#e2e8f0",
    flexShrink: 0,
    margin: "0 4px",
  },

  // ── Modal scrollable body ─────────────────────────────────────────────────
  expandModalBody: {
    overflowY: "auto",
    flex: 1,
    padding: "20px 28px 28px 28px",
  },

  // ── Top Toolbar & Export Menu ─────────────────────────────────────────────
  btnSaveMain: {
    display: "inline-flex",
    alignItems: "center",
    gap: "6px",
    height: "34px",
    padding: "0 16px",
    background: "#0583ad",
    color: "#fff",
    border: "none",
    borderRadius: "6px",
    fontWeight: "700",
    fontSize: "12.5px",
    cursor: "pointer",
    boxShadow: "0 2px 4px rgba(5,131,173,0.25)",
    transition: "background 0.15s, transform 0.1s",
  },
  studioToggleBtn: {
    display: "inline-flex",
    alignItems: "center",
    gap: "6px",
    height: "34px",
    padding: "0 12px",
    background: "#f8fafc",
    color: "#334155",
    border: "1px solid #cbd5e1",
    borderRadius: "6px",
    fontWeight: "600",
    fontSize: "12px",
    cursor: "pointer",
    transition: "background 0.15s, border-color 0.15s",
  },
  toolbarActionBtn: {
    display: "inline-flex",
    alignItems: "center",
    gap: "6px",
    height: "34px",
    padding: "0 12px",
    background: "#fff",
    color: "#334155",
    border: "1px solid #cbd5e1",
    borderRadius: "6px",
    fontWeight: "600",
    fontSize: "12px",
    cursor: "pointer",
    transition: "all 0.15s",
  },
  exportTriggerBtn: {
    display: "inline-flex",
    alignItems: "center",
    gap: "6px",
    height: "34px",
    padding: "0 14px",
    background: "linear-gradient(135deg, #0583ad 0%, #0369a1 100%)",
    color: "#fff",
    border: "none",
    borderRadius: "7px",
    fontWeight: "700",
    fontSize: "12px",
    cursor: "pointer",
    boxShadow: "0 2px 6px rgba(5,131,173,0.3)",
    transition: "opacity 0.15s, transform 0.1s",
    letterSpacing: "0.01em",
  },
  exportDropdownMenu: {
    position: "absolute",
    top: "calc(100% + 8px)",
    right: "0",
    background: "#fff",
    border: "1px solid #e2e8f0",
    borderRadius: "12px",
    boxShadow:
      "0 20px 50px rgba(15,23,42,0.15), 0 4px 12px rgba(15,23,42,0.08)",
    width: "290px",
    zIndex: 200,
    padding: "6px",
    animation: "fadeInDown 0.15s ease",
  },
  exportDropdownHeader: {
    display: "flex",
    alignItems: "center",
    gap: "7px",
    padding: "10px 12px 8px 12px",
    borderBottom: "1px solid #f1f5f9",
    marginBottom: "4px",
    fontSize: "12.5px",
    fontWeight: "700",
    color: "#0f172a",
  },
  exportMenuSectionTitle: {
    fontSize: "10px",
    fontWeight: "700",
    color: "#94a3b8",
    textTransform: "uppercase",
    letterSpacing: "0.06em",
    padding: "6px 10px 3px 10px",
  },
  exportMenuItem: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    width: "100%",
    padding: "7px 8px",
    background: "transparent",
    border: "1px solid transparent",
    borderRadius: "8px",
    cursor: "pointer",
    textAlign: "left",
    color: "#1e293b",
    transition: "background 0.12s, border-color 0.12s",
    marginBottom: "2px",
  },
  exportIconBadge: {
    width: "30px",
    height: "30px",
    borderRadius: "8px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  exportItemText: {
    flex: 1,
    minWidth: 0,
  },
  exportItemTitle: {
    fontSize: "12.5px",
    fontWeight: "600",
    color: "#1e293b",
    display: "flex",
    alignItems: "center",
    gap: "6px",
  },
  exportItemSub: {
    fontSize: "10.5px",
    color: "#94a3b8",
    marginTop: "1px",
  },
  exportBadgeNew: {
    fontSize: "9px",
    fontWeight: "800",
    background: "#059669",
    color: "#fff",
    padding: "1px 5px",
    borderRadius: "4px",
    letterSpacing: "0.04em",
  },
  exportMenuDivider: {
    height: "1px",
    background: "#f1f5f9",
    margin: "6px 8px",
  },

  // ── Seating Canvas Blackboard & Aisles ────────────────────────────────────
  blackboardBanner: {
    display: "flex",
    justifyContent: "center",
    marginBottom: "20px",
  },
  blackboardFrame: {
    display: "inline-flex",
    alignItems: "center",
    gap: "8px",
    background: "#1e293b",
    color: "#f8fafc",
    padding: "6px 20px",
    borderRadius: "20px",
    fontSize: "11.5px",
    fontWeight: "700",
    letterSpacing: "0.06em",
    textTransform: "uppercase",
    boxShadow: "0 2px 8px rgba(15,23,42,0.15)",
    border: "1px solid #334155",
  },
  aisleLabel: {
    position: "sticky",
    top: "80px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "10px",
    fontWeight: "700",
    letterSpacing: "0.12em",
    color: "#94a3b8",
    textTransform: "uppercase",
    writingMode: "vertical-rl",
    transform: "rotate(180deg)",
    padding: "12px 0",
  },

  // ── Tactile Seat Cards ───────────────────────────────────────────────────
  seatCardEmpty: {
    background: "#fafafa",
    border: "1.5px dashed #cbd5e1",
    borderRadius: "8px",
    padding: "8px",
    minHeight: "82px",
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-between",
    cursor: "pointer",
    transition: "all 0.15s cubic-bezier(0.4, 0, 0.2, 1)",
    userSelect: "none",
  },
  seatCardEmptyHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    width: "100%",
  },
  seatCardEmptyBody: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flex: 1,
    padding: "4px 0",
  },
  seatCodeBadge: {
    fontSize: "10px",
    fontWeight: "700",
    color: "#475569",
    background: "#e2e8f0",
    borderRadius: "4px",
    padding: "1px 5px",
    fontFamily: '"IBM Plex Mono", monospace',
  },
  seatEmptyDot: {
    width: "6px",
    height: "6px",
    borderRadius: "50%",
    background: "#cbd5e1",
  },
  seatEmptyLabel: {
    fontSize: "11px",
    fontWeight: "600",
    color: "#94a3b8",
    letterSpacing: "0.02em",
  },
  seatCardSwapTarget: {
    background: "#fef3c7",
    borderColor: "#f59e0b",
    boxShadow: "0 0 0 2px rgba(245,158,11,0.25)",
  },

  seatCardOccupied: {
    background: "#fff",
    border: "1.5px solid #cbd5e1",
    borderRadius: "8px",
    padding: "8px 10px",
    minHeight: "82px",
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-between",
    boxShadow: "0 1px 3px rgba(15,23,42,0.06)",
    transition: "all 0.15s cubic-bezier(0.4, 0, 0.2, 1)",
    position: "relative",
  },
  seatCardHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "6px",
    marginBottom: "6px",
  },
  seatClassPill: {
    fontSize: "10.5px",
    fontWeight: "700",
    padding: "1px 6px",
    borderRadius: "4px",
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
    maxWidth: "90px",
    display: "inline-block",
  },
  seatActionsRow: {
    display: "flex",
    alignItems: "center",
    gap: "2px",
    marginLeft: "auto",
  },
  seatMiniBtn: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: "20px",
    height: "20px",
    padding: 0,
    background: "#f1f5f9",
    border: "none",
    borderRadius: "4px",
    cursor: "pointer",
    color: "#64748b",
    transition: "background 0.12s, color 0.12s",
  },
  seatCardBody: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    minWidth: 0,
  },
  seatAvatar: {
    width: "26px",
    height: "26px",
    borderRadius: "50%",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "10.5px",
    fontWeight: "700",
    flexShrink: 0,
  },
  seatNameInfo: {
    minWidth: 0,
    flex: 1,
  },
  seatStudentName: {
    fontSize: "12px",
    fontWeight: "700",
    color: "#0f172a",
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
    lineHeight: "1.2",
  },
  seatMetaRow: {
    display: "flex",
    alignItems: "center",
    gap: "6px",
    marginTop: "2px",
    fontSize: "10.5px",
  },
  seatMetaItem: {
    color: "#64748b",
    fontFamily: '"IBM Plex Mono", monospace',
    fontWeight: "500",
  },
  seatConflictPill: {
    position: "absolute",
    bottom: "-7px",
    right: "8px",
    background: "#fee2e2",
    color: "#b91c1c",
    fontSize: "9.5px",
    fontWeight: "700",
    borderRadius: "10px",
    padding: "0 6px",
    border: "1px solid #fca5a5",
    boxShadow: "0 1px 2px rgba(0,0,0,0.05)",
  },

  // ── Integrated Studio Sidebar (Right Rail) ────────────────────────────────
  studioSidebar: {
    width: "280px",
    background: "#fff",
    border: "1px solid #e2e8f0",
    borderRadius: "10px",
    display: "flex",
    flexDirection: "column",
    overflow: "hidden",
    boxShadow: "0 1px 3px rgba(15,23,42,0.04)",
    alignSelf: "flex-start",
    position: "sticky",
    top: "74px",
    maxHeight: "calc(100vh - 100px)",
  },
  studioTabsHeader: {
    display: "flex",
    borderBottom: "1px solid #e2e8f0",
    background: "#f8fafc",
    padding: "4px",
    gap: "4px",
  },
  studioTabBtn: {
    flex: 1,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "5px",
    height: "30px",
    padding: "0 6px",
    background: "none",
    border: "none",
    borderRadius: "6px",
    fontSize: "11.5px",
    fontWeight: "600",
    color: "#64748b",
    cursor: "pointer",
    transition: "all 0.12s",
  },
  studioTabBtnActive: {
    background: "#fff",
    color: "#0583ad",
    fontWeight: "700",
    boxShadow: "0 1px 2px rgba(0,0,0,0.05)",
  },
  studioTabBadge: {
    fontSize: "10px",
    fontWeight: "700",
    padding: "1px 5px",
    borderRadius: "10px",
    background: "#e2e8f0",
    color: "#475569",
    fontFamily: '"IBM Plex Mono", monospace',
  },
  studioTabBody: {
    display: "flex",
    flexDirection: "column",
    overflowY: "auto",
    flex: 1,
  },
  sidebarSearchInput: {
    width: "100%",
    height: "30px",
    padding: "0 26px 0 28px",
    fontSize: "11.5px",
    border: "1px solid #cbd5e1",
    borderRadius: "6px",
    outline: "none",
    background: "#fff",
  },
  sidebarSelectInput: {
    width: "100%",
    height: "28px",
    fontSize: "11px",
    border: "1px solid #cbd5e1",
    borderRadius: "6px",
    padding: "0 6px",
    background: "#fff",
    color: "#334155",
    outline: "none",
  },
  sidebarRosterList: {
    padding: "8px 10px",
    display: "flex",
    flexDirection: "column",
    gap: "6px",
    overflowY: "auto",
    maxHeight: "calc(100vh - 270px)",
  },
  sidebarEmptyState: {
    padding: "30px 16px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    textAlign: "center",
  },
  rosterCard: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "6px 8px",
    borderRadius: "6px",
    border: "1px solid #e2e8f0",
    background: "#fff",
    gap: "6px",
    transition: "border-color 0.12s, box-shadow 0.12s",
  },
  rosterAvatar: {
    width: "24px",
    height: "24px",
    borderRadius: "50%",
    background: "#e0f2fe",
    color: "#0369a1",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "10px",
    fontWeight: "700",
    flexShrink: 0,
  },
  rosterStudentName: {
    fontSize: "11.5px",
    fontWeight: "600",
    color: "#1e293b",
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
    maxWidth: "125px",
  },
  rosterStudentMeta: {
    display: "flex",
    alignItems: "center",
    gap: "5px",
    fontSize: "10px",
    color: "#64748b",
    fontFamily: '"IBM Plex Mono", monospace',
  },
  rosterClassBadge: {
    background: "#f1f5f9",
    color: "#475569",
    padding: "0 4px",
    borderRadius: "3px",
    fontWeight: "600",
  },
  rosterPlaceBtn: {
    display: "inline-flex",
    alignItems: "center",
    gap: "4px",
    padding: "3px 7px",
    fontSize: "11px",
    fontWeight: "700",
    color: "#0583ad",
    background: "#eff6ff",
    border: "1px solid #bfdbfe",
    borderRadius: "4px",
    cursor: "pointer",
    flexShrink: 0,
    whiteSpace: "nowrap",
    transition: "background 0.12s",
  },
  quotaRowCard: {
    padding: "8px 10px",
    borderRadius: "6px",
    border: "1px solid #e2e8f0",
    background: "#fff",
  },
  quotaProgressBarBg: {
    width: "100%",
    height: "6px",
    borderRadius: "3px",
    background: "#e2e8f0",
    overflow: "hidden",
  },
  quotaProgressBarFill: {
    height: "100%",
    borderRadius: "3px",
    transition: "width 0.3s ease",
  },
  roomSwitchCard: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "8px 10px",
    borderRadius: "7px",
    border: "1.5px solid #e2e8f0",
    cursor: "pointer",
    transition: "all 0.12s",
  },
  roomSwitchIconWrap: {
    width: "26px",
    height: "26px",
    borderRadius: "6px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },

  // ── Quick Seat Assign Popover Modal ───────────────────────────────────────
  pickerOverlay: {
    position: "fixed",
    inset: 0,
    background: "rgba(15,23,42,0.5)",
    backdropFilter: "blur(3px)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 9999,
  },
  pickerModal: {
    background: "#fff",
    borderRadius: "12px",
    width: "min(90vw, 440px)",
    maxHeight: "80vh",
    display: "flex",
    flexDirection: "column",
    boxShadow: "0 24px 60px rgba(15,23,42,0.3)",
    overflow: "hidden",
  },
  pickerHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "12px 16px",
    borderBottom: "1px solid #e2e8f0",
    background: "#f8fafc",
  },
  pickerSeatBadge: {
    background: "#0583ad",
    color: "#fff",
    borderRadius: "6px",
    padding: "3px 8px",
    fontWeight: "700",
    fontSize: "12px",
    fontFamily: '"IBM Plex Mono", monospace',
  },
  pickerCloseBtn: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: "28px",
    height: "28px",
    borderRadius: "50%",
    border: "none",
    background: "#e2e8f0",
    color: "#475569",
    cursor: "pointer",
  },
  pickerFilterBar: {
    display: "flex",
    gap: "8px",
    padding: "10px 14px",
    borderBottom: "1px solid #f1f5f9",
    background: "#fff",
  },
  pickerSearchInput: {
    width: "100%",
    height: "32px",
    padding: "0 28px 0 30px",
    fontSize: "12px",
    border: "1px solid #cbd5e1",
    borderRadius: "6px",
    outline: "none",
  },
  pickerClassSelect: {
    width: "140px",
    height: "32px",
    fontSize: "11.5px",
    border: "1px solid #cbd5e1",
    borderRadius: "6px",
    padding: "0 8px",
    outline: "none",
    background: "#fff",
    color: "#334155",
  },
  pickerListContainer: {
    padding: "8px 12px",
    overflowY: "auto",
    flex: 1,
    display: "flex",
    flexDirection: "column",
    gap: "6px",
    maxHeight: "380px",
  },
  pickerEmptyState: {
    padding: "30px 16px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    textAlign: "center",
  },
  pickerItem: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "8px 10px",
    borderRadius: "6px",
    border: "1px solid #e2e8f0",
    cursor: "pointer",
    transition: "all 0.12s",
  },
  pickerItemLeft: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    minWidth: 0,
    flex: 1,
  },
  pickerAvatar: {
    width: "28px",
    height: "28px",
    borderRadius: "50%",
    background: "#e0f2fe",
    color: "#0369a1",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "11px",
    fontWeight: "700",
    flexShrink: 0,
  },
  pickerStudentName: {
    fontSize: "12.5px",
    fontWeight: "600",
    color: "#0f172a",
    lineHeight: "1.2",
  },
  pickerStudentMeta: {
    display: "flex",
    alignItems: "center",
    gap: "6px",
    fontSize: "10.5px",
    color: "#64748b",
    marginTop: "2px",
    fontFamily: '"IBM Plex Mono", monospace',
  },
  pickerClassBadge: {
    background: "#f1f5f9",
    color: "#334155",
    padding: "0 4px",
    borderRadius: "3px",
    fontWeight: "600",
  },
  pickerAssignBtn: {
    padding: "4px 10px",
    fontSize: "11.5px",
    fontWeight: "700",
    color: "#fff",
    background: "#0583ad",
    border: "none",
    borderRadius: "5px",
    cursor: "pointer",
    flexShrink: 0,
  },
};

export default AssignStudentTab;
