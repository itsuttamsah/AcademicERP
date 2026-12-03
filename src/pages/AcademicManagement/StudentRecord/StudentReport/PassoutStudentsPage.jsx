import React, { useState, useEffect, useMemo } from 'react';
import DataTable from '../../../../components/DataTable';
import AlertModal from '../../../../components/AlertModal';
import SearchableSelect from '../../../../components/SearchableSelect';
import { useSchedule } from '../../../../context/ScheduleContext';
import API_URL from '../../../../config/api';
import { RefreshCw, Download } from 'lucide-react';
import * as XLSX from '@e965/xlsx';
import Button from '../../../../components/ui/Button';

const PassoutStudentsPage = () => {
  const { academicYears, activeYear } = useSchedule();

  const [passoutStudents, setPassoutStudents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [entries, setEntries] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [alert, setAlert] = useState({ show: false, title: '', message: '', type: 'success' });

  // selectedYear stores the academic_year ID (integer) for exact filtering via passout_year_id
  // Default to the active year's ID so the page loads populated on first open
  const activeYearObj = academicYears.find(y => y.year_name === activeYear);
  const [selectedYearId, setSelectedYearId] = useState(activeYearObj?.id || '');

  const showAlert = (title, message, type = 'success') =>
    setAlert({ show: true, title, message, type });

  // Keep selectedYearId in sync if academicYears loads after initial render
  useEffect(() => {
    if (!selectedYearId && activeYearObj?.id) {
      setSelectedYearId(activeYearObj.id);
    }
  }, [academicYears]);

  const fetchPassoutStudents = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('erp_token');
      const url = selectedYearId
        ? `${API_URL}/api/student-history/passout?academicYear=${selectedYearId}`
        : `${API_URL}/api/student-history/passout`;

      const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
      if (res.ok) {
        setPassoutStudents(await res.json());
        setCurrentPage(1);
      } else {
        showAlert('Error', 'Failed to fetch passout students', 'danger');
      }
    } catch (err) {
      console.error(err);
      showAlert('Error', err.message, 'danger');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPassoutStudents();
  }, [selectedYearId]);

  const filtered = useMemo(() =>
    passoutStudents.filter(s =>
      `${s.student_name}`.toLowerCase().includes(search.toLowerCase()) ||
      (s.registration_no || '').toLowerCase().includes(search.toLowerCase()) ||
      (s.passout_symbol_no || '').toLowerCase().includes(search.toLowerCase()) ||
      (s.passout_class || '').toLowerCase().includes(search.toLowerCase())
    ),
    [passoutStudents, search]
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / entries));
  const displayedRows = filtered.slice((currentPage - 1) * entries, currentPage * entries);

  const columns = [
    { key: 'registration_no', label: 'Reg No', width: '10%' },
    { key: 'student_name', label: 'Student Name', width: '20%' },
    { key: 'passout_class', label: 'Passout Class', width: '12%' },
    { key: 'passout_year_name', label: 'Passout Year', width: '10%' },
    { key: 'current_class', label: 'Current Class', width: '12%' },
    { key: 'passout_symbol_no', label: 'Symbol No', width: '10%' },
    { key: 'passout_gpa', label: 'GPA', width: '7%' },
    { key: 'passout_grade', label: 'Grade', width: '7%' },
    { key: 'passout_remarks', label: 'Remarks', width: '12%' },
  ];

  const handleExport = () => {
    try {
      const exportData = filtered.map(row => ({
        'Reg No': row.registration_no,
        'Student Name': row.student_name,
        'Passout Class': row.passout_class,
        'Passout Year': row.passout_year_name,
        'Current Class': row.current_class,
        'Symbol No': row.passout_symbol_no,
        'GPA': row.passout_gpa,
        'Grade': row.passout_grade,
        'Remarks': row.passout_remarks,
        'Contact': row.contact_no,
        'Email': row.email,
      }));

      const selectedLabel = academicYears.find(y => y.id == selectedYearId)?.year_name || 'All';
      const ws = XLSX.utils.json_to_sheet(exportData);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Passout Students');
      XLSX.writeFile(wb, `Passout_Students_${selectedLabel}.xlsx`);
      showAlert('Success', 'File exported successfully', 'success');
    } catch (err) {
      showAlert('Error', 'Export failed: ' + err.message, 'danger');
    }
  };

  const selectedLabel = academicYears.find(y => y.id == selectedYearId)?.year_name || '—';

  return (
    <div className="module-container">
      <div className="sub-tab-content">
        <h2 style={{ margin: '0 0 20px 0', fontSize: 18, fontWeight: 700, color: '#1e293b' }}>
          Passout Students History
        </h2>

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

            {/* Academic Year selector — filters by ID, shows year_name as label */}
            <div className="form-group" style={{ flex: '0 0 220px', marginBottom: 0 }}>
              <label>Academic Year</label>
              <SearchableSelect
                options={[
                  { value: '', label: 'All Years' },
                  ...academicYears.map(y => ({ value: y.id, label: y.year_name }))
                ]}
                value={selectedYearId}
                onChange={val => { setSelectedYearId(val); setCurrentPage(1); }}
                placeholder="Select Year..."
              />
            </div>

            {/* Search */}
            <div className="form-group" style={{ flex: '0 0 300px', marginBottom: 0 }}>
              <label>Search</label>
              <input
                type="text"
                className="standard-input"
                placeholder="Name, Reg No, Symbol, Class..."
                value={search}
                onChange={e => { setSearch(e.target.value); setCurrentPage(1); }}
                style={{ width: '100%', height: 36 }}
              />
            </div>

            {/* Entries per page */}
            <div className="form-group" style={{ flex: '0 0 130px', marginBottom: 0 }}>
              <label>Show Entries</label>
              <select
                className="standard-input"
                value={entries}
                onChange={e => { setEntries(Number(e.target.value)); setCurrentPage(1); }}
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
              onClick={fetchPassoutStudents}
              disabled={loading}
              style={{ display: 'flex', alignItems: 'center', gap: 6 }}
            >
              <RefreshCw size={14} /> Refresh
            </Button>
            <Button
              variant="primary"
              onClick={handleExport}
              disabled={filtered.length === 0}
              style={{ display: 'flex', alignItems: 'center', gap: 6 }}
            >
              <Download size={14} /> Export
            </Button>
          </div>
        </div>

        {/* Summary cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginBottom: 16 }}>
          <div style={{ padding: '12px 16px', background: '#f0f9ff', border: '1px solid #bfdbfe', borderRadius: 4 }}>
            <div style={{ fontSize: 12, color: '#0369a1', fontWeight: 600 }}>Total Records</div>
            <div style={{ fontSize: 24, color: '#0284c7', fontWeight: 700, marginTop: 4 }}>
              {passoutStudents.length}
            </div>
          </div>
          <div style={{ padding: '12px 16px', background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 4 }}>
            <div style={{ fontSize: 12, color: '#166534', fontWeight: 600 }}>Filtered</div>
            <div style={{ fontSize: 24, color: '#16a34a', fontWeight: 700, marginTop: 4 }}>
              {filtered.length}
            </div>
          </div>
          <div style={{ padding: '12px 16px', background: '#fef3c7', border: '1px solid #fcd34d', borderRadius: 4 }}>
            <div style={{ fontSize: 12, color: '#92400e', fontWeight: 600 }}>Year</div>
            <div style={{ fontSize: 20, color: '#ca8a04', fontWeight: 700, marginTop: 4 }}>
              {selectedLabel}
            </div>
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

export default PassoutStudentsPage;