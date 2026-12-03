import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  BarChart2,
  TrendingDown,
  Users,
  CheckCircle,
  XCircle,
  Clock,
  Search,
} from "lucide-react";
import API_URL from "../../../../config/api";
import { useTeacher } from "../../../../teacher/context/TeacherContext";
import { useSchedule } from "../../../../context/ScheduleContext";
import {
  MobilePageHeader,
  MobileSearchInput,
  MobileSelect,
} from "../../../components";
import type { MobileSelectOption } from "../../../components";

/* ────────────────────── types ───────────────────────────────── */

interface ClassSection {
  class_id: number;
  section_id: number | null;
  class_name: string;
  section_name: string | null;
}

interface StudentSummary {
  student_id: number;
  name: string;
  registration_no: string;
  roll_no: string | number;
  totals: {
    present: number;
    absent: number;
    leave: number;
    total: number;
  };
}

/* ────────────────────── helpers ─────────────────────────────── */

const rateColor = (rate: number) => {
  if (rate >= 80) return { bg: "#dcfce7", text: "#15803d" };
  if (rate >= 60) return { bg: "#fef9c3", text: "#a16207" };
  return { bg: "#fee2e2", text: "#b91c1c" };
};

const RateBar: React.FC<{ rate: number }> = ({ rate }) => {
  const { bg, text } = rateColor(rate);
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-end",
        gap: "3px",
        flexShrink: 0,
      }}
    >
      {/* percentage pill */}
      <span
        style={{
          padding: "2px 8px",
          borderRadius: "20px",
          fontSize: "12px",
          fontWeight: "800",
          background: bg,
          color: text,
          minWidth: "48px",
          textAlign: "center",
        }}
      >
        {rate.toFixed(1)}%
      </span>
      {/* thin progress bar */}
      <div
        style={{
          width: "72px",
          height: "4px",
          borderRadius: "4px",
          background: "#e2e8f0",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            width: `${Math.min(rate, 100)}%`,
            height: "100%",
            borderRadius: "4px",
            background:
              rate >= 80 ? "#16a34a" : rate >= 60 ? "#ca8a04" : "#dc2626",
            transition: "width 0.4s ease",
          }}
        />
      </div>
    </div>
  );
};

/* ────────────────────── main component ─────────────────────── */

