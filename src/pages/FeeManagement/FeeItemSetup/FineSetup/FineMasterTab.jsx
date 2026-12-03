import React, { useState, useEffect } from 'react';
import TableControls from '@/components/TableControls';
import DataTable from '@/components/DataTable';
import AlertModal from '@/components/AlertModal';
import ConfirmModal from '@/components/ConfirmModal';
import SearchableSelect from '@/components/SearchableSelect';
import Button from '@/components/ui/Button';
import { apiClient } from '@/utils/apiClient';

const initialForm = {
  name: '',
  fine_type: 'Flat', // 'Flat', 'PerDay', 'Percentage'
  amount: '',
  is_active: true
};

const FineMasterTab = () => {
  const [view, setView] = useState('list');
  const [editId, setEditId] = useState(null);

  // Data State
  const [entries, setEntries] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [searchText, setSearchText] = useState('');
  const [fines, setFines] = useState([]);
  const [loading, setLoading] = useState(false);

  // Form State
  const [form, setForm] = useState(initialForm);
  const [saving, setSaving] = useState(false);

  // Modals
  const [alertModal, setAlertModal] = useState({ show: false, type: 'success', title: '', message: '' });
  const showAlert = (type, title, message) => setAlertModal({ show: true, type, title, message });
  const closeAlert = () => setAlertModal((prev) => ({ ...prev, show: false }));
  const [confirmModal, setConfirmModal] = useState({ isOpen: false, row: null });

  const fetchFines = async () => {
    setLoading(true);
    try {
      const data = await apiClient.get('/api/fee-fines/master');
      setFines(Array.isArray(data) ? data : []);
    } catch (err) {
      showAlert('danger', 'Error', err.message);
      setFines([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchFines(); }, []);

  const openCreateForm = () => {
    setEditId(null);
    setForm(initialForm);
    setView('form');
  };

  const openEditForm = (row) => {
    setEditId(row.id);
    setForm({
      name: row.name || '',
      fine_type: row.fine_type || 'Flat',
      amount: row.amount || '',
      is_active: row.is_active
    });
    setView('form');
  };

  const goBackToList = () => {
    setView('list');
    setEditId(null);
    setForm(initialForm);
  };

  const handleReset = () => {
    setForm(initialForm);
  };

  const confirmDelete = async () => {
    const id = confirmModal.row?.id;
    setConfirmModal({ isOpen: false, row: null });
    if (!id) return;

    try {
      await apiClient.delete(`/api/fee-fines/master/${id}`);
      showAlert('success', 'Deleted!', 'Fine rule deleted successfully.');
      fetchFines();
    } catch (err) {
      showAlert('danger', 'Error', err.message);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.amount) {
      showAlert('danger', 'Validation Error', 'Name and Amount are required.');
      return;
    }

    setSaving(true);
    try {
      if (editId) {
        await apiClient.put(`/api/fee-fines/master/${editId}`, form);
      } else {
        await apiClient.post('/api/fee-fines/master', form);
      }

      showAlert('success', editId ? 'Updated!' : 'Saved!', 'Fine rule saved successfully.');
      fetchFines();
      goBackToList();
    } catch (error) {
      showAlert('danger', 'Save Failed', error.message);
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    { key: 'sno', label: 'S.No.', width: 80, align: 'center' },
    { key: 'name', label: 'Fine Name' },
    { key: 'fine_type', label: 'Fine Type', align: 'center', width: 140 },
    {
      key: 'amountRate',
      label: 'Amount / Rate',
      align: 'center',
      width: 140,
      render: (row) => (
        <span style={{ fontWeight: 600 }}>
          {row.fine_type === 'Percentage' ? `${row.amount}%` : `Rs. ${row.amount}`}
        </span>
      )
    },
    {
      key: 'is_active',
      label: 'Is Active',
      align: 'center',
      width: 110,
      render: (row) => (
        <span className={`status-badge ${row.is_active ? 'active' : 'inactive'}`}>
          {row.is_active ? 'Yes' : 'No'}
        </span>
      )
    }
  ];

  const filteredRows = fines.filter((f) => {
    if (!searchText) return true;
    const q = searchText.toLowerCase();
    return (
      (f.name || '').toLowerCase().includes(q) ||
      (f.fine_type || '').toLowerCase().includes(q) ||
      String(f.amount || '').includes(q)
    );
  });

  const perPage = entries === 'All' ? filteredRows.length || 1 : Number(entries) || 10;
  const totalPages = entries === 'All' ? 1 : Math.max(1, Math.ceil(filteredRows.length / perPage));
  const displayedRows = (entries === 'All'
    ? filteredRows
    : filteredRows.slice((currentPage - 1) * perPage, currentPage * perPage)
  ).map((f, i) => ({
    ...f,
    sno: (currentPage - 1) * perPage + i + 1
  }));

  const exportColumns = [
    { key: 'sno', label: 'S.No.' },
    { key: 'name', label: 'Fine Name' },
    { key: 'fine_type', label: 'Fine Type' },
    { key: 'amountRate', label: 'Amount / Rate' },
    { key: 'statusText', label: 'Is Active' }
  ];
  const exportRows = filteredRows.map((d, i) => ({
    sno: i + 1,
    name: d.name,
    fine_type: d.fine_type,
    amountRate: d.fine_type === 'Percentage' ? `${d.amount}%` : `Rs. ${d.amount}`,
    statusText: d.is_active ? 'Yes' : 'No'
  }));

  if (view === 'form') {
    return (
      <>
        <AlertModal show={alertModal.show} type={alertModal.type} title={alertModal.title} message={alertModal.message} onClose={closeAlert} />
        <div className="form-section">
          <form onSubmit={handleSave}>
            <div className="form-grid" style={{ gridTemplateColumns: '1fr 1fr 1fr 1fr', marginBottom: '20px', alignItems: 'end' }}>
              <div className="form-group">
                <label>Fine Name <span style={{ color: 'red' }}>*</span></label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="e.g. Late Fee Fine"
                  required
                />
              </div>

              <div className="form-group">
                <label>Fine Type <span style={{ color: 'red' }}>*</span></label>
                <SearchableSelect
                  options={[{ value: 'Flat', label: 'Flat Amount' }, { value: 'PerDay', label: 'Per Day' }, { value: 'Percentage', label: 'Percentage (%)' }]}
                  value={form.fine_type}
                  onChange={(value) => setForm(prev => ({ ...prev, fine_type: value }))}
                  placeholder="Select Fine Type"
                />
              </div>

              <div className="form-group">
                <label>Amount / Rate <span style={{ color: 'red' }}>*</span></label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.amount}
                  onChange={(e) => setForm(prev => ({ ...prev, amount: e.target.value }))}
                  placeholder="e.g. 10"
                  required
                />
              </div>

              <div className="form-group" style={{ paddingBottom: '8px' }}>
                <label className="checkbox-label" style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={form.is_active}
                    onChange={(e) => setForm(prev => ({ ...prev, is_active: e.target.checked }))}
                    style={{ width: '16px', height: '16px', accentColor: 'var(--primary)' }}
                  />
                  <span style={{ fontWeight: 500 }}>Is Active</span>
                </label>
              </div>
            </div>

            <div className="form-btn-row" style={{ marginTop: '20px' }}>
              <button type="button" className="btn btn-success" onClick={goBackToList}>Back to List</button>
              <Button type="button" variant="outline" onClick={handleReset}>Reset</Button>
              <Button type="submit" variant="primary" disabled={saving}>
                {saving ? (editId ? 'Updating…' : 'Saving…') : (editId ? 'Update' : 'Save')}
              </Button>
            </div>
          </form>
        </div>
      </>
    );
  }

  return (
    <>
      <AlertModal show={alertModal.show} type={alertModal.type} title={alertModal.title} message={alertModal.message} onClose={closeAlert} />
      <ConfirmModal
        isOpen={confirmModal.isOpen}
        title="Delete Fine Rule"
        message={`Are you sure you want to delete "${confirmModal.row?.name}"?`}
        type="danger"
        confirmLabel="Yes, Delete"
        cancelLabel="Cancel"
        onConfirm={confirmDelete}
        onClose={() => setConfirmModal({ isOpen: false, row: null })}
      />

      <div className="form-section">
        <TableControls
          showEntries={entries}
          onEntriesChange={(val) => { setEntries(val); setCurrentPage(1); }}
          searchValue={searchText}
          onSearchChange={(val) => { setSearchText(val); setCurrentPage(1); }}
          data={exportRows}
          columns={exportColumns}
          title="Fine_Master"
          addButtonLabel="Add Fine Rule"
          onAddClick={openCreateForm}
        />

        {loading ? (
          <div style={{ textAlign: 'center', padding: '40px 14px', color: '#64748b' }}>
            Loading fine rules…
          </div>
        ) : (
          <DataTable
            columns={columns}
            rows={displayedRows}
            onEdit={(row) => openEditForm(row)}
            onDelete={(row) => setConfirmModal({ isOpen: true, row })}
            totalCount={filteredRows.length}
            pagination={{
              current: currentPage,
              total: totalPages,
              perPage: perPage,
              onChange: setCurrentPage
            }}
          />
        )}
      </div>
    </>
  );
};

export default FineMasterTab;
