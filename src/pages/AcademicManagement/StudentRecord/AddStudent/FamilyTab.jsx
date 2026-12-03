import React, { useState, useEffect, useMemo } from "react";
import { useSchedule } from "../../../../context/ScheduleContext";
import TabNavigation from "../../../../components/TabNavigation";
import TableControls from "../../../../components/TableControls";
import SearchableSelect from "../../../../components/SearchableSelect";
import AlertModal from "../../../../components/AlertModal";
import API_URL from "../../../../config/api";
import { Eye, Plus } from "lucide-react";
import AddNewMemberModal from "./FamilyTabModel/AddNewMemberModal";
import ViewFamilyMembersModal from "./FamilyTabModel/ViewFamilyMembersModal";
import DataTableFooter from "../../../../components/DataTableFooter";
import { TableSpinner } from "../../../../components/ui/Spinner";
import Button from "../../../../components/ui/Button";

function studentPlaceholderPhoto(gender) {
  const key = String(gender || "")
    .toLowerCase()
    .trim();
  return ["female", "f", "girl", "girls", "woman", "women"].includes(key)
    ? "/assets/Student-Girl-Icon.png"
    : "/assets/Student-Boy-Icon.png";
}

class LocalErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            padding: "50px",
            background: "#fee2e2",
            color: "#991b1b",
            border: "1px solid #b91c1c",
            margin: "20px",
          }}
        >
          <h2>FamilyTab Component Crashed</h2>
          <pre style={{ whiteSpace: "pre-wrap" }}>
            {this.state.error && this.state.error.toString()}
          </pre>
          <pre
            style={{
              whiteSpace: "pre-wrap",
              fontSize: "12px",
              marginTop: "10px",
            }}
          >
            {this.state.error && this.state.error.stack}
          </pre>
        </div>
      );
    }
    return this.props.children;
  }
}

const TABS = [
  { label: "ADMISSION", path: "/student/add" },
  { label: "QUICK ADMISSION", path: "/student/quick-add" },
  { label: "STUDENT LIST", path: "/student/list" },
  { label: "FAMILY", path: "/student/family" },
];

const getFamilyKey = (student) => {
  const rawParts = [
    student?.father_contact,
    student?.mother_contact,
    student?.guardian_contact,
    student?.father_name,
    student?.mother_name,
    student?.guardian_name,
    `${student?.father_name || ""}|${student?.mother_name || ""}`,
  ]
    .filter(Boolean)
    .map((value) => String(value).trim().toLowerCase());

  const normalized = [...new Set(rawParts.filter(Boolean))];
  if (normalized.length === 0) return `student:${student?.id ?? "unknown"}`;
  return normalized.join("|");
};

