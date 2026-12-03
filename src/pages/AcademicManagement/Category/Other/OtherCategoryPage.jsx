import React, { useState, useEffect } from "react";
import { useLocation } from "react-router-dom";
import TabNavigation from "@/components/TabNavigation";
import TableControls from "@/components/TableControls";
import DataTable from "@/components/DataTable";
import ConfirmModal from "@/components/ConfirmModal";
import AlertModal from "@/components/AlertModal";
import apiClient from "@/utils/apiClient";
import { useSchedule } from "@/context/ScheduleContext";
import Button from "@/components/ui/Button";

const TABS = [
  { label: "CASTE", path: "/category/other", type: "CASTE" },
  { label: "RELIGION", path: "/category/other/religion", type: "RELIGION" },
  {
    label: "OCCUPATION",
    path: "/category/other/occupation",
    type: "OCCUPATION",
  },
  {
    label: "MOTHER TONGUE",
    path: "/category/other/mother-tongue",
    type: "MOTHER_TONGUE",
  },
  {
    label: "NATIONALITY",
    path: "/category/other/nationality",
    type: "NATIONALITY",
  },
  {
    label: "DOCUMENT TYPE",
    path: "/category/other/document-type",
    type: "DOCUMENT_TYPE",
  },
];

const OtherCategoryPage = () => {
  const { otherCategories, setOtherCategories } = useSchedule();
  const location = useLocation();
  const currentPath = location.pathname;

  const config = TABS.find((t) => t.path === currentPath) || TABS[0];

  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(false);

  const [form, setForm] = useState({
    name: "",
    description: "",
    parent_name: "",
    order_no: "",
    id: null,
  });

  const [confirmModal, setConfirmModal] = useState({
    show: false,
    row: null,
  });

  const [alertModal, setAlertModal] = useState({
    show: false,
    title: "",
    message: "",
    type: "info",
  });

  // Reset form view on tab change
  useEffect(() => {
    setShowForm(false);
  }, [currentPath]);

  const data = otherCategories.filter((c) => c.category_type === config.type);

  // Reset form (keep order/id if needed)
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

  const handleDelete = (row) => {
    setConfirmModal({ show: true, row });
  };

  const confirmDelete = async () => {
    const row = confirmModal.row;

    setConfirmModal({ show: false, row: null });

    if (!row) return;

    try {
      await apiClient.delete(`/api/generic-categories/${row.id}`);
      window.dispatchEvent(new Event("erp_data_changed"));
      setOtherCategories((prev) => prev.filter((c) => c.id !== row.id));
    } catch (err) {
      console.error(err);
      setAlertModal({
        show: true,
        title: "Error",
        message: "Failed to delete item.",
        type: "danger",
      });
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();

    try {
      setLoading(true);

      const payload = {
        ...form,
        category_group: "OTHER",
        category_type: config.type,
      };

      await apiClient.post('/api/generic-categories', payload);
      window.dispatchEvent(new Event("erp_data_changed"));
      try {
        const updated = await apiClient.get('/api/generic-categories', { params: { group: 'OTHER' } });
        setOtherCategories(updated);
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
    <>
      <div className="module-container">
        <TabNavigation tabs={TABS} />

        {showForm ? (
          <div className="form-section">
            <form onSubmit={handleSave}>
              <div className="form-row">
                <div className="form-group">
                  <label>Name *</label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label>Description</label>
                  <input
                    type="text"
                    value={form.description}
                    onChange={(e) =>
                      setForm({ ...form, description: e.target.value })
                    }
                  />
                </div>

                <div className="form-group" style={{ maxWidth: 160 }}>
                  <label>Order No</label>
                  <input
                    type="number"
                    value={form.order_no}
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
                  Math.max(0, ...data.map((d) => parseInt(d.order_no) || 0)) +
                  1;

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

      {/* MODALS */}
      <ConfirmModal
        isOpen={confirmModal.show}
        title="Delete Item"
        message={`Are you sure you want to delete "${confirmModal.row?.name}"? This cannot be undone.`}
        type="danger"
        confirmLabel="Delete"
        cancelLabel="Cancel"
        onConfirm={confirmDelete}
        onClose={() => setConfirmModal({ show: false, row: null })}
      />

      <AlertModal
        show={alertModal.show}
        title={alertModal.title}
        message={alertModal.message}
        type={alertModal.type}
        onClose={() => setAlertModal({ ...alertModal, show: false })}
      />
    </>
  );
};

export default OtherCategoryPage;
