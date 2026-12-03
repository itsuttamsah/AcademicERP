import React, { useState } from "react";
import { useLocation } from "react-router-dom";
import TabNavigation from "@/components/TabNavigation";
import TableControls from "@/components/TableControls";
import DataTable from "@/components/DataTable";
import apiClient from "@/utils/apiClient";
import { confirmDialog } from "@/components/ConfirmDialog";
import { useSchedule } from "@/context/ScheduleContext";
import Button from "@/components/ui/Button";

const TABS = [
  { label: "DEPARTMENT", path: "/category/teacher", type: "DEPARTMENT" },
  {
    label: "DESIGNATION",
    path: "/category/teacher/designation",
    type: "DESIGNATION",
  },
  { label: "LEVEL", path: "/category/teacher/level", type: "LEVEL" },
  {
    label: "SERVICE TYPE",
    path: "/category/teacher/service-type",
    type: "SERVICE_TYPE",
  },
  { label: "CATEGORY", path: "/category/teacher/category", type: "CATEGORY" },
];

const TeacherCategoryPage = () => {
  const { teacherCategories, setTeacherCategories } = useSchedule();
  const location = useLocation();
  const currentPath = location.pathname;
  const config = TABS.find((t) => t.path === currentPath) || TABS[0];

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    name: "",
    description: "",
    parent_name: "",
    order_no: "",
    id: null,
  });
  const [loading, setLoading] = useState(false);

  // Reset to list view whenever the sub-tab changes
  React.useEffect(() => {
    setShowForm(false);
  }, [currentPath]);

  const data = teacherCategories.filter((c) => c.category_type === config.type);

  const handleReset = () => {
    setForm({
      name: "",
      description: "",
      parent_name: "",
      order_no: form.order_no,
      id: form.id,
    });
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
      window.dispatchEvent(new Event("erp_data_changed"));
      setTeacherCategories(teacherCategories.filter((c) => c.id !== row.id));
    } catch (err) {
      console.error(err);
      alert("Failed to delete");
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      setLoading(true);
      const payload = {
        ...form,
        category_group: "TEACHER",
        category_type: config.type,
      };

      await apiClient.post('/api/generic-categories', payload);
      window.dispatchEvent(new Event("erp_data_changed"));
      try {
        const updated = await apiClient.get('/api/generic-categories', { params: { group: 'TEACHER' } });
        setTeacherCategories(updated);
      } catch (refreshErr) {
        console.error(refreshErr);
      }
      setShowForm(false);
      setForm({
        name: "",
        description: "",
        parent_name: "",
        order_no: "",
        id: null,
      });
    } catch (err) {
      console.error(err);
      alert("Failed to save category");
    } finally {
      setLoading(false);
    }
  };

  const columns = [
    { key: "order_no", label: "ORDER NO.", align: "center", width: 90 },
    { key: "name", label: "NAME" },
    { key: "description", label: "DESCRIPTION" },
  ];

  return (
    <div className="module-container">
      <TabNavigation tabs={TABS} />

      {showForm ? (
        <div className="form-section">
          <form onSubmit={handleSave}>
            <div className="form-row">
              <div className="form-group">
                <label>
                  Name<span className="req">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={form.name || ""}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>Description</label>
                <input
                  type="text"
                  value={form.description || ""}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                />
              </div>
              <div className="form-group" style={{ maxWidth: 160 }}>
                <label>Order No</label>
                <input
                  type="number"
                  value={form.order_no || ""}
                  onChange={(e) =>
                    setForm({ ...form, order_no: e.target.value })
                  }
                />
              </div>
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
            addButtonLabel={`+ Add ${config.label}`}
            onAddClick={() => {
              const nextOrder =
                Math.max(0, ...data.map((d) => parseInt(d.order_no) || 0)) + 1;
              setForm({
                name: "",
                description: "",
                parent_name: "",
                order_no: String(nextOrder),
                id: null,
              });
              setShowForm(true);
            }}
          />
          <DataTable
            columns={columns}
            rows={data}
            onEdit={handleEdit}
            onDelete={handleDelete}
          />
        </div>
      )}
    </div>
  );
};

export default TeacherCategoryPage;
