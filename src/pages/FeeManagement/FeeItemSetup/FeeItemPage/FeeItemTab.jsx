import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import TableControls from '@/components/TableControls';
import DataTable from '@/components/DataTable';
import AlertModal from '@/components/AlertModal';
import ConfirmModal from '@/components/ConfirmModal';
import { apiClient } from '@/utils/apiClient';

const FeeItemTab = () => {
  const navigate = useNavigate();
  const [entries, setEntries] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [searchText, setSearchText] = useState('');
  const [feeItemRows, setFeeItemRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const controlsRowRef = useRef(null);

  useEffect(() => {
    const element = controlsRowRef.current;
    if (!element) return undefined;
    const updateHeight = () => {
      document.documentElement.style.setProperty(
        '--classsetup-controls-height',
        `${element.offsetHeight}px`,
      );
    };
    updateHeight();
    const observer = new ResizeObserver(updateHeight);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // ── Alert modal state ──────────────────────────────────────────────────────
  const [alertModal, setAlertModal] = useState({ show: false, type: 'success', title: '', message: '' });
  const showAlert = (type, title, message) => setAlertModal({ show: true, type, title, message });
  const closeAlert = () => setAlertModal((prev) => ({ ...prev, show: false }));

  // ── Confirm modal state ────────────────────────────────────────────────────
  const [confirmModal, setConfirmModal] = useState({ isOpen: false, row: null });

  const fetchFeeItems = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiClient.get('/api/fee-items');
      const mapped = (Array.isArray(data) ? data : []).map((item) => ({
        id: item.id,
        orderNo: item.order_no,
        name: item.fee_head_name,
        printName: item.print_name || '—',
        headFor: item.head_for || '—',
        ledger: item.ledger_name || '—',
        ledgerGroup: item.group_name || '—',
        productTag: item.product_tag || '—',
        scholarship: item.scholarship_applicable ? 'Yes' : 'No',
        isActive: item.is_active === undefined ? true : Boolean(item.is_active),
        statusText: (item.is_active === undefined || item.is_active) ? 'Active' : 'Inactive'
      }));
      setFeeItemRows(mapped);
    } catch (err) {
      setError(err.message || 'Failed to load fee items');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchFeeItems();
  }, [fetchFeeItems]);

  // Called after user confirms deletion in ConfirmModal
  const confirmDelete = async () => {
    const row = confirmModal.row;
    setConfirmModal({ isOpen: false, row: null });
    if (!row) return;
    try {
      await apiClient.delete(`/api/fee-items/${row.id}`);
      setFeeItemRows((prev) => prev.filter((r) => r.id !== row.id));
      showAlert('success', 'Deleted!', `"${row.name}" has been deleted successfully.`);
    } catch (err) {
      showAlert('danger', 'Delete Failed', err.message || 'Failed to delete fee item.');
    }
  };

  const columns = [
    { key: 'orderNo', label: 'Order No.', width: 90 },
    { key: 'name', label: 'Name', width: 220 },
    { key: 'printName', label: 'Print Name', width: 180 },
    { key: 'headFor', label: 'Head', width: 180 },
    { key: 'ledger', label: 'Ledger', width: 180 },
    { key: 'ledgerGroup', label: 'Ledger Group', width: 180 },
    { key: 'productTag', label: 'Product Tag', width: 160 },
    { key: 'scholarship', label: 'Scholarship Applicable?', width: 180 },
    {
      key: 'isActive',
      label: 'Active',
      width: 100,
      render: (row) => (
        <span className={`status-badge ${row.isActive ? 'active' : 'inactive'}`}>
          {row.isActive ? 'Active' : 'Inactive'}
        </span>
      )
    }
  ];

  const exportColumns = [
    { key: 'orderNo', label: 'Order No.' },
    { key: 'name', label: 'Name' },
    { key: 'printName', label: 'Print Name' },
    { key: 'headFor', label: 'Head' },
    { key: 'ledger', label: 'Ledger' },
    { key: 'ledgerGroup', label: 'Ledger Group' },
    { key: 'productTag', label: 'Product Tag' },
    { key: 'scholarship', label: 'Scholarship Applicable?' },
    { key: 'statusText', label: 'Active' }
  ];

  const filteredRows = feeItemRows.filter((row) => {
    if (!searchText) return true;
    const q = searchText.toLowerCase();
    return (
      String(row.orderNo ?? '').toLowerCase().includes(q) ||
      (row.name ?? '').toLowerCase().includes(q) ||
      (row.printName ?? '').toLowerCase().includes(q) ||
      (row.headFor ?? '').toLowerCase().includes(q) ||
      (row.ledger ?? '').toLowerCase().includes(q) ||
      (row.ledgerGroup ?? '').toLowerCase().includes(q) ||
      (row.productTag ?? '').toLowerCase().includes(q) ||
      (row.scholarship ?? '').toLowerCase().includes(q) ||
      (row.isActive ? 'active' : 'inactive').includes(q)
    );
  });

  const perPage = entries === 'All' ? filteredRows.length || 1 : Number(entries) || 10;
  const totalPages = entries === 'All' ? 1 : Math.max(1, Math.ceil(filteredRows.length / perPage));
  const displayedRows = entries === 'All'
    ? filteredRows
    : filteredRows.slice((currentPage - 1) * perPage, currentPage * perPage);

  return (
    <div className="module-container">
      {/* Alert Modal */}
      <AlertModal
        show={alertModal.show}
        type={alertModal.type}
        title={alertModal.title}
        message={alertModal.message}
        onClose={closeAlert}
      />

      {/* Confirm Delete Modal */}
      <ConfirmModal
        isOpen={confirmModal.isOpen}
        title="Delete Fee Item"
        message={`Are you sure you want to delete "${confirmModal.row?.name}"? This action cannot be undone.`}
        type="danger"
        confirmLabel="Yes, Delete"
        cancelLabel="Cancel"
        onConfirm={confirmDelete}
        onClose={() => setConfirmModal({ isOpen: false, row: null })}
      />

      <div className="form-section" style={{ paddingTop: 0 }}>
        <div ref={controlsRowRef} className="fee-item-controls-sticky">
          <TableControls
            showEntries={entries}
            onEntriesChange={(val) => { setEntries(val); setCurrentPage(1); }}
            searchValue={searchText}
            onSearchChange={(val) => { setSearchText(val); setCurrentPage(1); }}
            data={filteredRows}
            columns={exportColumns}
            title="Fee_Item_List"
            addButtonLabel="Add Fee Item"
            onAddClick={() => navigate('/fee-management/fee-item/new')}
          />
        </div>

        {error && (
          <div style={{ color: '#dc2626', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '6px', padding: '10px 14px', marginBottom: '12px', fontSize: '14px' }}>
            {error}
          </div>
        )}

        {loading ? (
          <div style={{ textAlign: 'center', padding: '40px 14px', color: '#64748b' }}>
            Loading fee items…
          </div>
        ) : (
          <DataTable
            columns={columns}
            rows={displayedRows}
            onEdit={(row) => navigate(`/fee-management/fee-item/${row.id}/edit`)}
            onDelete={(row) => setConfirmModal({ isOpen: true, row })}
            stickyHeader
            stickyTop="0px"
            maxHeight="calc(82vh - 40px - var(--classsetup-controls-height) - 16px)"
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
    </div>
  );
};

export default FeeItemTab;
