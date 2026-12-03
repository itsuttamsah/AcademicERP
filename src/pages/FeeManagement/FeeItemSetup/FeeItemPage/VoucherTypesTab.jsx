import React, { useState, useEffect, useCallback } from 'react';
import { ToggleLeft, ToggleRight } from 'lucide-react';
import TableControls from '@/components/TableControls';
import AlertModal from '@/components/AlertModal';
import ConfirmModal from '@/components/ConfirmModal';
import Button, { TableDeleteButton } from '@/components/ui/Button';
import { apiClient } from '@/utils/apiClient';

const VoucherTypesTab = () => {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState('');
  const [newCode, setNewCode] = useState('');
  const [adding, setAdding] = useState(false);
  const [searchText, setSearchText] = useState('');

  const [alertModal, setAlertModal] = useState({ show: false, type: 'success', title: '', message: '' });
  const showAlert = (type, title, message) => setAlertModal({ show: true, type, title, message });
  const closeAlert = () => setAlertModal(prev => ({ ...prev, show: false }));

  const [confirmModal, setConfirmModal] = useState({ isOpen: false, row: null });

  const fetchEntries = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiClient.get('/api/voucher-types/all');
      setEntries(Array.isArray(data) ? data : []);
    } catch (err) {
      showAlert('danger', 'Error', err.message || 'Failed to load voucher types.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchEntries(); }, [fetchEntries]);

  // ── Add new voucher type ─────────────────────────────────────────────────────
  const handleAdd = async (e) => {
    e.preventDefault();
    const name = newName.trim();
    const code = newCode.trim().toUpperCase();
    if (!name) { showAlert('danger', 'Validation', 'Please enter a voucher type name.'); return; }
    if (!code) { showAlert('danger', 'Validation', 'Please enter a short code (e.g. PV).'); return; }

    setAdding(true);
    try {
      const data = await apiClient.post('/api/voucher-types', { name, code });
      setNewName('');
      setNewCode('');
      await fetchEntries();
      showAlert('success', 'Added!', `"${data.name}" (${data.code}) has been added.`);
    } catch (err) {
      showAlert('danger', 'Add Failed', err.message || 'Failed to add voucher type.');
    } finally {
      setAdding(false);
    }
  };

  // ── Toggle active status ─────────────────────────────────────────────────────
  const handleToggle = async (row) => {
    try {
      const data = await apiClient.patch(`/api/voucher-types/${row.id}/toggle`);
      setEntries(prev => prev.map(r => r.id === row.id ? { ...r, is_active: data.is_active } : r));
    } catch (err) {
      showAlert('danger', 'Toggle Failed', err.message);
    }
  };

  // ── Delete (only non-standard custom types) ───────────────────────────────
  const STANDARD_CODES = ['RV', 'PV', 'JV', 'DNV', 'CNV', 'BV'];
  const isStandard = (row) => STANDARD_CODES.includes(row.code);

  const confirmDelete = async () => {
    const row = confirmModal.row;
    setConfirmModal({ isOpen: false, row: null });
    if (!row) return;
    try {
      await apiClient.delete(`/api/voucher-types/${row.id}`);
      setEntries(prev => prev.filter(r => r.id !== row.id));
      showAlert('success', 'Deleted!', `"${row.name}" has been deleted.`);
    } catch (err) {
      showAlert('danger', 'Delete Failed', err.message);
    }
  };

  const columns = [
    { key: 'code', label: 'Code' },
    { key: 'name', label: 'Voucher Type Name' },
    { key: 'description', label: 'Description' },
  ];

  const filteredEntries = entries.filter(row => {
    if (!searchText) return true;
    const q = searchText.toLowerCase();
    return (
      (row.name?.toLowerCase() || '').includes(q) ||
      (row.code?.toLowerCase() || '').includes(q) ||
      (row.description?.toLowerCase() || '').includes(q)
    );
  });

  return (
    <div className="module-container">
      <AlertModal
        show={alertModal.show} type={alertModal.type}
        title={alertModal.title} message={alertModal.message}
        onClose={closeAlert}
      />
      <ConfirmModal
        isOpen={confirmModal.isOpen}
        title="Delete Voucher Type"
        message={`Are you sure you want to delete "${confirmModal.row?.name}" (${confirmModal.row?.code})? This cannot be undone.`}
        type="danger" confirmLabel="Yes, Delete" cancelLabel="Cancel"
        onConfirm={confirmDelete}
        onClose={() => setConfirmModal({ isOpen: false, row: null })}
      />

      <div className="form-section" style={{ paddingTop: 0 }}>
        <TableControls
          hideAdd hideEntries hideExport={false} hidePrint
          searchValue={searchText} onSearchChange={setSearchText}
          data={entries} columns={columns} title="Voucher_Types"
          extraControls={
            <form onSubmit={handleAdd} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <input
                type="text"
                value={newCode}
                onChange={e => setNewCode(e.target.value)}
                placeholder="Code (e.g. PV)"
                maxLength={10}
                style={{
                  height: '38px', border: '1px solid #cbd5e1', borderRadius: '4px',
                  padding: '0 10px', fontSize: '13px', outline: 'none', width: '100px',
                  textTransform: 'uppercase',
                }}
              />
              <input
                type="text"
                value={newName}
                onChange={e => setNewName(e.target.value)}
                placeholder="Voucher type name"
                style={{
                  height: '38px', border: '1px solid #cbd5e1', borderRadius: '4px',
                  padding: '0 10px', fontSize: '13px', outline: 'none', minWidth: '220px',
                }}
              />
              <Button type="submit" variant="primary" disabled={adding}>
                {adding ? 'Adding…' : '+ Add New'}
              </Button>
            </form>
          }
        />

        <p style={{ fontSize: '12px', color: '#64748b', margin: '4px 0 12px' }}>
          The 6 standard types (RV, PV, JV, DNV, CNV, BV) are seeded automatically and cannot be
          deleted — use the toggle to deactivate them. Custom types can be deleted.
          This list feeds the <strong>Voucher Tagging</strong> dropdowns in FEE CONFIG.
        </p>

        <div className="data-table-wrap" style={{ marginTop: 0 }}>
          <div className="data-table-container" style={{ maxHeight: '440px', overflowY: 'auto' }}>
            <table className="data-table" style={{ minWidth: '600px' }}>
              <thead>
                <tr>
                  <th style={{ width: '90px' }}>Code</th>
                  <th style={{ width: '200px' }}>Name</th>
                  <th>Description</th>
                  <th style={{ width: '90px', textAlign: 'center' }}>Active</th>
                  <th style={{ width: '80px', textAlign: 'center' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', padding: '40px 14px', color: '#64748b' }}>
                      Loading…
                    </td>
                  </tr>
                ) : filteredEntries.length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', padding: '40px 14px', color: '#64748b' }}>
                      {searchText ? 'No entries match your search.' : 'No voucher types found.'}
                    </td>
                  </tr>
                ) : (
                  filteredEntries.map((row, index) => (
                    <tr key={row.id} style={{ background: index % 2 === 0 ? 'var(--white)' : '#f8fafc' }}>
                      <td style={{ padding: '10px 14px', fontWeight: 700, color: 'var(--primary)' }}>
                        {row.code || '—'}
                      </td>
                      <td style={{ padding: '10px 14px', fontWeight: 600, color: '#1e293b' }}>
                        {row.name}
                        {isStandard(row) && (
                          <span style={{
                            marginLeft: '6px', fontSize: '10px', background: '#e0f2fe',
                            color: '#0369a1', padding: '1px 5px', borderRadius: '3px', fontWeight: 500,
                          }}>standard</span>
                        )}
                      </td>
                      <td style={{ padding: '10px 14px', color: '#64748b', fontSize: '12.5px' }}>
                        {row.description || '—'}
                      </td>
                      <td style={{ padding: '10px 14px', textAlign: 'center' }}>
                        <button
                          type="button"
                          title={row.is_active ? 'Click to deactivate' : 'Click to activate'}
                          onClick={() => handleToggle(row)}
                          style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
                        >
                          {row.is_active
                            ? <ToggleRight size={22} color="var(--primary)" />
                            : <ToggleLeft size={22} color="#94a3b8" />
                          }
                        </button>
                      </td>
                      <td style={{ padding: '10px 14px', textAlign: 'center' }}>
                        {isStandard(row) ? (
                          <span style={{ fontSize: '11px', color: '#94a3b8' }}>—</span>
                        ) : (
                          <TableDeleteButton
                            title={`Delete ${row.name}`}
                            onClick={() => setConfirmModal({ isOpen: true, row })}
                          />
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

export default VoucherTypesTab;
