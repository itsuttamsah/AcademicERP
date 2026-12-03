import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Phone,
  Mail,
  Briefcase,
  UserRound,
  MessageSquare,
  Send,
  ChevronDown,
  Check,
  Search,
} from "lucide-react";
import API_URL from "../../../config/api";
import { useTeacher } from "../../../teacher/context/TeacherContext";
import { useComingSoon } from "../../useComingSoon";
import {
  MobilePageHeader,
  MobileSearchInput,
  MobileSelect,
  MobileButton,
} from "../../components";
import type { MobileSelectOption } from "../../components";

interface Employee {
  id: number;
  full_name?: string;
  name?: string;
  first_name?: string;
  middle_name?: string;
  last_name?: string;
  employee_code?: string;
  emp_code?: string;
  designation: string;
  department?: string;
  contact_no?: string;
  office_email?: string;
  personal_email?: string;
  photo?: string;
  is_teaching?: boolean;
  category?: string;
  gender?: string;
}

const SORT_FILTER_OPTIONS: MobileSelectOption[] = [
  { value: "name", label: "Name" },
  { value: "code", label: "Code" },
  { value: "designation", label: "Designation" },
  { value: "department", label: "Department" },
];

const EmployeeListPage: React.FC = () => {
  const navigate = useNavigate();
  const { token } = useTeacher();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [selectedDept, setSelectedDept] = useState("All");
  const [activeSortFilter, setActiveSortFilter] = useState("name");
  const [selectedIds, setSelectedIds] = useState<(string | number)[]>([]);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const { showComingSoon, ComingSoonToast } = useComingSoon();

  useEffect(() => {
    if (!token) return;

    setLoading(true);
    setError(null);

    fetch(`${API_URL}/api/teachers?exclude_left=1`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => {
        if (!res.ok) throw new Error(`Failed to fetch employees: ${res.statusText}`);
        return res.json();
      })
      .then((data) => {
        const list = (Array.isArray(data) ? data : data?.data || []).filter(
          (emp: Employee) => String((emp as any).status || '').toLowerCase() !== 'left'
        );
        setEmployees(list);
      })
      .catch((err) => {
        console.error('Error fetching employees:', err);
        setError(err.message || 'Failed to load employees');
      })
      .finally(() => setLoading(false));
  }, [token]);

  const deptOptions: MobileSelectOption[] = useMemo(() => {
    const depts = new Set<string>();
    depts.add('All');
    employees.forEach((emp) => {
      if (emp.department) depts.add(emp.department);
    });
    return Array.from(depts).sort().map(d => ({
      value: d,
      label: d === 'All' ? 'All Departments' : d
    }));
  }, [employees]);

  const employeeName = (emp: Employee): string => {
    if (emp.full_name) return emp.full_name;
    if (emp.name) return emp.name;
    const parts = [emp.first_name, emp.middle_name, emp.last_name].filter(Boolean);
    return parts.length > 0 ? parts.join(" ") : "Unknown";
  };

  const filteredSorted = useMemo(() => {
    let list = [...employees];
    const q = search.trim().toLowerCase();

    // Search query matching
    if (q) {
      list = list.filter(
        (emp) =>
          employeeName(emp).toLowerCase().includes(q) ||
          (emp.employee_code || emp.emp_code || '').toLowerCase().includes(q) ||
          (emp.designation || '').toLowerCase().includes(q)
      );
    }

    // Department filtering
    if (selectedDept !== 'All') {
      list = list.filter((emp) => emp.department === selectedDept);
    }

    // Sorting
    list.sort((a, b) => {
      const nameA = employeeName(a);
      const nameB = employeeName(b);
      const codeA = a.employee_code || a.emp_code || '';
      const codeB = b.employee_code || b.emp_code || '';

      if (activeSortFilter === "code") {
        return codeA.localeCompare(codeB);
      }
      if (activeSortFilter === "designation") {
        return (a.designation || '').localeCompare(b.designation || '');
      }
      if (activeSortFilter === "department") {
        return (a.department || '').localeCompare(b.department || '');
      }
      return nameA.localeCompare(nameB);
    });

    return list;
  }, [employees, search, selectedDept, activeSortFilter]);

  const toggleSelectRow = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const allVisibleSelected =
    filteredSorted.length > 0 &&
    filteredSorted.every((emp) => selectedIds.includes(emp.id));

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedIds((prev) =>
        prev.filter((id) => !filteredSorted.some((emp) => emp.id === id))
      );
    } else {
      setSelectedIds((prev) =>
        Array.from(new Set([...prev, ...filteredSorted.map((emp) => emp.id)]))
      );
    }
  };

  const resolvePhotoUrl = (photo: string | null | undefined): string | null => {
    if (!photo) return null;
    if (photo.startsWith('http') || photo.startsWith('data:')) return photo;
    const normalized = photo.replace(/^\/+/, '');
    if (!normalized) return null;
    return `${API_URL}/${normalized}`;
  };

  const employeeCode = (emp: Employee): string => {
    return emp.employee_code || emp.emp_code || 'N/A';
  };

  return (
    <div className="mob-dash el-page">
      <style>{`
        .el-page {
          height: 100vh;
          height: 100dvh;
          display: flex;
          flex-direction: column;
          overflow: hidden;
          background: #f8fafc;
          flex: none;
        }
      `}</style>

      {/* ── FROZEN ZONE: header + select + search/sort + total/select-all ── */}
      <div style={{ flexShrink: 0, position: "relative", zIndex: 40 }}>
        <MobilePageHeader
          title="Employee Directory"
          onBack={() => navigate("/mobile-app/dashboard")}
          stickyControls={
            <>
              {/* Department Dropdown Selector */}
              <MobileSelect
                options={deptOptions}
                value={selectedDept}
                onChange={setSelectedDept}
                placeholder="Select Department"
              />

              {/* Search + Sort Selector */}
              <div
                style={{
                  display: "flex",
                  gap: "8px",
                  alignItems: "center",
                  width: "100%",
                }}
              >
                <div style={{ flex: 1 }}>
                  <MobileSearchInput
                    value={search}
                    onChange={setSearch}
                    placeholder="Search by name, code, or title"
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

              {!loading && !error && (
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
                    Total Employees: {filteredSorted.length}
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

      {/* ── SCROLLABLE ZONE: only employee rows move ── */}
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
            Loading employees...
          </div>
        ) : error ? (
          <div
            style={{
              padding: "30px",
              textAlign: "center",
              color: "#dc2626",
              fontSize: "13.5px",
            }}
          >
            {error}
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
            No employees found.
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column" }}>
            {filteredSorted.map((employee, idx) => {
              const isSelected = selectedIds.includes(employee.id);
              const isExpanded = expandedId === employee.id;
              const photoUrl = resolvePhotoUrl(employee.photo);

              return (
                <div
                  key={employee.id}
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
                    onClick={() => setExpandedId(isExpanded ? null : employee.id)}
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
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                            const next = e.currentTarget.nextElementSibling as HTMLElement | null;
                            if (next) next.style.display = 'block';
                          }}
                        />
                      ) : null}
                      <img
                        src={
                          (employee.gender || "").toLowerCase() === "female"
                            ? "/assets/Employee-Female-Icon.png"
                            : "/assets/Employee-Male-Icon.png"
                        }
                        alt=""
                        style={{
                          display: photoUrl ? 'none' : 'block',
                          width: "42px",
                          height: "42px",
                          borderRadius: "50%",
                          objectFit: "cover",
                          flexShrink: 0,
                        }}
                      />

                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{
                            fontWeight: "700",
                            fontSize: "14px",
                            color: "#0b3154",
                          }}
                        >
                          {employeeName(employee)}
                        </div>
                        <div
                          style={{
                            fontSize: "12px",
                            color: "#64748b",
                            marginTop: "2.5px",
                          }}
                        >
                          {employee.designation} {employee.department ? `| ${employee.department}` : ""}
                        </div>
                      </div>
                    </div>

                    {/* Right side: Employee Code & Checkbox */}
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
                          fontSize: "12px",
                          fontWeight: "700",
                          color: "#64748b",
                          background: "#e2e8f0",
                          padding: "2px 6px",
                          borderRadius: "4px",
                        }}
                      >
                        {employeeCode(employee)}
                      </span>
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelectRow(employee.id)}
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
                        icon={Briefcase}
                        label="Department"
                        value={employee.department || "—"}
                      />
                      <DetailItem
                        icon={Phone}
                        label="Contact No"
                        value={employee.contact_no || "—"}
                        href={employee.contact_no ? `tel:${employee.contact_no}` : undefined}
                      />
                      <DetailItem
                        icon={Mail}
                        label="Office Email"
                        value={employee.office_email || "—"}
                        href={employee.office_email ? `mailto:${employee.office_email}` : undefined}
                        colSpan={2}
                      />
                      <DetailItem
                        icon={Mail}
                        label="Personal Email"
                        value={employee.personal_email || "—"}
                        href={employee.personal_email ? `mailto:${employee.personal_email}` : undefined}
                        colSpan={2}
                      />
                      <DetailItem
                        icon={UserRound}
                        label="Teaching Status"
                        value={employee.is_teaching ? "Teaching Staff" : "Non-Teaching Staff"}
                      />
                      <DetailItem
                        icon={UserRound}
                        label="Category"
                        value={employee.category || "—"}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ── PINNED BOTTOM: action bar ── */}
      {!loading && !error && (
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
            variant="primary"
            fullWidth
            disabled={selectedIds.length === 0}
            leftIcon={<MessageSquare size={16} />}
            onClick={() =>
              selectedIds.length && showComingSoon("Send message to Employees")
            }
          >
            Send Message ({selectedIds.length})
          </MobileButton>
          <MobileButton
            variant="secondary"
            fullWidth
            disabled={selectedIds.length === 0}
            leftIcon={<Send size={16} />}
            onClick={() =>
              selectedIds.length && showComingSoon("Send Announcement to Employees")
            }
          >
            Announcement ({selectedIds.length})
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
      <div style={{ minWidth: 0, flex: 1 }}>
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
    <a href={href} style={{ textDecoration: "none", gridColumn: colSpan === 2 ? "1 / -1" : "auto" }}>
      {content}
    </a>
  ) : (
    content
  );
};

export default EmployeeListPage;
