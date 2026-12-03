import React, { useState, useEffect } from 'react';
import SearchableSelect from '@/components/SearchableSelect';
import TableControls from '@/components/TableControls';
import DataTable from '@/components/DataTable';
import { useSchedule } from '@/context/ScheduleContext';
import apiClient from '@/utils/apiClient';

const DiscountReportTab = ({ academicYearId }) => {
  const { selectedYearObj } = useSchedule();
  const reportAcademicYearId = academicYearId || selectedYearObj?.id;
  // Data
  const [reportData, setReportData] = useState([]);
  const [loading, setLoading] = useState(false);

  // Filters
  const [classSections, setClassSections] = useState([]);
  const [discounts, setDiscounts] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [selectedDiscountId, setSelectedDiscountId] = useState('');

  // Table controls
  const [entries, setEntries] = useState(10);
  const [searchText, setSearchText] = useState('');

  // Fetch dropdown data on mount
  useEffect(() => {
    fetchDropdownData();
  }, []);

  // Auto-fetch report on filter change
  useEffect(() => {
    fetchReport();
  }, [selectedClassId, selectedDiscountId, reportAcademicYearId]);

  const fetchDropdownData = async () => {
    try {
      const [classesArr, sectionsArr, d] = await Promise.all([
        apiClient.get('/api/classes').catch(() => []),
        apiClient.get('/api/sections').catch(() => []),
        apiClient.get('/api/discounts').catch(() => [])
      ]);

      const combined = [{ value: '', label: 'All Classes' }];

      const sortedClasses = (Array.isArray(classesArr) ? classesArr : []).sort((a, b) => {
        const order = ['Play Group', 'Nursery', 'LKG', 'UKG', 'Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5', 'Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10', 'Class 11', 'Class 12'];
        return (order.indexOf(a.name) === -1 ? 99 : order.indexOf(a.name)) - (order.indexOf(b.name) === -1 ? 99 : order.indexOf(b.name));
      });

      const sectionAssigns = Array.isArray(sectionsArr) ? sectionsArr : [];

      sortedClasses.forEach(c => {
        const sectionsForClass = sectionAssigns.filter(sa => sa.class_id === c.id);
        if (sectionsForClass.length > 0) {
          sectionsForClass.forEach(sa => {
            combined.push({
              value: `${c.id}_${sa.section_id}`,
              label: `${c.name}-${sa.section_name}`
            });
          });
        } else {
          combined.push({
            value: `${c.id}_`,
            label: c.name
          });
        }
      });
      setClassSections(combined);

      const discountList = Array.isArray(d) ? d : [];
      setDiscounts([
        { value: '', label: 'All Discounts' },
        ...discountList.map(x => ({ value: String(x.id), label: x.name }))
      ]);
    } catch (err) {
      console.error('Error fetching dropdowns:', err);
    }
  };

  const fetchReport = async () => {
    if (!reportAcademicYearId) return;
    setLoading(true);
    try {
      const params = new URLSearchParams({ academic_year_id: String(reportAcademicYearId) });
      if (selectedClassId) {
        const [cId, sId] = selectedClassId.split('_');
        params.set('class_id', cId);
        if (sId) params.set('section_id', sId);
      }
      if (selectedDiscountId) {
        params.set('discount_id', selectedDiscountId);
      }

      const data = await apiClient.get(`/api/discounts/discount-report?${params.toString()}`);
      setReportData(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Error fetching report:', err);
      setReportData([]);
    } finally {
      setLoading(false);
    }
  };

  // Filter and paginate
  const filteredRows = reportData.filter(r => {
    if (!searchText) return true;
    const lower = searchText.toLowerCase();
    return (
      (r.student_name && r.student_name.toLowerCase().includes(lower)) ||
      (r.registration_no && r.registration_no.toLowerCase().includes(lower)) ||
      (r.class_name && r.class_name.toLowerCase().includes(lower)) ||
      (r.discount_name && r.discount_name.toLowerCase().includes(lower)) ||
      (r.roll_no && String(r.roll_no).toLowerCase().includes(lower))
    );
  });
  const paginatedRows = entries === 'All' ? filteredRows : filteredRows.slice(0, Number(entries));

  // Export columns
  const exportColumns = [
    { key: 'sno', label: 'S.No.' },
    { key: 'registration_no', label: 'ADM.NO.' },
    { key: 'student_name', label: 'Student Name' },
    { key: 'class_name', label: 'Class' },
    { key: 'section_name', label: 'Section' },
    { key: 'roll_no', label: 'Roll No' },
    { key: 'discount_name', label: 'Discount' },
    { key: 'discount_code', label: 'Code' },
    { key: 'remarks', label: 'Remarks' }
  ];
  const exportRows = filteredRows.map((r, i) => ({
    sno: i + 1,
    registration_no: r.registration_no || '—',
    student_name: r.student_name?.trim() || '—',
    class_name: r.class_name || '—',
    section_name: r.section_name || '—',
    roll_no: r.roll_no || '—',
    discount_name: r.discount_name || '—',
    discount_code: r.discount_code || '—',
    remarks: r.remarks || '—'
  }));

  const reportColumns = [
    { key: 'sno', label: 'S.No.', width: 50, align: 'center', render: (_, index) => index + 1 },
    { key: 'registration_no', label: 'ADM.NO.', width: 90, render: row => row.registration_no || '—' },
    { key: 'student_name', label: 'Student Name', render: row => row.student_name?.trim() || '—' },
    { key: 'class_name', label: 'Class', width: 110, render: row => row.class_name || '—' },
    { key: 'section_name', label: 'Section', width: 80, render: row => row.section_name || '—' },
    { key: 'roll_no', label: 'Roll No', width: 70, align: 'center', render: row => row.roll_no || '—' },
    { key: 'discount_name', label: 'Discount', render: row => row.discount_name || '—' },
    { key: 'discount_code', label: 'Code', width: 70, render: row => row.discount_code || '—' },
    { key: 'remarks', label: 'Remarks', render: row => row.remarks || '—' }
  ];

  return (
    <div className="form-section discount-report-layout" style={{ display: 'flex', flexDirection: 'column', height: '100%', gap: '0' }}>

      {/* Row 1: filter labels */}
      <div className="discount-report-label-row" style={{ display: 'grid', gridTemplateColumns: '220px 220px', gap: '16px', marginBottom: '5px' }}>
        <label style={{ fontSize: '13px', color: '#475569', fontWeight: 500 }}>Class</label>
        <label style={{ fontSize: '13px', color: '#475569', fontWeight: 500 }}>Discount</label>
      </div>

      {/* Row 2: filter dropdowns */}
      <div className="discount-report-dropdown-row" style={{ display: 'grid', gridTemplateColumns: '220px 220px', gap: '16px', marginBottom: '5px' }}>
        <SearchableSelect options={classSections} value={selectedClassId} onChange={setSelectedClassId} placeholder="All Classes" />
        <SearchableSelect options={discounts} value={selectedDiscountId} onChange={setSelectedDiscountId} placeholder="All Discounts" />
      </div>

      {/* Row 3: entries, search, download, print */}
      <TableControls
        className="discount-report-controls"
        showEntries={entries}
        onEntriesChange={setEntries}
        searchValue={searchText}
        onSearchChange={setSearchText}
        data={exportRows}
        columns={exportColumns}
        title="Discount_Report"
      />

      {/* Row 4: report table */}
      <DataTable
        className="discount-report-table"
        columns={reportColumns}
        rows={paginatedRows}
        rowKey={(row, index) => `${row.student_id}_${row.discount_id}_${index}`}
        showActions={false}
        showFooter={false}
        stickyHeader
        maxHeight="500px"
        loading={loading}
        emptyMessage={reportData.length === 0 ? 'No discount assignments found. Assign discounts to students first.' : 'No results match your search.'}
      />

      {/* Summary Bar */}
      {!loading && reportData.length > 0 && (
        <div style={{ 
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          padding: '12px 16px', background: '#f8fafc', borderRadius: '8px', 
          border: '1px solid #e2e8f0', fontSize: '13px', color: '#475569'
        }}>
          <span>
            Showing <strong>{paginatedRows.length}</strong> of <strong>{filteredRows.length}</strong> records
          </span>
          <div style={{ display: 'flex', gap: '20px' }}>
            <span>Total Students: <strong style={{ color: 'var(--primary)' }}>{new Set(filteredRows.map(r => r.student_id)).size}</strong></span>
            <span>Total Discounts Applied: <strong style={{ color: 'var(--primary)' }}>{filteredRows.length}</strong></span>
          </div>
        </div>
      )}
    </div>
  );
};

export default DiscountReportTab;
