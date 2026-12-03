import React, { useState, useEffect, useMemo } from "react";
import { useSchedule } from "../../../../context/ScheduleContext";
import TabNavigation from "../../../../components/TabNavigation";
import SearchableSelect from "../../../../components/SearchableSelect";
import AlertModal from "../../../../components/AlertModal";
import TableControls from "../../../../components/TableControls";
import NepaliDatePicker from "../../../../components/NepaliDatePicker";
import Pagination from "../../../../components/Pagination";
import API_URL from "../../../../config/api";
import Button from "../../../../components/ui/Button";

const TABS = [
  { label: "UPDATE EMPLOYEE", path: "/teacher/update" },
  { label: "LEFT EMPLOYEE", path: "/teacher/left" },
];

const MONTHS = [
  "Baisakh",
  "Jestha",
  "Ashadh",
  "Shrawan",
  "Bhadra",
  "Ashwin",
  "Kartik",
  "Mangsir",
  "Poush",
  "Magh",
  "Falgun",
  "Chaitra",
];

const YEARS = Array.from({ length: 11 }, (_, i) => (2080 + i).toString());

const UpdateEmployeePage = () => {
  const { teacherCategories, otherCategories } = useSchedule();

  const departments = useMemo(
    () =>
      (teacherCategories || [])
        .filter((c) => c.category_type === "DEPARTMENT")
        .map((c) => c.name),
    [teacherCategories],
  );
  const designations = useMemo(
    () =>
      (teacherCategories || [])
        .filter((c) => c.category_type === "DESIGNATION")
        .map((c) => c.name),
    [teacherCategories],
  );
  const categories = useMemo(
    () =>
      (teacherCategories || [])
        .filter((c) => c.category_type === "CATEGORY")
        .map((c) => c.name),
    [teacherCategories],
  );
  const levels = useMemo(
    () =>
      (teacherCategories || [])
        .filter((c) => c.category_type === "LEVEL")
        .map((c) => c.name),
    [teacherCategories],
  );
  const serviceTypes = useMemo(
    () =>
      (teacherCategories || [])
        .filter((c) => c.category_type === "SERVICE_TYPE")
        .map((c) => c.name),
    [teacherCategories],
  );
  const castes = useMemo(
    () =>
      (otherCategories || [])
        .filter((c) => c.category_type === "CASTE")
        .map((c) => c.name),
    [otherCategories],
  );
  const religions = useMemo(
    () =>
      (otherCategories || [])
        .filter((c) => c.category_type === "RELIGION")
        .map((c) => c.name),
    [otherCategories],
  );
  const nationalities = useMemo(
    () =>
      (otherCategories || [])
        .filter((c) => c.category_type === "NATIONALITY")
        .sort(
          (a, b) => (parseInt(a.order_no) || 99) - (parseInt(b.order_no) || 99),
        )
        .map((c) => c.name),
    [otherCategories],
  );

  // Pre-built options for selects
  const genderOpts = useMemo(
    () => [
      { value: "Male", label: "Male" },
      { value: "Female", label: "Female" },
      { value: "Other", label: "Other" },
    ],
    [],
  );
  const maritalOpts = useMemo(
    () => [
      { value: "Single", label: "Single" },
      { value: "Married", label: "Married" },
      { value: "Divorced", label: "Divorced" },
      { value: "Widowed", label: "Widowed" },
    ],
    [],
  );
  const taxRoleOpts = useMemo(
    () => [
      { value: "Standard", label: "Standard" },
      { value: "Exempt", label: "Exempt" },
    ],
    [],
  );
  const yesNoOpts = useMemo(
    () => [
      { value: "Yes", label: "Yes" },
      { value: "No", label: "No" },
    ],
    [],
  );
  const yesNoNumericOpts = useMemo(
    () => [
      { value: 1, label: "Yes" },
      { value: 0, label: "No" },
    ],
    [],
  );

  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editable, setEditable] = useState({});
  const [filters, setFilters] = useState(() => {
    try {
      const saved = sessionStorage.getItem("employee_list_filters");
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return {
      department: "",
      designation: "",
      search: "",
      entries: 10,
      page: 1,
      sortAs: "default",
    };
  });

  const [alert, setAlert] = useState({
    show: false,
    title: "",
    message: "",
    type: "success",
  });
  const showAlert = (title, message, type = "success") =>
    setAlert({ show: true, title, message, type });

  useEffect(() => {
    sessionStorage.setItem("employee_list_filters", JSON.stringify(filters));
  }, [filters]);

  const fetchTeachers = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem("erp_token");
      const res = await fetch(`${API_URL}/api/teachers`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        window.dispatchEvent(new Event("erp_data_changed"));
        const data = await res.json();
        setTeachers(data);
      }
    } catch (err) {
      showAlert("Error", "Failed to load employees.", "danger");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTeachers();
  }, []);

  const filtered = useMemo(() => {
    const search = filters.search.toLowerCase();
    const result = teachers.filter((t) => {
      const matchDept =
        !filters.department || (t.department || "") === filters.department;
      const matchDesig =
        !filters.designation || (t.designation || "") === filters.designation;
      const matchSearch =
        !search ||
        (t.first_name || "").toLowerCase().includes(search) ||
        (t.last_name || "").toLowerCase().includes(search) ||
        (t.employee_code || "").toLowerCase().includes(search) ||
        (t.enroll_no || "").toLowerCase().includes(search);
      return matchDept && matchDesig && matchSearch;
    });

    const sorted = [...result];
    if (filters.sortAs === "name_asc") {
      sorted.sort((a, b) =>
        (a.first_name || "").localeCompare(b.first_name || ""),
      );
    } else if (filters.sortAs === "emp_code") {
      sorted.sort((a, b) =>
        (a.employee_code || "").localeCompare(b.employee_code || ""),
      );
    } else if (filters.sortAs === "department") {
      sorted.sort((a, b) =>
        (a.department || "").localeCompare(b.department || ""),
      );
    } else if (filters.sortAs === "designation") {
      sorted.sort((a, b) =>
        (a.designation || "").localeCompare(b.designation || ""),
      );
    } else {
      sorted.sort(
        (a, b) =>
          parseInt(a.employee_id || a.id) - parseInt(b.employee_id || b.id),
      );
    }

    return sorted;
  }, [teachers, filters]);

  const total = filtered.length;
  const totalPages = Math.ceil(total / filters.entries);
  const paginated = filtered.slice(
    (filters.page - 1) * filters.entries,
    filters.page * filters.entries,
  );

  const getVal = (t, field) => editable[t.id]?.[field] ?? t[field] ?? "";
  const setVal = (id, field, value) =>
    setEditable((prev) => ({ ...prev, [id]: { ...prev[id], [field]: value } }));

  const handleBulkUpdate = async () => {
    const changedIds = Object.keys(editable);
    if (!changedIds.length) {
      showAlert("Information", "No changes to update.", "primary");
      return;
    }

    try {
      setSaving(true);
      const token = localStorage.getItem("erp_token");
      const updatesArr = changedIds.map((id) => ({ id, ...editable[id] }));

      const res = await fetch(`${API_URL}/api/teachers/bulk/update`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ teachers: updatesArr }),
      });

      if (res.ok) {
        window.dispatchEvent(new Event("erp_data_changed"));
        showAlert(
          "Success",
          "All selected records have been updated successfully.",
          "success",
        );
        setEditable({});
        fetchTeachers();
      } else {
        showAlert("Error", "Failed to perform bulk update.", "danger");
      }
    } catch (err) {
      console.error(err);
      showAlert("Error", "An error occurred during bulk update.", "danger");
    } finally {
      setSaving(false);
    }
  };

  const handleSingleSave = async (id) => {
    if (!editable[id]) return;
    try {
      setSaving(true);
      const token = localStorage.getItem("erp_token");
      const res = await fetch(`${API_URL}/api/teachers/${id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(editable[id]),
      });

      const data = await res.json();
      if (res.ok) {
        window.dispatchEvent(new Event("erp_data_changed"));
        setEditable((prev) => {
          const n = { ...prev };
          delete n[id];
          return n;
        });
        showAlert("Success", "Record updated successfully.", "success");
        setTeachers((prev) =>
          prev.map((t) => (t.id === id ? { ...t, ...editable[id] } : t)),
        );
      } else {
        showAlert("Error", data.error || "Failed to update.", "danger");
      }
    } catch (err) {
      showAlert("Error", "Failed to connect to server.", "danger");
    } finally {
      setSaving(false);
    }
  };

  const inputStyle = {
    width: "100%",
    height: "32px",
    padding: "0 10px",
    border: "1px solid #d1d5db",
    borderRadius: "4px",
    fontSize: "13px",
    outline: "none",
    boxSizing: "border-box",
    background: "transparent",
  };

  return (
    <div className="module-container">
      <TabNavigation tabs={TABS} />

      <div
        className="form-section"
        style={{
          border: "none",
          background: "transparent",
          padding: "10px 20px",
        }}
      >
        {/* Filter Row */}
        <div
          style={{
            display: "flex",
            alignItems: "flex-end",
            gap: "12px",
            marginBottom: "2px",
            flexWrap: "wrap",
          }}
        >
          {/* Department */}
          <div style={{ minWidth: "200px" }}>
            <div
              style={{
                fontSize: "12px",
                fontWeight: "600",
                color: "#475569",
                marginBottom: "4px",
              }}
            >
              Department
            </div>
            <SearchableSelect
              options={[
                { value: "", label: "All Departments" },
                ...departments.map((d) => ({ value: d, label: d })),
              ]}
              value={filters.department}
              onChange={(val) =>
                setFilters((prev) => ({ ...prev, department: val, page: 1 }))
              }
              placeholder="All Departments"
            />
          </div>
          {/* Designation */}
          <div style={{ minWidth: "200px" }}>
            <div
              style={{
                fontSize: "12px",
                fontWeight: "600",
                color: "#475569",
                marginBottom: "4px",
              }}
            >
              Designation
            </div>
            <SearchableSelect
              options={[
                { value: "", label: "All Designations" },
                ...designations.map((d) => ({ value: d, label: d })),
              ]}
              value={filters.designation}
              onChange={(val) =>
                setFilters((prev) => ({ ...prev, designation: val, page: 1 }))
              }
              placeholder="All Designations"
            />
          </div>
          {/* Sort As */}
          <div style={{ minWidth: "170px" }}>
            <div
              style={{
                fontSize: "12px",
                fontWeight: "600",
                color: "#475569",
                marginBottom: "4px",
              }}
            >
              Sort As
            </div>
            <SearchableSelect
              options={[
                { value: "default", label: "Default" },
                { value: "name_asc", label: "Name" },
                { value: "emp_code", label: "Employee Code" },
                { value: "department", label: "Department" },
                { value: "designation", label: "Designation" },
              ]}
              value={filters.sortAs}
              onChange={(val) =>
                setFilters((prev) => ({ ...prev, sortAs: val, page: 1 }))
              }
              hideSearch
            />
          </div>
        </div>

        {/* Table Controls */}
        <div style={{ marginBottom: "0px" }}>
          <TableControls
            searchValue={filters.search}
            onSearchChange={(val) =>
              setFilters((f) => ({ ...f, search: val, page: 1 }))
            }
            showEntries={filters.entries}
            onEntriesChange={(val) =>
              setFilters((f) => ({ ...f, entries: Number(val), page: 1 }))
            }
            hideAdd={true}
            rightControls={
              <Button
                variant="primary"
                onClick={handleBulkUpdate}
                disabled={saving}
                style={{
                  height: "34px",
                  borderRadius: "0",
                  background: "var(--primary)",
                  color: "#fff",
                  border: "none",
                  padding: "0 20px",
                  fontSize: "13px",
                  fontWeight: "700",
                }}
              >
                {saving ? "Updating..." : "Update All"}
              </Button>
            }
            data={filtered}
            columns={[
              { key: "id", label: "EMP ID" },
              { key: "employee_code", label: "EMP.CODE" },
              { key: "first_name", label: "FIRST NAME" },
              { key: "middle_name", label: "MIDDLE NAME" },
              { key: "last_name", label: "LAST NAME" },
              { key: "gender", label: "GENDER" },
              { key: "dob_bs", label: "DOB (BS)" },
              { key: "dob_ad", label: "DOB (AD)" },
              { key: "ems_id", label: "EMIS ID" },
              { key: "rfid_card_no", label: "CARD NO" },
              { key: "enroll_no", label: "ENROLL NO" },
              { key: "contact_no", label: "CONTACT NO" },
              { key: "personal_email", label: "EMAIL" },
              { key: "blood_group", label: "BLOOD GROUP" },
              { key: "religion", label: "RELIGION" },
              { key: "caste", label: "CASTE" },
              { key: "janajati", label: "JANAJATI" },
              { key: "nationality", label: "NATIONALITY" },
              { key: "join_date", label: "DATE OF JOINING" },
              { key: "office_phone", label: "OFFICE PHONE" },
              { key: "office_email", label: "OFFICE EMAIL" },
              { key: "perm_address", label: "ADDRESS" },
              { key: "pan_id", label: "PAN NO" },
              { key: "marital_status", label: "MARITAL STATUS" },
              { key: "spouse_name", label: "SPOUSE NAME" },
              { key: "spouse_phone", label: "SPOUSE PHONE" },
              { key: "anniversary", label: "ANNIVERSARY" },
              { key: "father_name", label: "FATHER NAME" },
              { key: "father_phone", label: "FATHER PHONE" },
              { key: "mother_name", label: "MOTHER NAME" },
              { key: "mother_phone", label: "MOTHER PHONE" },
              { key: "grand_father_name", label: "GRANDFATHER NAME" },
              { key: "department", label: "DEPARTMENT" },
              { key: "designation", label: "DESIGNATION" },
              { key: "category", label: "CATEGORY" },
              { key: "level", label: "LEVEL" },
              { key: "qualification", label: "QUALIFICATION" },
              { key: "is_teaching", label: "IS TEACHING" },
            ]}
            title="Employee_Update_List"
          />
        </div>

        {/* Excel Grid Table */}
        <div
          className="list-table-container"
          style={{
            margin: "0",
            border: "1px solid #e5e7eb",
            borderRadius: "0",
            boxShadow: "none",
          }}
        >
          <div
            style={{
              overflowX: "auto",
              overflowY: "auto",
              maxHeight: "calc(-16px + 57.6vh)",
              whiteSpace: "nowrap",
              scrollbarColor: "#c8c8d9 #f1f5f9",
              scrollbarWidth: "thin",
            }}
            className="excel-grid-container data-table-container"
          >
            <table
              className="list-table excel-grid"
              style={{ margin: 0, border: "none" }}
            >
              <thead>
                <tr>
                  <th
                    className="fz-col col-0"
                    style={{
                      fontSize: "12px",
                      background: "#f8fafc",
                      fontWeight: "700",
                      borderBottom: "1px solid #e5e7eb",
                      textTransform: "uppercase",
                    }}
                  >
                    EMP ID
                  </th>
                  <th
                    className="fz-col col-1"
                    style={{
                      fontSize: "12px",
                      background: "#f8fafc",
                      fontWeight: "700",
                      borderBottom: "1px solid #e5e7eb",
                      textTransform: "uppercase",
                    }}
                  >
                    EMP.CODE
                  </th>
                  <th
                    className="fz-col col-2"
                    style={{
                      fontSize: "12px",
                      background: "#f8fafc",
                      fontWeight: "700",
                      borderBottom: "1px solid #e5e7eb",
                      textTransform: "uppercase",
                    }}
                  >
                    FIRST NAME
                  </th>
                  <th
                    className="fz-col col-3"
                    style={{
                      fontSize: "12px",
                      background: "#f8fafc",
                      fontWeight: "700",
                      borderBottom: "1px solid #e5e7eb",
                      textTransform: "uppercase",
                    }}
                  >
                    MIDDLE NAME
                  </th>
                  <th
                    className="fz-col col-4"
                    style={{
                      fontSize: "12px",
                      background: "#f8fafc",
                      fontWeight: "700",
                      borderBottom: "1px solid #e5e7eb",
                      textTransform: "uppercase",
                      borderRight: "2px solid #cbd5e1 !important",
                    }}
                  >
                    LAST NAME
                  </th>
                  <th
                    className="w-wide"
                    style={{
                      fontSize: "12px",
                      background: "#f8fafc",
                      fontWeight: "700",
                      borderBottom: "1px solid #e5e7eb",
                      textTransform: "uppercase",
                    }}
                  >
                    GENDER
                  </th>
                  <th
                    className="w-wide"
                    style={{
                      fontSize: "12px",
                      background: "#f8fafc",
                      fontWeight: "700",
                      borderBottom: "1px solid #e5e7eb",
                      textTransform: "uppercase",
                    }}
                  >
                    DOB (BS)
                  </th>
                  <th
                    className="w-wide"
                    style={{
                      fontSize: "12px",
                      background: "#f8fafc",
                      fontWeight: "700",
                      borderBottom: "1px solid #e5e7eb",
                      textTransform: "uppercase",
                    }}
                  >
                    DOB (AD)
                  </th>
                  <th
                    className="w-wide"
                    style={{
                      fontSize: "12px",
                      background: "#f8fafc",
                      fontWeight: "700",
                      borderBottom: "1px solid #e5e7eb",
                      textTransform: "uppercase",
                    }}
                  >
                    EMIS ID
                  </th>
                  <th
                    className="w-wide"
                    style={{
                      fontSize: "12px",
                      background: "#f8fafc",
                      fontWeight: "700",
                      borderBottom: "1px solid #e5e7eb",
                      textTransform: "uppercase",
                    }}
                  >
                    CARD NO
                  </th>
                  <th
                    className="w-wide"
                    style={{
                      fontSize: "12px",
                      background: "#f8fafc",
                      fontWeight: "700",
                      borderBottom: "1px solid #e5e7eb",
                      textTransform: "uppercase",
                    }}
                  >
                    ENROLL NO
                  </th>
                  <th
                    className="w-wide"
                    style={{
                      fontSize: "12px",
                      background: "#f8fafc",
                      fontWeight: "700",
                      borderBottom: "1px solid #e5e7eb",
                      textTransform: "uppercase",
                    }}
                  >
                    CONTACT NO
                  </th>
                  <th
                    className="w-wide"
                    style={{
                      fontSize: "12px",
                      background: "#f8fafc",
                      fontWeight: "700",
                      borderBottom: "1px solid #e5e7eb",
                      textTransform: "uppercase",
                    }}
                  >
                    EMAIL
                  </th>
                  <th
                    className="w-wide"
                    style={{
                      fontSize: "12px",
                      background: "#f8fafc",
                      fontWeight: "700",
                      borderBottom: "1px solid #e5e7eb",
                      textTransform: "uppercase",
                    }}
                  >
                    BLOOD GROUP
                  </th>
                  <th
                    className="w-wide"
                    style={{
                      fontSize: "12px",
                      background: "#f8fafc",
                      fontWeight: "700",
                      borderBottom: "1px solid #e5e7eb",
                      textTransform: "uppercase",
                    }}
                  >
                    RELIGION
                  </th>
                  <th
                    className="w-wide"
                    style={{
                      fontSize: "12px",
                      background: "#f8fafc",
                      fontWeight: "700",
                      borderBottom: "1px solid #e5e7eb",
                      textTransform: "uppercase",
                    }}
                  >
                    CASTE
                  </th>
                  <th
                    className="w-wide"
                    style={{
                      fontSize: "12px",
                      background: "#f8fafc",
                      fontWeight: "700",
                      borderBottom: "1px solid #e5e7eb",
                      textTransform: "uppercase",
                    }}
                  >
                    JANAJATI
                  </th>
                  <th
                    className="w-wide"
                    style={{
                      fontSize: "12px",
                      background: "#f8fafc",
                      fontWeight: "700",
                      borderBottom: "1px solid #e5e7eb",
                      textTransform: "uppercase",
                    }}
                  >
                    NATIONALITY
                  </th>
                  <th
                    className="w-wide"
                    style={{
                      fontSize: "12px",
                      background: "#f8fafc",
                      fontWeight: "700",
                      borderBottom: "1px solid #e5e7eb",
                      textTransform: "uppercase",
                    }}
                  >
                    DATE OF JOINING
                  </th>
                  <th
                    className="w-wide"
                    style={{
                      fontSize: "12px",
                      background: "#f8fafc",
                      fontWeight: "700",
                      borderBottom: "1px solid #e5e7eb",
                      textTransform: "uppercase",
                    }}
                  >
                    OFFICE PHONE
                  </th>
                  <th
                    className="w-wide"
                    style={{
                      fontSize: "12px",
                      background: "#f8fafc",
                      fontWeight: "700",
                      borderBottom: "1px solid #e5e7eb",
                      textTransform: "uppercase",
                    }}
                  >
                    OFFICE EMAIL
                  </th>
                  <th
                    className="w-xl"
                    style={{
                      fontSize: "12px",
                      background: "#f8fafc",
                      fontWeight: "700",
                      borderBottom: "1px solid #e5e7eb",
                      textTransform: "uppercase",
                    }}
                  >
                    ADDRESS
                  </th>
                  <th
                    className="w-wide"
                    style={{
                      fontSize: "12px",
                      background: "#f8fafc",
                      fontWeight: "700",
                      borderBottom: "1px solid #e5e7eb",
                      textTransform: "uppercase",
                    }}
                  >
                    PAN NO
                  </th>
                  <th
                    className="w-wide"
                    style={{
                      fontSize: "12px",
                      background: "#f8fafc",
                      fontWeight: "700",
                      borderBottom: "1px solid #e5e7eb",
                      textTransform: "uppercase",
                    }}
                  >
                    MARITAL STATUS
                  </th>
                  <th
                    className="w-wide"
                    style={{
                      fontSize: "12px",
                      background: "#f8fafc",
                      fontWeight: "700",
                      borderBottom: "1px solid #e5e7eb",
                      textTransform: "uppercase",
                    }}
                  >
                    SPOUSE NAME
                  </th>
                  <th
                    className="w-wide"
                    style={{
                      fontSize: "12px",
                      background: "#f8fafc",
                      fontWeight: "700",
                      borderBottom: "1px solid #e5e7eb",
                      textTransform: "uppercase",
                    }}
                  >
                    SPOUSE PHONE
                  </th>
                  <th
                    className="w-wide"
                    style={{
                      fontSize: "12px",
                      background: "#f8fafc",
                      fontWeight: "700",
                      borderBottom: "1px solid #e5e7eb",
                      textTransform: "uppercase",
                    }}
                  >
                    ANNIVERSARY
                  </th>
                  <th
                    className="w-wide"
                    style={{
                      fontSize: "12px",
                      background: "#f8fafc",
                      fontWeight: "700",
                      borderBottom: "1px solid #e5e7eb",
                      textTransform: "uppercase",
                    }}
                  >
                    FATHER NAME
                  </th>
                  <th
                    className="w-wide"
                    style={{
                      fontSize: "12px",
                      background: "#f8fafc",
                      fontWeight: "700",
                      borderBottom: "1px solid #e5e7eb",
                      textTransform: "uppercase",
                    }}
                  >
                    FATHER PHONE
                  </th>
                  <th
                    className="w-wide"
                    style={{
                      fontSize: "12px",
                      background: "#f8fafc",
                      fontWeight: "700",
                      borderBottom: "1px solid #e5e7eb",
                      textTransform: "uppercase",
                    }}
                  >
                    MOTHER NAME
                  </th>
                  <th
                    className="w-wide"
                    style={{
                      fontSize: "12px",
                      background: "#f8fafc",
                      fontWeight: "700",
                      borderBottom: "1px solid #e5e7eb",
                      textTransform: "uppercase",
                    }}
                  >
                    MOTHER PHONE
                  </th>
                  <th
                    className="w-wide"
                    style={{
                      fontSize: "12px",
                      background: "#f8fafc",
                      fontWeight: "700",
                      borderBottom: "1px solid #e5e7eb",
                      textTransform: "uppercase",
                    }}
                  >
                    GRANDFATHER NAME
                  </th>
                  <th
                    className="w-wide"
                    style={{
                      fontSize: "12px",
                      background: "#f8fafc",
                      fontWeight: "700",
                      borderBottom: "1px solid #e5e7eb",
                      textTransform: "uppercase",
                    }}
                  >
                    DEPARTMENT
                  </th>
                  <th
                    className="w-wide"
                    style={{
                      fontSize: "12px",
                      background: "#f8fafc",
                      fontWeight: "700",
                      borderBottom: "1px solid #e5e7eb",
                      textTransform: "uppercase",
                    }}
                  >
                    DESIGNATION
                  </th>
                  <th
                    className="w-wide"
                    style={{
                      fontSize: "12px",
                      background: "#f8fafc",
                      fontWeight: "700",
                      borderBottom: "1px solid #e5e7eb",
                      textTransform: "uppercase",
                    }}
                  >
                    CATEGORY
                  </th>
                  <th
                    className="w-wide"
                    style={{
                      fontSize: "12px",
                      background: "#f8fafc",
                      fontWeight: "700",
                      borderBottom: "1px solid #e5e7eb",
                      textTransform: "uppercase",
                    }}
                  >
                    LEVEL
                  </th>
                  <th
                    className="w-xl"
                    style={{
                      fontSize: "12px",
                      background: "#f8fafc",
                      fontWeight: "700",
                      borderBottom: "1px solid #e5e7eb",
                      textTransform: "uppercase",
                    }}
                  >
                    QUALIFICATION
                  </th>
                  <th
                    className="w-wide"
                    style={{
                      fontSize: "12px",
                      background: "#f8fafc",
                      fontWeight: "700",
                      borderBottom: "1px solid #e5e7eb",
                      textTransform: "uppercase",
                    }}
                  >
                    IS TEACHING
                  </th>
                  <th
                    className="action-col"
                    style={{
                      fontSize: "12px",
                      background: "#f8fafc",
                      fontWeight: "700",
                      borderBottom: "1px solid #e5e7eb",
                      textTransform: "uppercase",
                    }}
                  >
                    ACTION
                  </th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td
                      colSpan={100}
                      style={{ textAlign: "center", padding: "40px" }}
                    >
                      Loading employees...
                    </td>
                  </tr>
                ) : paginated.length === 0 ? (
                  <tr>
                    <td
                      colSpan={100}
                      style={{
                        textAlign: "center",
                        padding: "60px",
                        color: "#64748b",
                      }}
                    >
                      No records found.
                    </td>
                  </tr>
                ) : (
                  paginated.map((t, idx) => (
                    <tr
                      key={t.id || `row-${idx}`}
                      style={{
                        background: editable[t.id] ? "#f0fdf4" : "transparent",
                      }}
                    >
                      <td className="fz-col col-0">
                        <input
                          style={{
                            ...inputStyle,
                            background: "#f1f5f9",
                            color: "#64748b",
                            cursor: "not-allowed",
                            fontWeight: "600",
                          }}
                          className="grid-input"
                          value={t.id || ""}
                          readOnly
                          tabIndex={-1}
                        />
                      </td>
                      <td className="fz-col col-1">
                        <input
                          style={inputStyle}
                          className="grid-input"
                          value={
                            getVal(t, "employee_code") ||
                            t.employee_id ||
                            t.id ||
                            ""
                          }
                          onChange={(e) =>
                            setVal(t.id, "employee_code", e.target.value)
                          }
                        />
                      </td>
                      <td className="fz-col col-2">
                        <input
                          style={inputStyle}
                          className="grid-input"
                          value={getVal(t, "first_name")}
                          onChange={(e) =>
                            setVal(t.id, "first_name", e.target.value)
                          }
                        />
                      </td>
                      <td className="fz-col col-3">
                        <input
                          style={inputStyle}
                          className="grid-input"
                          value={getVal(t, "middle_name")}
                          onChange={(e) =>
                            setVal(t.id, "middle_name", e.target.value)
                          }
                        />
                      </td>
                      <td className="fz-col col-4">
                        <input
                          style={inputStyle}
                          className="grid-input"
                          value={getVal(t, "last_name")}
                          onChange={(e) =>
                            setVal(t.id, "last_name", e.target.value)
                          }
                        />
                      </td>

                      <td className="w-wide">
                        <SearchableSelect
                          options={genderOpts}
                          value={getVal(t, "gender")}
                          onChange={(val) => setVal(t.id, "gender", val)}
                          hideSearch
                          menuPortalTarget={document.body}
                          placeholder="— Select —"
                        />
                      </td>
                      <td className="w-wide">
                        <NepaliDatePicker
                          value={getVal(t, "dob_bs")}
                          onChange={(val) => setVal(t.id, "dob_bs", val)}
                          className="grid-input"
                          usePortal={true}
                          style={{ ...inputStyle, paddingRight: "25px" }}
                        />
                      </td>
                      <td className="w-wide">
                        <input
                          type="date"
                          style={inputStyle}
                          className="grid-input"
                          value={
                            getVal(t, "dob_ad")
                              ? getVal(t, "dob_ad").split("T")[0]
                              : ""
                          }
                          onChange={(e) =>
                            setVal(t.id, "dob_ad", e.target.value)
                          }
                        />
                      </td>
                      <td className="w-wide">
                        <input
                          style={inputStyle}
                          className="grid-input"
                          value={getVal(t, "ems_id")}
                          onChange={(e) =>
                            setVal(t.id, "ems_id", e.target.value)
                          }
                        />
                      </td>
                      <td className="w-wide">
                        <input
                          style={inputStyle}
                          className="grid-input"
                          value={getVal(t, "rfid_card_no")}
                          onChange={(e) =>
                            setVal(t.id, "rfid_card_no", e.target.value)
                          }
                        />
                      </td>
                      <td className="w-wide">
                        <input
                          style={inputStyle}
                          className="grid-input"
                          value={getVal(t, "enroll_no")}
                          onChange={(e) =>
                            setVal(t.id, "enroll_no", e.target.value)
                          }
                        />
                      </td>
                      <td className="w-wide">
                        <input
                          style={inputStyle}
                          className="grid-input"
                          value={getVal(t, "contact_no")}
                          onChange={(e) =>
                            setVal(t.id, "contact_no", e.target.value)
                          }
                        />
                      </td>
                      <td className="w-wide">
                        <input
                          style={inputStyle}
                          className="grid-input"
                          value={getVal(t, "personal_email")}
                          onChange={(e) =>
                            setVal(t.id, "personal_email", e.target.value)
                          }
                        />
                      </td>
                      <td className="w-wide">
                        <input
                          style={inputStyle}
                          className="grid-input"
                          value={getVal(t, "blood_group")}
                          onChange={(e) =>
                            setVal(t.id, "blood_group", e.target.value)
                          }
                        />
                      </td>
                      <td className="w-wide">
                        <select
                          className="grid-select"
                          value={getVal(t, "religion")}
                          onChange={(e) =>
                            setVal(t.id, "religion", e.target.value)
                          }
                        >
                          <option value="">— Select —</option>
                          {religions.map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="w-wide">
                        <select
                          className="grid-select"
                          value={getVal(t, "caste")}
                          onChange={(e) =>
                            setVal(t.id, "caste", e.target.value)
                          }
                        >
                          <option value="">— Select —</option>
                          {castes.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="w-wide">
                        <select
                          className="grid-select"
                          value={getVal(t, "janajati") ?? ""}
                          onChange={(e) =>
                            setVal(
                              t.id,
                              "janajati",
                              e.target.value === ""
                                ? null
                                : Number(e.target.value),
                            )
                          }
                        >
                          <option value="">— Select —</option>
                          <option value="1">Yes</option>
                          <option value="0">No</option>
                        </select>
                      </td>
                      <td className="w-wide">
                        <select
                          className="grid-select"
                          value={getVal(t, "nationality")}
                          onChange={(e) =>
                            setVal(t.id, "nationality", e.target.value)
                          }
                        >
                          <option value="">— Select —</option>
                          {nationalities.map((n) => (
                            <option key={n} value={n}>
                              {n}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="w-wide">
                        <NepaliDatePicker
                          value={getVal(t, "join_date")}
                          onChange={(val) => setVal(t.id, "join_date", val)}
                          className="grid-input"
                          usePortal={true}
                          style={{ ...inputStyle, paddingRight: "25px" }}
                        />
                      </td>
                      <td className="w-wide">
                        <input
                          style={inputStyle}
                          className="grid-input"
                          value={getVal(t, "office_phone")}
                          onChange={(e) =>
                            setVal(t.id, "office_phone", e.target.value)
                          }
                        />
                      </td>
                      <td className="w-wide">
                        <input
                          style={inputStyle}
                          className="grid-input"
                          value={getVal(t, "office_email")}
                          onChange={(e) =>
                            setVal(t.id, "office_email", e.target.value)
                          }
                        />
                      </td>
                      <td className="w-xl">
                        <input
                          style={inputStyle}
                          className="grid-input"
                          value={getVal(t, "perm_address")}
                          onChange={(e) =>
                            setVal(t.id, "perm_address", e.target.value)
                          }
                        />
                      </td>
                      <td className="w-wide">
                        <input
                          style={inputStyle}
                          className="grid-input"
                          value={getVal(t, "pan_id")}
                          onChange={(e) =>
                            setVal(t.id, "pan_id", e.target.value)
                          }
                        />
                      </td>
                      <td className="w-wide">
                        <SearchableSelect
                          options={maritalOpts}
                          value={getVal(t, "marital_status")}
                          onChange={(val) =>
                            setVal(t.id, "marital_status", val)
                          }
                          hideSearch
                          menuPortalTarget={document.body}
                          placeholder="— Select —"
                        />
                      </td>
                      <td className="w-wide">
                        <input
                          style={inputStyle}
                          className="grid-input"
                          value={getVal(t, "spouse_name")}
                          onChange={(e) =>
                            setVal(t.id, "spouse_name", e.target.value)
                          }
                        />
                      </td>
                      <td className="w-wide">
                        <input
                          style={inputStyle}
                          className="grid-input"
                          value={getVal(t, "spouse_phone")}
                          onChange={(e) =>
                            setVal(t.id, "spouse_phone", e.target.value)
                          }
                        />
                      </td>
                      <td className="w-wide">
                        <input
                          type="date"
                          style={inputStyle}
                          className="grid-input"
                          value={
                            getVal(t, "anniversary")
                              ? getVal(t, "anniversary").split("T")[0]
                              : ""
                          }
                          onChange={(e) =>
                            setVal(t.id, "anniversary", e.target.value)
                          }
                        />
                      </td>
                      <td className="w-wide">
                        <input
                          style={inputStyle}
                          className="grid-input"
                          value={getVal(t, "father_name")}
                          onChange={(e) =>
                            setVal(t.id, "father_name", e.target.value)
                          }
                        />
                      </td>
                      <td className="w-wide">
                        <input
                          style={inputStyle}
                          className="grid-input"
                          value={getVal(t, "father_phone")}
                          onChange={(e) =>
                            setVal(t.id, "father_phone", e.target.value)
                          }
                        />
                      </td>
                      <td className="w-wide">
                        <input
                          style={inputStyle}
                          className="grid-input"
                          value={getVal(t, "mother_name")}
                          onChange={(e) =>
                            setVal(t.id, "mother_name", e.target.value)
                          }
                        />
                      </td>
                      <td className="w-wide">
                        <input
                          style={inputStyle}
                          className="grid-input"
                          value={getVal(t, "mother_phone")}
                          onChange={(e) =>
                            setVal(t.id, "mother_phone", e.target.value)
                          }
                        />
                      </td>
                      <td className="w-wide">
                        <input
                          style={inputStyle}
                          className="grid-input"
                          value={getVal(t, "grand_father_name")}
                          onChange={(e) =>
                            setVal(t.id, "grand_father_name", e.target.value)
                          }
                        />
                      </td>

                      <td className="w-wide">
                        <SearchableSelect
                          options={departments.map((d) => ({
                            value: d,
                            label: d,
                          }))}
                          value={getVal(t, "department")}
                          onChange={(val) => setVal(t.id, "department", val)}
                          menuPortalTarget={document.body}
                          placeholder="— Select —"
                        />
                      </td>
                      <td className="w-wide">
                        <SearchableSelect
                          options={designations.map((d) => ({
                            value: d,
                            label: d,
                          }))}
                          value={getVal(t, "designation")}
                          onChange={(val) => setVal(t.id, "designation", val)}
                          menuPortalTarget={document.body}
                          placeholder="— Select —"
                        />
                      </td>
                      <td className="w-wide">
                        <SearchableSelect
                          options={categories.map((c) => ({
                            value: c,
                            label: c,
                          }))}
                          value={getVal(t, "category")}
                          onChange={(val) => setVal(t.id, "category", val)}
                          menuPortalTarget={document.body}
                          placeholder="— Select —"
                        />
                      </td>
                      <td className="w-wide">
                        <SearchableSelect
                          options={levels.map((l) => ({ value: l, label: l }))}
                          value={getVal(t, "level")}
                          onChange={(val) => setVal(t.id, "level", val)}
                          menuPortalTarget={document.body}
                          placeholder="— Select —"
                        />
                      </td>
                      <td className="w-xl">
                        <input
                          style={inputStyle}
                          className="grid-input"
                          value={getVal(t, "qualification")}
                          onChange={(e) =>
                            setVal(t.id, "qualification", e.target.value)
                          }
                        />
                      </td>

                      <td className="w-wide">
                        <select
                          className="grid-select"
                          value={getVal(t, "is_teaching")}
                          onChange={(e) =>
                            setVal(t.id, "is_teaching", e.target.value)
                          }
                        >
                          <option value="">— Select —</option>
                          <option value="Yes">Yes</option>
                          <option value="No">No</option>
                        </select>
                      </td>
                      <td className="action-col">
                        <Button
                          variant="outline"
                          onClick={() => handleSingleSave(t.id)}
                          disabled={saving}
                          style={{
                            height: "28px",
                            padding: "0 12px",
                            fontSize: "12px",
                            background: editable[t.id]
                              ? "var(--primary)"
                              : "#fff",
                            color: editable[t.id] ? "#fff" : "var(--primary)",
                            border: `1px solid var(--primary)`,
                          }}
                        >
                          Save
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          <div
            style={{
              padding: "16px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              borderTop: "1px solid #e5e7eb",
            }}
          >
            <div style={{ fontSize: "13px", color: "#64748b" }}>
              Showing {total > 0 ? (filters.page - 1) * filters.entries + 1 : 0}{" "}
              to {Math.min(filters.page * filters.entries, total)} of {total}{" "}
              Entries
            </div>
            {totalPages > 1 && (
              <Pagination
                currentPage={filters.page}
                totalPages={totalPages}
                onPageChange={(pg) => setFilters((f) => ({ ...f, page: pg }))}
              />
            )}
          </div>
        </div>
      </div>

      <AlertModal
        show={alert.show}
        title={alert.title}
        message={alert.message}
        type={alert.type}
        onClose={() => setAlert({ ...alert, show: false })}
      />

      <style>{`
        .excel-grid-container {
          box-shadow: inset 0 0 4px rgba(0,0,0,0.05);
        }
        .excel-grid { border-collapse: separate; border-spacing: 0; }
        .excel-grid th, .excel-grid td { box-sizing: border-box; padding: 6px 8px; font-size: 13px; text-align: left; }
        .excel-grid th { position: sticky; top: 0; z-index: 5; font-weight: 600; text-transform: uppercase; font-size: 11px; letter-spacing: 0.5px; color: #4b5563; background: #f8fafc; white-space: nowrap; }
        
        .fz-col { position: sticky; z-index: 10; background: inherit; border-right: 1px solid #e5e7eb; }
        th.fz-col { background: #f3f4f6; z-index: 11; }
        tr:nth-child(even) .fz-col { background: inherit; }
        td.fz-col { background: #fff; }
        tr:nth-child(even) td.fz-col { background: #f9fafb; }
        tr[style*="background: rgb(240, 253, 244)"] td.fz-col { background: #f0fdf4 !important; }
        
        /* Frozen columns strictly defined */
        .col-0 { left: 0px; width: 70px; min-width: 70px; max-width: 70px; }
        .col-1 { left: 70px; width: 110px; min-width: 110px; max-width: 110px; }
        .col-2 { left: 180px; width: 130px; min-width: 130px; max-width: 130px; }
        .col-3 { left: 310px; width: 130px; min-width: 130px; max-width: 130px; }
        .col-4 { left: 440px; width: 130px; min-width: 130px; max-width: 130px; border-right: 2px solid #cbd5e1 !important; }
        
        /* Adjusted widths */
        .w-narrow { min-width: 110px; }
        .w-wide { min-width: 160px; }
        .w-md { min-width: 180px; }
        .w-xl { min-width: 220px; }
        
        th.action-col { position: sticky; right: 0; min-width: 90px; width: 90px; max-width: 90px; background: #f3f4f6; z-index: 10; border-left: 1px solid #e5e7eb; text-align: center; }
        td.action-col { position: sticky; right: 0; min-width: 90px; width: 90px; max-width: 90px; background: #fff; z-index: 10; border-left: 1px solid #e5e7eb; text-align: center; }
        tr:nth-child(even) td.action-col { background: #f9fafb; }
        tr[style*="background: rgb(240, 253, 244)"] td.action-col { background: #f0fdf4 !important; }
        
        /* Ensure normal columns keep a minimum shape */
        .excel-grid td:not(.col-0):not(.col-1):not(.col-2):not(.col-3):not(.col-4):not(.action-col) {
          min-width: 110px;
        }

        .excel-grid .grid-input { 
          background: transparent; transition: all 0.2s; width: 100%; box-sizing: border-box; 
        }
        
        .excel-grid .grid-input:focus { background: #fff; border-color: var(--primary); outline: none; box-shadow: 0 0 0 2px rgba(var(--primary-rgb), 0.2); }

        /* Styled native select for table cells — matches design system */
        .excel-grid .grid-select {
          width: 100%;
          height: 32px;
          padding: 0 28px 0 10px;
          border: 1px solid #d1d5db;
          border-radius: 2px;
          font-size: 13px;
          font-family: inherit;
          color: #1f2937;
          background: transparent;
          background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%236b7280' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E");
          background-repeat: no-repeat;
          background-position: right 8px center;
          -webkit-appearance: none;
          -moz-appearance: none;
          appearance: none;
          outline: none;
          cursor: pointer;
          box-sizing: border-box;
          transition: border-color 0.2s, box-shadow 0.2s;
        }
        .excel-grid .grid-select:focus {
          background-color: #fff;
          border-color: var(--primary);
          box-shadow: 0 0 0 2px rgba(var(--primary-rgb), 0.2);
        }
        .excel-grid .grid-select:hover:not(:focus) {
          border-color: #9ca3af;
        }
        
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes slideUp { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }
      `}</style>
    </div>
  );
};

export default UpdateEmployeePage;