const ClassAttSummaryPage: React.FC = () => {
  const navigate = useNavigate();
  const { token } = useTeacher();
  const { activeYear } = useSchedule();

  const [classSections, setClassSections] = useState<ClassSection[]>([]);
  const [selectedCS, setSelectedCS] = useState("");
  const [summary, setSummary] = useState<StudentSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("roll");

  /* ── load teaching classes ── */
  useEffect(() => {
    if (!token) return;
    fetch(`${API_URL}/api/teacher-portal/my-teaching-classes`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => setClassSections(Array.isArray(d) ? d : []))
      .catch(() => setClassSections([]));
  }, [token]);

  /* ── load summary when class changes ── */
  useEffect(() => {
    setSummary([]);
    if (!selectedCS || !activeYear) return;

    const [classId, sectionId] = selectedCS.split("|");
    setLoading(true);

    const qs = new URLSearchParams({
      class_id: classId,
      academic_year: activeYear,
      ...(sectionId ? { section_id: sectionId } : {}),
    });

    fetch(`${API_URL}/api/attendance/analysis/student-report?${qs}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => setSummary(Array.isArray(d) ? d : []))
      .catch(() => setSummary([]))
      .finally(() => setLoading(false));
  }, [selectedCS, activeYear, token]);

  /* ── derived ── */
  const csOptions: MobileSelectOption[] = classSections.map((cs) => ({
    value: `${cs.class_id}|${cs.section_id || ""}`,
    label: `${cs.class_name}${cs.section_name ? ` - ${cs.section_name}` : ""}`,
  }));

  const sortOptions: MobileSelectOption[] = [
    { value: "roll", label: "Roll No" },
    { value: "name", label: "Name" },
    { value: "rate_asc", label: "% Low → High" },
    { value: "rate_desc", label: "% High → Low" },
    { value: "absent", label: "Most Absent" },
  ];

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = [...summary];

    if (q) {
      list = list.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          String(s.roll_no).includes(q) ||
          String(s.registration_no).toLowerCase().includes(q),
      );
    }

    list.sort((a, b) => {
      const rateA =
        a.totals.total > 0 ? (a.totals.present / a.totals.total) * 100 : 0;
      const rateB =
        b.totals.total > 0 ? (b.totals.present / b.totals.total) * 100 : 0;
      switch (sortBy) {
        case "name":
          return a.name.localeCompare(b.name);
        case "rate_asc":
          return rateA - rateB;
        case "rate_desc":
          return rateB - rateA;
        case "absent":
          return b.totals.absent - a.totals.absent;
        default: // roll
          return (
            (parseInt(String(a.roll_no)) || 0) -
            (parseInt(String(b.roll_no)) || 0)
          );
      }
    });

    return list;
  }, [summary, search, sortBy]);

  /* aggregate totals */
  const totalPresent = summary.reduce((acc, s) => acc + s.totals.present, 0);
  const totalAbsent = summary.reduce((acc, s) => acc + s.totals.absent, 0);
  const totalLeave = summary.reduce((acc, s) => acc + s.totals.leave, 0);
  const totalDays =
    summary.reduce((acc, s) => acc + s.totals.total, 0) /
    (summary.length || 1);
  const classRate =
    totalPresent + totalAbsent + totalLeave > 0
      ? (totalPresent / (totalPresent + totalAbsent + totalLeave)) * 100
      : 0;
  const lowCount = summary.filter((s) => {
    const r =
      s.totals.total > 0 ? (s.totals.present / s.totals.total) * 100 : 0;
    return r < 75;
  }).length;

  const selectedCSObj = classSections.find(
    (cs) => `${cs.class_id}|${cs.section_id || ""}` === selectedCS,
  );
  const classLabel = selectedCSObj
    ? `${selectedCSObj.class_name}${selectedCSObj.section_name ? ` - ${selectedCSObj.section_name}` : ""}`
    : "";

  /* ────────────────── render ──────────────────────────────────── */

  return (
    <div className="mob-dash cas-page">
      <style>{`
        .cas-page {
          height: 100vh;
          height: 100dvh;
          display: flex;
          flex-direction: column;
          overflow: hidden;
          background: #f8fafc;
          flex: none;
        }
      `}</style>

      {/* ── FROZEN HEADER ── */}
      <div style={{ flexShrink: 0, position: "relative", zIndex: 40 }}>
        <MobilePageHeader
          title="Attendance Summary"
          subtitle={
            classLabel
              ? `${classLabel} • ${summary.length} Students`
              : "Select a class to view summary"
          }
          onBack={() => navigate("/mobile-app/dashboard")}
          stickyControls={
            <>
              {/* Class selector */}
              <MobileSelect
                options={csOptions}
                value={selectedCS}
                onChange={(v) => {
                  setSelectedCS(v);
                  setSearch("");
                }}
                placeholder="Select Class-Section"
              />

              {/* Search + Sort row — only when data loaded */}
              {selectedCS && summary.length > 0 && (
                <div style={{ display: "flex", gap: "8px" }}>
                  <div style={{ flex: 1 }}>
                    <MobileSearchInput
                      value={search}
                      onChange={setSearch}
                      placeholder="Search student…"
                    />
                  </div>
                  <div style={{ width: "120px", flexShrink: 0 }}>
                    <MobileSelect
                      options={sortOptions}
                      value={sortBy}
                      onChange={setSortBy}
                      placeholder="Sort By"
                    />
                  </div>
                </div>
              )}

              {/* Class aggregate bar — only when data loaded */}
              {selectedCS && summary.length > 0 && (
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr 1fr 1fr",
                    gap: "6px",
                    paddingTop: "6px",
                    borderTop: "1px solid #f1f5f9",
                  }}
                >
                  {[
                    {
                      icon: <BarChart2 size={13} color="#2563eb" />,
                      label: "Rate",
                      value: `${classRate.toFixed(1)}%`,
                      color: rateColor(classRate).text,
                      bg: rateColor(classRate).bg,
                    },
                    {
                      icon: <CheckCircle size={13} color="#16a34a" />,
                      label: "Present",
                      value: totalPresent,
                      color: "#15803d",
                      bg: "#dcfce7",
                    },
                    {
                      icon: <XCircle size={13} color="#dc2626" />,
                      label: "Absent",
                      value: totalAbsent,
                      color: "#b91c1c",
                      bg: "#fee2e2",
                    },
                    {
                      icon: <TrendingDown size={13} color="#b91c1c" />,
                      label: "< 75%",
                      value: lowCount,
                      color: "#b91c1c",
                      bg: "#fee2e2",
                    },
                  ].map((stat) => (
                    <div
                      key={stat.label}
                      style={{
                        background: stat.bg,
                        borderRadius: "10px",
                        padding: "6px 8px",
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        gap: "2px",
                      }}
                    >
                      {stat.icon}
                      <span
                        style={{
                          fontSize: "13px",
                          fontWeight: "800",
                          color: stat.color,
                        }}
                      >
                        {stat.value}
                      </span>
                      <span style={{ fontSize: "9.5px", color: "#64748b" }}>
                        {stat.label}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </>
          }
        />
      </div>

      {/* ── SCROLLABLE BODY ── */}
      <div
        style={{
          flex: 1,
          overflowY: "auto",
          WebkitOverflowScrolling: "touch",
          padding: "4px 0 16px",
        }}
      >
        {/* No class selected */}
        {!selectedCS && (
          <div
            style={{
              padding: "56px 24px",
              textAlign: "center",
              color: "#94a3b8",
            }}
          >
            <BarChart2
              size={52}
              color="#cbd5e1"
              style={{ margin: "0 auto 14px" }}
            />
            <div
              style={{
                fontSize: "14px",
                fontWeight: "600",
                color: "#64748b",
              }}
            >
              Select a class to view attendance summary
            </div>
            <div style={{ fontSize: "12px", marginTop: "6px" }}>
              Shows cumulative P / A / L totals for the active academic year
            </div>
          </div>
        )}

        {/* No year configured */}
        {selectedCS && !activeYear && (
          <div
            style={{
              padding: "30px",
              textAlign: "center",
              color: "#94a3b8",
              fontSize: "13px",
            }}
          >
            No active academic year configured.
          </div>
        )}

        {/* Loading */}
        {selectedCS && activeYear && loading && (
          <div
            style={{
              padding: "30px",
              textAlign: "center",
              color: "#64748b",
              fontSize: "13.5px",
            }}
          >
            Loading summary…
          </div>
        )}

        {/* No data */}
        {selectedCS && activeYear && !loading && summary.length === 0 && (
          <div
            style={{
              padding: "30px",
              textAlign: "center",
              color: "#64748b",
              fontSize: "13.5px",
            }}
          >
            No attendance records found for this class.
          </div>
        )}

        {/* Student rows */}
        {selectedCS && activeYear && !loading && filtered.length > 0 && (
          <>
            {/* Column header */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr auto",
                padding: "6px 16px",
                background: "#f1f5f9",
                borderBottom: "1px solid #e2e8f0",
              }}
            >
              <span
                style={{
                  fontSize: "10px",
                  fontWeight: "700",
                  color: "#475569",
                  textTransform: "uppercase",
                  letterSpacing: "0.05em",
                }}
              >
                Student
              </span>
              <span
                style={{
                  fontSize: "10px",
                  fontWeight: "700",
                  color: "#475569",
                  textTransform: "uppercase",
                  letterSpacing: "0.05em",
                }}
              >
                P / A / L · Rate
              </span>
            </div>

            <div style={{ display: "flex", flexDirection: "column" }}>
              {filtered.map((s, idx) => {
                const rate =
                  s.totals.total > 0
                    ? (s.totals.present / s.totals.total) * 100
                    : 0;
                const isLow = rate < 75;

                return (
                  <div
                    key={s.student_id}
                    style={{
                      background: idx % 2 === 0 ? "#ffffff" : "#f8fafc",
                      borderBottom: "1px solid #e2e8f0",
                      padding: "11px 16px",
                      display: "flex",
                      alignItems: "center",
                      gap: "10px",
                    }}
                  >
                    {/* Roll number badge */}
                    <div
                      style={{
                        width: "32px",
                        height: "32px",
                        borderRadius: "50%",
                        background: isLow ? "#fee2e2" : "#eff6ff",
                        color: isLow ? "#b91c1c" : "#1d4ed8",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: "11px",
                        fontWeight: "800",
                        flexShrink: 0,
                      }}
                    >
                      {s.roll_no || "—"}
                    </div>

                    {/* Name + SID */}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          fontWeight: "700",
                          fontSize: "13.5px",
                          color: "#0f172a",
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                      >
                        {s.name}
                        {isLow && (
                          <span
                            style={{
                              marginLeft: "6px",
                              fontSize: "9.5px",
                              background: "#fee2e2",
                              color: "#b91c1c",
                              padding: "1px 5px",
                              borderRadius: "4px",
                              fontWeight: "700",
                              verticalAlign: "middle",
                            }}
                          >
                            LOW
                          </span>
                        )}
                      </div>
                      {/* P / A / L counts */}
                      <div
                        style={{
                          display: "flex",
                          gap: "10px",
                          marginTop: "3px",
                        }}
                      >
                        <span
                          style={{
                            fontSize: "11px",
                            color: "#15803d",
                            fontWeight: "600",
                          }}
                        >
                          P: {s.totals.present}
                        </span>
                        <span
                          style={{
                            fontSize: "11px",
                            color: "#b91c1c",
                            fontWeight: "600",
                          }}
                        >
                          A: {s.totals.absent}
                        </span>
                        <span
                          style={{
                            fontSize: "11px",
                            color: "#b45309",
                            fontWeight: "600",
                          }}
                        >
                          L: {s.totals.leave}
                        </span>
                        <span
                          style={{
                            fontSize: "11px",
                            color: "#94a3b8",
                            fontWeight: "500",
                          }}
                        >
                          / {s.totals.total} days
                        </span>
                      </div>
                    </div>

                    {/* Rate bar */}
                    <RateBar rate={rate} />
                  </div>
                );
              })}
            </div>

            {/* Footer count */}
            <div
              style={{
                padding: "10px 16px",
                textAlign: "center",
                fontSize: "12px",
                color: "#94a3b8",
              }}
            >
              Showing {filtered.length} of {summary.length} students •{" "}
              {activeYear}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default ClassAttSummaryPage;