const FamilyTab = () => {
  const { classes, sections, activeYear } = useSchedule();

  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [alertConfig, setAlertConfig] = useState({
    show: false,
    title: "",
    message: "",
    type: "info",
    onConfirm: null,
    confirmText: "Okay",
    showCancel: false,
  });

  const [filters, setFilters] = useState({
    classId: "",
    sectionId: "",
    search: "",
    showOnlyFamilyMembers: false,
    entriesPerPage: 10,
    currentPage: 1,
  });

  const fetchStudents = async () => {
    try {
      setLoading(true);
      const token =
        localStorage.getItem("erp_token") ||
        localStorage.getItem("token") ||
        localStorage.getItem("erp_teacher_token");
      const yearParam = activeYear
        ? `?academic_year=${encodeURIComponent(activeYear)}`
        : "";
      const res = await fetch(`${API_URL}/api/students${yearParam}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });

      if (res.status === 401 || res.status === 403) {
        console.warn("Unauthorized / session expired when fetching students.");
        setStudents([]);
        return;
      }

      if (res.ok) {
        const data = await res.json();
        setStudents(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error("Failed to fetch students from API:", err);
      setAlertConfig({
        show: true,
        title: "Network Error",
        message: "Failed to load students. Please refresh the page.",
        type: "danger",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStudents();
  }, [activeYear]);

  const availableSections = useMemo(() => {
    if (!filters.classId) return [];
    const usedIds = [
      ...new Set(
        (students || [])
          .filter((s) => {
            const effectiveClassId = s.hist_class_id ?? s.class_id;
            return (
              effectiveClassId?.toString() === filters.classId?.toString() &&
              s.section_id &&
              s.section_id !== "0"
            );
          })
          .map(
            (s) => s.hist_section_id?.toString() ?? s.section_id?.toString(),
          ),
      ),
    ];
    return (sections || [])
      .filter((s) => usedIds.includes(s.id?.toString()))
      .map((s) => ({
        value: s.id?.toString() || "",
        label: String(s.name || s.section_name || "Unnamed Section"),
      }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [filters.classId, sections, students]);

  const handleClassChange = (val) => {
    setFilters((prev) => ({
      ...prev,
      classId: val,
      sectionId: "",
      currentPage: 1,
    }));
  };

  const familyMemberStudentIds = useMemo(() => {
    const familyMemberCounts = new Map();

    (students || []).forEach((student) => {
      const familyKey = getFamilyKey(student);
      familyMemberCounts.set(
        familyKey,
        (familyMemberCounts.get(familyKey) || 0) + 1,
      );
    });

    return new Set(
      (students || [])
        .filter((student) => familyMemberCounts.get(getFamilyKey(student)) > 1)
        .map((student) => String(student.id)),
    );
  }, [students]);

  const filteredStudents = useMemo(() => {
    return (students || []).filter((s) => {
      if (
        filters.showOnlyFamilyMembers &&
        !familyMemberStudentIds.has(String(s.id))
      )
        return false;
      const effectiveClassId = s.hist_class_id ?? s.class_id;
      if (
        filters.classId &&
        effectiveClassId?.toString() !== filters.classId?.toString()
      )
        return false;
      if (
        filters.sectionId &&
        s.section_id?.toString() !== filters.sectionId?.toString()
      )
        return false;
      if (filters.search) {
        const searchLower = filters.search.toLowerCase();
        return (
          String(s.first_name || "")
            .toLowerCase()
            .includes(searchLower) ||
          String(s.last_name || "")
            .toLowerCase()
            .includes(searchLower) ||
          String(s.registration_no || "")
            .toLowerCase()
            .includes(searchLower) ||
          String(s.father_name || "")
            .toLowerCase()
            .includes(searchLower) ||
          String(s.father_contact || "")
            .toLowerCase()
            .includes(searchLower)
        );
      }
      return true;
    });
  }, [students, filters, familyMemberStudentIds]);

  const sortedStudents = useMemo(() => {
    return [...filteredStudents].sort((a, b) => {
      const aRoll = a.roll_no ? parseInt(a.roll_no) : 999999;
      const bRoll = b.roll_no ? parseInt(b.roll_no) : 999999;
      return aRoll - bRoll;
    });
  }, [filteredStudents]);

  const paginatedStudents = useMemo(() => {
    const start = (filters.currentPage - 1) * filters.entriesPerPage;
    return sortedStudents.slice(start, start + filters.entriesPerPage);
  }, [sortedStudents, filters.currentPage, filters.entriesPerPage]);

  const totalPages = Math.ceil(sortedStudents.length / filters.entriesPerPage);

  const familyGroups = useMemo(() => {
    const map = new Map();

    (students || []).forEach((student) => {
      const key = getFamilyKey(student);
      if (!map.has(key)) {
        map.set(key, []);
      }
      map.get(key).push(student);
    });

    return [...map.values()]
      .map((group) => ({
        members: [...group].sort(
          (a, b) => Number(a.roll_no || 999999) - Number(b.roll_no || 999999),
        ),
      }))
      .filter((group) => group.members.length > 0)
      .sort((a, b) =>
        a.members[0].first_name.localeCompare(b.members[0].first_name),
      );
  }, [students]);

  const getFamilyMembers = (student) => {
    const match = familyGroups.find((group) =>
      group.members.some((member) => String(member.id) === String(student.id)),
    );
    if (match) return match.members;
    return [student];
  };

  const CLASS_LABEL_MAP = {
    "play group": 0,
    pg: 0,
    nursery: 0,
    "n.k.g": 0,
    nkg: 0,
    "l.k.g": 0,
    lkg: 0,
    "u.k.g": 0,
    ukg: 0,
    one: 1,
    two: 2,
    three: 3,
    four: 4,
    five: 5,
    six: 6,
    seven: 7,
    eight: 8,
    nine: 9,
    ten: 10,
    eleven: 11,
    twelve: 12,
    "class one": 1,
    "class two": 2,
    "class three": 3,
    "class four": 4,
    "class five": 5,
    "class six": 6,
    "class seven": 7,
    "class eight": 8,
    "class nine": 9,
    "class ten": 10,
    "class eleven": 11,
    "class twelve": 12,
  };

  const ROMAN_CLASS_MAP = {
    i: 1,
    ii: 2,
    iii: 3,
    iv: 4,
    v: 5,
    vi: 6,
    vii: 7,
    viii: 8,
    ix: 9,
    x: 10,
    xi: 11,
    xii: 12,
  };

  const normalizeClassName = (value) => {
    if (!value) return "";
    return String(value)
      .trim()
      .replace(/\s+/g, " ")
      .replace(/\./g, "")
      .replace(/\bgrade\b|\bstd\b|\bstandard\b/gi, "")
      .replace(/\bclass\b/gi, "")
      .replace(/[^a-z0-9 ]/gi, "")
      .trim()
      .toLowerCase();
  };

  const getClassIndex = (name) => {
    if (!name) return -1;
    const normalized = normalizeClassName(name);
    if (!normalized) return -1;

    if (CLASS_LABEL_MAP.hasOwnProperty(normalized)) {
      return CLASS_LABEL_MAP[normalized];
    }

    const numeric = parseInt(normalized.replace(/[^0-9]/g, ""), 10);
    if (!Number.isNaN(numeric) && numeric > 0) {
      return numeric;
    }

    if (ROMAN_CLASS_MAP.hasOwnProperty(normalized)) {
      return ROMAN_CLASS_MAP[normalized];
    }

    const parts = normalized.split(" ").filter(Boolean);
    for (const part of parts) {
      if (CLASS_LABEL_MAP.hasOwnProperty(part)) {
        return CLASS_LABEL_MAP[part];
      }
      if (ROMAN_CLASS_MAP.hasOwnProperty(part)) {
        return ROMAN_CLASS_MAP[part];
      }
      const num = parseInt(part.replace(/[^0-9]/g, ""), 10);
      if (!Number.isNaN(num) && num > 0) {
        return num;
      }
    }

    return -1;
  };

  const getMemberName = (member) => {
    return (
      [member.first_name, member.middle_name, member.last_name]
        .filter(Boolean)
        .join(" ")
        .trim() ||
      `${member.father_name || ""}`.trim() ||
      "Unknown"
    );
  };

  const markElderMember = (members) => {
    if (!Array.isArray(members) || members.length === 0) return members || [];

    const sorted = [...members].sort((a, b) => {
      const aClass = getClassIndex(a.class_name || a.section_name || "");
      const bClass = getClassIndex(b.class_name || b.section_name || "");
      if (aClass !== bClass) return bClass - aClass; // higher class first
      const aName = getMemberName(a).toLowerCase();
      const bName = getMemberName(b).toLowerCase();
      return aName.localeCompare(bName);
    });

    const elder = sorted[0] || members[0];
    return members.map((member) => ({
      ...member,
      isElder: String(member.id) === String(elder?.id),
    }));
  };

  const buildFamilyMemberFromDbRecord = (student, record) => {
    const baseName =
      record?.name ||
      [student?.first_name, student?.last_name]
        .filter(Boolean)
        .join(" ")
        .trim();
    const classSec = String(record?.class_sec || "").trim();
    const [classPart, ...sectionParts] = classSec.split("-");

    return {
      ...student,
      id: student?.id ?? record?.sibling_student_id ?? record?.id ?? Date.now(),
      first_name: student?.first_name || baseName.split(" ")[0] || "Family",
      last_name:
        student?.last_name || baseName.split(" ").slice(1).join(" ") || "",
      class_name: student?.class_name || classPart || "",
      section_name: student?.section_name || sectionParts.join("-") || "",
      relation: record?.relation || "Sibling",
      father_name: student?.father_name || "",
      perm_address: student?.perm_address || "",
      father_contact: student?.father_contact || "",
      photo: student?.photo || "",
    };
  };

  const fetchStudentFamilyMembers = async (student) => {
    const fallbackMembers = getFamilyMembers(student);

    try {
      const token = localStorage.getItem("erp_token");
      const res = await fetch(`${API_URL}/api/students/${student.id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) return fallbackMembers;

      const data = await res.json();
      const dbSiblings = Array.isArray(data?.siblings) ? data.siblings : [];
      const foundMembers = new Map();

      const addMember = (member) => {
        if (!member || !member.id) return;
        const key = String(member.id);
        if (!foundMembers.has(key)) foundMembers.set(key, member);
      };

      addMember(student);

      for (const record of dbSiblings) {
        const linkedId =
          record?.linked_student_id ?? record?.sibling_student_id ?? null;
        const linkedName = [record?.first_name, record?.last_name]
          .filter(Boolean)
          .join(" ")
          .trim();
        const resolvedName = linkedName || record?.name || "Linked Student";

        if (linkedId) {
          const linkedStudent = (students || []).find(
            (s) => String(s.id) === String(linkedId),
          );
          if (linkedStudent) addMember(linkedStudent);
          else
            addMember(
              buildFamilyMemberFromDbRecord(
                {
                  id: linkedId,
                  first_name: resolvedName.split(" ")[0] || "Linked",
                  last_name: resolvedName.split(" ").slice(1).join(" ") || "",
                  class_name: record?.linked_class_name || "",
                  section_name: record?.linked_section_name || "",
                  photo: record?.photo || "",
                },
                { ...record, name: resolvedName },
              ),
            );
        } else if (record?.name) {
          addMember(
            buildFamilyMemberFromDbRecord(
              {
                id: record.id || `${student.id}-${record.name}`,
                first_name: record.name,
                last_name: "",
                class_name: "",
                section_name: "",
                photo: "",
              },
              record,
            ),
          );
        }
      }

      if (foundMembers.size === 1 && dbSiblings.length > 0) {
        return fallbackMembers;
      }

      return [...foundMembers.values()];
    } catch (error) {
      console.error("Failed to fetch family members:", error);
      return fallbackMembers;
    }
  };

  // Modal states
  const [addModalData, setAddModalData] = useState({
    show: false,
    targetStudent: null,
    rows: [],
  });
  const [viewModalData, setViewModalData] = useState({
    show: false,
    targetStudent: null,
    familyMembers: [],
  });

  const relationsOptions = ["Brother", "Sister", "Cousin", "Other"];

  const openAddModal = (student) => {
    setAddModalData({
      show: true,
      targetStudent: student,
      rows: [{ id: Date.now(), classId: "", studentId: "", relation: "" }],
    });
  };

  const openViewModal = async (student) => {
    const familyMembers = markElderMember(
      await fetchStudentFamilyMembers(student),
    );
    setViewModalData({ show: true, targetStudent: student, familyMembers });
  };

  const removeFamilyMember = async (student, memberToRemove) => {
    if (
      !student ||
      !memberToRemove ||
      String(student.id) === String(memberToRemove.id)
    ) {
      return;
    }

    try {
      const token = localStorage.getItem("erp_token");
      const res = await fetch(`${API_URL}/api/students/${student.id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) {
        throw new Error("Failed to load student data");
      }

      const studentData = await res.json();
      const remainingSiblings = (studentData?.siblings || []).filter(
        (record) => {
          const recordName =
            [record?.first_name, record?.last_name]
              .filter(Boolean)
              .join(" ")
              .trim() ||
            record?.name ||
            "";
          const targetName = [
            memberToRemove?.first_name,
            memberToRemove?.last_name,
          ]
            .filter(Boolean)
            .join(" ")
            .trim();
          const leftSideMatches =
            String(record?.student_id ?? "") === String(memberToRemove.id) ||
            String(record?.sibling_student_id ?? "") ===
              String(memberToRemove.id);
          const rightSideMatches =
            String(record?.linked_student_id ?? "") ===
              String(memberToRemove.id) ||
            String(record?.student_id ?? "") === String(memberToRemove.id);
          return !(
            leftSideMatches ||
            rightSideMatches ||
            recordName === targetName
          );
        },
      );

      const formData = new FormData();
      Object.entries(studentData || {}).forEach(([key, value]) => {
        if (key === "siblings" || key === "academicHistory") return;
        if (value !== null && value !== undefined)
          formData.append(key, String(value));
      });

      formData.append("isEdit", "true");
      formData.append(
        "siblings",
        JSON.stringify(
          remainingSiblings.map((record) => ({
            sibling_student_id:
              record?.linked_student_id ?? record?.sibling_student_id ?? null,
            class_sec:
              record?.class_sec ||
              [record?.linked_class_name, record?.linked_section_name]
                .filter(Boolean)
                .join("-") ||
              "",
            name:
              record?.name ||
              [record?.first_name, record?.last_name]
                .filter(Boolean)
                .join(" ")
                .trim() ||
              "",
            relation: record?.relation || "Sibling",
            remarks: record?.remarks || "",
          })),
        ),
      );

      const saveRes = await fetch(`${API_URL}/api/students`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });

      if (!saveRes.ok) {
        const errText = await saveRes.text();
        throw new Error(errText || "Failed to update family relations");
      }

      setAlertConfig({
        show: true,
        title: "Success",
        message: "Sibling removed successfully.",
        type: "success",
      });
      setViewModalData((prev) => ({ ...prev, show: false }));
      fetchStudents();
    } catch (error) {
      console.error("Remove family member failed:", error);
      setAlertConfig({
        show: true,
        title: "Remove failed",
        message: "Unable to remove this sibling.",
        type: "danger",
      });
    }
  };

  const handleAddRow = () => {
    setAddModalData((prev) => ({
      ...prev,
      rows: [
        ...prev.rows,
        { id: Date.now(), classId: "", studentId: "", relation: "" },
      ],
    }));
  };

  const handleRemoveRow = (id) => {
    setAddModalData((prev) => ({
      ...prev,
      rows: prev.rows.filter((r) => r.id !== id),
    }));
  };

  const handleRowChange = (id, field, value) => {
    setAddModalData((prev) => ({
      ...prev,
      rows: prev.rows.map((r) => (r.id === id ? { ...r, [field]: value } : r)),
    }));
  };

  const handleSaveRelations = async () => {
    const targetStudent = addModalData.targetStudent;
    if (!targetStudent) return;

    const validRows = addModalData.rows
      .filter((row) => row.classId && row.studentId && row.relation)
      .map((row) => {
        const selectedStudent = (students || []).find(
          (student) => String(student.id) === String(row.studentId),
        );
        return {
          sibling_student_id: selectedStudent?.id ?? null,
          class_sec: selectedStudent
            ? `${selectedStudent.class_name || ""}${selectedStudent.section_name ? `-${selectedStudent.section_name}` : ""}`.trim()
            : "",
          name: selectedStudent
            ? `${selectedStudent.first_name || ""} ${selectedStudent.last_name || ""}`.trim()
            : "",
          relation: row.relation,
          remarks: "",
        };
      });

    if (validRows.length === 0) {
      setAlertConfig({
        show: true,
        title: "No family member selected",
        message: "Choose at least one student and relation before saving.",
        type: "danger",
      });
      return;
    }

    try {
      const token = localStorage.getItem("erp_token");
      const formData = new FormData();

      Object.entries(targetStudent).forEach(([key, value]) => {
        if (key === "siblings" || key === "academicHistory") return;
        if (value !== null && value !== undefined)
          formData.append(key, String(value));
      });

      formData.append("isEdit", "true");
      formData.append("siblings", JSON.stringify(validRows));

      const res = await fetch(`${API_URL}/api/students`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(errText || "Failed to save family relations");
      }

      const updatedMembers = await fetchStudentFamilyMembers(targetStudent);
      setAlertConfig({
        show: true,
        title: "Success",
        message: "Relations saved successfully!",
        type: "success",
      });
      setAddModalData({ show: false, targetStudent: null, rows: [] });
      setViewModalData({
        show: true,
        targetStudent: targetStudent,
        familyMembers: updatedMembers,
      });
      await fetchStudents();
    } catch (error) {
      console.error("Family save failed:", error);
      setAlertConfig({
        show: true,
        title: "Save failed",
        message: "Unable to save family relations. Please try again.",
        type: "danger",
      });
    }
  };

  const tableColumns = useMemo(
    () => [
      { key: "registration_no", label: "REGD NO." },
      { key: "first_name", label: "STUDENT NAME" },
      { key: "class_name", label: "CLASS" },
      { key: "sectionName", label: "SECTION" },
      { key: "father_name", label: "FATHER'S NAME" },
      { key: "perm_address", label: "ADDRESS" },
      { key: "father_contact", label: "CONTACT" },
    ],
    [],
  );

  return (
    <LocalErrorBoundary>
      <div className="module-container">
        <TabNavigation tabs={TABS} />

        <div
          className="sub-tab-content"
          style={{ padding: "0px 20px 0 20px" }}
        >
          {/* ── Sticky control bar ─────────────────────────────────────────── */}
          <div
            style={{
              position: "sticky",
              top: 40,
              zIndex: 30,
              background: "#fff",
              paddingTop: "10px",
              paddingBottom: "4px",
            }}
          >
            {/* Row 1: Labels */}
            <div style={{ display: "flex", gap: "10px", marginBottom: "4px" }}>
              <div
                style={{
                  width: "220px",
                  fontSize: "13px",
                  fontWeight: "600",
                  color: "#475569",
                }}
              >
                Class
              </div>
              <div
                style={{
                  width: "220px",
                  fontSize: "13px",
                  fontWeight: "600",
                  color: "#475569",
                }}
              >
                Section
              </div>
            </div>

            {/* Row 2: Dropdowns */}
            <div
              style={{
                display: "flex",
                gap: "10px",
                marginBottom: "0px",
                alignItems: "center",
              }}
            >
              <div style={{ width: "220px" }}>
                <SearchableSelect
                  options={[
                    { value: "", label: "Select Class" },
                    ...(classes || []).map((c) => ({
                      value: c.id?.toString() || "",
                      label: c.name || c.class_name,
                    })),
                  ]}
                  value={filters.classId}
                  onChange={handleClassChange}
                  placeholder="Select Class"
                />
              </div>

              <div style={{ width: "220px" }}>
                <SearchableSelect
                  options={availableSections}
                  value={filters.sectionId}
                  onChange={(val) =>
                    setFilters((prev) => ({
                      ...prev,
                      sectionId: val,
                      currentPage: 1,
                    }))
                  }
                  placeholder="Select Section"
                  disabled={!filters.classId || availableSections.length === 0}
                />
              </div>

              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                  fontSize: "13px",
                  color: "#475569",
                  whiteSpace: "nowrap",
                  cursor: "pointer",
                }}
              >
                <input
                  type="checkbox"
                  checked={filters.showOnlyFamilyMembers}
                  onChange={(event) =>
                    setFilters((prev) => ({
                      ...prev,
                      showOnlyFamilyMembers: event.target.checked,
                      currentPage: 1,
                    }))
                  }
                />
                Family Member
              </label>
            </div>

            {/* Row 3: Standard Table Controls */}
            <div style={{ marginBottom: "0px" }}>
              <TableControls
                searchValue={filters.search}
                onSearchChange={(val) =>
                  setFilters((prev) => ({
                    ...prev,
                    search: val,
                    currentPage: 1,
                  }))
                }
                showEntries={filters.entriesPerPage}
                onEntriesChange={(val) =>
                  setFilters((prev) => ({
                    ...prev,
                    entriesPerPage: Number(val),
                    currentPage: 1,
                  }))
                }
                hideAdd={true}
                data={sortedStudents}
                columns={tableColumns}
                title="Family_List"
                onPrint={() => window.print()}
                rightControls={
                  <Button
                    variant="outline"
                    onClick={() =>
                      setFilters((prev) => ({
                        ...prev,
                        classId: "",
                        sectionId: "",
                        search: "",
                        showOnlyFamilyMembers: false,
                        currentPage: 1,
                      }))
                    }
                    style={{ height: "32px", fontSize: "13px" }}
                  >
                    Reset
                  </Button>
                }
              />
            </div>
          </div>

          {/* ── Scrollable table area (matching Student List & Class Setup) ───── */}
          <div className="data-table-wrap">
            <div
              style={{
                overflowX: "auto",
                overflowY: "auto",
                maxHeight: "calc(100vh - 310px)",
              }}
              className="data-table-container"
            >
              <table
                className="data-table"
                style={{ margin: 0 }}
              >
                <thead>
                  <tr>
                    <th
                      style={{
                        position: "sticky",
                        top: 0,
                        zIndex: 20,
                        background: "#f8fafc",
                        width: "115px",
                        textAlign: "center",
                      }}
                    >
                      ACTION
                    </th>
                    <th
                      style={{
                        position: "sticky",
                        top: 0,
                        zIndex: 20,
                        background: "#f8fafc",
                        whiteSpace: "nowrap",
                      }}
                    >
                      REGD NO.
                    </th>
                    <th
                      style={{
                        position: "sticky",
                        top: 0,
                        zIndex: 20,
                        background: "#f8fafc",
                        whiteSpace: "nowrap",
                      }}
                    >
                      STUDENT NAME
                    </th>
                    <th
                      style={{
                        position: "sticky",
                        top: 0,
                        zIndex: 20,
                        background: "#f8fafc",
                        whiteSpace: "nowrap",
                      }}
                    >
                      CLASS
                    </th>
                    <th
                      style={{
                        position: "sticky",
                        top: 0,
                        zIndex: 20,
                        background: "#f8fafc",
                        whiteSpace: "nowrap",
                      }}
                    >
                      SECTION
                    </th>
                    <th
                      style={{
                        position: "sticky",
                        top: 0,
                        zIndex: 20,
                        background: "#f8fafc",
                        whiteSpace: "nowrap",
                      }}
                    >
                      FATHER'S NAME
                    </th>
                    <th
                      style={{
                        position: "sticky",
                        top: 0,
                        zIndex: 20,
                        background: "#f8fafc",
                        whiteSpace: "nowrap",
                      }}
                    >
                      ADDRESS
                    </th>
                    <th
                      style={{
                        position: "sticky",
                        top: 0,
                        zIndex: 20,
                        background: "#f8fafc",
                        whiteSpace: "nowrap",
                      }}
                    >
                      CONTACT
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <TableSpinner colSpan={8} text="Loading students..." />
                  ) : paginatedStudents.length === 0 ? (
                    <tr>
                      <td
                        colSpan={8}
                        style={{
                          textAlign: "center",
                          padding: "40px",
                          color: "#999",
                        }}
                      >
                        No records found
                      </td>
                    </tr>
                  ) : (
                    paginatedStudents.map((s) => (
                      <tr key={s.id}>
                        <td style={{ textAlign: "center" }}>
                          <div
                            className="tbl-action-btns"
                            style={{ justifyContent: "center" }}
                          >
                            <Button
                              variant="outline"
                              size="icon"
                              icon={Eye}
                              onClick={() => openViewModal(s)}
                              title="View Family Members"
                              style={{
                                width: "32px",
                                height: "32px",
                                color: "#0583ad",
                              }}
                            />
                            <Button
                              variant="outline"
                              size="icon"
                              icon={Plus}
                              onClick={() => openAddModal(s)}
                              title="Add Family Member"
                              style={{
                                width: "32px",
                                height: "32px",
                                color: "#16a34a",
                              }}
                            />
                          </div>
                        </td>
                        <td>{s.registration_no || s.id}</td>
                        <td style={{ whiteSpace: "nowrap" }}>
                          {s.first_name} {s.last_name}
                        </td>
                        <td style={{ whiteSpace: "nowrap" }}>
                          {s.class_name || "—"}
                        </td>
                        <td>
                          {s.sectionName ||
                            (sections || []).find(
                              (sec) =>
                                sec.id?.toString() === s.section_id?.toString(),
                            )?.name ||
                            (sections || []).find(
                              (sec) =>
                                sec.id?.toString() === s.section_id?.toString(),
                            )?.section_name ||
                            "—"}
                        </td>
                        <td style={{ whiteSpace: "nowrap" }}>
                          {s.father_name || "—"}
                        </td>
                        <td style={{ whiteSpace: "nowrap" }}>
                          {s.perm_address || "—"}
                        </td>
                        <td>{s.father_contact || "—"}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <DataTableFooter
            pagination={
              sortedStudents.length > 0
                ? {
                    current: filters.currentPage,
                    total: totalPages,
                    perPage: filters.entriesPerPage,
                    onChange: (pg) =>
                      setFilters((prev) => ({ ...prev, currentPage: pg })),
                  }
                : null
            }
            total={sortedStudents.length}
            rowsCount={paginatedStudents.length}
          />
        </div>
        <AddNewMemberModal
          show={addModalData.show}
          rows={addModalData.rows}
          classes={classes}
          students={students}
          relationsOptions={relationsOptions}
          onRowChange={handleRowChange}
          onRemoveRow={handleRemoveRow}
          onAddRow={handleAddRow}
          onSave={handleSaveRelations}
          onClose={() =>
            setAddModalData({ show: false, targetStudent: null, rows: [] })
          }
        />

        <ViewFamilyMembersModal
          show={viewModalData.show}
          viewModalData={viewModalData}
          onAddNew={(student) => {
            setViewModalData({
              show: false,
              targetStudent: null,
              familyMembers: [],
            });
            openAddModal(student);
          }}
          onClose={() =>
            setViewModalData({
              show: false,
              targetStudent: null,
              familyMembers: [],
            })
          }
          onRemoveFamilyMember={removeFamilyMember}
        />

        <AlertModal
          show={alertConfig.show}
          title={alertConfig.title}
          message={alertConfig.message}
          type={alertConfig.type}
          showCancel={alertConfig.showCancel}
          confirmText={alertConfig.confirmText}
          onClose={() => setAlertConfig({ ...alertConfig, show: false })}
          onConfirm={alertConfig.onConfirm}
        />
      </div>
    </LocalErrorBoundary>
  );
};

export default FamilyTab;
