import React, { useState, useEffect } from 'react';
import SearchableSelect from '@/components/SearchableSelect';
import TableControls from '@/components/TableControls';
import DataTable from '@/components/DataTable';
import { BS_MONTH_NAMES } from '@/utils/bsDateUtils';
import { apiClient } from '@/utils/apiClient';

const formatMonth = (value) => {
  if (!value || value === 'All') return 'All months';
  const index = Number(value) - 1;
  return BS_MONTH_NAMES[index] || value;
};

const ConcessionReportTab = () => {
  const [reportData, setReportData] = useState([]);
  const [loading, setLoading] = useState(false);

  const [classSections, setClassSections] = useState([]);
  const [categories, setCategories] = useState([]);
  
  const [selectedClassId, setSelectedClassId] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState('');

  const [entries, setEntries] = useState(10);
  const [searchText, setSearchText] = useState('');

  useEffect(() => {
    fetchDropdownData();
  }, []);

  useEffect(() => {
    fetchReport();
  }, [selectedClassId, selectedCategoryId]);

  const fetchDropdownData = async () => {
    try {
      const [classesArr, sectionsArr, catList] = await Promise.all([
        apiClient.get('/api/classes').catch(() => []),
        apiClient.get('/api/sections').catch(() => []),
        apiClient.get('/api/concessions/categories').catch(() => [])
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

      const categoriesArr = Array.isArray(catList) ? catList : [];
      setCategories([
        { value: '', label: 'All Categories' },
        ...categoriesArr.map(x => ({ value: String(x.id), label: x.name }))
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
      if (selectedCategoryId) {
        params.category_id = selectedCategoryId;
      }

      const data = await apiClient.get('/api/concessions/report', { params });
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
      (r.category_name && r.category_name.toLowerCase().includes(lower)) ||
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
    { key: 'adjustment_type', label: 'Type' },
    { key: 'category_name', label: 'Adjustment Category' },
    { key: 'fee_item_name', label: 'Fee Item' },
    { key: 'waiver_value', label: 'Value' },
    { key: 'applied_month', label: 'Month' },
    { key: 'remarks', label: 'Remarks' }
  ];
  
  const exportRows = filteredRows.map((r, i) => ({
    sno: i + 1,
    registration_no: r.registration_no || '—',
    student_name: r.student_name?.trim() || '—',
    class_name: r.class_name || '—',
    section_name: r.section_name || '—',
    roll_no: r.roll_no || '—',
    category_name: r.category_name || '—',
    adjustment_type: r.adjustment_type === 'waiver' ? 'Bill Waiver' : 'Concession',
    fee_item_name: r.fee_item_name || '—',
    waiver_value: r.waiver_type === 'percentage' ? `${r.waiver_value}%` : `Rs. ${r.waiver_value}`,
    applied_month: formatMonth(r.applied_month),
    remarks: r.remarks || '—'
  }));

  const tableColumns = [
    {
      key: 'student',
      label: 'Student Details',
      width: 220,
      render: (r) => <><div style={{ fontWeight: 600, color: 'var(--primary-dark)' }}>{r.student_name}</div><div style={{ fontSize: '12px', color: '#64748b' }}>ADM: {r.registration_no}</div></>
    },
    {
      key: 'class_roll',
      label: 'Class & Roll',
      width: 150,
      render: (r) => <><div style={{ fontWeight: 500 }}>{r.class_name} {r.section_name ? `- ${r.section_name}` : ''}</div><div style={{ fontSize: '12px', color: '#64748b' }}>Roll: {r.roll_no || '—'}</div></>
    },
    {
      key: 'adjustment',
      label: 'Adjustment Details',
      width: 280,
      render: (r) => <><div style={{ fontWeight: 600, color: r.adjustment_type === 'waiver' ? '#b45309' : '#15803d' }}>{r.adjustment_type === 'waiver' ? 'Bill Waiver' : 'Concession'}</div><div style={{ fontSize: '12px', color: '#64748b' }}>{r.bill_id ? `Bill ID: ${r.bill_id}` : 'Recurring billing adjustment'}</div><div style={{ fontWeight: 500 }}>{r.category_name}</div><div style={{ fontSize: '12px', color: '#64748b' }}>Item: {r.fee_item_name}</div></>
    },
    { key: 'value', label: 'Value', width: 100, render: (r) => r.waiver_type === 'percentage' ? `${r.waiver_value}%` : `Rs. ${r.waiver_value}` },
    { key: 'month', label: 'Month', width: 110, render: (r) => formatMonth(r.applied_month) },
    { key: 'remarks', label: 'Remarks', render: (r) => r.remarks || '—' }
  ];

  const calculateTotalWaiverCount = () => filteredRows.length;

  return (
    <div className="form-section">
      <div className="form-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', marginBottom: '24px', alignItems: 'end' }}>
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
          <label>Adjustment Category Filter</label>
          <SearchableSelect 
            options={categories}
            value={selectedCategoryId}
            onChange={setSelectedCategoryId}
            placeholder="All Categories"
          />
        </div>
      </div>

      <div style={{ display: 'flex', gap: '16px', marginBottom: '24px' }}>
        <div style={{ flex: 1, background: '#f0fdf4', padding: '16px', borderRadius: '8px', border: '1px solid #bbf7d0', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: '13px', color: '#166534', fontWeight: 600, textTransform: 'uppercase', marginBottom: '4px' }}>Total Approved Adjustments</div>
            <div style={{ fontSize: '24px', color: '#15803d', fontWeight: 700 }}>{calculateTotalWaiverCount()}</div>
          </div>
          <div style={{ background: '#dcfce7', width: '40px', height: '40px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#16a34a', fontSize: '20px' }}>
            🏷️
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
        title="Approved_Adjustments_Report"
      />

      <DataTable
        className="adjustment-report-table"
        columns={tableColumns}
        rows={paginatedRows}
        rowKey="id"
        showActions={false}
        showFooter={false}
        stickyHeader
        maxHeight="440px"
        loading={loading}
        emptyMessage="No approved adjustments found matching the criteria."
      />
    </div>
  );
};

export default ConcessionReportTab;
