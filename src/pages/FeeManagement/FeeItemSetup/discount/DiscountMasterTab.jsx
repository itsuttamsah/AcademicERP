import React, { useState, useEffect } from 'react';
import { Plus } from 'lucide-react';
import TableControls from '@/components/TableControls';
import DataTable from '@/components/DataTable';
import AlertModal from '@/components/AlertModal';
import ConfirmModal from '@/components/ConfirmModal';
import Button, { TableDeleteButton } from '@/components/ui/Button';
import { apiClient } from '@/utils/apiClient';

const initialForm = {
  name: '',
  description: '',
  code: '',
  is_active: true,
  fee_items: [
    { id: Date.now(), fee_item_id: '', discount_percent: '', discount_amount: '' }
  ]
};

const DiscountMasterTab = () => {
  const [view, setView] = useState('list');
  const [editId, setEditId] = useState(null);

  // Data State
  const [entries, setEntries] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [searchText, setSearchText] = useState('');
  const [discounts, setDiscounts] = useState([]);
  const [loading, setLoading] = useState(false);

  // Form State
  const [form, setForm] = useState(initialForm);
  const [allFeeItems, setAllFeeItems] = useState([]);
  const [loadingForm, setLoadingForm] = useState(false);
  const [saving, setSaving] = useState(false);

  // Modals
  const [alertModal, setAlertModal] = useState({ show: false, type: 'success', title: '', message: '' });
  const showAlert = (type, title, message) => setAlertModal({ show: true, type, title, message });
  const closeAlert = () => setAlertModal((prev) => ({ ...prev, show: false }));
  const [confirmModal, setConfirmModal] = useState({ isOpen: false, row: null });

  const fetchDiscounts = async () => {
    setLoading(true);
    try {
      const data = await apiClient.get('/api/discounts');
      setDiscounts(Array.isArray(data) ? data : []);
    } catch (err) {
      setDiscounts([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchDiscounts(); }, []);

  const fetchFeeItems = async () => {
    try {
      const data = await apiClient.get('/api/fee-items');
      setAllFeeItems(Array.isArray(data) ? data : (data?.items || []));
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

  const openEditForm = async (discount) => {
    setEditId(discount.id);
    setForm({ ...discount });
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
    const row = confirmModal.row;
    setConfirmModal({ isOpen: false, row: null });
    if (!row) return;
    try {
      await apiClient.delete(`/api/discounts/${row.id}`);
      showAlert('success', 'Deleted', 'Discount deleted successfully.');
      fetchDiscounts();
    } catch (err) {
      showAlert('danger', 'Delete Failed', err.message);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      showAlert('danger', 'Name Required', 'Please enter a discount name.');
      return;
    }

    // Filter out empty rows
    const validFeeItems = form.fee_items.filter(item => item.fee_item_id);
    if (validFeeItems.length === 0) {
      showAlert('danger', 'Select Fee Items', 'Please select at least one fee item.');
      return;
    }

    setSaving(true);
    try {
      const payload = { ...form, fee_items: validFeeItems };

      if (editId) {
        await apiClient.put(`/api/discounts/${editId}`, payload);
      } else {
        await apiClient.post('/api/discounts', payload);
      }

      showAlert('success', editId ? 'Updated!' : 'Saved!', 'Discount saved successfully.');
      fetchDiscounts();
      goBackToList();
    } catch (error) {
      console.error('Error saving discount:', error);
      showAlert('danger', 'Save Failed', error.message || 'Failed to save discount.');
    } finally {
      setSaving(false);
    }
  };

  // Dynamic Table Handlers
  const addFeeItemRow = () => {
    setForm(prev => ({
      ...prev,
      fee_items: [...prev.fee_items, { id: Date.now(), fee_item_id: '', discount_percent: '', discount_amount: '' }]
    }));
  };

  const removeFeeItemRow = (id) => {
    setForm(prev => ({
      ...prev,
      fee_items: prev.fee_items.filter(item => item.id !== id)
    }));
  };

  const updateFeeItemRow = (id, field, value) => {
    setForm(prev => ({
      ...prev,
      fee_items: prev.fee_items.map(item => item.id === id ? { ...item, [field]: value } : item)
    }));
  };

  const getFeeItemOptions = (rowId) => {
    const selectedByOtherRow = new Set(
      form.fee_items
        .filter(item => item.id !== rowId && item.fee_item_id)
        .map(item => String(item.fee_item_id))
    );
    return allFeeItems.filter(item => !selectedByOtherRow.has(String(item.id)));
  };

  const headerCellStyle = {
    padding: '12px 14px',
    borderBottom: '1px solid #e2e8f0',
    color: '#475569',
    fontWeight: 600,
    fontSize: '12px',
    textAlign: 'center',
    whiteSpace: 'nowrap'
  };
  const bodyCellStyle = { padding: '10px 14px', borderBottom: '1px solid #e2e8f0', verticalAlign: 'middle' };

  const columns = [
    { key: 'sno', label: 'S.No.', width: 80, align: 'center' },
    { key: 'name', label: 'Name' },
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

  const filteredRows = discounts.filter((d) => !searchText || d.name.toLowerCase().includes(searchText.toLowerCase()));
  const perPage = entries === 'All' ? filteredRows.length || 1 : Number(entries) || 10;
  const totalPages = entries === 'All' ? 1 : Math.max(1, Math.ceil(filteredRows.length / perPage));
  const displayedRows = (entries === 'All'
    ? filteredRows
    : filteredRows.slice((currentPage - 1) * perPage, currentPage * perPage)
  ).map((d, i) => ({
    ...d,
    sno: (currentPage - 1) * perPage + i + 1
  }));

  const exportColumns = [
    { key: 'sno', label: 'S.No.' },
    { key: 'name', label: 'Name' },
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
            <div className="form-grid" style={{ gridTemplateColumns: '2fr 2fr 1fr auto', marginBottom: '20px', alignItems: 'end' }}>
              <div className="form-group">
                <label>Name <span style={{ color: 'red' }}>*</span></label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="e.g. 10% Discount"
                  required
                />
              </div>
              <div className="form-group">
                <label>Description</label>
                <input
                  type="text"
                  value={form.description}
                  onChange={(e) => setForm(prev => ({ ...prev, description: e.target.value }))}
                  placeholder="Optional details"
                />
              </div>
              <div className="form-group">
                <label>Code</label>
                <input
                  type="text"
                  value={form.code}
                  onChange={(e) => setForm(prev => ({ ...prev, code: e.target.value }))}
                  placeholder="e.g. 02"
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

            {/* Dynamic Fee Items Table */}
            <div style={{ marginBottom: '20px' }}>
              <div className="data-table-container" style={{ overflowX: 'auto' }}>
                <table className="data-table" style={{ minWidth: '800px' }}>
                  <thead>
                    <tr>
                      <th style={{ ...headerCellStyle, width: '60px', background: 'var(--white)' }}>S.NO.</th>
                      <th style={{ ...headerCellStyle, textAlign: 'left', background: 'var(--white)' }}>FEE ITEM <span style={{ color: 'red' }}>*</span></th>
                      <th style={{ ...headerCellStyle, width: '150px', background: 'var(--white)' }}>DISCOUNT %</th>
                      <th style={{ ...headerCellStyle, width: '150px', background: 'var(--white)' }}>DISCOUNT AMOUNT</th>
                      <th style={{ ...headerCellStyle, width: '140px', background: 'var(--white)' }}>CUSTOM MONTH</th>
                      <th style={{ ...headerCellStyle, width: '100px', background: 'var(--white)' }}>ACTION</th>
                    </tr>
                  </thead>
                  <tbody>
                    {form.fee_items.map((row, index) => (
                      <tr key={row.id} style={{ background: index % 2 === 0 ? 'var(--white)' : '#f8fafc' }}>
                        <td style={{ ...bodyCellStyle, textAlign: 'center', fontWeight: 500, color: '#64748b' }}>{index + 1}</td>
                        <td style={bodyCellStyle}>
                          <div className="form-group" style={{ marginBottom: 0 }}>
                            <select
                              value={row.fee_item_id}
                              onChange={(e) => updateFeeItemRow(row.id, 'fee_item_id', e.target.value)}
                              required
                            >
                              <option value="">Select Fee Item</option>
                              {getFeeItemOptions(row.id).map(fi => (
                                <option key={fi.id} value={fi.id}>{fi.fee_head_name}</option>
                              ))}
                            </select>
                          </div>
                        </td>
                        <td style={bodyCellStyle}>
                          <div className="form-group" style={{ marginBottom: 0 }}>
                            <input
                              type="number"
                              min="0"
                              max="100"
                              step="0.01"
                              value={row.discount_percent}
                              onChange={(e) => updateFeeItemRow(row.id, 'discount_percent', e.target.value)}
                              placeholder="0"
                            />
                          </div>
                        </td>
                        <td style={bodyCellStyle}>
                          <div className="form-group" style={{ marginBottom: 0 }}>
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={row.discount_amount}
                              onChange={(e) => updateFeeItemRow(row.id, 'discount_amount', e.target.value)}
                              placeholder="0"
                            />
                          </div>
                        </td>
                        <td style={{ ...bodyCellStyle, textAlign: 'center' }}>
                          <Button type="button" variant="primary" style={{ padding: '6px 12px', fontSize: '12px' }}>
                            Month
                          </Button>
                        </td>
                        <td style={{ ...bodyCellStyle, textAlign: 'center' }}>
                          <div className="tbl-action-btns" style={{ justifyContent: 'center' }}>
                            <Button
                              type="button"
                              variant="edit"
                              size="icon"
                              icon={Plus}
                              onClick={addFeeItemRow}
                              title="Add Row"
                            />
                            {form.fee_items.length > 1 && (
                              <TableDeleteButton
                                onClick={() => removeFeeItemRow(row.id)}
                                title="Remove Row"
                              />
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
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
        title="Delete Discount"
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
          title="Discount_Master_List"
          addButtonLabel="Add Discount"
          onAddClick={openCreateForm}
        />

        {loading ? (
          <div style={{ textAlign: 'center', padding: '40px 14px', color: '#64748b' }}>
            Loading discounts…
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

export default DiscountMasterTab;
