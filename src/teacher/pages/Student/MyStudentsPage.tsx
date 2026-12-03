import React, { useState, useEffect, useMemo } from "react";
import { Users, GraduationCap, BookOpen, UserRoundCheck } from "lucide-react";
import DataTable from "../../../components/DataTable";
import TableControls from "../../../components/TableControls";
import SearchableSelect from "../../../components/SearchableSelect";
import API_URL from "../../../config/api.js";
import { useTeacher } from "../../context/TeacherContext";

const MyStudentsPage: React.FC = () => {
  const { token } = useTeacher();
  const [students, setStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterClass, setFilterClass] = useState("");
  const [entries, setEntries] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    setLoading(true);
    fetch(`${API_URL}/api/teacher-portal/my-students`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => setStudents(data))
      .finally(() => setLoading(false));
  }, [token]);

  const classOptions = useMemo(() => {
    const seen = new Set<string>();
    const result: { value: string; label: string }[] = [];

    students.forEach((s) => {
      const label = `${s.class_name || ""}${s.section_name ? ` - ${s.section_name}` : ""}`.trim();
      if (!label || seen.has(label)) return;
      seen.add(label);
      result.push({ value: label, label });
    });

    return result;
  }, [students]);

  const filtered = useMemo(() => {
    return [...students]
      .filter((s) => {
        const label = `${s.class_name || ""}${s.section_name ? ` - ${s.section_name}` : ""}`.trim();
        const matchClass = !filterClass || label === filterClass;
        const nameText = `${s.first_name || ""} ${s.last_name || ""}`.trim();
        const matchSearch =
          !search ||
          nameText.toLowerCase().includes(search.toLowerCase()) ||
          String(s.roll_no || "").toLowerCase().includes(search.toLowerCase()) ||
          String(s.contact_no || "").toLowerCase().includes(search.toLowerCase());

        return matchClass && matchSearch;
      })
      .sort((a, b) => {
        const aName = `${a.first_name || ""} ${a.last_name || ""}`.trim();
        const bName = `${b.first_name || ""} ${b.last_name || ""}`.trim();
        return aName.localeCompare(bName);
      });
  }, [students, filterClass, search]);

  const pageTotal = Math.ceil(filtered.length / entries) || 1;
  const paginated = filtered.slice((currentPage - 1) * entries, currentPage * entries);

  const summary = useMemo(() => {
    const classCount = new Set(
      students.map((s) => `${s.class_name || ""}${s.section_name ? ` - ${s.section_name}` : ""}`.trim())
    ).size;

    const femaleCount = students.filter(
      (s) => String(s.gender || "").toLowerCase() === "female"
    ).length;

    return {
      total: students.length,
      classCount,
      femaleCount,
    };
  }, [students]);

  const columns = [
    {
      key: "roll_no",
      label: "Roll No.",
      width: 90,
      align: "center" as const,
      render: (row: any) => row.roll_no || "—",
    },
    {
      key: "student_name",
      label: "Student",
      width: 280,
      render: (row: any) => (
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {row.photo ? (
            <img
              src={row.photo.startsWith("http") ? row.photo : `${API_URL}${row.photo}`}
              alt=""
              style={{
                width: 32,
                height: 32,
                borderRadius: "50%",
                objectFit: "cover",
                border: "1px solid #e2e8f0",
              }}
            />
          ) : (
            <div
              style={{
                width: 32,
                height: 32,
                borderRadius: "50%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                background: "linear-gradient(135deg, #dbeafe, #cffafe)",
                color: "#0f766e",
                fontWeight: 700,
                fontSize: 12,
              }}
            >
              {(row.first_name || "?").charAt(0).toUpperCase()}
            </div>
          )}
          <div>
            <div style={{ fontWeight: 600, color: "#0f172a" }}>
              {row.first_name || ""} {row.last_name || ""}
            </div>
            <div style={{ fontSize: 11, color: "#64748b" }}>{row.student_code || "Student"}</div>
          </div>
        </div>
      ),
    },
    {
      key: "class_name",
      label: "Class",
      width: 170,
      render: (row: any) => (
        <span style={{ color: "#475569", fontWeight: 500 }}>
          {`${row.class_name || ""}${row.section_name ? ` - ${row.section_name}` : ""}`.trim() || "—"}
        </span>
      ),
    },
    {
      key: "gender",
      label: "Gender",
      width: 100,
      align: "center" as const,
      render: (row: any) => (
        <span style={{ textTransform: "capitalize", color: "#475569" }}>
          {row.gender || "—"}
        </span>
      ),
    },
    {
      key: "contact_no",
      label: "Contact",
      width: 150,
      render: (row: any) => row.contact_no || "—",
    },
    {
      key: "guardian_name",
      label: "Guardian",
      width: 220,
      render: (row: any) => {
        const guardian = row.guardian_name || row.father_name || row.mother_name || "—";
        if (!guardian || guardian === "—") return "—";
        return guardian;
      },
    },
  ];

  return (
    <div
      className="module-container"
      style={{ background: "#f8fafc", minHeight: "100vh", padding: "var(--page-padding)" }}
    >
      {/* ✅ Updated sticky header CSS */}
      <style>{`
        .students-scroll {
          overflow: auto;
          max-height: 62vh;
        }

        .students-scroll table {
          border-collapse: separate;
          border-spacing: 0;
          min-width: 100%;
        }

        /*
          Some DataTable components wrap the table inside an overflow container.
          That inner container can break sticky headers.
          This forces known/possible DataTable wrappers to stop acting as separate scroll boxes.
        */
        .students-scroll > div,
        .students-scroll > div > div,
        .students-scroll > div > div > div,
        .students-scroll div:has(table),
        .students-scroll .table-responsive,
        .students-scroll [class*="tableContainer"],
        .students-scroll [class*="table-container"],
        .students-scroll [class*="tableWrapper"],
        .students-scroll [class*="table-wrapper"] {
          overflow: visible !important;
          max-height: none !important;
        }

        .students-scroll table thead th,
        .students-scroll table thead td {
          position: sticky;
          top: 0;
          z-index: 20;
          background: #f1f5f9 !important;
          box-shadow: inset 0 -1px 0 #e2e8f0;
        }
      `}</style>

      {/* Class filter */}
      <div style={{ padding: "0px 0 0" }}>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "flex-end" }}>
          <div style={{ maxWidth: 260, flex: 1 }}>
            <label style={{ display: "block", marginBottom: 6, color: "#475569", fontSize: 12, fontWeight: 600 }}>
              Filter by class
            </label>

            <SearchableSelect
              options={classOptions}
              value={filterClass}
              onChange={(value: any) => {
                setFilterClass(value || "");
                setCurrentPage(1);
              }}
              placeholder="All classes"
            />
          </div>
        </div>
      </div>

      {/* Table controls */}
      <div style={{ padding: "0px 0 0" }}>
        <TableControls
          title="My Students"
          searchValue={search}
          onSearchChange={(value: string) => {
            setSearch(value);
            setCurrentPage(1);
          }}
          showEntries={entries}
          onEntriesChange={(value: number) => {
            setEntries(value);
            setCurrentPage(1);
          }}
          data={filtered}
          columns={columns}
          hideAdd
          hideExport={false}
        />
      </div>

      {/* Table */}
      <div style={{ padding: "0 0 20px" }}>
        {loading ? (
          <div style={{ padding: "48px 0", textAlign: "center", color: "#64748b" }}>
            Loading students...
          </div>
        ) : filtered.length === 0 ? (
          <div style={{ padding: "48px 0", textAlign: "center", color: "#64748b" }}>
            <Users size={42} style={{ opacity: 0.35, marginBottom: 12 }} />
            <div style={{ fontWeight: 600, color: "#334155" }}>No students found</div>
          </div>
        ) : (
          <div className="students-scroll">
            <DataTable
              columns={columns}
              rows={paginated}
              showActions={false}
              showFooter
              pagination={{
                current: currentPage,
                total: pageTotal,
                perPage: entries,
                onChange: (page: number) => setCurrentPage(page),
              }}
              totalCount={filtered.length}
              rowKey={(row: any) => row.id ?? `${row.roll_no}-${row.first_name}`}
            />
          </div>
        )}
      </div>
    </div>
  );
};

export default MyStudentsPage;