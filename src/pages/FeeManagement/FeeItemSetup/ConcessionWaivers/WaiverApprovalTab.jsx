import React, { useState, useEffect } from 'react';
import { Check, X } from 'lucide-react';
import TableControls from '@/components/TableControls';
import DataTable from '@/components/DataTable';
import AlertModal from '@/components/AlertModal';
import { BS_MONTH_NAMES } from '@/utils/bsDateUtils';
import SearchableSelect from '@/components/SearchableSelect';
import { apiClient } from '@/utils/apiClient';

const formatMonth = (value) => {
  if (!value || value === 'All') return 'All months';
  const index = Number(value) - 1;
  return BS_MONTH_NAMES[index] || value;
};

const WaiverApprovalTab = () => {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(false);
  const [filterStatus, setFilterStatus] = useState('pending'); // 'pending', 'approved', 'rejected', 'all'
  
  const [entries, setEntries] = useState(10);
  const [searchText, setSearchText] = useState('');

  const [alertModal, setAlertModal] = useState({ show: false, type: 'success', title: '', message: '' });
  const showAlert = (type, title, message) => setAlertModal({ show: true, type, title, message });
  const closeAlert = () => setAlertModal((prev) => ({ ...prev, show: false }));

  useEffect(() => {
    fetchApplications();
  }, [filterStatus]);

  const fetchApplications = async () => {
    setLoading(true);
    try {
      const params = filterStatus !== 'all' ? { status: filterStatus } : undefined;
      const data = await apiClient.get('/api/concessions/applications', { params });
      setApplications(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
      setApplications([]);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateStatus = async (id, newStatus) => {
    try {
      await apiClient.put(`/api/concessions/applications/${id}/status`, { status: newStatus });
      showAlert('success', 'Status Updated', `Waiver application marked as ${newStatus}.`);
      fetchApplications();
    } catch (err) {
      showAlert('danger', 'Error', err.message || 'Failed to update status.');
    }
  };

  const filteredRows = applications.filter((a) => {
    if (!searchText) return true;
    const lower = searchText.toLowerCase();
    return (
      (a.student_name && a.student_name.toLowerCase().includes(lower)) ||
      (a.registration_no && a.registration_no.toLowerCase().includes(lower)) ||
      (a.category_name && a.category_name.toLowerCase().includes(lower))
    );
  });
  
  const paginatedRows = entries === 'All' ? filteredRows : filteredRows.slice(0, Number(entries));

  const exportColumns = [
    { key: 'sno', label: 'S.No.' },
    { key: 'registration_no', label: 'ADM.NO.' },
    { key: 'student_name', label: 'Student Name' },
    { key: 'class_section', label: 'Class/Sec' },
    { key: 'adjustment_type', label: 'Type' },
    { key: 'category_name', label: 'Adjustment Category' },
    { key: 'fee_item_name', label: 'Fee Item' },
    { key: 'waiver_value', label: 'Value' },
    { key: 'status', label: 'Status' }
  ];
  
  const exportRows = filteredRows.map((a, i) => ({
    sno: i + 1,
    registration_no: a.registration_no || '—',
    student_name: a.student_name || '—',
    class_section: `${a.class_name || ''} ${a.section_name ? '- ' + a.section_name : ''}`,
    category_name: a.category_name || '—',
    adjustment_type: a.adjustment_type === 'waiver' ? 'Bill Waiver' : 'Concession',
    fee_item_name: a.fee_item_name || '—',
    waiver_value: a.waiver_type === 'percentage' ? `${a.waiver_value}%` : `Rs. ${a.waiver_value}`,
    status: a.status.toUpperCase()
  }));

  const tableColumns = [
    {
      key: 'student',
      label: 'Student Details',
      width: 220,
      render: (a) => <><div style={{ fontWeight: 600, color: 'var(--primary-dark)' }}>{a.student_name}</div><div style={{ fontSize: '12px', color: '#64748b' }}>ADM: {a.registration_no} | Class: {a.class_name} {a.section_name}</div></>
    },
    {
      key: 'adjustment',
      label: 'Adjustment Details',
      width: 260,
      render: (a) => <><div style={{ fontWeight: 600, color: a.adjustment_type === 'waiver' ? '#b45309' : '#15803d' }}>{a.adjustment_type === 'waiver' ? 'Bill Waiver' : 'Concession'}</div><div style={{ fontSize: '12px', color: '#64748b' }}>{a.bill_id ? `Bill ID: ${a.bill_id}` : 'Recurring billing adjustment'}</div><div style={{ fontWeight: 500 }}>{a.category_name}</div><div style={{ fontSize: '12px', color: '#64748b' }}>Item: {a.fee_item_name}</div></>
    },
    {
      key: 'value',
      label: 'Amount/Percent',
      width: 120,
      render: (a) => <span style={{ fontWeight: 600, color: a.waiver_type === 'percentage' ? '#0284c7' : '#16a34a' }}>{a.waiver_type === 'percentage' ? `${a.waiver_value}%` : `Rs. ${a.waiver_value}`}</span>
    },
    { key: 'period', label: 'Period', width: 100, render: (a) => formatMonth(a.applied_month) },
    { key: 'remarks', label: 'Remarks', render: (a) => a.remarks || '—' },
    {
      key: 'status',
      label: 'Status',
      width: 100,
      align: 'center',
      render: (a) => <span style={{ display: 'inline-block', padding: '4px 10px', borderRadius: '12px', fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', background: a.status === 'approved' ? '#dcfce7' : a.status === 'rejected' ? '#fee2e2' : '#fef9c3', color: a.status === 'approved' ? '#16a34a' : a.status === 'rejected' ? '#dc2626' : '#ca8a04' }}>{a.status}</span>
    },
    {
      key: 'action',
      label: 'Action',
      width: 120,
      align: 'center',
      render: (a) => a.status === 'pending' ? <div style={{ display: 'flex', gap: '8px', justifyContent: 'center' }}><button type="button" onClick={() => handleUpdateStatus(a.id, 'approved')} style={{ width: '32px', height: '32px', borderRadius: '4px', background: '#dcfce7', color: '#16a34a', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }} title="Approve"><Check size={18} /></button><button type="button" onClick={() => handleUpdateStatus(a.id, 'rejected')} style={{ width: '32px', height: '32px', borderRadius: '4px', background: '#fee2e2', color: '#dc2626', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }} title="Reject"><X size={18} /></button></div> : <span style={{ fontSize: '12px', color: '#94a3b8' }}>Processed</span>
    }
  ];

  return (
    <>
      <AlertModal show={alertModal.show} type={alertModal.type} title={alertModal.title} message={alertModal.message} onClose={closeAlert} />
      
      <div className="form-section">
        <TableControls
          showEntries={entries}
          onEntriesChange={setEntries}
          searchValue={searchText}
          onSearchChange={setSearchText}
          extraControls={
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', width: '190px' }}>
              <label htmlFor="approval-status-filter" style={{ fontSize: '13px', color: '#475569', fontWeight: 600, whiteSpace: 'nowrap' }}>Status</label>
              <div style={{ flex: 1 }}>
                <SearchableSelect
                  id="approval-status-filter"
                  options={[
                    { value: 'pending', label: 'Pending' },
                    { value: 'approved', label: 'Approved' },
                    { value: 'rejected', label: 'Rejected' },
                    { value: 'all', label: 'All' }
                  ]}
                  value={filterStatus}
                  onChange={setFilterStatus}
                  placeholder="Status"
                />
              </div>
            </div>
          }
          data={exportRows}
          columns={exportColumns}
          title={`Adjustment_Applications_${filterStatus}`}
        />

        <DataTable
          className="approval-queue-table"
          columns={tableColumns}
          rows={paginatedRows}
          rowKey="id"
          showActions={false}
          showFooter={false}
          stickyHeader
          maxHeight="440px"
          loading={loading}
          emptyMessage={`No ${filterStatus !== 'all' ? filterStatus : ''} applications found.`}
        />
      </div>
    </>
  );
};

export default WaiverApprovalTab;
