import React, { useState } from 'react';
import ConfirmModal from '@/components/ConfirmModal';
import { alertDialog } from '@/components/ConfirmDialog';
import { useSchedule } from '@/context/ScheduleContext';
import apiClient from '@/utils/apiClient';
import SubjectForm from './components/SubjectForm';
import SubjectTable from './components/SubjectTable';

const emptyForm = {
  subject_name: '',
  subject_code: '',
  code_th: '',
  code_pr: '',
  is_eca: false,
};

/**
 * SubjectPage Container: Manages Subject state, API mutations, and subcomponents.
 */
const SubjectPage = () => {
  const { subjects, setSubjects } = useSchedule();
  const [showForm, setShowForm] = useState(false);
  const [editSubject, setEditSubject] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [search, setSearch] = useState('');
  const [entries, setEntries] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [saving, setSaving] = useState(false);
  const [modal, setModal] = useState({
    show: false,
    type: 'warning',
    title: '',
    message: '',
    onConfirm: null,
  });

  const filtered = (subjects || []).filter(
    s =>
      (s.subject_name || '').toLowerCase().includes(search.toLowerCase()) ||
      (s.subject_code || '').toLowerCase().includes(search.toLowerCase())
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / entries));
  const displayedRows = filtered.slice(
    (currentPage - 1) * entries,
    currentPage * entries
  );

  const openAdd = () => {
    setForm(emptyForm);
    setEditSubject(null);
    setShowForm(true);
  };

  const handleEdit = row => {
    setForm({
      subject_name: row.subject_name,
      subject_code: row.subject_code || '',
      code_th: row.code_th || '',
      code_pr: row.code_pr || '',
      is_eca: !!row.is_eca,
    });
    setEditSubject(row);
    setShowForm(true);
  };

  const handleDelete = row => {
    setModal({
      show: true,
      type: 'danger',
      title: 'Delete Subject',
      message: `Are you sure you want to delete "${row.subject_name}"? This action cannot be undone.`,
      confirmLabel: 'Delete Now',
      onConfirm: async () => {
        try {
          await apiClient.delete(`/api/subjects/${row.id}`);
          setSubjects(prev => prev.filter(s => s.id !== row.id));
          window.dispatchEvent(new Event('erp_data_changed'));
          setModal(prev => ({ ...prev, show: false }));
        } catch (err) {
          await alertDialog('Failed to delete subject: ' + err.message, {
            type: 'danger',
          });
          setModal(prev => ({ ...prev, show: false }));
        }
      },
    });
  };

  const handleSave = async e => {
    e.preventDefault();
    if (!form.subject_name.trim()) {
      await alertDialog('Subject Name is required.', { type: 'warning' });
      return;
    }
    setSaving(true);
    try {
      if (editSubject) {
        const updated = await apiClient.put(`/api/subjects/${editSubject.id}`, form);
        setSubjects(prev =>
          prev.map(s => (s.id === editSubject.id ? updated : s))
        );
      } else {
        const created = await apiClient.post('/api/subjects', form);
        setSubjects(prev => [created, ...prev]);
      }

      window.dispatchEvent(new Event('erp_data_changed'));
      setShowForm(false);
      setEditSubject(null);
      setForm(emptyForm);
      setCurrentPage(1);
    } catch (err) {
      await alertDialog('Failed to save subject: ' + err.message, {
        type: 'danger',
      });
    } finally {
      setSaving(false);
    }
  };

  if (showForm) {
    return (
      <SubjectForm
        form={form}
        setForm={setForm}
        editSubject={editSubject}
        saving={saving}
        onSave={handleSave}
        onCancel={() => {
          setShowForm(false);
          setEditSubject(null);
          setForm(emptyForm);
        }}
        onReset={() => setForm(emptyForm)}
      />
    );
  }

  return (
    <>
      <SubjectTable
        filteredSubjects={filtered}
        displayedRows={displayedRows}
        search={search}
        setSearch={setSearch}
        entries={entries}
        setEntries={setEntries}
        currentPage={currentPage}
        setCurrentPage={setCurrentPage}
        totalPages={totalPages}
        onAddClick={openAdd}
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

export default SubjectPage;
