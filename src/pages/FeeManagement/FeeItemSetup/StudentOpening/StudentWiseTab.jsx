import React, { useState, useEffect } from 'react';
import SearchableSelect from '@/components/SearchableSelect';
import NepaliDatePicker from '@/components/NepaliDatePicker';
import AlertModal from '@/components/AlertModal';
import TableControls from '@/components/TableControls';
import EditableTable from '@/components/table/EditableTable';
import Pagination from '@/components/Pagination';
import Button from '@/components/ui/Button';
import { apiClient } from '@/utils/apiClient';

const CLASS_ORDER = ['Play Group', 'Nursery', 'L.K.G', 'LKG', 'U.K.G', 'UKG', 'Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5', 'Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10', 'Class 11', 'Class 12'];

const sortByRoll = (students) => [...students].sort((a, b) => {
  const rollA = String(a.roll_no ?? '').trim();
  const rollB = String(b.roll_no ?? '').trim();
  if (!rollA && !rollB) return Number(a.student_id) - Number(b.student_id);
  if (!rollA) return 1;
  if (!rollB) return -1;
  return Number(rollA) - Number(rollB) || rollA.localeCompare(rollB, undefined, { numeric: true }) ||
    String(a.student_name || '').localeCompare(String(b.student_name || ''));
});

const StudentWiseTab = ({ academicYear }) => {
  const [classSections, setClassSections] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [studentsData, setStudentsData] = useState([]); // [{student_id, student_name, registration_no, roll_no, opening_amount, opening_date}]

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [globalDate, setGlobalDate] = useState('');
  const [columnWiseEntry, setColumnWiseEntry] = useState(false);
  const [columnAmount, setColumnAmount] = useState('');

  const [entries, setEntries] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [searchText, setSearchText] = useState('');

  const [alertModal, setAlertModal] = useState({ show: false, type: 'success', title: '', message: '' });
  const showAlert = (type, title, message) => setAlertModal({ show: true, type, title, message });
  const closeAlert = () => setAlertModal(p => ({ ...p, show: false }));

  // Fetch Class Sections
  useEffect(() => {
    const load = async () => {
      try {
        const [classesArr, sectionsArr] = await Promise.all([
          apiClient.get('/api/classes').catch(() => []),
          apiClient.get('/api/sections/assignments').catch(() => [])
        ]);

        const sorted = (Array.isArray(classesArr) ? classesArr : []).sort((a, b) => {
          const ai = CLASS_ORDER.indexOf(a.name), bi = CLASS_ORDER.indexOf(b.name);
          return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
        });
        const combined = [];
        sorted.forEach(c => {
          const secs = (Array.isArray(sectionsArr) ? sectionsArr : []).filter(sa => sa.class_id === c.id);
          if (secs.length > 0) secs.forEach(sa => combined.push({ value: `${c.id}_${sa.section_id}`, label: `${c.name} - ${sa.section_name}` }));
          else combined.push({ value: `${c.id}_`, label: c.name });
        });
        setClassSections(combined);
      } catch (err) {
        console.error('Failed to load classes', err);
      }
    };
    load();
  }, []);

  // Fetch Students when Class changes
  useEffect(() => {
    if (!selectedClassId) {
      setStudentsData([]);
      return;
    }
    const loadStudents = async () => {
      setLoading(true);
      const [cId, sId] = selectedClassId.split('_');
      const params = {};
      if (sId && sId !== 'null') params.section_id = sId;
      if (academicYear) params.academic_year = academicYear;

      try {
        const data = await apiClient.get(`/api/student-opening/class/${cId}`, { params });
        setStudentsData(sortByRoll(Array.isArray(data) ? data : []));
      } catch (err) {
        console.error(err);
        setStudentsData([]);
      } finally {
        setLoading(false);
      }
    };
    loadStudents();
  }, [selectedClassId, academicYear]);

  const handleGlobalDateChange = (dateVal) => {
    setGlobalDate(dateVal);
    // Apply this date to ALL students in state
    setStudentsData(prev => prev.map(s => ({ ...s, opening_date: dateVal })));
  };

  const handleFieldChange = (studentId, field, value) => {
    setStudentsData(prev => prev.map(s => s.student_id === studentId ? { ...s, [field]: value } : s));
  };

  const handleColumnAmountApply = () => {
    if (columnAmount === '' || !/^\d*\.?\d*$/.test(columnAmount)) return;
    setStudentsData(prev => prev.map(student => ({ ...student, opening_amount: columnAmount })));
  };

  const handleSave = async () => {
    if (studentsData.length === 0) return;
    setSaving(true);
    try {
      await apiClient.post('/api/student-opening/class', { students: studentsData, academic_year: academicYear });
      showAlert('success', 'Saved!', 'Opening balances saved successfully.');
    } catch (err) {
      showAlert('danger', 'Error', err.message || 'Failed to save.');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    setGlobalDate('');
    setStudentsData(prev => prev.map(s => ({ ...s, opening_amount: '', opening_date: '' })));
  };

  // Filter for search
  const filteredData = studentsData.filter(s => {
    if (!searchText) return true;
    const q = searchText.toLowerCase();
    return (s.student_name || '').toLowerCase().includes(q) ||
      (s.registration_no || '').toLowerCase().includes(q);
  });

  const exportColumns = [
    { key: 'registration_no', label: 'Regd No' },
    { key: 'student_name', label: 'Name' },
    { key: 'roll_no', label: 'Roll No' },
    { key: 'ledger_pana_no', label: 'Ledger Pana No.' },
    { key: 'opening_amount', label: 'Opening Amount' },
    { key: 'opening_date', label: 'Opening Date' }
  ];

  const exportData = filteredData.map(s => ({
    'REGD NO': s.registration_no,
    'NAME': s.student_name,
    'ROLL NO': s.roll_no,
    'LEDGER PANA NO.': s.ledger_pana_no || '',
    'OPENING AMOUNT': s.opening_amount || '',
    'OPENING DATE': s.opening_date || ''
  }));

  // Pagination
  const pageSize = entries === 'all' ? filteredData.length : (Number(entries) || 10);
  const totalPages = entries === 'all' ? 1 : Math.ceil(filteredData.length / pageSize) || 1;
  const validPage = Math.min(Math.max(1, currentPage), totalPages);
  const startIndex = entries === 'all' ? 0 : (validPage - 1) * pageSize;
  const displayedData = entries === 'all' ? filteredData : filteredData.slice(startIndex, startIndex + pageSize);

  const tableColumns = [
    { key: 'registration_no', label: 'REGD NO.', width: 150 },
    { key: 'student_name', label: 'NAME' },
    { key: 'roll_no', label: 'ROLL NO', width: 100, align: 'center', render: row => row.roll_no || '-' },
    { key: 'ledger_pana_no', label: 'LEDGER PANA NO.', width: 150, align: 'center', render: row => row.ledger_pana_no || '-' },
    { key: 'opening_amount', label: 'OPENING AMOUNT', width: 200, align: 'right', editable: true, type: 'number', min: 0, placeholder: '0.00' },
    { key: 'opening_date', label: 'OPENING DATE', width: 250, render: row => <NepaliDatePicker value={row.opening_date || ''} onChange={value => handleFieldChange(row.student_id, 'opening_date', value)} placeholder="YYYY-MM-DD" /> }
  ];

  return (
    <>
      <AlertModal show={alertModal.show} type={alertModal.type} title={alertModal.title} message={alertModal.message} onClose={closeAlert} />

      <div className="form-section">
        {/* Class Selection */}
        <div className="form-group" style={{ maxWidth: '400px', marginBottom: '0px' }}>
          <label>Class - Section <span className="req">*</span></label>
          <SearchableSelect
            options={classSections}
            value={selectedClassId}
            onChange={val => {
              setSelectedClassId(val);
              setCurrentPage(1);
            }}
            placeholder="Select Class - Section"
          />
        </div>

        {/* Toolbar matching the screenshot */}
        <TableControls
          showEntries={entries}
          onEntriesChange={val => {
            setEntries(val);
            setCurrentPage(1);
          }}
          searchValue={searchText}
          onSearchChange={val => {
            setSearchText(val);
            setCurrentPage(1);
          }}
          data={exportData}
          columns={exportColumns}
          title="Opening_Balance_Entry"
          extraControls={<div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'nowrap', whiteSpace: 'nowrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <input type="checkbox" checked={columnWiseEntry} onChange={event => setColumnWiseEntry(event.target.checked)} />
              <span style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-mid)' }}>Column-wise Entry</span>
            </div>
            {columnWiseEntry && <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <input type="text" value={columnAmount} onChange={event => { if (/^\d*\.?\d*$/.test(event.target.value)) setColumnAmount(event.target.value); }} placeholder="Amount" aria-label="Column opening amount" style={{ width: '90px', height: '32px', padding: '4px 8px', border: '1px solid #cbd5e1', borderRadius: '4px', textAlign: 'right' }} />
              <Button type="button" variant="outline" onClick={handleColumnAmountApply} disabled={columnAmount === '' || studentsData.length === 0} style={{ height: '32px', padding: '0 10px', fontSize: '12px' }}>Apply</Button>
            </div>}
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-mid)' }}>Opening Date</span>
              <NepaliDatePicker value={globalDate} onChange={handleGlobalDateChange} placeholder="Select date" style={{ width: '145px', height: '32px', fontSize: '12px', boxSizing: 'border-box' }} />
            </div>
          </div>}
          rightControls={
            <>
              <Button type="button" variant="outline" style={{ padding: '7px 16px', fontSize: '13px' }} onClick={handleReset}>Reset</Button>
              <Button type="button" variant="primary" style={{ padding: '7px 24px', background: 'var(--primary)', borderColor: 'var(--primary)', fontSize: '13px' }} onClick={handleSave} disabled={saving}>
                {saving ? 'Saving...' : 'Save'}
              </Button>
            </>
          }
        />

        <EditableTable
          className="student-opening-editable-table"
          columns={tableColumns}
          data={displayedData}
          rowKey="student_id"
          onCellChange={(rowId, columnKey, value) => handleFieldChange(rowId, columnKey, value)}
          loading={loading}
          emptyMessage={selectedClassId ? 'No students found.' : 'Select a class to view students.'}
        />

        {/* Info text & Pagination at bottom */}
        {filteredData.length > 0 && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '16px', flexWrap: 'wrap', gap: '12px' }}>
            <div style={{ fontSize: '13px', color: '#64748b' }}>
              Showing {filteredData.length === 0 ? 0 : startIndex + 1} to {Math.min(startIndex + displayedData.length, filteredData.length)} of {filteredData.length} entries
            </div>
            {totalPages > 1 && (
              <Pagination
                currentPage={validPage}
                totalPages={totalPages}
                onPageChange={setCurrentPage}
              />
            )}
          </div>
        )}
      </div>
    </>
  );
};

export default StudentWiseTab;
