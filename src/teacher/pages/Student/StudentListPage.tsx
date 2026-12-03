import React, { useState, useEffect, useMemo } from "react";
import { Bell, MessageSquare } from "lucide-react";
import TabNavigation from "../../../components/TabNavigation";
import TableControls from "../../../components/TableControls";
import DataTable from "../../../components/DataTable";
import SearchableSelect from "../../../components/SearchableSelect";
import API_URL from "../../../config/api.js";
import { useTeacher } from "../../context/TeacherContext";
import Button from '../../../components/ui/Button';

const SORT_OPTIONS = [
  { value: "roll_no", label: "Roll No." },
  { value: "name", label: "Name (A-Z)" },
  { value: "id", label: "Student ID" },
];

const formatDateValue = (value: any) => {
  if (!value) return "—";

  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }

  const text = String(value).trim();
  const match = text.match(/(\d{4}-\d{2}-\d{2})/);

  if (match) {
    return match[1];
  }

  return text;
};

const StudentListPage: React.FC = () => {
  const { token, user } = useTeacher();
  const h = { Authorization: `Bearer ${token}` };

  const [classSections, setClassSections] = useState<any[]>([]);
  const [selectedCS, setSelectedCS] = useState("");
  const [sortBy, setSortBy] = useState("roll_no");
  const [students, setStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [entries, setEntries] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<(string | number)[]>([]);

  // Fetch teaching classes for dropdown (or coordinator classes if coordinator)
  useEffect(() => {
    const endpoint = user?.role === 'coordinator'
      ? '/api/teacher-portal/my-coordinator-classes'
      : '/api/teacher-portal/my-teaching-classes';
    
    fetch(`${API_URL}${endpoint}`, { headers: h })
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => {
        setClassSections(data);
      });
  }, [user?.role]);

  // Fetch students whenever class-section changes
  useEffect(() => {
    if (!selectedCS) {
      setStudents([]);
      return;
    }
    const [classId, sectionId] = selectedCS.split("|");
    setLoading(true);
    setSelectedIds([]);
    const qs = new URLSearchParams({
      class_id: classId,
      ...(sectionId ? { section_id: sectionId } : {}),
    });
    fetch(`${API_URL}/api/teacher-portal/students?${qs}`, { headers: h })
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => setStudents(data))
      .finally(() => setLoading(false));
  }, [selectedCS]);

  const csOptions = classSections.map((cs) => ({
    value: `${cs.class_id}|${cs.section_id || ""}`,
    label: cs.class_name + (cs.section_name ? ` - ${cs.section_name}` : ""),
  }));

  const sorted = useMemo(() => {
    let list = [...students];
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (s) =>
          `${s.first_name} ${s.last_name}`.toLowerCase().includes(q) ||
          String(s.roll_no || "").includes(q) ||
          String(s.id).includes(q) ||
          String(s.registration_no || "")
            .toLowerCase()
            .includes(q),
      );
    }
    list.sort((a, b) => {
      if (sortBy === "roll_no")
        return (parseInt(a.roll_no) || 0) - (parseInt(b.roll_no) || 0);
      if (sortBy === "id") return a.id - b.id;
      return `${a.first_name} ${a.last_name}`.localeCompare(
        `${b.first_name} ${b.last_name}`,
      );
    });
    return list.map((s) => ({
      ...s,
      class_section:
        `${s.class_name || s.class || ""}${s.section_name ? ` / ${s.section_name}` : ""}`.trim() ||
        "—",
      dob_bs: formatDateValue(s.dob_bs),
      dob_ad: formatDateValue(s.dob_ad),
      father_name: s.father_name || s.father || s.guardian_name || "—",
      father_contact:
        s.father_contact ||
        s.contact_no ||
        s.contact_no ||
        s.father_phone ||
        s.guardian_contact ||
        s.father_mobile ||
        "—",
      perm_address:
        s.perm_address ||
        s.current_address ||
        s.address ||
        s.curr_address ||
        "—",
    }));
  }, [students, search, sortBy]);

  const perPage = entries === 999999 ? sorted.length : entries;
  const totalPages = Math.ceil(sorted.length / perPage) || 1;
  const displayed = sorted.slice(
    (currentPage - 1) * perPage,
    currentPage * perPage,
  );

  const columns = [
    { key: "id", label: "ID", width: 90, align: "center" as const },
    { key: "class_name", label: "Class", width: 100, align: "center" as const },
    {
      key: "section_name",
      label: "Section",
      width: 100,
      align: "center" as const,
    },
    { key: "roll_no", label: "Roll No.", align: "center" as const, width: 90 },
    {
      key: "name",
      label: "Name",
      width: 340,
      render: (s: any) => (
        <span>
          {s.first_name} {s.last_name}
        </span>
      ),
    },
    { key: "gender", label: "Gender", align: "center" as const, width: 90 },
    { key: "dob_bs", label: "DOB(B.S)", width: 150, align: "center" as const },
    { key: "father_name", label: "FATHER'S NAME", width: 240 },
    {
      key: "father_contact",
      label: "FATHER'S CONTACT NO",
      width: 160,
      align: "center" as const,
    },
    { key: "perm_address", label: "ADDRESS", width: 260 },
  ];

  return (
    <div className="module-container">
      <div
        style={{
          padding: "14px 20px 0",
          display: "flex",
          gap: 14,
          flexWrap: "wrap",
          alignItems: "flex-end",
        }}
      >
        <div style={{ minWidth: 220 }}>
          <label
            style={{
              fontSize: 12,
              fontWeight: 500,
              color: "#475569",
              display: "block",
              marginBottom: 4,
            }}
          >
            Class - Section
          </label>
          <SearchableSelect
            options={csOptions}
            value={selectedCS}
            onChange={(v: any) => {
              setSelectedCS(v);
              setCurrentPage(1);
            }}
            placeholder="Select class..."
          />
        </div>
        <div style={{ minWidth: 160 }}>
          <label
            style={{
              fontSize: 12,
              fontWeight: 500,
              color: "#475569",
              display: "block",
              marginBottom: 4,
            }}
          >
            Sort As
          </label>
          <SearchableSelect
            options={SORT_OPTIONS}
            value={sortBy}
            onChange={(v: any) => setSortBy(v)}
            placeholder="Sort by..."
          />
        </div>
      </div>

      <div style={{ padding: "14px 20px 0" }}>
        <TableControls
          hideAdd
          searchValue={search}
          onSearchChange={(v: string) => {
            setSearch(v);
            setCurrentPage(1);
          }}
          showEntries={entries}
          onEntriesChange={(v: number) => {
            setEntries(v);
            setCurrentPage(1);
          }}
          data={displayed}
          columns={columns}
          title="Student List"
          rightControls={
            selectedIds.length > 0 ? (
              <>
                <span
                  style={{ fontSize: 12.5, color: "#64748b", fontWeight: 500 }}
                >
                  {selectedIds.length} selected
                </span>
                {/* Placeholders for now — behavior/design to be defined later */}
                <Button
                  variant="outline"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "6px 12px",
                    fontSize: 12.5,
                  }}
                  onClick={() => alert("Send Notification — placeholder")}
                >
                  <Bell size={14} /> Send Notification
                </Button>
                <Button
                  variant="outline"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "6px 12px",
                    fontSize: 12.5,
                  }}
                  onClick={() => alert("Remarks — placeholder")}
                >
                  <MessageSquare size={14} /> Remarks
                </Button>
              </>
            ) : null
          }
        />

        <div style={{ overflowX: "auto" }}>
          <DataTable
            columns={columns}
            rows={loading ? [] : displayed}
            showActions={false}
            totalCount={sorted.length}
            pagination={{
              current: currentPage,
              total: totalPages,
              perPage,
              onChange: setCurrentPage,
            }}
            selectable
            selectedRowKeys={selectedIds}
            onSelectionChange={setSelectedIds}
            rowKey={(s: any) => s.id}
          />
        </div>
      </div>
    </div>
  );
};

export default StudentListPage;
