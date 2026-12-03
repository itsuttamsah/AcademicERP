import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Phone,
  MapPin,
  Cake,
  UserRound,
  MessageSquare,
  Send,
  ChevronDown,
  Check,
  ArrowLeft,
  Search,
} from "lucide-react";
import API_URL from "../../../../config/api";
import { useTeacher } from "../../../../teacher/context/TeacherContext";
import { useComingSoon } from "../../../useComingSoon";
import {
  MobilePageHeader,
  MobileSearchInput,
  MobileSelect,
  MobileButton,
  MobileBadge,
} from "../../../components";
import type { MobileSelectOption } from "../../../components";

interface ClassSection {
  class_id: number;
  section_id: number | null;
  class_name: string;
  section_name: string | null;
}

interface StudentDetail {
  id: number;
  registration_no: string;
  first_name: string;
  last_name: string;
  roll_no: string | number;
  photo: string;
  father_name: string;
  gender: string;
  contact_no: string;
  father_contact: string;
  dob_bs: string;
  dob_ad: string;
  current_address: string;
  class_name: string;
  section_name: string;
}

const SORT_FILTER_OPTIONS: MobileSelectOption[] = [
  { value: "name", label: "Name" },
  { value: "reg_no", label: "User Name" },
  { value: "id", label: "Student Id" },
  { value: "roll_no", label: "Roll No" },
  { value: "gender_male", label: "Male" },
  { value: "gender_female", label: "Female" },
];

const fmtDate = (v: any) => {
  if (!v) return "—";
  const m = String(v).match(/(\d{4}-\d{2}-\d{2})/);
  return m ? m[1] : String(v);
};

