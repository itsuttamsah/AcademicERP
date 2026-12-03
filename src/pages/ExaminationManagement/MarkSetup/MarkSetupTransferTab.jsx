import React, { useState, useEffect, useCallback } from 'react';
import apiClient from '@/utils/apiClient';
import TableControls from '@/components/TableControls';
import DataTable from '@/components/DataTable';
import NepaliDate from 'nepali-date-converter';
import AlertModal from '@/components/AlertModal';
import SearchableSelect from '@/components/SearchableSelect';
const MarkSetupTransferTab = () => {
  const [examTypes, setExamTypes] = useState([]);
  const [fromExam, setFromExam] = useState('');
  const [toExam, setToExam] = useState('');
  const [transferLogs, setTransferLogs] = useState([]);

  const [searchTerm, setSearchTerm] = useState('');
  const [entries, setEntries] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [modal, setModal] = useState({ show: false, title: '', message: '', type: 'success' });
  const [showTransferConfirm, setShowTransferConfirm] = useState(false);

  // Conversion helper: AD to BS
  const adToBs = (adStr) => {
    if (!adStr) return '';
    try {
      const date = new Date(adStr);
      if (isNaN(date.getTime())) return '';
      const nd = new NepaliDate(date);
      return nd.format('YYYY-MM-DD');
    } catch (e) {
      return adStr.substring(0, 10);
    }
  };

  const fetchLogs = useCallback(async () => {
    try {
      const data = await apiClient.get('/api/mark-setups/transfer');
      setTransferLogs(data || []);
    } catch (err) { console.error(err); }
  }, []);

  useEffect(() => {
    const fetchExamTypes = async () => {
      try {
        const data = await apiClient.get('/api/exam-types');
        setExamTypes(data || []);
      } catch (err) { console.error(err); }
    };
    fetchExamTypes();
    fetchLogs();
  }, [fetchLogs]);

  // Columns definition (Removed ACTION to prevent duplicate headers)
  const columns = [
    { key: 'sn', label: 'S.NO.', width: 80, align: 'center', render: (_, idx) => (currentPage - 1) * entries + idx + 1 },
    { key: 'from_exam', label: 'FROM EXAM' },
    { key: 'to_exam', label: 'TO EXAM' },
    { key: 'transfer_date', label: 'TRANSFER DATE', align: 'center', render: (row) => adToBs(row.transfer_date) }
  ];

  const handleTransfer = () => {
    if (!fromExam || !toExam) {
      setModal({ show: true, title: 'Missing Info', message: 'Please select both From and To Examination types.', type: 'danger' });
      return;
    }
    if (fromExam === toExam) {
      setModal({ show: true, title: 'Invalid Selection', message: 'From and To examinations cannot be the same.', type: 'danger' });
      return;
    }
    setShowTransferConfirm(true);
  };

  const transferMarkSetup = async () => {
    try {
      await apiClient.post('/api/mark-setups/transfer', { fromExam, toExam });
      setModal({ show: true, title: 'Success', message: 'Mark setup transferred successfully!', type: 'success' });
      setFromExam('');
      setToExam('');
      fetchLogs();
    } catch (err) {
      setModal({ show: true, title: 'Transfer Failed', message: err.message || 'Failed to transfer mark setup.', type: 'danger' });
    }
  };

  return (
    <div className="tab-content tab-content--flush animate-fadeIn">

      {/* Top Controls Container */}
      <div className="form-section-flat" style={{
        display: 'flex',
        alignItems: 'flex-end',
        gap: '20px',
      }}>
        <div style={{ flex: 1, maxWidth: '280px' }}>
          <label style={{ display: 'block', fontSize: '13px', color: 'var(--text-mid)', marginBottom: '8px', fontWeight: '500' }}>
            From Exam Type
          </label>
          <SearchableSelect
            options={examTypes.map(e => ({ value: String(e.id), label: e.name }))}
            value={String(fromExam)}
            onChange={setFromExam}
            placeholder="Select From Exam Type"
          />
        </div>

        <div style={{ flex: 1, maxWidth: '280px' }}>
          <label style={{ display: 'block', fontSize: '13px', color: 'var(--text-mid)', marginBottom: '8px', fontWeight: '500' }}>
            To Exam Type
          </label>
          <SearchableSelect
            options={examTypes.map(e => ({ value: String(e.id), label: e.name }))}
            value={String(toExam)}
            onChange={setToExam}
            placeholder="Select To Exam Type"
          />
        </div>

        <button
          onClick={handleTransfer}
          style={{
            padding: '0 24px',
            backgroundColor: 'var(--primary)',
            color: '#fff',
            border: 'none',
            borderRadius: '2px',
            fontSize: '13px',
            fontWeight: '600',
            cursor: 'pointer',
            height: '34px',
            transition: 'opacity 0.2s'
          }}
          onMouseOver={e => e.target.style.opacity = '0.9'}
          onMouseOut={e => e.target.style.opacity = '1'}
        >
          Transfer
        </button>
      </div>

      <TableControls
        hideAdd={true}
        searchValue={searchTerm}
        onSearchChange={setSearchTerm}
        showEntries={entries}
        onEntriesChange={setEntries}
        data={transferLogs}
        columns={columns}
        title="Mark_Setup_Transfer_Logs"
      />

      <DataTable
        columns={columns}
        rows={transferLogs.filter(log => {
          const s = searchTerm.toLowerCase();
          return (log.from_exam || '').toLowerCase().includes(s) || (log.to_exam || '').toLowerCase().includes(s);
        })}
        showActions={false}
      />

      <AlertModal
        show={showTransferConfirm}
        title="Confirm Mark Setup Transfer"
        message="Are you sure you want to transfer the mark setup? Existing setups in the target exam will be overwritten."
        type="info"
        confirmText="Transfer"
        cancelText="Cancel"
        showCancel
        onConfirm={transferMarkSetup}
        onClose={() => setShowTransferConfirm(false)}
      />

      <AlertModal
        show={modal.show}
        title={modal.title}
        message={modal.message}
        type={modal.type}
        onClose={() => setModal(prev => ({ ...prev, show: false }))}
      />
    </div>
  );
};

export default MarkSetupTransferTab;
