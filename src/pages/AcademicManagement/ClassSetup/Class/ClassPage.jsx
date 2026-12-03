import React, { useState } from "react";
import ConfirmModal from "@/components/ConfirmModal";
import { alertDialog } from "@/components/ConfirmDialog";
import { useSchedule } from "@/context/ScheduleContext";
import apiClient from "@/utils/apiClient";
import ClassForm from "./components/ClassForm";
import ClassTable from "./components/ClassTable";

const emptyForm = {
  name: "",
  description: "",
  orderNo: "",
  isRunning: true,
  academic_year_id: "",
  board_id: "",
  start_month: "",
  end_month: "",
  is_passout: false,
  active_fee_mapping: false,
};

/**
 * ClassPage Container: Orchestrates state, API mutations, and subcomponents.
 */
const ClassPage = () => {
  const {
    classes,
    setClasses,
    assignedSections,
    academicYears,
    boards,
    activeYear,
  } = useSchedule();

  const [showForm, setShowForm] = useState(false);
  const [editIndex, setEditIndex] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [search, setSearch] = useState("");
  const [entries, setEntries] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [modal, setModal] = useState({
    show: false,
    type: "warning",
    title: "",
    message: "",
    action: null,
  });

  const filtered = classes.filter((c) =>
    (c.name || "").toLowerCase().includes(search.toLowerCase())
  );

  const totalPages = Math.ceil(filtered.length / entries);
  const displayedRows = filtered.slice(
    (currentPage - 1) * entries,
    currentPage * entries
  );

  const handleAddNew = () => {
    const nextOrder =
      Math.max(0, ...classes.map((c) => parseInt(c.orderNo) || 0)) + 1;
    const currentYear = academicYears.find((y) => y.year_name === activeYear);
    setForm({
      ...emptyForm,
      orderNo: String(nextOrder),
      academic_year_id: currentYear ? currentYear.id : "",
    });
    setEditIndex(null);
    setShowForm(true);
  };

  const handleEdit = (row) => {
    setForm({
      ...row,
      orderNo: row.order_no,
      isRunning: !!row.is_active,
      academic_year_id: row.academic_year_id || "",
      board_id: row.board_id || "",
      start_month: row.start_month || "",
      end_month: row.end_month || "",
      is_passout: !!row.is_passout,
      active_fee_mapping: !!row.active_fee_mapping,
    });
    setEditIndex(row.id);
    setShowForm(true);
  };

  const handleDelete = (row) => {
    const isUsed = assignedSections.some((as) => as.class_id === row.id);
    if (isUsed) {
      setModal({
        show: true,
        type: "danger",
        title: "Cannot Delete",
        message: `The class "${row.name}" is linked to at least one assigned section. Please remove the assignment first.`,
        action: null,
        confirmLabel: "Okay",
        cancelLabel: "",
        hideCancel: true,
      });
      return;
    }

    setModal({
      show: true,
      type: "danger",
      title: "Delete Class",
      message: `Are you sure you want to delete "${row.name}"? This action cannot be undone.`,
      confirmLabel: "Delete Now",
      onConfirm: async () => {
        try {
          await apiClient.delete(`/api/classes/${row.id}`);
          window.dispatchEvent(new Event("erp_data_changed"));
          setClasses(classes.filter((c) => c.id !== row.id));
        } catch (err) {
          console.error("Failed to delete from database", err);
        }
        setModal({ ...modal, show: false });
      },
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      await alertDialog("Class Name is required", { type: "warning" });
      return;
    }

    try {
      const payload = {
        id: editIndex,
        className: form.name,
        description: form.description || "",
        academic_year_id: form.academic_year_id,
        board_id: form.board_id,
        start_month: form.start_month,
        end_month: form.end_month,
        is_passout: form.is_passout,
        active_fee_mapping: form.active_fee_mapping,
        order_no: form.orderNo,
        is_active: form.isRunning,
      };

      await apiClient.post('/api/classes', payload);

      window.dispatchEvent(new Event("erp_data_changed"));
      const freshClasses = await apiClient.get('/api/classes');
      setClasses(freshClasses);
      setShowForm(false);
      setEditIndex(null);
      setForm(emptyForm);
    } catch (err) {
      console.error("Failed to save class", err);
      await alertDialog(
        err.message || "Failed to save class. Please check if the class name already exists.",
        { type: "danger" }
      );
    }
  };

  if (showForm) {
    return (
      <ClassForm
        form={form}
        setForm={setForm}
        editIndex={editIndex}
        onSave={handleSave}
        onCancel={() => {
          setShowForm(false);
          setEditIndex(null);
          setForm(emptyForm);
        }}
        onReset={() => setForm(emptyForm)}
        academicYears={academicYears}
        boards={boards}
      />
    );
  }

  return (
    <>
      <ClassTable
        filteredClasses={filtered}
        displayedRows={displayedRows}
        search={search}
        setSearch={setSearch}
        entries={entries}
        setEntries={setEntries}
        currentPage={currentPage}
        setCurrentPage={setCurrentPage}
        totalPages={totalPages}
        onAddClick={handleAddNew}
        onEdit={handleEdit}
        onDelete={handleDelete}
      />
      <ConfirmModal
        isOpen={modal.show}
        onClose={() => setModal({ ...modal, show: false })}
        onConfirm={modal.onConfirm}
        title={modal.title}
        message={modal.message}
        type={modal.type}
        confirmLabel={modal.confirmLabel}
        cancelLabel={modal.hideCancel ? "" : "Cancel"}
      />
    </>
  );
};

export default ClassPage;
