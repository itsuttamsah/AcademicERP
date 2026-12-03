import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Save, Trash2 } from 'lucide-react';
import SearchableSelect from '@/components/SearchableSelect';
import AlertModal from '@/components/AlertModal';
import MonthlyDetails from './MonthlyDetails';
import Button from '@/components/ui/Button';
import EditableTable from '@/components/table/EditableTable';
import apiClient from '@/utils/apiClient';

const newRow = () => ({ id: `${Date.now()}-${Math.random()}`, fee_item_id: '', remarks: '', discount_percent: '0', discount_amount: '0', all_months: false, selected_months: [] });

const StudentWiseSetupTab = ({ academicYearId }) => {
  const [classSections, setClassSections] = useState([]);
  const [students, setStudents] = useState([]);
  const [feeItems, setFeeItems] = useState([]);
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedStudent, setSelectedStudent] = useState('');
  const [rows, setRows] = useState([newRow()]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [monthlyDetailsRowId, setMonthlyDetailsRowId] = useState(null);
  const [alert, setAlert] = useState({ show: false });
  const showAlert = (type, title, message) => setAlert({ show: true, type, title, message });

  useEffect(() => {
    const load = async () => {
      try {
        const [classes, sections, items] = await Promise.all([
          apiClient.get('/api/classes').catch(() => []),
          apiClient.get('/api/sections/assignments').catch(() => []),
          apiClient.get('/api/fee-items').catch(() => [])
        ]);

        const options = [];
        (Array.isArray(classes) ? classes : []).forEach(item => {
          const assignedSections = (Array.isArray(sections) ? sections : []).filter(section => Number(section.class_id) === Number(item.id));
          if (assignedSections.length) assignedSections.forEach(section => options.push({ value: `${item.id}_${section.section_id}`, label: `${item.name}-${section.section_name}` }));
          else options.push({ value: `${item.id}_`, label: item.name });
        });
        setClassSections(options);

        setFeeItems((Array.isArray(items) ? items : []).filter(item => item.is_active === undefined || item.is_active));
      } catch (err) {
        console.error('Error loading dropdown data:', err);
      }
    };
    load();
  }, []);

  useEffect(() => {
    if (!academicYearId || !selectedStudent) return;
    const loadOverrides = async () => {
      try {
        const data = await apiClient.get(`/api/discounts/student/${selectedStudent}/effective?academic_year_id=${academicYearId}`);
        if (data?.overrides?.length) {
          setRows(data.overrides.map(item => ({
            id: `${item.fee_item_id}-${Date.now()}`,
            fee_item_id: String(item.fee_item_id),
            remarks: item.remarks || '',
            discount_percent: String(item.discount_percent ?? 0),
            discount_amount: String(item.discount_amount ?? 0),
            all_months: false,
            selected_months: Array.isArray(item.selected_months) ? item.selected_months : (item.selected_months ? JSON.parse(item.selected_months) : [])
          })));
        } else {
          setRows([newRow()]);
        }
      } catch (error) {
        showAlert('danger', 'Error', 'Unable to load student discount overrides.');
      }
    };
    loadOverrides();
  }, [academicYearId, selectedStudent]);

  useEffect(() => {
    if (!selectedClass) {
      setStudents([]);
      setSelectedStudent('');
      return;
    }
    const [classId, sectionId] = selectedClass.split('_');
    const loadStudents = async () => {
      setLoading(true);
      try {
        const url = `/api/students?class_id=${classId}${sectionId ? `&section_id=${sectionId}` : ''}`;
        const [data, feeMappingData] = await Promise.all([
          apiClient.get(url),
          academicYearId
            ? apiClient.get(`/api/fee-mappings/individual/section?class_id=${classId}&academic_year=${academicYearId}${sectionId ? `&section_id=${sectionId}` : ''}`).catch(() => null)
            : Promise.resolve(null)
        ]);

        const list = Array.isArray(data) ? data : data?.students || [];
        if (feeMappingData) {
          const amountsById = new Map((feeMappingData.feeItems || []).map(item => [String(item.fee_item_id), item.class_amount]));
          setFeeItems(previous => previous.map(item => ({
            ...item,
            class_amount: amountsById.has(String(item.id)) ? Number(amountsById.get(String(item.id))) : 0
          })));
        }
        setStudents([...list].sort((a, b) => Number(a.roll_no || Number.MAX_SAFE_INTEGER) - Number(b.roll_no || Number.MAX_SAFE_INTEGER)));
        setSelectedStudent('');
      } catch (error) {
        showAlert('danger', 'Error', 'Unable to load students for this class.');
      } finally {
        setLoading(false);
      }
    };
    loadStudents();
  }, [selectedClass, academicYearId]);

  const visibleStudents = useMemo(() => students, [students]);

  const selectedFeeItemIds = new Set(rows.filter(row => row.fee_item_id).map(row => String(row.fee_item_id)));
  const feeOptionsFor = rowId => feeItems.filter(item => {
    const currentRowValue = rows.find(row => row.id === rowId)?.fee_item_id;
    return !selectedFeeItemIds.has(String(item.id)) || String(currentRowValue) === String(item.id);
  });

  const selectedFeeItem = rowId => {
    const row = rows.find(item => item.id === rowId);
    return feeItems.find(item => String(item.id) === String(row?.fee_item_id));
  };

  const updateRow = (rowId, field, value) => setRows(previous => previous.map(row => row.id === rowId ? { ...row, [field]: value } : row));
  const addRow = () => setRows(previous => [...previous, newRow()]);
  const removeRow = rowId => setRows(previous => previous.length === 1 ? [newRow()] : previous.filter(row => row.id !== rowId));
  const reset = () => setRows([newRow()]);
  const updateMonths = (rowId, selectedMonths) => updateRow(rowId, 'selected_months', selectedMonths);
  const tableColumns = useMemo(() => [
    {
      key: 'fee_item_id',
      label: 'FEE ITEM',
      width: 250,
      render: row => <SearchableSelect options={feeOptionsFor(row.id).map(item => ({ value: String(item.id), label: item.fee_head_name }))} value={row.fee_item_id} onChange={value => updateRow(row.id, 'fee_item_id', value)} placeholder="Select Fee Item..." />
    },
    { key: 'remarks', label: 'REMARKS', width: 300, editable: true },
    { key: 'discount_percent', label: 'DISCOUNT %', width: 130, editable: true, type: 'number', min: 0, max: 100, step: '0.01' },
    { key: 'discount_amount', label: 'DISCOUNT AMT.', width: 150, editable: true, type: 'number', min: 0, step: '0.01' },
    {
      key: 'months',
      label: 'FOR MONTH',
      width: 165,
      align: 'center',
      render: row => <><label className="student-wise-month-control"><input type="checkbox" checked={row.all_months} onChange={event => updateRow(row.id, 'all_months', event.target.checked)} /> All</label><button type="button" className="btn btn-info" onClick={() => setMonthlyDetailsRowId(row.id)}>Month</button></>
    },
    {
      key: 'actions',
      label: 'ACTION',
      width: 100,
      align: 'center',
      render: row => <div className="student-wise-row-actions"><button type="button" className="tbl-icon-btn" title="Add row" onClick={addRow}><Plus size={16} /></button><button type="button" className="tbl-icon-btn student-wise-delete-icon" title="Remove row" onClick={() => removeRow(row.id)}><Trash2 size={16} /></button></div>
    }
  ], [feeItems, rows]);
  const handleCellChange = (rowId, columnKey, value) => updateRow(rowId, columnKey, value);
  const handleSave = async () => {
    if (!selectedClass || !selectedStudent) return showAlert('info', 'Select Student', 'Select a class and student before saving.');
    if (!academicYearId) return showAlert('info', 'Academic Year Required', 'Select an academic year before saving student discounts.');
    setSaving(true);
    try {
      await apiClient.put(`/api/discounts/student/${selectedStudent}/overrides`, {
        academic_year_id: academicYearId,
        overrides: rows.filter(row => row.fee_item_id).map(row => ({
          fee_item_id: row.fee_item_id,
          remarks: row.remarks,
          discount_percent: row.discount_percent,
          discount_amount: row.discount_amount,
          selected_months: row.selected_months || []
        }))
      });
      showAlert('success', 'Saved!', 'Student discount overrides saved successfully.');
    } catch (error) {
      showAlert('danger', 'Save Failed', error.message || 'Failed to save student discounts.');
    } finally {
      setSaving(false);
    }
  };

  return <div className="student-wise-editor">
    <AlertModal show={alert.show} type={alert.type} title={alert.title} message={alert.message} onClose={() => setAlert({ show: false })} />
    <MonthlyDetails open={Boolean(monthlyDetailsRowId)} feeItem={monthlyDetailsRowId ? selectedFeeItem(monthlyDetailsRowId) : null} selectedMonths={monthlyDetailsRowId ? rows.find(row => row.id === monthlyDetailsRowId)?.selected_months || [] : []} onSave={months => updateMonths(monthlyDetailsRowId, months)} onClose={() => setMonthlyDetailsRowId(null)} />
    <div className="student-wise-editor-toolbar">
      <div className="student-wise-editor-filters">
        <div><label>Class</label><SearchableSelect options={classSections} value={selectedClass} onChange={setSelectedClass} placeholder="Select Class..." /></div>
        <div className="student-wise-student-select"><label>Student</label><SearchableSelect options={visibleStudents.map(student => ({ value: String(student.id), label: [student.first_name, student.middle_name, student.last_name].filter(Boolean).join(' ') || student.name || student.admission_no || 'Student' }))} value={selectedStudent} onChange={setSelectedStudent} placeholder="Select Student..." /></div>
        <div className="student-wise-editor-actions">
        <Button type="button" variant="danger" onClick={reset}>Delete</Button>
        <Button type="button" variant="outline" onClick={reset}>Reset</Button>
        <Button type="button" variant="primary" onClick={handleSave} disabled={saving}><Save size={15} /> {saving ? 'Saving...' : 'Save'}</Button>
        </div>
      </div>
    </div>
    <EditableTable
      className="student-wise-editor-editable-table"
      columns={tableColumns}
      data={rows}
      rowKey="id"
      onCellChange={handleCellChange}
      loading={loading}
      emptyMessage="Select a student to manage discount overrides."
    />
  </div>;
};

export default StudentWiseSetupTab;
