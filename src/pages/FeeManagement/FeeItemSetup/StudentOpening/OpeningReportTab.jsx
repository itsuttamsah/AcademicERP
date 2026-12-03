import React, { useState, useEffect } from 'react';
import SearchableSelect from '@/components/SearchableSelect';
import TableControls from '@/components/TableControls';
import DataTable from '@/components/DataTable';
import Button from '@/components/ui/Button';
import { apiClient } from '@/utils/apiClient';

const CLASS_ORDER = ['Play Group','Nursery','L.K.G','LKG','U.K.G','UKG','Class 1','Class 2','Class 3','Class 4','Class 5','Class 6','Class 7','Class 8','Class 9','Class 10','Class 11','Class 12'];

const sortByRoll = (rows) => [...rows].sort((a, b) => {
  const rollA = String(a.roll_no ?? '').trim();
  const rollB = String(b.roll_no ?? '').trim();
  if (!rollA && !rollB) return Number(a.student_id) - Number(b.student_id);
  if (!rollA) return 1;
  if (!rollB) return -1;
  return Number(rollA) - Number(rollB) || rollA.localeCompare(rollB, undefined, { numeric: true }) ||
    String(a.student_name || '').localeCompare(String(b.student_name || ''));
});

const OpeningReportTab = ({ academicYear }) => {
  const [reportData, setReportData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [classSections, setClassSections] = useState([]);
  const [feeItems, setFeeItems] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [selectedFeeItemId, setSelectedFeeItemId] = useState('');
  const [entries, setEntries] = useState(10);
  const [searchText, setSearchText] = useState('');

  useEffect(() => {
    const load = async () => {
      try {
        const [classesArr, sectionsArr, fiData] = await Promise.all([
          apiClient.get('/api/classes').catch(() => []),
          apiClient.get('/api/sections/assignments').catch(() => []),
          apiClient.get('/api/fee-items').catch(() => []),
        ]);
        const fiArr = Array.isArray(fiData) ? fiData : (fiData?.items || []);

        const sorted = (Array.isArray(classesArr) ? classesArr : []).sort((a, b) => {
          const ai = CLASS_ORDER.indexOf(a.name), bi = CLASS_ORDER.indexOf(b.name);
          return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
        });
        const combined = [{ value: '', label: 'All Classes' }];
        sorted.forEach(c => {
          const secs = (Array.isArray(sectionsArr) ? sectionsArr : []).filter(sa => sa.class_id === c.id);
          if (secs.length > 0) secs.forEach(sa => combined.push({ value: `${c.id}_${sa.section_id}`, label: `${c.name} - ${sa.section_name}` }));
          else combined.push({ value: `${c.id}_`, label: c.name });
        });
        setClassSections(combined);
        setFeeItems([{ value: '', label: 'All Fee Items' }, ...fiArr.map(f => ({ value: String(f.id), label: f.fee_head_name }))]);
      } catch {}
    };
    load();
  }, []);

  const fetchReport = async () => {
    setLoading(true);
    try {
      const params = {};
      if (academicYear) params.academic_year = academicYear;
      if (selectedClassId) {
        const [cId, sId] = selectedClassId.split('_');
        params.class_id = cId;
        if (sId && sId !== 'null') params.section_id = sId;
      }
      if (selectedFeeItemId) {
        params.fee_item_id = selectedFeeItemId;
      }
      const data = await apiClient.get('/api/student-opening', { params });
      setReportData(sortByRoll(Array.isArray(data) ? data : []));
    } catch { 
      setReportData([]); 
    } finally { 
      setLoading(false); 
    }
  };

  useEffect(() => {
    fetchReport();
  }, [selectedClassId, selectedFeeItemId, academicYear]);

  // Filter & paginate
  const filtered = reportData.filter(r => {
    const q = searchText.toLowerCase();
    return !q || (r.student_name || '').toLowerCase().includes(q)
      || (r.registration_no || '').toLowerCase().includes(q)
      || (r.fee_item_name || '').toLowerCase().includes(q)
      || (r.class_name || '').toLowerCase().includes(q);
  });
  const paginated = filtered.slice(0, entries === 'all' ? filtered.length : Number(entries));

  const exportRows = filtered.map(r => ({
    'Student': r.student_name,
    'Reg. No.': r.registration_no,
    'Class': r.class_name + (r.section_name ? `-${r.section_name}` : ''),
    'Fee Item': r.fee_item_name,
    'Opening Amount': r.opening_amount,
    'Remarks': r.remarks || '',
    'Date': new Date(r.created_at).toLocaleDateString(),
  }));
  const exportColumns = ['Student','Reg. No.','Class','Fee Item','Opening Amount','Remarks','Date'];

  const tableColumns = [
    { key: 'student_name', label: 'Student Name', render: row => row.student_name },
    { key: 'registration_no', label: 'Reg. No.', width: 120, align: 'center', render: row => row.registration_no },
    { key: 'class_name', label: 'Class', width: 120, align: 'center', render: row => `${row.class_name || ''}${row.section_name ? `-${row.section_name}` : ''}` },
    { key: 'fee_item_name', label: 'Fee Item', render: row => row.fee_item_name || <span style={{ color: '#94a3b8', fontStyle: 'italic' }}>General Opening Balance</span> },
    { key: 'opening_amount', label: 'Opening Amount', width: 160, align: 'right', render: row => <span style={{ fontWeight: 700, color: '#0f766e' }}>Rs. {Number(row.opening_amount).toLocaleString('en-NP', { minimumFractionDigits: 2 })}</span> },
    { key: 'remarks', label: 'Remarks', render: row => row.remarks || '—' },
    { key: 'date', label: 'Date', width: 110, align: 'center', render: row => row.opening_date || new Date(row.created_at).toLocaleDateString() }
  ];

  return (
    <div className="form-section">
      {/* Filter Row */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: '16px', alignItems: 'end', marginBottom: 0 }}>
        <div className="form-group">
          <label>Class - Section</label>
          <SearchableSelect options={classSections} value={selectedClassId} onChange={setSelectedClassId} placeholder="All Classes - Sections" />
        </div>
        <div className="form-group">
          <label>Fee Item</label>
          <SearchableSelect options={feeItems} value={selectedFeeItemId} onChange={setSelectedFeeItemId} placeholder="All Fee Items" />
        </div>
        <div>
          <Button type="button" variant="outline" onClick={fetchReport} style={{ height: '36px' }}>
            Refresh
          </Button>
        </div>
      </div>

      <TableControls
        showEntries={entries}
        onEntriesChange={setEntries}
        searchValue={searchText}
        onSearchChange={setSearchText}
        data={exportRows}
        columns={exportColumns}
        title="Student_Opening_Balance_Report"
      />

      <DataTable
        className="student-opening-report-table"
        columns={tableColumns}
        rows={paginated}
        rowKey="id"
        showActions={false}
        showFooter={false}
        stickyHeader
        maxHeight="500px"
        loading={loading}
        emptyMessage={reportData.length === 0 ? 'No opening balances have been entered yet.' : 'No records match the current filters.'}
      />

      {/* Summary */}
      {!loading && filtered.length > 0 && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '12px', gap: '24px' }}>
          <span style={{ fontSize: '13px', color: '#64748b' }}>
            Showing <strong>{paginated.length}</strong> of <strong>{filtered.length}</strong> records
          </span>
          <span style={{ fontSize: '13px', fontWeight: 700, color: '#0f766e' }}>
            Total: Rs. {filtered.reduce((sum, r) => sum + Number(r.opening_amount || 0), 0).toLocaleString('en-NP', { minimumFractionDigits: 2 })}
          </span>
        </div>
      )}
    </div>
  );
};

export default OpeningReportTab;
