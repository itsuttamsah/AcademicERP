import React, { useState } from "react";
import { useLocation } from "react-router-dom";
import TabNavigation from "@/components/TabNavigation";
import TableControls from "@/components/TableControls";
import DataTable from "@/components/DataTable";
import SearchableSelect from "@/components/SearchableSelect";
import { useSchedule } from "@/context/ScheduleContext";
import apiClient from "@/utils/apiClient";
import { confirmDialog } from "@/components/ConfirmDialog";
import Button from "@/components/ui/Button";

const TABS = [
  { label: "HOUSE NAME", path: "/category/student" },
  { label: "HOUSE DRESS", path: "/category/student/dress" },
  { label: "STUDENT TYPE", path: "/category/student/type" },
  { label: "MEDIUM", path: "/category/student/medium" },
];

const TAB_CONFIGS = {
  "/category/student": {
    title: "HOUSE NAME",
    category_type: "HOUSE_NAME",
    columns: [
      { key: "order_no", label: "ORDER NO.", align: "center", width: 80 },
      { key: "name", label: "NAME" },
      { key: "description", label: "DESCRIPTION" },
      { key: "parent_name", label: "INCHARGE" },
    ],
    fields: [
      { name: "name", label: "Name", required: true },
      { name: "description", label: "Description" },
      { name: "parent_name", label: "Incharge", type: "employee_select" },
      { name: "order_no", label: "Order No", width: 160 },
    ],
  },
  "/category/student/dress": {
    title: "HOUSE DRESS",
    category_type: "HOUSE_DRESS",
    columns: [
      { key: "order_no", label: "ORDER NO.", align: "center", width: 80 },
      { key: "name", label: "NAME" },
      { key: "description", label: "DESCRIPTION" },
      { key: "parent_name", label: "HOUSE NAME" },
    ],
    fields: [
      { name: "name", label: "Name", required: true },
      { name: "description", label: "Description" },
      { name: "parent_name", label: "House Name", type: "house_name_select" },
      { name: "order_no", label: "Order No", width: 160 },
    ],
  },
  "/category/student/type": {
    title: "STUDENT TYPE",
    category_type: "STUDENT_TYPE",
    columns: [
      { key: "order_no", label: "ORDER NO.", align: "center", width: 80 },
      { key: "name", label: "TYPE" },
      { key: "description", label: "DESCRIPTION" },
    ],
    fields: [
      { name: "name", label: "Type", required: true },
      { name: "description", label: "Description" },
      { name: "order_no", label: "Order No", width: 160 },
    ],
  },
  "/category/student/medium": {
    title: "MEDIUM",
    category_type: "MEDIUM",
    columns: [
      { key: "order_no", label: "ORDER NO.", align: "center", width: 80 },
      { key: "name", label: "NAME" },
      { key: "description", label: "DESCRIPTION" },
    ],
    fields: [
      { name: "name", label: "Name", required: true },
      { name: "description", label: "Description" },
      { name: "order_no", label: "Order No", width: 160 },
    ],
  },
};

const StudentCategoryPage = () => {
  const { studentCategories, setStudentCategories, teachers } = useSchedule();
  const location = useLocation();
  const currentPath = location.pathname;
  const config = TAB_CONFIGS[currentPath] || TAB_CONFIGS["/category/student"];

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({});
  const [loading, setLoading] = useState(false);

  // Reset to list view whenever the sub-tab changes
  React.useEffect(() => {
    setShowForm(false);
  }, [currentPath]);

  const data = (studentCategories || []).filter(
    (c) => c.category_type === config.category_type,
  );

  // Employee names for Incharge dropdown
  const employeeOptions = (teachers || [])
    .map(
      (t) =>
        [t.first_name, t.middle_name, t.last_name].filter(Boolean).join(" ") ||
        t.name ||
        "",
    )
    .filter(Boolean);

  // House names for House Dress dropdown
  const houseNameOptions = (studentCategories || [])
    .filter((c) => c.category_type === "HOUSE_NAME")
    .map((c) => c.name)
    .filter(Boolean);

  const handleReset = () => {
    const emptyForm = {};
    config.fields.forEach((f) => {
      emptyForm[f.name] = "";
    });
    setForm(emptyForm);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      setLoading(true);
      const payload = {
        ...form,
        category_group: "STUDENT",
        category_type: config.category_type,
      };
      await apiClient.post('/api/generic-categories', payload);
      window.dispatchEvent(new Event("erp_data_changed"));
      try {
        const updated = await apiClient.get('/api/generic-categories', { params: { group: 'STUDENT' } });
        setStudentCategories(updated);
      } catch (refreshErr) {
        console.error(refreshErr);
      }
      setShowForm(false);
    } catch (err) {
      console.error(err);
      alert("Failed to save category");
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (row) => {
    setForm({ ...row });
    setShowForm(true);
  };

  const handleDelete = async (row) => {
    if (!await confirmDialog(`Are you sure you want to delete "${row.name}"?`))
      return;
    try {
      await apiClient.delete(`/api/generic-categories/${row.id}`);
      setStudentCategories(studentCategories.filter((c) => c.id !== row.id));
    } catch (err) {
      alert("Failed to delete");
    }
  };

  const renderField = (field) => {
    if (field.type === "employee_select") {
      return (
        <SearchableSelect
          options={employeeOptions}
          value={form[field.name] || ""}
          onChange={(v) => setForm({ ...form, [field.name]: v })}
          placeholder="Select Employee"
        />
      );
    }
    if (field.type === "house_name_select") {
      return (
        <SearchableSelect
          options={houseNameOptions}
          value={form[field.name] || ""}
          onChange={(v) => setForm({ ...form, [field.name]: v })}
          placeholder="Select House Name"
        />
      );
    }
    return (
      <input
        type={field.name === "order_no" ? "number" : "text"}
        required={field.required}
        value={form[field.name] || ""}
        onChange={(e) => setForm({ ...form, [field.name]: e.target.value })}
      />
    );
  };

  return (
    <div className="module-container">
      <TabNavigation tabs={TABS} />
      {showForm ? (
        <div className="form-section">
          <form onSubmit={handleSave}>
            <div className="form-row">
              {config.fields.map((field) => (
                <div
                  key={field.name}
                  className="form-group"
                  style={field.width ? { maxWidth: field.width } : {}}
                >
                  <label>
                    {field.label}
                    {field.required && <span className="req">*</span>}
                  </label>
                  {renderField(field)}
                </div>
              ))}
            </div>
            <div className="form-btn-row">
              <button
                type="button"
                className="btn btn-success"
                onClick={() => setShowForm(false)}
              >
                Back To List
              </button>
              <Button type="button" variant="outline" onClick={handleReset}>
                Reset
              </Button>
              <Button type="submit" variant="primary" disabled={loading}>
                {loading ? "Saving..." : "Save"}
              </Button>
            </div>
          </form>
        </div>
      ) : (
        <div className="form-section" style={{ paddingTop: "5px" }}>
          <TableControls
            addButtonLabel={`+ Add ${config.title}`}
            onAddClick={() => {
              const nextOrder =
                Math.max(0, ...data.map((d) => parseInt(d.order_no) || 0)) + 1;
              const newForm = {};
              config.fields.forEach((f) => {
                newForm[f.name] =
                  f.name === "order_no" ? String(nextOrder) : "";
              });
              setForm(newForm);
              setShowForm(true);
            }}
          />
          <DataTable
            columns={config.columns}
            rows={data}
            onEdit={handleEdit}
            onDelete={handleDelete}
          />
        </div>
      )}
    </div>
  );
};

export default StudentCategoryPage;
