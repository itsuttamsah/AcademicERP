import React, { useState, useEffect } from 'react';
import SearchableSelect from '@/components/SearchableSelect';
import TableControls from '@/components/TableControls';
import { TableSpinner } from '@/components/ui/Spinner';
import { apiClient } from '@/utils/apiClient';

const FineReportTab = () => {
  const [reportData, setReportData] = useState([]);
  const [loading, setLoading] = useState(false);

  const [classSections, setClassSections] = useState([]);
  const [finesMaster, setFinesMaster] = useState([]);
  
  const [selectedClassId, setSelectedClassId] = useState('');
  const [selectedFineId, setSelectedFineId] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('All');

  const [entries, setEntries] = useState(10);
  const [searchText, setSearchText] = useState('');

  useEffect(() => {
    fetchDropdownData();
  }, []);

  useEffect(() => {
    fetchReport();
  }, [selectedClassId, selectedFineId, selectedStatus]);

  const fetchDropdownData = async () => {
    try {
      const [classesArr, sectionsArr, finesData] = await Promise.all([
        apiClient.get('/api/classes').catch(() => []),
        apiClient.get('/api/sections').catch(() => []),
        apiClient.get('/api/fee-fines/master').catch(() => [])
      ]);

      const combined = [{ value: '', label: 'All Classes' }];

      const sortedClasses = (Array.isArray(classesArr) ? classesArr : []).sort((a, b) => {
        const order = ['Play Group', 'Nursery', 'L.K.G', 'LKG', 'U.K.G', 'UKG', 'Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5', 'Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10', 'Class 11', 'Class 12'];
        return (order.indexOf(a.name) === -1 ? 99 : order.indexOf(a.name)) - (order.indexOf(b.name) === -1 ? 99 : order.indexOf(b.name));
      });
      const sectionAssigns = Array.isArray(sectionsArr) ? sectionsArr : [];

      sortedClasses.forEach(c => {
        const sectionsForClass = sectionAssigns.filter(sa => sa.class_id === c.id);
        if (sectionsForClass.length > 0) {
          sectionsForClass.forEach(sa => {
            combined.push({ value: `${c.id}_${sa.section_id}`, label: `${c.name}-${sa.section_name}` });
          });
        } else {
          combined.push({ value: `${c.id}_`, label: c.name });
        }
      });
      setClassSections(combined);

      const finesList = Array.isArray(finesData) ? finesData : [];
      setFinesMaster([
        { value: '', label: 'All Fines' },
        ...finesList.map(x => ({ value: String(x.id), label: x.name }))
      ]);
    } catch (err) {
      console.error('Error fetching dropdowns:', err);
    }
  };

  const fetchReport = async () => {
    setLoading(true);
    try {
      const params = {};
      if (selectedClassId) {
        const [cId, sId] = selectedClassId.split('_');
        params.class_id = cId;
        if (sId) params.section_id = sId;
      }
      if (selectedFineId) {
        params.fine_id = selectedFineId;
      }
      if (selectedStatus && selectedStatus !== 'All') {
        params.status = selectedStatus;
      }

      const data = await apiClient.get('/api/fee-fines/report', { params });
      setReportData(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Error fetching report:', err);
      setReportData([]);
    } finally {
      setLoading(false);
    }
  };

  const filteredRows = reportData.filter(r => {
    if (!searchText) return true;
    const lower = searchText.toLowerCase();
    return (
      (r.student_name && r.student_name.toLowerCase().includes(lower)) ||
      (r.registration_no && r.registration_no.toLowerCase().includes(lower)) ||
      (r.class_name && r.class_name.toLowerCase().includes(lower)) ||
      (r.fine_name && r.fine_name.toLowerCase().includes(lower)) ||
      (r.roll_no && String(r.roll_no).toLowerCase().includes(lower))
    );
  });
  
  const paginatedRows = entries === 'All' ? filteredRows : filteredRows.slice(0, Number(entries));

  const exportColumns = [
    { key: 'sno', label: 'S.No.' },
    { key: 'registration_no', label: 'ADM.NO.' },
    { key: 'student_name', label: 'Student Name' },
    { key: 'class_name', label: 'Class' },
    { key: 'section_name', label: 'Section' },
    { key: 'roll_no', label: 'Roll No' },
    { key: 'fine_name', label: 'Fine' },
    { key: 'amount', label: 'Amount' },
    { key: 'applied_date', label: 'Applied Date' },
    { key: 'status', label: 'Status' },
    { key: 'remarks', label: 'Remarks' }
  ];
  
  const exportRows = filteredRows.map((r, i) => ({
    sno: i + 1,
    registration_no: r.registration_no || '—',
    student_name: r.student_name?.trim() || '—',
    class_name: r.class_name || '—',
    section_name: r.section_name || '—',
    roll_no: r.roll_no || '—',
    fine_name: r.fine_name || '—',
    amount: r.fine_type === 'Percentage' ? `${r.amount}%` : `Rs. ${r.amount}`,
    applied_date: r.applied_date ? r.applied_date.split('T')[0] : '—',
    status: r.status.toUpperCase(),
    remarks: r.remarks || '—'
  }));

  const headerCellStyle = {
    position: 'sticky', top: 0, background: 'var(--white)', color: '#475569',
    borderBottom: '1px solid #e2e8f0', padding: '12px 14px', textAlign: 'left',
    fontWeight: 600, fontSize: '12px', textTransform: 'uppercase', whiteSpace: 'nowrap'
  };

  const calculateFinesStats = () => {
    let total = 0;
    let paid = 0;
    let unpaid = 0;
    let waived = 0;

    filteredRows.forEach(r => {
      const amt = Number(r.amount) || 0;
      total += amt;
      if (r.status === 'paid') paid += amt;
      else if (r.status === 'unpaid') unpaid += amt;
      else if (r.status === 'waived') waived += amt;
    });

    return { total, paid, unpaid, waived };
  };

  const stats = calculateFinesStats();

  const statusOptions = [
    { value: 'All', label: 'All Statuses' },
    { value: 'unpaid', label: 'Unpaid' },
    { value: 'paid', label: 'Paid' },
    { value: 'waived', label: 'Waived' }
  ];

  return (
    <div className="form-section">
      <div className="form-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', marginBottom: '24px', alignItems: 'end' }}>
        <div className="form-group mb-0">
          <label>Class - Section Filter</label>
          <SearchableSelect 
            options={classSections}
            value={selectedClassId}
            onChange={setSelectedClassId}
            placeholder="All Classes"
          />
        </div>
        <div className="form-group mb-0">
          <label>Fine Type Filter</label>
          <SearchableSelect 
            options={finesMaster}
            value={selectedFineId}
            onChange={setSelectedFineId}
            placeholder="All Fines"
          />
        </div>
        <div className="form-group mb-0">
          <label>Payment Status Filter</label>
          <SearchableSelect 
            options={statusOptions}
            value={selectedStatus}
            onChange={setSelectedStatus}
            placeholder="All Statuses"
          />
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px', marginBottom: '24px' }}>
        <div style={{ background: '#fef2f2', padding: '16px', borderRadius: '8px', border: '1px solid #fee2e2', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: '12px', color: '#991b1b', fontWeight: 600, textTransform: 'uppercase', marginBottom: '4px' }}>Total Fines (Unpaid)</div>
            <div style={{ fontSize: '20px', color: '#b91c1c', fontWeight: 700 }}>Rs. {stats.unpaid.toFixed(2)}</div>
          </div>
          <div style={{ background: '#fee2e2', width: '36px', height: '36px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#dc2626', fontSize: '18px' }}>
            ⚠️
          </div>
        </div>

        <div style={{ background: '#f0fdf4', padding: '16px', borderRadius: '8px', border: '1px solid #dcfce7', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: '12px', color: '#166534', fontWeight: 600, textTransform: 'uppercase', marginBottom: '4px' }}>Total Paid Fines</div>
            <div style={{ fontSize: '20px', color: '#15803d', fontWeight: 700 }}>Rs. {stats.paid.toFixed(2)}</div>
          </div>
          <div style={{ background: '#dcfce7', width: '36px', height: '36px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#16a34a', fontSize: '18px' }}>
            ✅
          </div>
        </div>

        <div style={{ background: '#f8fafc', padding: '16px', borderRadius: '8px', border: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: '12px', color: '#475569', fontWeight: 600, textTransform: 'uppercase', marginBottom: '4px' }}>Total Waived Fines</div>
            <div style={{ fontSize: '20px', color: '#334155', fontWeight: 700 }}>Rs. {stats.waived.toFixed(2)}</div>
          </div>
          <div style={{ background: '#e2e8f0', width: '36px', height: '36px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#475569', fontSize: '18px' }}>
            🛡️
          </div>
        </div>

        <div style={{ background: '#eff6ff', padding: '16px', borderRadius: '8px', border: '1px solid #dbeafe', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: '12px', color: '#1e40af', fontWeight: 600, textTransform: 'uppercase', marginBottom: '4px' }}>Total Fines Levied</div>
            <div style={{ fontSize: '20px', color: '#1d4ed8', fontWeight: 700 }}>Rs. {stats.total.toFixed(2)}</div>
          </div>
          <div style={{ background: '#dbeafe', width: '36px', height: '36px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#2563eb', fontSize: '18px' }}>
            📊
          </div>
        </div>
      </div>

      <TableControls
        showEntries={entries}
        onEntriesChange={setEntries}
        searchValue={searchText}
        onSearchChange={setSearchText}
        data={exportRows}
        columns={exportColumns}
        title="Fines_Report"
      />

      <div className="data-table-wrap" style={{ marginTop: 0 }}>
        <div className="data-table-container" style={{ maxHeight: '440px', overflowY: 'auto' }}>
          <table className="data-table" style={{ minWidth: '1000px' }}>
            <thead>
              <tr>
                <th style={{ ...headerCellStyle, width: '50px', textAlign: 'center' }}>S.No.</th>
                <th style={headerCellStyle}>Student Details</th>
                <th style={headerCellStyle}>Class & Roll</th>
                <th style={headerCellStyle}>Fine Details</th>
                <th style={headerCellStyle}>Amount</th>
                <th style={headerCellStyle}>Applied Date</th>
                <th style={{ ...headerCellStyle, width: '100px', textAlign: 'center' }}>Status</th>
                <th style={headerCellStyle}>Remarks</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <TableSpinner colSpan={8} text="Loading report..." />
              ) : paginatedRows.length === 0 ? (
                <tr><td colSpan={8} style={{ textAlign: 'center', padding: '40px', color: '#64748b' }}>No fine records found matching the criteria.</td></tr>
              ) : (
                paginatedRows.map((r, index) => (
                  <tr key={r.id} style={{ background: index % 2 === 0 ? 'var(--white)' : '#f8fafc' }}>
                    <td style={{ padding: '12px 14px', textAlign: 'center' }}>{index + 1}</td>
                    <td style={{ padding: '12px 14px' }}>
                      <div style={{ fontWeight: 600, color: 'var(--primary-dark)' }}>{r.student_name}</div>
                      <div style={{ fontSize: '12px', color: '#64748b' }}>ADM: {r.registration_no}</div>
                    </td>
                    <td style={{ padding: '12px 14px' }}>
                      <div style={{ fontWeight: 500 }}>{r.class_name} {r.section_name ? `- ${r.section_name}` : ''}</div>
                      <div style={{ fontSize: '12px', color: '#64748b' }}>Roll: {r.roll_no || '—'}</div>
                    </td>
                    <td style={{ padding: '12px 14px' }}>
                      <div style={{ fontWeight: 500 }}>{r.fine_name}</div>
                      <div style={{ fontSize: '12px', color: '#64748b' }}>Type: {r.fine_type}</div>
                    </td>
                    <td style={{ padding: '12px 14px', fontWeight: 600, color: '#0f172a' }}>
                      {r.fine_type === 'Percentage' ? `${r.amount}%` : `Rs. ${r.amount}`}
                    </td>
                    <td style={{ padding: '12px 14px', color: '#475569' }}>{r.applied_date ? r.applied_date.split('T')[0] : '—'}</td>
                    <td style={{ padding: '12px 14px', textAlign: 'center' }}>
                      <span style={{
                        display: 'inline-block', padding: '4px 10px', borderRadius: '12px', fontSize: '11px', fontWeight: 600, textTransform: 'uppercase',
                        background: r.status === 'paid' ? '#dcfce7' : r.status === 'waived' ? '#f1f5f9' : '#fee2e2',
                        color: r.status === 'paid' ? '#16a34a' : r.status === 'waived' ? '#475569' : '#dc2626'
                      }}>
                        {r.status}
                      </span>
                    </td>
                    <td style={{ padding: '12px 14px', color: '#64748b', fontSize: '12px' }}>{r.remarks || '—'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default FineReportTab;
