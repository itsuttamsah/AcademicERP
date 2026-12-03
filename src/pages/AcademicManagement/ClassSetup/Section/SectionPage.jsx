import React, { useState } from 'react';
import ConfirmModal from '@/components/ConfirmModal';
import { alertDialog } from '@/components/ConfirmDialog';
import { useSchedule } from '@/context/ScheduleContext';
import apiClient from '@/utils/apiClient';
import SectionForm from './components/SectionForm';
import SectionTable from './components/SectionTable';

const emptyForm = { name: '', description: '', orderNo: '', isRunning: true };

/**
 * SectionPage Container: Manages Section state, API mutations, and subcomponents.
 */
const SectionPage = () => {
  const { sections, setSections, assignedSections, isReadOnly } = useSchedule();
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

  const filtered = sections.filter(s =>
    (s.name || '').toLowerCase().includes(search.toLowerCase())
  );

  const totalPages = Math.ceil(filtered.length / entries);
  const displayedRows = filtered.slice(
    (currentPage - 1) * entries,
    currentPage * entries
  );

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
      Math.max(0, ...sections.map(s => parseInt(s.orderNo ?? s.order_no) || 0)) + 1;
    setForm({ ...emptyForm, orderNo: String(nextOrder) });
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
    setForm({
      ...row,
      name: row.name || '',
      description: row.description || '',
      orderNo: row.orderNo ?? row.order_no ?? '',
      isRunning:
        row.isRunning !== undefined
          ? !!row.isRunning
          : row.is_active === 1 || row.is_active === true,
    });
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

    const isUsed = assignedSections.some(as => as.sectionName === row.name || as.section_name === row.name);
    if (isUsed) {
      setModal({
        show: true,
        type: 'danger',
        title: 'Cannot Delete',
        message: `The section "${row.name}" is linked to at least one assignment. Please remove the assignment first.`,
        onConfirm: () => setModal(prev => ({ ...prev, show: false })),
        confirmLabel: 'Okay',
        hideCancel: true,
      });
      return;
    }

    setModal({
      show: true,
      type: 'danger',
      title: 'Delete Section',
      message: `Are you sure you want to delete "${row.name}"? This action cannot be undone.`,
      confirmLabel: 'Delete Now',
      hideCancel: false,
      onConfirm: async () => {
        try {
          await apiClient.delete(`/api/sections/${row.id}`);
          window.dispatchEvent(new Event('erp_data_changed'));
          setSections(sections.filter(s => s.id !== row.id));
        } catch (err) {
          console.error('Failed to delete section from database', err);
        }
        setModal(prev => ({ ...prev, show: false }));
      },
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      await alertDialog('Section Name is required', { type: 'warning' });
      return;
    }

    try {
      const payload = {
        id: editIndex !== null ? editIndex : null,
        sectionName: form.name,
        description: form.description || '',
        order_no: form.orderNo,
        is_active: form.isRunning,
      };

      const data = await apiClient.post('/api/sections', payload);
      window.dispatchEvent(new Event('erp_data_changed'));

      const formatted = {
        id: data.id,
        name: data.name,
        description: data.description,
        orderNo: data.order_no,
        isRunning: !!data.is_active,
      };

      if (editIndex !== null) {
        const updated = [...sections];
        const idx = updated.findIndex(s => s.id === editIndex);
        if (idx !== -1) updated[idx] = formatted;
        setSections(updated);
      } else {
        setSections(prev => [...prev, formatted]);
      }
      setShowForm(false);
      setEditIndex(null);
      setForm(emptyForm);
      if (editIndex === null) {
        setCurrentPage(1);
      }
    } catch (err) {
      console.error('Failed to save section', err);
      await alertDialog(
        err.message || 'Failed to save section. Check for duplicate names.',
        { type: 'danger' }
      );
    }
  };

  if (showForm) {
    return (
      <SectionForm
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
      <SectionTable
        filteredSections={filtered}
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

export default SectionPage;
