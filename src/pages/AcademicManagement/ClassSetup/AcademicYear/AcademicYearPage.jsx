import React, { useState } from 'react';
import ConfirmModal from '@/components/ConfirmModal';
import { alertDialog } from '@/components/ConfirmDialog';
import { useSchedule } from '@/context/ScheduleContext';
import apiClient from '@/utils/apiClient';
import AcademicYearForm from './components/AcademicYearForm';
import AcademicYearTable from './components/AcademicYearTable';

const emptyForm = {
  year_name: '',
  description: '',
  start_date: '',
  end_date: '',
  start_month: '',
  end_month: '',
  fiscal_year: '',
  order_no: '',
  is_active: true,
};

/**
 * AcademicYearPage Container: Manages Academic Year state, activations, and subcomponents.
 */
const AcademicYearPage = () => {
  const { academicYears, setAcademicYears, setActiveYear, isReadOnly } = useSchedule();
  const [showForm, setShowForm] = useState(false);
  const [editIndex, setEditIndex] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [search, setSearch] = useState('');
  const [entries, setEntries] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [modal, setModal] = useState({
    show: false,
    type: 'warning',
    title: '',
    message: '',
    onConfirm: null,
    confirmLabel: 'Okay',
    hideCancel: false,
  });

  const filtered = academicYears.filter(
    y =>
      (y.year_name || '').toLowerCase().includes(search.toLowerCase()) ||
      (y.fiscal_year || '').toLowerCase().includes(search.toLowerCase())
  );

  const totalPages = Math.ceil(filtered.length / entries);
  const displayedRows = filtered.slice(
    (currentPage - 1) * entries,
    currentPage * entries
  );

  const handleActivate = (row) => {
    setModal({
      show: true,
      type: 'warning',
      title: 'Switch Official Session',
      message: `Are you sure you want to set "${row.year_name}" as the officially running academic year? This will affect new admissions and default filters.`,
      confirmLabel: 'Set as Active',
      hideCancel: false,
      onConfirm: async () => {
        try {
          await apiClient.post('/api/academic-years/activate', { id: row.id });
          window.dispatchEvent(new Event('erp_data_changed'));
          const updated = academicYears.map(y => ({
            ...y,
            is_active: y.id === row.id ? 1 : 0,
          }));
          setAcademicYears(updated);
          setActiveYear(row.year_name);
        } catch (err) {
          console.error('Failed to activate year', err);
          await alertDialog(err.message || 'Failed to activate academic year', { type: 'danger' });
        }
        setModal(prev => ({ ...prev, show: false }));
      },
    });
  };

  const handleAddNew = () => {
    if (isReadOnly) {
      setModal({
        show: true,
        type: 'danger',
        title: 'Read-Only Year',
        message: 'Sorry, you cannot make any changes to a previous academic year!',
        confirmLabel: 'Okay',
        hideCancel: true,
      });
      return;
    }
    const nextOrder =
      Math.max(0, ...academicYears.map(y => parseInt(y.order_no) || 0)) + 1;
    setForm({ ...emptyForm, order_no: String(nextOrder) });
    setEditIndex(null);
    setShowForm(true);
  };

  const handleEdit = (row) => {
    if (isReadOnly) {
      setModal({
        show: true,
        type: 'danger',
        title: 'Read-Only Year',
        message: 'Sorry, you cannot make any changes to a previous academic year!',
        confirmLabel: 'Okay',
        hideCancel: true,
      });
      return;
    }
    setForm({ ...row, is_active: !!row.is_active });
    setEditIndex(row.id);
    setShowForm(true);
  };

  const handleDelete = (row) => {
    if (isReadOnly) {
      setModal({
        show: true,
        type: 'danger',
        title: 'Read-Only Year',
        message: 'Sorry, you cannot make any changes to a previous academic year!',
        confirmLabel: 'Okay',
        hideCancel: true,
      });
      return;
    }
    setModal({
      show: true,
      type: 'danger',
      title: 'Delete Academic Year',
      message: `Are you sure you want to delete "${row.year_name}"? This will affect student records linked to this year.`,
      confirmLabel: 'Delete',
      hideCancel: false,
      onConfirm: async () => {
        try {
          await apiClient.delete(`/api/academic-years/${row.id}`);
          window.dispatchEvent(new Event('erp_data_changed'));
          setAcademicYears(academicYears.filter(y => y.id !== row.id));
        } catch (err) {
          console.error('Failed to delete year', err);
          await alertDialog(err.message || 'Failed to delete academic year.', { type: 'danger' });
        }
        setModal(prev => ({ ...prev, show: false }));
      },
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.year_name.trim()) {
      await alertDialog('Academic Year Name is required', { type: 'warning' });
      return;
    }

    try {
      const payload = {
        id: editIndex !== null ? editIndex : null,
        ...form,
        yearName: form.year_name,
      };

      const data = await apiClient.post('/api/academic-years', payload);
      window.dispatchEvent(new Event('erp_data_changed'));

      let updated;
      if (form.is_active) {
        updated = academicYears.map(y => ({ ...y, is_active: 0 }));
        setActiveYear(form.year_name);
      } else {
        updated = [...academicYears];
      }

      const savedYear = { ...form, id: data.id, is_active: form.is_active ? 1 : 0 };

      if (editIndex !== null) {
        const idx = academicYears.findIndex(y => y.id === editIndex);
        if (idx !== -1) updated[idx] = savedYear;
      } else {
        updated.unshift(savedYear);
      }

      setAcademicYears(updated);
      setShowForm(false);
      setEditIndex(null);
      setForm(emptyForm);
      if (editIndex === null) {
        setCurrentPage(1);
      }
    } catch (err) {
      console.error('Failed to save year', err);
      await alertDialog(err.message || 'Failed to save academic year.', { type: 'danger' });
    }
  };

  if (showForm) {
    return (
      <AcademicYearForm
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
      />
    );
  }

  return (
    <>
      <AcademicYearTable
        filteredYears={filtered}
        displayedRows={displayedRows}
        search={search}
        setSearch={setSearch}
        entries={entries}
        setEntries={setEntries}
        currentPage={currentPage}
        setCurrentPage={setCurrentPage}
        totalPages={totalPages}
        isReadOnly={isReadOnly}
        onAddClick={handleAddNew}
        onEdit={handleEdit}
        onDelete={handleDelete}
        onActivate={handleActivate}
      />
      <ConfirmModal
        isOpen={modal.show}
        onClose={() => setModal(prev => ({ ...prev, show: false }))}
        onConfirm={modal.onConfirm}
        title={modal.title}
        message={modal.message}
        type={modal.type}
        confirmLabel={modal.confirmLabel}
        cancelLabel={modal.hideCancel ? '' : 'Cancel'}
      />
    </>
  );
};

export default AcademicYearPage;
