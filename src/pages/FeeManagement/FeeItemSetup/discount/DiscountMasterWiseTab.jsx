import React, { useEffect, useMemo, useState } from 'react';
import { Download, Printer, Save, Search } from 'lucide-react';
import SearchableSelect from '@/components/SearchableSelect';
import AlertModal from '@/components/AlertModal';
import Button from '@/components/ui/Button';
import EditableTable from '@/components/table/EditableTable';
import { apiClient } from '@/utils/apiClient';

const DiscountMasterWiseTab = ({ academicYearId, isReadOnly = false }) => {
  const [classOptions, setClassOptions] = useState([]);
  const [discounts, setDiscounts] = useState([]);
  const [selectedClass, setSelectedClass] = useState('');
  const [students, setStudents] = useState([]);
  const [assignments, setAssignments] = useState({});
  const [searchText, setSearchText] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [alert, setAlert] = useState({ show: false });
  const showAlert = (type, title, message) => setAlert({ show: true, type, title, message });

  useEffect(() => {
    const load = async () => {
      const [classes, sectionAssignments, data] = await Promise.all([
        apiClient.get('/api/classes').catch(() => []),
        apiClient.get('/api/sections/assignments').catch(() => []),
        apiClient.get('/api/discounts').catch(() => [])
      ]);
      const options = [];
      (Array.isArray(classes) ? classes : []).forEach(item => {
        const sections = (Array.isArray(sectionAssignments) ? sectionAssignments : []).filter(section => Number(section.class_id) === Number(item.id));
        if (sections.length) sections.forEach(section => options.push({ value: `${item.id}_${section.section_id}`, label: `${item.name}-${section.section_name}` }));
        else options.push({ value: `${item.id}_`, label: item.name });
      });
      setClassOptions(options);

      setDiscounts((Array.isArray(data) ? data : []).filter(discount => discount.is_active));
    };
    load();
  }, []);

  useEffect(() => {
    if (!selectedClass) {
      setStudents([]);
      setAssignments({});
      return;
    }
    const [classId, sectionId] = selectedClass.split('_');
    const loadStudents = async () => {
      setLoading(true);
      try {
        const studentParams = { class_id: classId };
        if (sectionId) studentParams.section_id = sectionId;
        const mappingParams = {
          class_id: classId,
          section_id: sectionId || '',
          academic_year_id: academicYearId
        };
        const [studentData, mappingData] = await Promise.all([
          apiClient.get('/api/students', { params: studentParams }),
          apiClient.get('/api/discounts/student-assignments', { params: mappingParams }).catch(() => ({}))
        ]);
        const rows = Array.isArray(studentData) ? studentData : studentData?.students || [];
        setStudents(rows);
        const mappedAssignments = Object.fromEntries(Object.entries(mappingData?.assignments || {}).map(([studentId, values]) => [studentId, { discounts: Object.fromEntries(values.map(value => [value.discount_id, true])), remarks: values.map(value => value.remarks).find(Boolean) || '' }]));
        setAssignments(Object.fromEntries(rows.map(student => [student.id, {
          remarks: mappedAssignments[student.id]?.remarks || '',
          discounts: mappedAssignments[student.id]?.discounts || {}
        }])));
      } catch (error) {
        showAlert('danger', 'Error', 'Unable to load students for this class.');
      } finally {
        setLoading(false);
      }
    };
    loadStudents();
  }, [selectedClass, academicYearId]);

  const visibleStudents = useMemo(() => {
    const term = searchText.trim().toLowerCase();
    return students.filter(student => {
      const name = [student.first_name, student.middle_name, student.last_name].filter(Boolean).join(' ') || student.name || '';
      return !term || `${student.registration_no || student.admission_no || ''} ${name} ${student.roll_no || ''}`.toLowerCase().includes(term);
    });
  }, [students, searchText]);

  const sortedStudents = useMemo(() => [...visibleStudents].sort((a, b) => {
    const rollA = String(a.roll_no ?? '').trim();
    const rollB = String(b.roll_no ?? '').trim();
    if (!rollA && !rollB) return Number(a.id) - Number(b.id);
    if (!rollA) return 1;
    if (!rollB) return -1;
    return Number(rollA) - Number(rollB) || rollA.localeCompare(rollB, undefined, { numeric: true });
  }), [visibleStudents]);

  const toggleDiscount = (studentId, discountId, checked) => setAssignments(previous => ({
    ...previous,
    [studentId]: { ...previous[studentId], discounts: { ...previous[studentId]?.discounts, [discountId]: checked } }
  }));

  const updateRemark = (studentId, remarks) => setAssignments(previous => ({ ...previous, [studentId]: { ...previous[studentId], remarks } }));

  const editableRows = sortedStudents.map(student => ({
    ...student,
    remarks: assignments[student.id]?.remarks || ''
  }));

  const tableColumns = useMemo(() => [
    { key: 'registration_no', label: 'ADM.NO.', width: 120, render: row => row.registration_no || row.admission_no || '—' },
    { key: 'name', label: 'NAME', width: 265, render: row => [row.first_name, row.middle_name, row.last_name].filter(Boolean).join(' ') || row.name || '—' },
    { key: 'roll_no', label: 'ROLL NO', width: 130, align: 'center', render: row => row.roll_no || '—' },
    { key: 'remarks', label: 'REMARKS', width: 330, editable: true },
    ...discounts.map(discount => ({
      key: `discount_${discount.id}`,
      label: discount.name.toUpperCase(),
      width: 178,
      align: 'center',
      render: row => <input type="checkbox" checked={Boolean(assignments[row.id]?.discounts?.[discount.id])} onChange={event => toggleDiscount(row.id, discount.id, event.target.checked)} disabled={isReadOnly} />
    }))
  ], [discounts, assignments, isReadOnly]);

  const handleCellChange = (studentId, columnKey, value) => {
    if (columnKey === 'remarks') updateRemark(studentId, value);
  };

  const handleSave = async () => {
    if (!selectedClass) return showAlert('info', 'Select Class', 'Select a class before saving discount assignments.');
    if (!academicYearId) return showAlert('info', 'Academic Year Required', 'Select an academic year before saving discount assignments.');
    setSaving(true);
    try {
      const [classId, sectionId] = selectedClass.split('_');
      await apiClient.put('/api/discounts/student-assignments', {
        class_id: classId,
        section_id: sectionId,
        academic_year_id: academicYearId,
        assignments: Object.fromEntries(Object.entries(assignments).map(([id, value]) => [id, Object.keys(value.discounts).filter(discountId => value.discounts[discountId]).map(discount_id => ({ discount_id, remarks: value.remarks }))]))
      });
      showAlert('success', 'Saved!', 'Class discount assignments saved successfully.');
    } catch (error) {
      showAlert('danger', 'Save Failed', error.message);
    } finally {
      setSaving(false);
    }
  };

  const reset = () => {
    setSearchText('');
    setSelectedClass('');
  };

  return <div className="discount-master-wise-tab">
    <AlertModal show={alert.show} type={alert.type} title={alert.title} message={alert.message} onClose={() => setAlert({ show: false })} />
    <div className="discount-master-wise-toolbar">
      <div className="discount-master-wise-filter">
        <label>Class</label>
        <SearchableSelect options={classOptions} value={selectedClass} onChange={setSelectedClass} placeholder="Select Class..." />
      </div>
      <div className="discount-master-wise-actions">
        <div className="discount-master-wise-search tbl-search">
          <input value={searchText} onChange={event => setSearchText(event.target.value)} placeholder="Search" />
          <div className="tbl-search-icon"><Search size={16} /></div>
        </div>
        <button type="button" className="tbl-icon-btn" title="Download" disabled={!students.length}><Download size={16} /></button>
        <button type="button" className="tbl-icon-btn" title="Print" disabled={!students.length}><Printer size={16} /></button>
        <Button type="button" variant="outline" onClick={reset}>Reset</Button>
        <Button type="button" variant="primary" onClick={handleSave} disabled={saving || !selectedClass}><Save size={15} /> {saving ? 'Saving...' : 'Save'}</Button>
      </div>
    </div>
    <EditableTable
      className="discount-master-wise-editable-table"
      columns={tableColumns}
      data={selectedClass ? editableRows : []}
      rowKey="id"
      onCellChange={handleCellChange}
      loading={loading}
      emptyMessage={selectedClass ? 'No students found.' : 'Please select a class to view students.'}
    />
  </div>;
};

export default DiscountMasterWiseTab;
