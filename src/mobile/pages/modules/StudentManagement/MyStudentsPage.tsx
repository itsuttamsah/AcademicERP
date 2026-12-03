import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Phone, User, ChevronDown, Search, ArrowLeft } from "lucide-react";
import API_URL from "../../../../config/api";
import { useTeacher } from "../../../../teacher/context/TeacherContext";
import {
  MobilePageHeader,
  MobileSearchInput,
  MobileSelect,
  MobileBadge,
} from "../../../components";
import type { MobileSelectOption } from "../../../components";

interface Student {
  id: number;
  first_name: string;
  last_name: string;
  roll_no: string | number;
  class_name: string;
  section_name: string;
  contact_no: string;
  guardian_name: string;
  photo: string;
  gender: string;
  registration_no?: string;
}

const MyStudentsPage: React.FC = () => {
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
        const name = `${s.first_name || ""} ${s.last_name || ""}`
          .trim()
          .toLowerCase();
        const matchSearch =
          !q ||
          name.includes(q) ||
          String(s.roll_no || "")
            .toLowerCase()
            .includes(q);
        return matchClass && matchSearch;
      })
      .sort((a, b) => (Number(a.roll_no) || 0) - (Number(b.roll_no) || 0));
  }, [students, search, filterClass]);

  return (
    <div className="mob-dash ms-page">
      {/* Fixed-height layout: header freezes, only student list scrolls */}
      <style>{`
        .ms-page {
          height: 100vh;
          height: 100dvh;
          display: flex;
          flex-direction: column;
          overflow: hidden;
          background: #f8fafc;
          flex: none;
        }
      `}</style>

      {/* ── FROZEN ZONE: teal header + class filter + search + total count ── */}
      <div style={{ flexShrink: 0, position: "relative", zIndex: 40 }}>
        <MobilePageHeader
          title="My Students"
          onBack={() => navigate("/mobile-app/dashboard")}
          stickyControls={
            <>
              {/* Class Filter Select */}
              <MobileSelect
                options={classOptions}
                value={filterClass}
                onChange={setFilterClass}
                placeholder="Select Class-Section"
              />
              {/* Search Input Row */}
              <MobileSearchInput
                value={search}
                onChange={setSearch}
                placeholder="Search by student name or roll no"
              />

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
                  Total Students: {filtered.length}
                </span>
              </div>
            </>
          }
        />
      </div>

      {/* ── SCROLLABLE ZONE: only student rows move ── */}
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
            No students found.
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
                          {classLabel ? ` • ${classLabel}` : ""}
                        </div>
                      </div>
                    </div>

                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "12px",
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

                  {/* Expanded Detail Panel */}
                  {isExpanded && (
                    <div
                      style={{
                        padding: "10px 16px 14px 70px",
                        display: "flex",
                        flexDirection: "column",
                        gap: "8px",
                        background: "rgba(255, 255, 255, 0.5)",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "8px",
                        }}
                      >
                        <User size={14} color="#2563eb" />
                        <span style={{ fontSize: "12px", color: "#64748b" }}>
                          Guardian:
                        </span>
                        <span
                          style={{
                            fontSize: "12.5px",
                            fontWeight: "600",
                            color: "#0f172a",
                          }}
                        >
                          {s.guardian_name || "—"}
                        </span>
                      </div>
                      {s.contact_no && (
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "8px",
                          }}
                        >
                          <Phone size={14} color="#2563eb" />
                          <span style={{ fontSize: "12px", color: "#64748b" }}>
                            Contact:
                          </span>
                          <a
                            href={`tel:${s.contact_no}`}
                            style={{
                              fontSize: "12.5px",
                              fontWeight: "600",
                              color: "#2563eb",
                              textDecoration: "none",
                            }}
                          >
                            {s.contact_no}
                          </a>
                        </div>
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

export default MyStudentsPage;
