import React, { useState, useEffect } from 'react';
import TableControls from '@/components/TableControls';
import DataTable from '@/components/DataTable';
import AlertModal from '@/components/AlertModal';
import ConfirmModal from '@/components/ConfirmModal';
import Button from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { apiClient } from '@/utils/apiClient';

const initialForm = { name: '', description: '', fee_item_ids: [] };

const GroupwiseFeeItemTab = () => {
  // ── View state: 'list' or 'form' ──────────────────────────────────────────
  const [view, setView] = useState('list');
  const [editId, setEditId] = useState(null);

  // ── List state ─────────────────────────────────────────────────────────────
  const [entries, setEntries] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [searchText, setSearchText] = useState('');
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(false);

  // ── Form state ─────────────────────────────────────────────────────────────
  const [form, setForm] = useState(initialForm);
  const [allFeeItems, setAllFeeItems] = useState([]);
  const [loadingForm, setLoadingForm] = useState(false);
  const [saving, setSaving] = useState(false);

  // ── Modals ─────────────────────────────────────────────────────────────────
  const [alertModal, setAlertModal] = useState({ show: false, type: 'success', title: '', message: '' });
  const showAlert = (type, title, message) => setAlertModal({ show: true, type, title, message });
  const closeAlert = () => setAlertModal((prev) => ({ ...prev, show: false }));

  const [confirmModal, setConfirmModal] = useState({ isOpen: false, row: null });

  // ── Fetch groups (list) ────────────────────────────────────────────────────
  const fetchGroups = async () => {
    setLoading(true);
    try {
      const data = await apiClient.get('/api/fee-item-groups');
      setGroups(Array.isArray(data) ? data : []);
    } catch (err) {
      showAlert('danger', 'Error', err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchGroups(); }, []);

  // ── Fetch all fee items (for form checklist) ───────────────────────────────
  const fetchFeeItems = async () => {
    try {
      const data = await apiClient.get('/api/fee-items');
      setAllFeeItems(Array.isArray(data) ? data : (data.items || []));
    } catch (err) {
      showAlert('danger', 'Error', err.message);
    }
  };

  // ── Open form (create or edit) ─────────────────────────────────────────────
  const openCreateForm = () => {
    setEditId(null);
    setForm(initialForm);
    setView('form');
    fetchFeeItems();
  };

  const openEditForm = async (group) => {
    setEditId(group.id);
    setLoadingForm(true);
    setView('form');
    await fetchFeeItems();
    try {
      const data = await apiClient.get(`/api/fee-item-groups/${group.id}`);
      setForm({ name: data.name, description: data.description || '', fee_item_ids: data.fee_item_ids || [] });
    } catch (err) {
      showAlert('danger', 'Error', err.message);
      setView('list');
    } finally {
      setLoadingForm(false);
    }
  };

  const goBackToList = () => {
    setView('list');
    setEditId(null);
    setForm(initialForm);
  };

  // ── Delete ─────────────────────────────────────────────────────────────────
  const confirmDelete = async () => {
    const row = confirmModal.row;
    setConfirmModal({ isOpen: false, row: null });
    if (!row) return;
    try {
      await apiClient.delete(`/api/fee-item-groups/${row.id}`);
      showAlert('success', 'Deleted', 'Fee item group deleted successfully.');
      fetchGroups();
    } catch (err) {
      showAlert('danger', 'Delete Failed', err.message);
    }
  };

  // ── Form helpers ───────────────────────────────────────────────────────────
  const toggleFeeItem = (feeItemId) => {
    setForm(prev => ({
      ...prev,
      fee_item_ids: prev.fee_item_ids.includes(feeItemId)
        ? prev.fee_item_ids.filter(fid => fid !== feeItemId)
        : [...prev.fee_item_ids, feeItemId]
    }));
  };

  const allChecked = allFeeItems.length > 0 && form.fee_item_ids.length === allFeeItems.length;
  const toggleCheckAll = () => {
    setForm(prev => ({
      ...prev,
      fee_item_ids: allChecked ? [] : allFeeItems.map(fi => fi.id)
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      showAlert('danger', 'Name Required', 'Please enter a group name.');
      return;
    }
    if (form.fee_item_ids.length === 0) {
      showAlert('danger', 'Select Fee Items', 'Please check at least one fee item for this group.');
      return;
    }

    setSaving(true);
    try {
      if (editId) {
        await apiClient.put(`/api/fee-item-groups/${editId}`, form);
      } else {
        await apiClient.post('/api/fee-item-groups', form);
      }

      showAlert(
        'success',
        editId ? 'Updated!' : 'Saved!',
        editId ? 'Fee item group updated successfully.' : 'Fee item group saved successfully.'
      );
      fetchGroups();
      goBackToList();
    } catch (error) {
      console.error('Error saving fee item group:', error);
      showAlert('danger', 'Save Failed', error.message || 'Failed to save fee item group.');
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    { key: 'sno', label: 'S.No', width: 80 },
    { key: 'name', label: 'Name' },
    { key: 'itemsCount', label: 'Items', width: 120 }
  ];

  const filteredRows = groups.filter((g) => {
    if (!searchText) return true;
    return g.name.toLowerCase().includes(searchText.toLowerCase());
  });

  const perPage = entries === 'All' ? filteredRows.length || 1 : Number(entries) || 10;
  const totalPages = entries === 'All' ? 1 : Math.max(1, Math.ceil(filteredRows.length / perPage));
  const displayedRows = (entries === 'All'
    ? filteredRows
    : filteredRows.slice((currentPage - 1) * perPage, currentPage * perPage)
  ).map((g, i) => ({
    ...g,
    sno: (currentPage - 1) * perPage + i + 1,
    itemsCount: Array.isArray(g.fee_item_ids) ? g.fee_item_ids.length : 0
  }));

  const exportColumns = [
    { key: 'sno', label: 'S.No' },
    { key: 'name', label: 'Name' },
    { key: 'itemsCount', label: 'Items' }
  ];
  const exportRows = filteredRows.map((g, i) => ({
    sno: i + 1,
    name: g.name,
    itemsCount: Array.isArray(g.fee_item_ids) ? g.fee_item_ids.length : 0
  }));

  // ═════════════════════════════════════════════════════════════════════════════
  //  FORM VIEW
  // ═════════════════════════════════════════════════════════════════════════════
  if (view === 'form') {
    if (loadingForm) {
      return <Spinner container text="Loading fee item group…" />;
    }

    return (
      <>
        <AlertModal show={alertModal.show} type={alertModal.type} title={alertModal.title} message={alertModal.message} onClose={closeAlert} />

        <div className="form-section">
          <form onSubmit={handleSave}>
            {/* Row 1: Name & Description */}
            <div className="form-row" style={{ gap: '15px', marginBottom: '15px' }}>
              <div className="form-group" style={{ maxWidth: '360px' }}>
                <label>Name</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="e.g. 3 in 1, Scholarship"
                  required
                />
              </div>
              <div className="form-group" style={{ maxWidth: '420px' }}>
                <label>Description (optional)</label>
                <input
                  type="text"
                  value={form.description}
                  onChange={(e) => setForm(prev => ({ ...prev, description: e.target.value }))}
                  placeholder="Optional note about this group"
                />
              </div>
            </div>

            {/* Row 2: fee item checklist */}
            <div style={{ marginBottom: '15px' }}>
              <div className="data-table-container" style={{ maxHeight: '440px', overflowY: 'auto' }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th style={{
                        position: 'sticky', top: 0, background: 'var(--white)', zIndex: 3,
                        borderBottom: '1px solid #e2e8f0', padding: '12px 14px', width: '90px'
                      }}>
                        <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 600, cursor: 'pointer' }}>
                          <input type="checkbox" checked={allChecked} onChange={toggleCheckAll} style={{ width: '15px', height: '15px', accentColor: 'var(--primary)', cursor: 'pointer' }} />
                          All
                        </label>
                      </th>
                      <th style={{
                        position: 'sticky', top: 0, background: 'var(--white)', zIndex: 3,
                        borderBottom: '1px solid #e2e8f0', padding: '12px 14px', textAlign: 'left', fontWeight: 600
                      }}>
                        FEE ITEM
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {allFeeItems.length === 0 ? (
                      <tr>
                        <td colSpan={2} style={{ textAlign: 'center', padding: '30px', color: '#64748b' }}>No fee items found.</td>
                      </tr>
                    ) : (
                      allFeeItems.map((fi, index) => (
                        <tr key={fi.id} style={{ background: index % 2 === 0 ? 'var(--white)' : '#f8fafc' }}>
                          <td style={{ padding: '10px 14px' }}>
                            <input
                              type="checkbox"
                              checked={form.fee_item_ids.includes(fi.id)}
                              onChange={() => toggleFeeItem(fi.id)}
                              style={{ width: '15px', height: '15px', accentColor: 'var(--primary)', cursor: 'pointer' }}
                            />
                          </td>
                          <td style={{ padding: '10px 14px' }}>{fi.fee_head_name}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="form-btn-row">
              <button type="button" className="btn btn-success" onClick={goBackToList}>
                Back to List
              </button>
              <Button type="button" variant="outline" onClick={() => setForm(initialForm)}>
                Reset
              </Button>
              <Button type="submit" variant="primary" disabled={saving}>
                {saving ? (editId ? 'Updating…' : 'Saving…') : (editId ? 'Update' : 'Save')}
              </Button>
            </div>
          </form>
        </div>
      </>
    );
  }

  // ═════════════════════════════════════════════════════════════════════════════
  //  LIST VIEW
  // ═════════════════════════════════════════════════════════════════════════════
  return (
    <>
      <AlertModal show={alertModal.show} type={alertModal.type} title={alertModal.title} message={alertModal.message} onClose={closeAlert} />

      <ConfirmModal
        isOpen={confirmModal.isOpen}
        title="Delete Fee Item Group"
        message={`Are you sure you want to delete "${confirmModal.row?.name}"? This action cannot be undone.`}
        type="danger"
        confirmLabel="Yes, Delete"
        cancelLabel="Cancel"
        onConfirm={confirmDelete}
        onClose={() => setConfirmModal({ isOpen: false, row: null })}
      />

      <div className="form-section" style={{ paddingTop: 0 }}>
        <TableControls
          showEntries={entries}
          onEntriesChange={(val) => { setEntries(val); setCurrentPage(1); }}
          searchValue={searchText}
          onSearchChange={(val) => { setSearchText(val); setCurrentPage(1); }}
          data={exportRows}
          columns={exportColumns}
          title="Fee_Item_Group_List"
          addButtonLabel="Add Fee Item Group"
          onAddClick={openCreateForm}
        />

        {loading ? (
          <div style={{ textAlign: 'center', padding: '40px 14px', color: '#64748b' }}>
            Loading fee item groups…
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

export default GroupwiseFeeItemTab;