import React, { useState } from 'react';
import ConfirmModal from '@/components/ConfirmModal';
import { alertDialog } from '@/components/ConfirmDialog';
import { useSchedule } from '@/context/ScheduleContext';
import apiClient from '@/utils/apiClient';
import BoardForm from './components/BoardForm';
import BoardTable from './components/BoardTable';

const emptyForm = { board_name: '', description: '', order_no: '', is_active: true };

/**
 * BoardPage Container: Manages Board state, API mutations, and subcomponents.
 */
const BoardPage = () => {
  const { boards, setBoards, isReadOnly } = useSchedule();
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

  const filtered = boards.filter(b =>
    (b.board_name || '').toLowerCase().includes(search.toLowerCase())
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
      Math.max(0, ...boards.map(b => parseInt(b.order_no) || 0)) + 1;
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
      title: 'Delete Board',
      message: `Are you sure you want to delete "${row.board_name}"?`,
      confirmLabel: 'Delete',
      hideCancel: false,
      onConfirm: async () => {
        try {
          await apiClient.delete(`/api/boards/${row.id}`);
          window.dispatchEvent(new Event('erp_data_changed'));
          setBoards(boards.filter(b => b.id !== row.id));
        } catch (err) {
          console.error('Failed to delete board', err);
        }
        setModal(prev => ({ ...prev, show: false }));
      },
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.board_name.trim()) {
      await alertDialog('Board Name is required', { type: 'warning' });
      return;
    }

    try {
      const payload = {
        id: editIndex !== null ? editIndex : null,
        ...form,
        boardName: form.board_name,
      };

      const data = await apiClient.post('/api/boards', payload);
      window.dispatchEvent(new Event('erp_data_changed'));

      const savedBoard = { ...form, id: data.id };
      if (editIndex !== null) {
        const updated = [...boards];
        const idx = updated.findIndex(b => b.id === editIndex);
        if (idx !== -1) updated[idx] = savedBoard;
        setBoards(updated);
      } else {
        setBoards(prev => [savedBoard, ...prev]);
      }

      setShowForm(false);
      setEditIndex(null);
      setForm(emptyForm);
    } catch (err) {
      console.error('Failed to save board', err);
      await alertDialog(
        err.message || 'Failed to save board. Check for duplicate names.',
        { type: 'danger' }
      );
    }
  };

  if (showForm) {
    return (
      <BoardForm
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
      <BoardTable
        filteredBoards={filtered}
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

export default BoardPage;
