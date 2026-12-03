import React, { useState, useEffect } from 'react';
import DataTable from '../../../../components/DataTable';
import AlertModal from '../../../../components/AlertModal';
import SearchableSelect from '../../../../components/SearchableSelect';
import { useSchedule } from '../../../../context/ScheduleContext';
import API_URL from '../../../../config/api';
import { RefreshCw, Download } from 'lucide-react';
import * as XLSX from '@e965/xlsx';
import Button from '../../../../components/ui/Button';

const LeftStudentsPage = () => {
  const { academicYears, activeYear } = useSchedule();
  const [leftStudents, setLeftStudents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [entries, setEntries] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedYear, setSelectedYear] = useState(activeYear);
  const [alert, setAlert] = useState({ show: false, title: '', message: '', type: 'success' });

  const showAlert = (title, message, type = 'success') => setAlert({ show: true, title, message, type });

  const fetchLeftStudents = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('erp_token');
      // If no year selected, fetch ALL left students (no year filter)
      const yearParam = selectedYear ? `?academicYear=${encodeURIComponent(selectedYear)}` : '';
      const res = await fetch(
        `${API_URL}/api/student-history/left${yearParam}`,
        { headers: { 'Authorization': `Bearer ${token}` } }
      );
      if (res.ok) {
        setLeftStudents(await res.json());
      } else {
        showAlert('Error', 'Failed to fetch left students', 'danger');
      }
    } catch (err) {
      console.error(err);
      showAlert('Error', err.message, 'danger');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLeftStudents();
  }, [selectedYear]);

  const filtered = leftStudents.filter(s =>
    `${s.student_name}`.toLowerCase().includes(search.toLowerCase()) ||
    (s.registration_no || '').toLowerCase().includes(search.toLowerCase()) ||
    (s.left_reason || '').toLowerCase().includes(search.toLowerCase())
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / entries));
  const displayedRows = filtered.slice((currentPage - 1) * entries, currentPage * entries);

  const columns = [
    { key: 'registration_no', label: 'RegNo', width: '10%' },
    { key: 'student_name', label: 'Student Name', width: '20%' },
    { key: 'current_class', label: 'Last Class', width: '12%' },
    { key: 'left_date', label: 'Left Date', width: '12%' },
    { key: 'left_reason', label: 'Reason for Leaving', width: '25%' },
    { key: 'academic_year', label: 'Year', width: '8%' },
    { key: 'contact_no', label: 'Contact', width: '13%' },
  ];

  const handleExport = () => {
    try {
      const exportData = displayedRows.map(row => ({
        'RegNo': row.registration_no,
        'Student Name': row.student_name,
        'Last Class': row.current_class,
        'Left Date': row.left_date,
        'Reason for Leaving': row.left_reason,
        'Year': row.academic_year,
        'Contact': row.contact_no,
        'Email': row.email,
      }));

      const ws = XLSX.utils.json_to_sheet(exportData);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Left Students');
      XLSX.writeFile(wb, `Left_Students_${selectedYear}.xlsx`);
      showAlert('Success', 'File exported successfully', 'success');
    } catch (err) {
      showAlert('Error', 'Export failed: ' + err.message, 'danger');
    }
  };

  return (
    <div className="module-container">
      <div className="sub-tab-content">
        <h2 style={{ margin: '0 0 20px 0', fontSize: 18, fontWeight: 700, color: '#1e293b' }}>
          Left Students History
        </h2>

        {/* Alert Modal */}
        {alert.show && (
          <AlertModal
            title={alert.title}
            message={alert.message}
            type={alert.type}
            onClose={() => setAlert({ ...alert, show: false })}
          />
        )}

        {/* Controls Row */}
        <div className="tbl-controls" style={{ marginBottom: 16 }}>
          <div className="tbl-controls-left" style={{ gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}>
            {/* Academic Year Selector */}
            <div className="form-group" style={{ flex: '0 0 220px', marginBottom: 0 }}>
              <label>Filter by Left Year (optional)</label>
              <SearchableSelect
                options={[
                  { value: '', label: '— All Years —' },
                  ...academicYears.map(y => ({ value: y.year_name, label: y.year_name }))
                ]}
                value={selectedYear}
                onChange={setSelectedYear}
                placeholder="All Years..."
              />
            </div>

            {/* Search */}
            <div className="form-group" style={{ flex: '0 0 300px', marginBottom: 0 }}>
              <label>Search</label>
              <input
                type="text"
                className="standard-input"
                placeholder="Search by name, RegNo, reason..."
                value={search}
                onChange={(e) => { setSearch(e.target.value); setCurrentPage(1); }}
                style={{ width: '100%', height: 36 }}
              />
            </div>

            {/* Entries per page */}
            <div className="form-group" style={{ flex: '0 0 130px', marginBottom: 0 }}>
              <label>Show Entries</label>
              <select
                className="standard-input"
                value={entries}
                onChange={(e) => { setEntries(Number(e.target.value)); setCurrentPage(1); }}
                style={{ width: '100%', height: 36 }}
              >
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
            </div>
          </div>

          <div className="tbl-controls-right" style={{ gap: 8 }}>
            <Button
              variant="outline"
              onClick={() => fetchLeftStudents()}
              disabled={loading}
              title="Refresh data"
              style={{ display: 'flex', alignItems: 'center', gap: 6 }}
            >
              <RefreshCw size={14} /> Refresh
            </Button>
            <Button
              variant="primary"
              onClick={handleExport}
              disabled={displayedRows.length === 0}
              style={{ display: 'flex', alignItems: 'center', gap: 6 }}
            >
              <Download size={14} /> Export
            </Button>
          </div>
        </div>

        {/* Summary Info */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginBottom: 16 }}>
          <div style={{ padding: '12px 16px', background: '#f0f9ff', border: '1px solid #bfdbfe', borderRadius: 4 }}>
            <div style={{ fontSize: 12, color: '#0369a1', fontWeight: 600 }}>Total Records</div>
            <div style={{ fontSize: 24, color: '#0284c7', fontWeight: 700, marginTop: 4 }}>{leftStudents.length}</div>
          </div>
          <div style={{ padding: '12px 16px', background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 4 }}>
            <div style={{ fontSize: 12, color: '#166534', fontWeight: 600 }}>Showing</div>
            <div style={{ fontSize: 24, color: '#16a34a', fontWeight: 700, marginTop: 4 }}>{displayedRows.length}</div>
          </div>
          <div style={{ padding: '12px 16px', background: '#fef3c7', border: '1px solid #fcd34d', borderRadius: 4 }}>
            <div style={{ fontSize: 12, color: '#92400e', fontWeight: 600 }}>Page</div>
            <div style={{ fontSize: 24, color: '#ca8a04', fontWeight: 700, marginTop: 4 }}>{currentPage} / {totalPages}</div>
          </div>
        </div>

        {/* Data Table */}
        <DataTable
          columns={columns}
          rows={displayedRows}
          showActions={false}
          totalCount={filtered.length}
          pagination={{
            current: currentPage,
            total: totalPages,
            perPage: entries,
            onChange: setCurrentPage,
          }}
        />
      </div>
    </div>
  );
};

export default LeftStudentsPage;
