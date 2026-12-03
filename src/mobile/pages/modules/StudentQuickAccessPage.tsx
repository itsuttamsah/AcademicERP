import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Phone, User, Cake, MapPin, UserRound } from "lucide-react";
import API_URL from "../../../config/api";
import { useTeacher } from "../../../teacher/context/TeacherContext";
import {
  MobilePageHeader,
  MobileSearchInput,
  MobileSelect,
  MobileBadge,
} from "../../components";
import type { MobileSelectOption } from "../../components";

interface Student {
  id: number;
  first_name: string;
  last_name: string;
  roll_no: string | number;
  registration_no?: string;
  class_name: string;
  section_name: string;
  contact_no: string;
  father_name?: string;
  father_contact?: string;
  guardian_name?: string;
  dob_bs?: string;
  current_address?: string;
  photo: string;
  gender: string;
}

const StudentQuickAccessPage: React.FC = () => {
  const navigate = useNavigate();
  const { token } = useTeacher();
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterClass, setFilterClass] = useState("");
  const [expandedId, setExpandedId] = useState<number | null>(null);

  useEffect(() => {
    if (!token) return;
    setLoading(true);
    fetch(`${API_URL}/api/teacher-portal/my-students`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => setStudents(Array.isArray(data) ? data : []))
      .catch(() => setStudents([]))
      .finally(() => setLoading(false));
  }, [token]);

  const classOptions: MobileSelectOption[] = useMemo(() => {
    const seen = new Set<string>();
    const opts: MobileSelectOption[] = [{ value: "", label: "All Classes" }];
    students.forEach((s) => {
      const label =
        `${s.class_name || ""}${s.section_name ? ` - ${s.section_name}` : ""}`.trim();
      if (label && !seen.has(label)) {
        seen.add(label);
        opts.push({ value: label, label });
      }
    });
    return opts;
  }, [students]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students
      .filter((s) => {
        const label =
          `${s.class_name || ""}${s.section_name ? ` - ${s.section_name}` : ""}`.trim();
        const matchClass = !filterClass || label === filterClass;
        const name = `${s.first_name || ""} ${s.last_name || ""}`.trim().toLowerCase();
        const matchSearch =
          !q ||
          name.includes(q) ||
          String(s.roll_no || "").toLowerCase().includes(q) ||
          String(s.registration_no || "").toLowerCase().includes(q);
        return matchClass && matchSearch;
      })
      .sort((a, b) => (Number(a.roll_no) || 0) - (Number(b.roll_no) || 0));
  }, [students, search, filterClass]);

  return (
    <div className="mob-dash sqa-page">
      <style>{`
        .sqa-page {
          height: 100vh;
          height: 100dvh;
          display: flex;
          flex-direction: column;
          overflow: hidden;
          background: #f8fafc;
          flex: none;
        }
      `}</style>

      {/* ── FROZEN ZONE ── */}
      <div style={{ flexShrink: 0, position: "relative", zIndex: 40 }}>
        <MobilePageHeader
          title="Student Quick Access"
          subtitle={!loading ? `${filtered.length} student${filtered.length !== 1 ? "s" : ""} found` : undefined}
          onBack={() => navigate("/mobile-app/dashboard")}
          stickyControls={
            <>
              {/* Class Filter */}
              <MobileSelect
                options={classOptions}
                value={filterClass}
                onChange={setFilterClass}
                placeholder="Filter by Class-Section"
              />

              {/* Search */}
              <MobileSearchInput
                value={search}
                onChange={setSearch}
                placeholder="Search by name, roll no or reg. no"
              />

              {/* Total count row */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  paddingTop: "8px",
                  borderTop: "1px solid #f1f5f9",
                }}
              >
                <span style={{ fontSize: "13px", fontWeight: "700", color: "#475569" }}>
                  Total Students: {loading ? "…" : filtered.length}
                </span>
                {filterClass && (
                  <button
                    onClick={() => setFilterClass("")}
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
                    Clear Filter
                  </button>
                )}
              </div>
            </>
          }
        />
      </div>

      {/* ── SCROLLABLE ZONE ── */}
      <div
        style={{
          flex: 1,
          padding: "4px 0",
          overflowY: "auto",
          WebkitOverflowScrolling: "touch",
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
            Loading students...
          </div>
        ) : filtered.length === 0 ? (
          <div
            style={{
              padding: "30px",
              textAlign: "center",
              color: "#64748b",
              fontSize: "13.5px",
            }}
          >
            {search || filterClass ? "No students match your search." : "No students found."}
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column" }}>
            {filtered.map((s, idx) => {
              const isExpanded = expandedId === s.id;
              const photoUrl = s.photo
                ? s.photo.startsWith("http")
                  ? s.photo
                  : `${API_URL}${s.photo}`
                : "";
              const classLabel =
                `${s.class_name || ""}${s.section_name ? ` - ${s.section_name}` : ""}`.trim();

              return (
                <div
                  key={s.id}
                  style={{
                    background: idx % 2 === 0 ? "#ffffff" : "#f3f4f6",
                    borderBottom: "1px solid #e2e8f0",
                    transition: "background 0.15s ease",
                  }}
                >
                  {/* Main Row */}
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
                    {/* Left: photo + name */}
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
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                          }}
                        >
                          {s.first_name} {s.last_name}
                        </div>
                        <div
                          style={{
                            fontSize: "12px",
                            color: "#94a3b8",
                            marginTop: "2px",
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                          }}
                        >
                          {s.registration_no ? `S.${s.registration_no}` : "—"}
                          {classLabel ? ` • ${classLabel}` : ""}
                        </div>
                      </div>
                    </div>

                    {/* Right: roll no */}
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                        flexShrink: 0,
                      }}
                    >
                      <span
                        style={{
                          fontSize: "13.5px",
                          fontWeight: "700",
                          color: "#475569",
                        }}
                      >
                        Roll: #{s.roll_no || "—"}
                      </span>
                    </div>
                  </div>

                  {/* Expanded detail panel */}
                  {isExpanded && (
                    <div
                      style={{
                        padding: "10px 16px 14px 70px",
                        display: "grid",
                        gridTemplateColumns: "1fr 1fr",
                        gap: "12px",
                        background: "rgba(255,255,255,0.5)",
                      }}
                    >
                      <QuickDetailItem
                        icon={UserRound}
                        label="Gender"
                        value={s.gender || "—"}
                      />
                      {s.dob_bs && (
                        <QuickDetailItem
                          icon={Cake}
                          label="DOB (B.S.)"
                          value={String(s.dob_bs).split("T")[0]}
                        />
                      )}
                      <QuickDetailItem
                        icon={User}
                        label="Father / Guardian"
                        value={s.father_name || s.guardian_name || "—"}
                      />
                      {(s.father_contact || s.contact_no) && (
                        <QuickDetailItem
                          icon={Phone}
                          label="Contact"
                          value={s.father_contact || s.contact_no || "—"}
                          href={`tel:${s.father_contact || s.contact_no}`}
                        />
                      )}
                      {s.current_address && (
                        <QuickDetailItem
                          icon={MapPin}
                          label="Address"
                          value={s.current_address}
                          colSpan={2}
                        />
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

/* ── Inline detail item (same style as StudentListPage's DetailItem) ── */
const QuickDetailItem: React.FC<{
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

export default StudentQuickAccessPage;