const StudentListPage: React.FC = () => {
  const navigate = useNavigate();
  const { token, user } = useTeacher();
  const [classSections, setClassSections] = useState<ClassSection[]>([]);
  const [selectedCS, setSelectedCS] = useState("");
  const [activeSortFilter, setActiveSortFilter] = useState("roll_no");
  const [students, setStudents] = useState<StudentDetail[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<(string | number)[]>([]);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const { showComingSoon, ComingSoonToast } = useComingSoon();

  useEffect(() => {
    if (!token) return;
    const endpoint = user?.role === 'coordinator'
      ? '/api/teacher-portal/my-coordinator-classes'
      : '/api/teacher-portal/my-teaching-classes';
    
    fetch(`${API_URL}${endpoint}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => setClassSections(Array.isArray(data) ? data : []))
      .catch(() => setClassSections([]));
  }, [token, user?.role]);

  useEffect(() => {
    if (!selectedCS) {
      setStudents([]);
      return;
    }
    setSelectedIds([]);
    const [classId, sectionId] = selectedCS.split("|");
    setLoading(true);
    const qs = new URLSearchParams({
      class_id: classId,
      ...(sectionId ? { section_id: sectionId } : {}),
    });
    fetch(`${API_URL}/api/teacher-portal/students?${qs}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => setStudents(Array.isArray(data) ? data : []))
      .catch(() => setStudents([]))
      .finally(() => setLoading(false));
  }, [selectedCS, token]);

  const csOptions: MobileSelectOption[] = classSections.map((cs) => ({
    value: `${cs.class_id}|${cs.section_id || ""}`,
    label: `${cs.class_name}${cs.section_name ? ` - ${cs.section_name}` : ""}`,
  }));

  const filteredSorted = useMemo(() => {
    let list = [...students];
    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (s) =>
          `${s.first_name} ${s.last_name}`.toLowerCase().includes(q) ||
          String(s.roll_no || "").includes(q) ||
          String(s.registration_no || "")
            .toLowerCase()
            .includes(q),
      );
    }

    if (activeSortFilter === "gender_male") {
      list = list.filter((s) => (s.gender || "").toLowerCase() === "male");
    } else if (activeSortFilter === "gender_female") {
      list = list.filter((s) => (s.gender || "").toLowerCase() === "female");
    }

    list.sort((a, b) => {
      if (activeSortFilter === "roll_no")
        return (
          (parseInt(String(a.roll_no)) || 0) -
          (parseInt(String(b.roll_no)) || 0)
        );
      if (activeSortFilter === "id") return a.id - b.id;
      if (activeSortFilter === "reg_no")
        return String(a.registration_no || "").localeCompare(
          String(b.registration_no || ""),
        );
      return `${a.first_name} ${a.last_name}`.localeCompare(
        `${b.first_name} ${b.last_name}`,
      );
    });
    return list;
  }, [students, search, activeSortFilter]);

  const selectedCSObj = csOptions.find((o) => o.value === selectedCS);

  const toggleSelectRow = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const allVisibleSelected =
    filteredSorted.length > 0 &&
    filteredSorted.every((s) => selectedIds.includes(s.id));
  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedIds((prev) =>
        prev.filter((id) => !filteredSorted.some((s) => s.id === id)),
      );
    } else {
      setSelectedIds((prev) =>
        Array.from(new Set([...prev, ...filteredSorted.map((s) => s.id)])),
      );
    }
  };

  return (
    <div className="mob-dash sl-page">
      {/* Fixed-height layout so the header freezes and only the roster scrolls */}
      <style>{`
        .sl-page {
          height: 100vh;
          height: 100dvh;
          display: flex;
          flex-direction: column;
          overflow: hidden;
          background: #f8fafc;
          flex: none;
        }
      `}</style>

      {/* ── FROZEN ZONE: teal header + class select + search/sort + total/select-all ── */}
      <div style={{ flexShrink: 0, position: "relative", zIndex: 40 }}>
        <MobilePageHeader
          title="Student List"
          onBack={() => navigate("/mobile-app/dashboard")}
          stickyControls={
            <>
              {/* Class Section Select */}
              <MobileSelect
                options={csOptions}
                value={selectedCS}
                onChange={setSelectedCS}
                placeholder="Select Class-Section"
              />

              {/* Search + Sort Row */}
              <div
                style={{
                  display: "flex",
                  gap: "8px",
                  alignItems: "center",
                  width: "100%",
                }}
              >
                <div style={{ flex: 1, minWidth: 0 }}>
                  <MobileSearchInput
                    value={search}
                    onChange={setSearch}
                    placeholder="Search by name or username"
                  />
                </div>
                <div style={{ width: "110px", flexShrink: 0 }}>
                  <MobileSelect
                    options={SORT_FILTER_OPTIONS}
                    value={activeSortFilter}
                    onChange={setActiveSortFilter}
                    placeholder="Sort By"
                  />
                </div>
              </div>

              {selectedCS && (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    paddingTop: "8px",
                    borderTop: "1px solid #f1f5f9",
                  }}
                >
                  <span
                    style={{
                      fontSize: "13px",
                      fontWeight: "700",
                      color: "#475569",
                    }}
                  >
                    Total Students: {filteredSorted.length}
                  </span>
                  <button
                    onClick={toggleSelectAll}
                    style={{
                      background: "none",
                      border: "none",
                      color: "#2563eb",
                      fontSize: "12.5px",
                      fontWeight: "700",
                      cursor: "pointer",
                      padding: 0,
                    }}
                  >
                    {allVisibleSelected ? "Deselect All" : "Select All"}
                  </button>
                </div>
              )}
            </>
          }
        />
      </div>

      {/* ── SCROLLABLE ZONE: only student rows move ── */}
      {selectedCS && (
        <div
          style={{
            flex: 1,
            overflowY: "auto",
            WebkitOverflowScrolling: "touch",
            padding: "4px 0 8px",
          }}
        >
          {loading ? (
            <div
              style={{
                padding: "30px",
                textAlign: "center",
                color: "#64748b",
                fontSize: "13.5px",
              }}
            >
              Loading roster...
            </div>
          ) : filteredSorted.length === 0 ? (
            <div
              style={{
                padding: "30px",
                textAlign: "center",
                color: "#64748b",
                fontSize: "13.5px",
              }}
            >
              No students found.
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column" }}>
              {filteredSorted.map((s, idx) => {
                const isSelected = selectedIds.includes(s.id);
                const isExpanded = expandedId === s.id;
                const photoUrl = s.photo
                  ? s.photo.startsWith("http")
                    ? s.photo
                    : `${API_URL}${s.photo}`
                  : "";

                return (
                  <div
                    key={s.id}
                    style={{
                      background: idx % 2 === 0 ? "#ffffff" : "#f3f4f6",
                      borderBottom: "1px solid #e2e8f0",
                      transition: "background 0.15s ease",
                    }}
                  >
                    {/* Main Row Content */}
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        padding: "12px 16px",
                        cursor: "pointer",
                      }}
                      onClick={() => setExpandedId(isExpanded ? null : s.id)}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "12px",
                          flex: 1,
                          minWidth: 0,
                        }}
                      >
                        {photoUrl ? (
                          <img
                            src={photoUrl}
                            alt=""
                            style={{
                              width: "42px",
                              height: "42px",
                              borderRadius: "50%",
                              objectFit: "cover",
                              flexShrink: 0,
                            }}
                          />
                        ) : (
                          <img
                            src={
                              (s.gender || "").toLowerCase() === "female"
                                ? "/assets/Student-Girl-Icon.png"
                                : "/assets/Student-Boy-Icon.png"
                            }
                            alt=""
                            style={{
                              width: "42px",
                              height: "42px",
                              borderRadius: "50%",
                              objectFit: "cover",
                              flexShrink: 0,
                            }}
                          />
                        )}
                        <div style={{ minWidth: 0 }}>
                          <div
                            style={{
                              fontWeight: "700",
                              fontSize: "14px",
                              color: "#0b3154",
                            }}
                          >
                            {s.first_name} {s.last_name}
                          </div>
                          <div
                            style={{
                              fontSize: "12px",
                              color: "#94a3b8",
                              marginTop: "2px",
                            }}
                          >
                            S.{s.registration_no || "—"}
                          </div>
                        </div>
                      </div>

                      {/* Right Action Side: Roll No & Selection Checkbox */}
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "12px",
                          flexShrink: 0,
                        }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <span
                          style={{
                            fontSize: "13.5px",
                            fontWeight: "700",
                            color: "#475569",
                          }}
                        >
                          {s.roll_no || "—"}
                        </span>
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelectRow(s.id)}
                          style={{
                            width: "20px",
                            height: "20px",
                            borderRadius: "4px",
                            border: "1.5px solid #cbd5e1",
                            cursor: "pointer",
                          }}
                        />
                      </div>
                    </div>

                    {/* Collapsible Details Panel */}
                    {isExpanded && (
                      <div
                        style={{
                          padding: "10px 16px 14px 70px",
                          display: "grid",
                          gridTemplateColumns: "1fr 1fr",
                          gap: "12px",
                          background: "rgba(255, 255, 255, 0.5)",
                        }}
                      >
                        <DetailItem
                          icon={UserRound}
                          label="Gender"
                          value={s.gender || "—"}
                        />
                        <DetailItem
                          icon={Cake}
                          label="DOB (B.S.)"
                          value={fmtDate(s.dob_bs)}
                        />
                        <DetailItem
                          icon={UserRound}
                          label="Father's Name"
                          value={s.father_name || "—"}
                        />
                        <DetailItem
                          icon={Phone}
                          label="Father's Contact"
                          value={s.father_contact || "—"}
                          href={
                            s.father_contact
                              ? `tel:${s.father_contact}`
                              : undefined
                          }
                        />
                        <DetailItem
                          icon={MapPin}
                          label="Address"
                          value={s.current_address || "—"}
                          colSpan={2}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ── PINNED BOTTOM: action bar as a flex child (respects 430px shell width) ── */}
      {selectedCS && (
        <div
          style={{
            flexShrink: 0,
            padding: "12px 16px max(24px, calc(14px + env(safe-area-inset-bottom, 0px)))",
            background: "#ffffff",
            borderTop: "1px solid #e2e8f0",
            boxShadow: "0 -4px 12px rgba(0,0,0,0.05)",
            display: "flex",
            gap: "10px",
            zIndex: 30,
          }}
        >
          <MobileButton
            variant="secondary"
            fullWidth
            disabled={selectedIds.length === 0}
            onClick={() =>
              selectedIds.length && showComingSoon("Add Student Remarks")
            }
          >
            Add Remarks ({selectedIds.length})
          </MobileButton>
          <MobileButton
            variant="primary"
            fullWidth
            disabled={selectedIds.length === 0}
            onClick={() =>
              selectedIds.length && showComingSoon("Send Notice to Parents")
            }
          >
            Send Notice ({selectedIds.length})
          </MobileButton>
        </div>
      )}

      {ComingSoonToast}
    </div>
  );
};

const DetailItem: React.FC<{
  icon: React.ElementType;
  label: string;
  value: string;
  href?: string;
  colSpan?: number;
}> = ({ icon: Icon, label, value, href, colSpan = 1 }) => {
  const content = (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: "8px",
        gridColumn: colSpan === 2 ? "1 / -1" : "auto",
      }}
    >
      <div
        style={{
          width: "26px",
          height: "26px",
          borderRadius: "6px",
          background: "#eff6ff",
          color: "#2563eb",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
        }}
      >
        <Icon size={14} />
      </div>
      <div style={{ minWidth: 0 }}>
        <div
          style={{
            fontSize: "10.5px",
            color: "#64748b",
            textTransform: "uppercase",
            letterSpacing: "0.02em",
          }}
        >
          {label}
        </div>
        <div
          style={{
            fontSize: "12.5px",
            color: href ? "#2563eb" : "#0f172a",
            fontWeight: href ? "600" : "500",
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          {value}
        </div>
      </div>
    </div>
  );

  return href ? (
    <a href={href} style={{ textDecoration: "none" }}>
      {content}
    </a>
  ) : (
    content
  );
};

export default StudentListPage;
