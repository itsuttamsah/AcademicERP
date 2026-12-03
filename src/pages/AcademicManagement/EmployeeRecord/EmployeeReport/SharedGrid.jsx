import React, { useState, useEffect, useMemo, useCallback } from "react";
import SearchableSelect from "@/components/SearchableSelect";
import apiClient from "@/utils/apiClient";
import AdvancedDataGrid from "@/components/table/AdvancedDataGrid";
import { RotateCcw } from "lucide-react";
import Button from "@/components/ui/Button";

/**
 * Reusable Excel-style Employee Report Grid
 * Upgraded to Tier 3 AdvancedDataGrid with draggable column resizing,
 * density switcher, column pinning, and persistent view preferences.
 */
const SharedGrid = ({
  columns,
  prefKey,
  isSummary = false,
  rowFilter = null,
  showReportFilters = false,
  showPagination = true,
}) => {
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(false);

  const [filters, setFilters] = useState({
    department: "all",
    designation: "all",
    category: "all",
    status: "active",
  });

  const fetchEmployees = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiClient.get('/api/teachers?include_left=1');
      setEmployees(Array.isArray(data) ? data : []);
    } catch (e) {
      console.error("Fetch failed", e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchEmployees();
  }, [fetchEmployees]);

  const departments = useMemo(
    () => [...new Set(employees.map((t) => t.department).filter(Boolean))],
    [employees],
  );
  const designations = useMemo(
    () => [...new Set(employees.map((t) => t.designation).filter(Boolean))],
    [employees],
  );
  const categories = useMemo(
    () => [...new Set(employees.map((t) => t.category).filter(Boolean))],
    [employees],
  );

  // Format and resolve employee record fields
  const formattedEmployees = useMemo(() => {
    return employees.map((t) => {
      const name =
        `${t.first_name || ""} ${t.middle_name || ""} ${t.last_name || ""}`.trim() ||
        t.name ||
        "—";
      let age = "—";
      if (t.dob_ad) {
        const birth = new Date(t.dob_ad);
        const now = new Date();
        const diff = now.getFullYear() - birth.getFullYear();
        if (!isNaN(diff)) age = diff;
      }

      return {
        ...t,
        name,
        age,
        for_payroll: t.bank_acc_no ? "YES" : "NO",
        employee_code: t.employee_code || t.employee_id || t.id || "—",
        name_nepali: t.name_nepali || t.nepali_name || "—",
        is_teaching: t.is_teaching ? "Yes" : "No",
      };
    });
  }, [employees]);

  // Apply filter bar logic
  const filteredData = useMemo(() => {
    return formattedEmployees.filter((t) => {
      if (rowFilter && !rowFilter(t)) return false;
      if (filters.department !== "all" && t.department !== filters.department)
        return false;
      if (
        filters.designation !== "all" &&
        t.designation !== filters.designation
      )
        return false;
      if (filters.category !== "all" && t.category !== filters.category)
        return false;
      if (
        !rowFilter &&
        filters.status !== "all" &&
        (t.status || "active") !== filters.status
      )
        return false;
      return true;
    });
  }, [formattedEmployees, filters, rowFilter]);

  return (
    <div
      className="sub-tab-content"
      style={{
        padding: "5px 20px 0 20px",
        fontFamily: '"IBM Plex Sans", sans-serif',
        background: "#fff",
        minHeight: "calc(100vh - 100px)",
      }}
    >
      {/* ── Top Filters ─────────────────────────────────────────── */}
      <div
        style={{
          background: "#fff",
          // borderBottom: "1px solid #e2e8f0",
          paddingBottom: "1px",
          marginBottom: "1px",
          position: "sticky",
          top: 0,
          zIndex: 90,
        }}
      >
        {isSummary || showReportFilters ? (
          <>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(4,1fr)",
                gap: "15px",
                marginBottom: "6px",
              }}
            >
              {["Department", "Designation", "Category", "Status"].map((l) => (
                <span
                  key={l}
                  style={{
                    fontSize: "13px",
                    fontWeight: "600",
                    color: "#4b5563",
                  }}
                >
                  {l}
                </span>
              ))}
            </div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(4,1fr)",
                gap: "15px",
              }}
            >
              <SearchableSelect
                options={[
                  { value: "all", label: "All Departments" },
                  ...departments.map((d) => ({ value: d, label: d })),
                ]}
                value={filters.department}
                onChange={(v) => setFilters((p) => ({ ...p, department: v }))}
                placeholder="All Departments"
              />
              <SearchableSelect
                options={[
                  { value: "all", label: "All Designations" },
                  ...designations.map((d) => ({ value: d, label: d })),
                ]}
                value={filters.designation}
                onChange={(v) => setFilters((p) => ({ ...p, designation: v }))}
                placeholder="All Designations"
              />
              <SearchableSelect
                options={[
                  { value: "all", label: "All Categories" },
                  ...categories.map((c) => ({ value: c, label: c })),
                ]}
                value={filters.category}
                onChange={(v) => setFilters((p) => ({ ...p, category: v }))}
                placeholder="All Categories"
              />
              <SearchableSelect
                options={[
                  { value: "all", label: "All Statuses" },
                  { value: "active", label: "Active" },
                  { value: "inactive", label: "Inactive" },
                ]}
                value={filters.status}
                onChange={(v) => setFilters((p) => ({ ...p, status: v }))}
                placeholder="All Statuses"
              />
            </div>
          </>
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "220px auto 1fr",
              gap: "15px",
              alignItems: "end",
            }}
          >
            <div>
              <label
                style={{
                  fontSize: "13px",
                  fontWeight: "600",
                  display: "block",
                  marginBottom: "6px",
                }}
              >
                Department
              </label>
              <SearchableSelect
                options={[
                  { value: "all", label: "All Departments" },
                  ...departments.map((d) => ({ value: d, label: d })),
                ]}
                value={filters.department}
                onChange={(v) => setFilters((p) => ({ ...p, department: v }))}
                placeholder="All Departments"
              />
            </div>
            <Button
              variant="outline"
              size="md"
              icon={RotateCcw}
              onClick={fetchEmployees}
              loading={loading}
              title="Reload employees"
            >
              Reload
            </Button>
          </div>
        )}
      </div>

      {/* ── AdvancedDataGrid (Tier 3 Engine) ───────────────────────── */}
      <AdvancedDataGrid
        columns={columns}
        data={filteredData}
        loading={loading}
        prefKey={prefKey || "employee_report_adv_grid"}
        title="Employee_Report"
        enableColumnResizing={true}
        enableColumnPinning={true}
        enableColumnHiding={true}
        enableExport={true}
      />
    </div>
  );
};

export default SharedGrid;
