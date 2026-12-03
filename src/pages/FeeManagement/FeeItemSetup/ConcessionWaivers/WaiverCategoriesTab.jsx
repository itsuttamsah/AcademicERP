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
  description: '',
  code: '',
  is_active: true,
  allowed_items: [] // array of fee_item_ids
};

const WaiverCategoriesTab = () => {
  const [view, setView] = useState('list');
  const [editId, setEditId] = useState(null);

  // Data State
  const [entries, setEntries] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [searchText, setSearchText] = useState('');
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(false);

  // Form State
  const [form, setForm] = useState(initialForm);
  const [allFeeItems, setAllFeeItems] = useState([]);
  const [saving, setSaving] = useState(false);

  // Modals
  const [alertModal, setAlertModal] = useState({ show: false, type: 'success', title: '', message: '' });
  const showAlert = (type, title, message) => setAlertModal({ show: true, type, title, message });
  const closeAlert = () => setAlertModal((prev) => ({ ...prev, show: false }));
  const [confirmModal, setConfirmModal] = useState({ isOpen: false, row: null });

  const fetchCategories = async () => {
    setLoading(true);
    try {
      const data = await apiClient.get('/api/concessions/categories');
      setCategories(Array.isArray(data) ? data : []);
    } catch (err) {
      setCategories([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchCategories(); }, []);

  const fetchFeeItems = async () => {
    try {
      const data = await apiClient.get('/api/fee-items');
      const items = Array.isArray(data) ? data : (data.items || []);
      setAllFeeItems(items.map(item => ({ value: item.id, label: item.fee_head_name })));
    } catch (err) {
      showAlert('danger', 'Error', err.message);
    }
  };

  const openCreateForm = () => {
    setEditId(null);
    setForm(initialForm);
    setView('form');
    fetchFeeItems();
  };

  const openEditForm = (row) => {
    setEditId(row.id);
    setForm({
      name: row.name || '',
      description: row.description || '',
      code: row.code || '',
      is_active: row.is_active,
      allowed_items: row.allowed_items || []
    });
    setView('form');
    fetchFeeItems();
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
      await apiClient.delete(`/api/concessions/categories/${id}`);
      showAlert('success', 'Deleted!', 'Waiver category deleted successfully.');
      fetchCategories();
    } catch (err) {
      showAlert('danger', 'Error', err.message);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      showAlert('danger', 'Validation Error', 'Waiver Name is required.');
      return;
    }
    
    setSaving(true);
    try {
      if (editId) {
        await apiClient.put(`/api/concessions/categories/${editId}`, form);
      } else {
        await apiClient.post('/api/concessions/categories', form);
      }

      showAlert('success', editId ? 'Updated!' : 'Saved!', 'Waiver category saved successfully.');
      fetchCategories();
      goBackToList();
    } catch (error) {
      showAlert('danger', 'Save Failed', error.message);
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    { key: 'sno', label: 'S.No.', width: 80, align: 'center' },
    { key: 'name', label: 'Category Name' },
    { key: 'description', label: 'Description', render: (row) => row.description || '—' },
    { key: 'code', label: 'Code', width: 120, render: (row) => row.code || '—' },
    {
      key: 'is_active',
      label: 'Is Active',
      align: 'center',
      width: 110,
      render: (row) => (
        <span className={`status-badge ${row.is_active !== false ? 'active' : 'inactive'}`}>
          {row.is_active !== false ? 'Yes' : 'No'}
        </span>
      )
    }
  ];

  const filteredRows = categories.filter((c) => !searchText || c.name.toLowerCase().includes(searchText.toLowerCase()));
  const perPage = entries === 'All' ? filteredRows.length || 1 : Number(entries) || 10;
  const totalPages = entries === 'All' ? 1 : Math.max(1, Math.ceil(filteredRows.length / perPage));
  const displayedRows = (entries === 'All'
    ? filteredRows
    : filteredRows.slice((currentPage - 1) * perPage, currentPage * perPage)
  ).map((c, i) => ({
    ...c,
    sno: (currentPage - 1) * perPage + i + 1
  }));

  const exportColumns = [
    { key: 'sno', label: 'S.No.' },
    { key: 'name', label: 'Category Name' },
    { key: 'description', label: 'Description' },
    { key: 'code', label: 'Code' },
    { key: 'statusText', label: 'Is Active' }
  ];
  const exportRows = filteredRows.map((d, i) => ({
    sno: i + 1,
    name: d.name,
    description: d.description || '',
    code: d.code || '',
    statusText: d.is_active !== false ? 'Yes' : 'No'
  }));

  if (view === 'form') {
    return (
      <>
        <AlertModal show={alertModal.show} type={alertModal.type} title={alertModal.title} message={alertModal.message} onClose={closeAlert} />
        <div className="form-section">
          <form onSubmit={handleSave}>
            <div className="form-grid" style={{ gridTemplateColumns: '1fr 1fr 1fr 1fr', marginBottom: '20px', alignItems: 'end' }}>
              <div className="form-group">
                <label>Adjustment Category Name <span style={{ color: 'red' }}>*</span></label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="e.g. Sibling Concession or Hardship Waiver"
                  required
                />
              </div>
              <div className="form-group">
                <label>Code</label>
                <input
                  type="text"
                  value={form.code}
                  onChange={(e) => setForm(prev => ({ ...prev, code: e.target.value }))}
                  placeholder="e.g. HC-01"
                />
              </div>
              <div className="form-group" style={{ gridColumn: 'span 2' }}>
                <label>Description</label>
                <input
                  type="text"
                  value={form.description}
                  onChange={(e) => setForm(prev => ({ ...prev, description: e.target.value }))}
                  placeholder="Optional details about this waiver"
                />
              </div>
              
              <div className="form-group" style={{ gridColumn: 'span 2' }}>
                <label>Allowed Fee Items</label>
                <SearchableSelect 
                  options={allFeeItems}
                  value={form.allowed_items}
                  onChange={(val) => setForm(prev => ({ ...prev, allowed_items: val }))}
                  multiple={true}
                  placeholder="Select items this can waive..."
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
        title="Delete Category"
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
          title="Waiver_Categories"
          addButtonLabel="Add Category"
          onAddClick={openCreateForm}
        />

        {loading ? (
          <div style={{ textAlign: 'center', padding: '40px 14px', color: '#64748b' }}>
            Loading categories…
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

export default WaiverCategoriesTab;
