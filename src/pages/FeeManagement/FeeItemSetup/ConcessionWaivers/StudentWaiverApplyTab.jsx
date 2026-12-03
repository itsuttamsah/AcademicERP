import React, { useState, useEffect } from 'react';
import { useSchedule } from '@/context/ScheduleContext';
import SearchableSelect from '@/components/SearchableSelect';
import AlertModal from '@/components/AlertModal';
import API_URL from '@/config/api';
import { BS_MONTH_NAMES } from '@/utils/bsDateUtils';
import { Plus, Trash2 } from 'lucide-react';
import Button from '@/components/ui/Button';
import { apiClient } from '@/utils/apiClient';

const initialForm = {
  student_id: '',
  category_id: '',
  adjustment_type: 'concession',
  academic_year: '',
  bill_id: '',
  remarks: ''
};

const createAdjustmentRow = () => ({
  id: `${Date.now()}-${Math.random()}`,
  fee_item_id: '',
  waiver_type: 'amount',
  waiver_value: '',
  amount_value: '',
  percentage_value: '',
  applied_month: 'All',
  effective_from_month: '',
  effective_to_month: ''
});

const StudentWaiverApplyTab = () => {
  const { selectedYearObj } = useSchedule();
  
  // Options
  const [classSections, setClassSections] = useState([]);
  const [students, setStudents] = useState([]);
  const [categories, setCategories] = useState([]);
  const [feeItems, setFeeItems] = useState([]);
  const [classFeeAmounts, setClassFeeAmounts] = useState({});
  const [bills, setBills] = useState([]);
  
  // Selections
  const [selectedClassId, setSelectedClassId] = useState('');
  
  // Form State
  const [form, setForm] = useState(initialForm);
  const [adjustmentRows, setAdjustmentRows] = useState(() => [createAdjustmentRow()]);
  const [saving, setSaving] = useState(false);
  const [loadingStudents, setLoadingStudents] = useState(false);

  // Modals
  const [alertModal, setAlertModal] = useState({ show: false, type: 'success', title: '', message: '' });
  const showAlert = (type, title, message) => setAlertModal({ show: true, type, title, message });
  const closeAlert = () => setAlertModal((prev) => ({ ...prev, show: false }));

  useEffect(() => {
    fetchInitialData();
  }, []);

  useEffect(() => {
    setForm(previous => ({ ...previous, academic_year: selectedYearObj?.year_name || '' }));
  }, [selectedYearObj]);

  useEffect(() => {
    if (!selectedYearObj?.id) {
      setClassFeeAmounts({});
      return;
    }
    apiClient.get('/api/fee-mappings/class-rules', { params: { academic_year: selectedYearObj.id } })
      .then(data => setClassFeeAmounts(data?.mappings || {}))
      .catch(() => setClassFeeAmounts({}));
  }, [selectedYearObj]);

  const fetchInitialData = async () => {
    try {
      const [classesArr, sectionsArr, catData, feeData] = await Promise.all([
        apiClient.get('/api/classes').catch(() => []),
        apiClient.get('/api/sections').catch(() => []),
        apiClient.get('/api/concessions/categories').catch(() => []),
        apiClient.get('/api/fee-items').catch(() => [])
      ]);

      const combined = [];
      const sortedClasses = (Array.isArray(classesArr) ? classesArr : []).sort((a, b) => (
        (Number(a.order_no) || Number.MAX_SAFE_INTEGER) - (Number(b.order_no) || Number.MAX_SAFE_INTEGER)
        || String(a.name || '').localeCompare(String(b.name || ''), undefined, { numeric: true })
      ));
      const sectionAssigns = Array.isArray(sectionsArr) ? sectionsArr : [];

      sortedClasses.forEach(c => {
        const sectionsForClass = sectionAssigns.filter(sa => sa.class_id === c.id);
        if (sectionsForClass.length > 0) {
          sectionsForClass.forEach(sa => {
            combined.push({ value: `${c.id}_${sa.section_id}`, label: `${c.name}-${sa.section_name}` });
          });
        } else {
          combined.push({ value: `${c.id}_`, label: `${c.name}` });
        }
      });
      setClassSections(combined);

      setCategories(Array.isArray(catData) ? catData : []);
      setFeeItems(Array.isArray(feeData) ? feeData : (feeData?.items || []));
    } catch (err) {
      console.error('Error fetching data:', err);
    }
  };

  useEffect(() => {
    if (selectedClassId) {
      const [cId, sId] = selectedClassId.split('_');
      fetchStudents(cId, sId);
    } else {
      setStudents([]);
      setForm(prev => ({ ...prev, student_id: '' }));
      setBills([]);
    }
  }, [selectedClassId]);

  useEffect(() => {
    if (!form.student_id || !selectedYearObj?.year_name) {
      setBills([]);
      return;
    }
    const loadBills = async () => {
      try {
        const data = await apiClient.get('/api/billing/search', {
          params: { academic_year: selectedYearObj.year_name, student_id: form.student_id }
        });
        setBills(Array.isArray(data) ? data : []);
      } catch (error) {
        setBills([]);
      }
    };
    loadBills();
  }, [form.student_id, selectedYearObj]);

  const fetchStudents = async (classId, sectionId) => {
    setLoadingStudents(true);
    try {
      const params = { class_id: classId };
      if (sectionId && sectionId !== 'null' && sectionId !== 'undefined') {
        params.section_id = sectionId;
      }
      const data = await apiClient.get('/api/students', { params });
      const stdList = Array.isArray(data) ? data : (data?.students || []);
      setStudents(stdList);
    } catch (err) {
      console.error(err);
      setStudents([]);
    } finally {
      setLoadingStudents(false);
    }
  };

  const handleReset = () => {
    setForm({ ...initialForm, academic_year: selectedYearObj?.year_name || '' });
    setAdjustmentRows([createAdjustmentRow()]);
    setSelectedClassId('');
  };

  const updateAdjustmentRow = (rowId, field, value) => {
    setAdjustmentRows(rows => rows.map(row => row.id === rowId ? { ...row, [field]: value } : row));
  };

  const removeAdjustmentRow = (rowId) => {
    setAdjustmentRows(rows => rows.length > 1 ? rows.filter(row => row.id !== rowId) : rows);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.student_id || !form.category_id || !adjustmentRows.length || (form.adjustment_type === 'waiver' && !form.bill_id)) {
      showAlert('danger', 'Validation Error', 'Please fill all required fields.');
      return;
    }
    if (adjustmentRows.some(row => !row.fee_item_id || !row.waiver_value)) {
      showAlert('danger', 'Validation Error', 'Complete every adjustment row before submitting.');
      return;
    }
    if (new Set(adjustmentRows.map(row => String(row.fee_item_id))).size !== adjustmentRows.length) {
      showAlert('danger', 'Validation Error', 'A fee item cannot be repeated in the same adjustment.');
      return;
    }

    setSaving(true);
    try {
      await apiClient.post('/api/concessions/applications', {
        ...form,
        items: adjustmentRows.map(({ id, amount_value, percentage_value, ...row }) => ({
          ...row,
          waiver_value: row.waiver_type === 'percentage' ? percentage_value : amount_value
        }))
      });
      showAlert('success', 'Submitted!', 'Adjustment rows submitted and are pending approval.');
      handleReset();
    } catch (err) {
      showAlert('danger', 'Error', err.message || 'Failed to submit application.');
    } finally {
      setSaving(false);
    }
  };

  // Derive allowed fee items based on selected category
  const selectedCatObj = categories.find(c => String(c.id) === String(form.category_id));
  const allowedFeeItems = selectedCatObj && Array.isArray(selectedCatObj.allowed_items) 
    ? feeItems.filter(f => selectedCatObj.allowed_items.includes(f.id))
    : feeItems;
    
  const feeItemOptions = allowedFeeItems.map(f => ({ value: String(f.id), label: f.fee_head_name }));
  const categoryOptions = categories.filter(c => c.is_active).map(c => ({ value: String(c.id), label: c.name }));
  const studentOptions = students.map(student => ({
    value: String(student.id),
    label: `${[student.first_name, student.middle_name, student.last_name].filter(Boolean).join(' ')} (${student.registration_no || 'No reg. no.'})`
  }));
  
  const selectedStudent = students.find(student => String(student.id) === String(form.student_id));
  const selectedCategory = categories.find(category => String(category.id) === String(form.category_id));
  const selectedClassNumber = selectedClassId.split('_')[0];

  const monthOptions = [
    { value: 'All', label: 'All months' },
    ...BS_MONTH_NAMES.map((month, index) => ({ value: String(index + 1), label: month }))
  ];
  const periodOptions = monthOptions.filter(option => option.value !== 'All');
  const billOptions = bills.map(bill => ({
    value: String(bill.bill_id),
    label: `${bill.bill_no} - Month ${bill.billing_month} - Rs. ${Number(bill.net_payable || 0).toFixed(2)}`
  }));
  
  const getActualFee = row => Number(classFeeAmounts[selectedClassNumber]?.[row.fee_item_id] || 0);
  
  const getRowAmount = row => {
    if (row.amount_value !== '') return row.amount_value;
    if (row.waiver_value === '') return '';
    const actualFee = getActualFee(row);
    return (row.waiver_type === 'percentage' ? actualFee * Number(row.waiver_value) / 100 : Number(row.waiver_value)).toFixed(2);
  };
  
  const getRowPercentage = row => {
    if (row.percentage_value !== '') return row.percentage_value;
    if (row.waiver_value === '') return '';
    const actualFee = getActualFee(row);
    return (row.waiver_type === 'amount' ? actualFee > 0 ? Number(row.waiver_value) / actualFee * 100 : 0 : Number(row.waiver_value)).toFixed(2);
  };
  
  const clampInputValue = (value, maximum) => {
    if (value === '') return '';
    const numericValue = Number(value);
    if (!Number.isFinite(numericValue)) return '';
    if (numericValue < 0) return '0';
    if (numericValue > maximum) return String(maximum);
    return value;
  };

  return (
    <>
      <AlertModal show={alertModal.show} type={alertModal.type} title={alertModal.title} message={alertModal.message} onClose={closeAlert} />
      <div className="form-section">
        <form onSubmit={handleSave}>
          <div className="adjustment-top-panel">
            <div className="adjustment-form-fields">
              <div className="form-group">
                <label>Class-Section <span>*</span></label>
                <SearchableSelect 
                  options={classSections}
                  value={selectedClassId}
                  onChange={setSelectedClassId}
                  placeholder="Select Class-Section"
                />
              </div>
              
              <div className="form-group">
                <label>Name of Student <span>*</span> {loadingStudents && <small>(Loading...)</small>}</label>
                <SearchableSelect 
                  options={studentOptions}
                  value={form.student_id}
                  onChange={(v) => setForm(prev => ({ ...prev, student_id: v }))}
                  placeholder="Select Student Name"
                  disabled={!selectedClassId || loadingStudents}
                />
              </div>

              <div className="form-group">
                <label>Select Concession Or Waiver <span>*</span></label>
                <SearchableSelect
                  options={[{ value: 'concession', label: 'Concession' }, { value: 'waiver', label: 'Waiver' }]}
                  value={form.adjustment_type}
                  onChange={value => setForm(previous => ({ ...previous, adjustment_type: value, bill_id: '' }))}
                  placeholder="Select Concession or Waiver"
                />
              </div>

              <div className="form-group">
                <label>Adjustment Category <span>*</span></label>
                <SearchableSelect options={categoryOptions} value={form.category_id} onChange={value => setForm(previous => ({ ...previous, category_id: value }))} placeholder="Select Category" />
              </div>

              <div className="adjustment-description">
                <strong>Description:</strong>
                <span>{selectedCategory?.description || 'Select an adjustment category to view its description.'}</span>
              </div>
              
              {form.adjustment_type === 'waiver' && (
                <div className="form-group adjustment-target-bill">
                  <label>Target Bill <span>*</span></label>
                  <SearchableSelect options={billOptions} value={form.bill_id} onChange={value => setForm(previous => ({ ...previous, bill_id: value }))} placeholder={bills.length ? 'Select Bill' : 'No bills found'} disabled={!form.student_id || !bills.length} />
                </div>
              )}
            </div>

            {/* REDESIGNED STUDENT SUMMARY CARD */}
            <div className="student-summary-card">
              <div className="student-avatar">
                {selectedStudent?.photo ? (
                  <img src={`${API_URL}/uploads/students/${selectedStudent.photo}`} alt="Student" />
                ) : (
                  <img
                    src={selectedStudent?.gender?.toLowerCase() === 'female' ? '/assets/Student-Girl-Icon.png' : '/assets/Student-Boy-Icon.png'}
                    alt="Student placeholder"
                  />
                )}
              </div>
              <div className="student-summary-grid">
                <div><b>Name</b><span>{selectedStudent ? [selectedStudent.first_name, selectedStudent.middle_name, selectedStudent.last_name].filter(Boolean).join(' ') : '-'}</span></div>
                <div><b>Class</b><span>{selectedStudent?.class_name || '-'}</span></div>
                <div><b>Section</b><span>{selectedStudent?.section_name || '-'}</span></div>
                <div><b>Roll No.</b><span>{selectedStudent?.roll_no || '-'}</span></div>
                <div><b>Father's Name</b><span>{selectedStudent?.father_name || '-'}</span></div>
                <div><b>Contact</b><span>{selectedStudent?.contact_no || '-'}</span></div>
                <div><b>Address</b><span>{selectedStudent?.curr_address || selectedStudent?.perm_address || '-'}</span></div>
                <div><b>Reg No.</b><span>{selectedStudent?.registration_no || '-'}</span></div>
              </div>
            </div>
          </div>

          <div className="adjustment-items-table-wrap">
            <div className="data-table-container adjustment-items-table-container">
              <table className="data-table adjustment-items-table">
                <thead>
                  <tr>
                    <th rowSpan={2} style={{ width: '52px' }}>S.N</th>
                    <th rowSpan={2} style={{ width: '28%' }}>Fee Heading</th>
                    <th rowSpan={2}>Actual Fee</th>
                    <th colSpan={2}>Fee Period</th>
                    <th colSpan={2}>Calculation</th>
                    <th rowSpan={2}>Net Payable</th>
                    <th rowSpan={2} style={{ width: '84px' }}>Action</th>
                  </tr>
                  <tr className="adjustment-items-subhead">
                    <th className="adjustment-period-header">From</th>
                    <th className="adjustment-period-header">To</th>
                    <th>Amount</th>
                    <th>Percentage</th>
                  </tr>
                </thead>
                <tbody>
                  {adjustmentRows.map(row => (
                    <tr key={row.id}>
                      <td className="adjustment-serial-cell">{adjustmentRows.indexOf(row) + 1}</td>
                      <td>
                        <SearchableSelect options={feeItemOptions.filter(option => !adjustmentRows.some(other => other.id !== row.id && String(other.fee_item_id) === String(option.value)))} value={row.fee_item_id} onChange={value => updateAdjustmentRow(row.id, 'fee_item_id', value)} placeholder={form.category_id ? 'Select fee item' : 'Select category first'} disabled={!form.category_id} />
                      </td>
                      <td>
                        <span className="adjustment-actual-fee">{Number(classFeeAmounts[selectedClassNumber]?.[row.fee_item_id] || 0).toFixed(2)}</span>
                      </td>
                      <td className="adjustment-period-cell">
                        <SearchableSelect options={periodOptions} value={row.effective_from_month} onChange={value => updateAdjustmentRow(row.id, 'effective_from_month', value)} placeholder="From" />
                      </td>
                      <td className="adjustment-period-cell">
                        <SearchableSelect options={periodOptions} value={row.effective_to_month} onChange={value => updateAdjustmentRow(row.id, 'effective_to_month', value)} placeholder="To" />
                      </td>
                      <td>
                        <input className="form-control adjustment-calculation-field" type="number" min="0" max={getActualFee(row)} step="0.01" value={getRowAmount(row)} onChange={event => { const value = clampInputValue(event.target.value, getActualFee(row)); setAdjustmentRows(rows => rows.map(item => item.id === row.id ? { ...item, amount_value: value, percentage_value: '', waiver_type: 'amount', waiver_value: value } : item)); }} placeholder="Amount" />
                      </td>
                      <td>
                        <input className="form-control adjustment-calculation-field" type="number" min="0" max="100" step="0.01" value={getRowPercentage(row)} onChange={event => { const value = clampInputValue(event.target.value, 100); setAdjustmentRows(rows => rows.map(item => item.id === row.id ? { ...item, percentage_value: value, amount_value: '', waiver_type: 'percentage', waiver_value: value } : item)); }} placeholder="%" />
                      </td>
                      <td>
                        <span className="adjustment-net-payable">{(() => { const actual = Number(classFeeAmounts[selectedClassNumber]?.[row.fee_item_id] || 0); const reduction = row.waiver_type === 'percentage' ? actual * Number(row.waiver_value || 0) / 100 : Number(row.waiver_value || 0); return Math.max(0, actual - reduction).toFixed(2); })()}</span>
                      </td>
                      <td>
                        <div className="adjustment-row-actions">
                          <button type="button" className="tbl-icon-btn adjustment-icon-button add" onClick={() => setAdjustmentRows(rows => [...rows, createAdjustmentRow()])} disabled={!form.category_id} title="Add fee item"><Plus size={18} /></button>
                          <button type="button" className="tbl-icon-btn adjustment-icon-button remove" onClick={() => removeAdjustmentRow(row.id)} disabled={adjustmentRows.length === 1} title="Remove fee item"><Trash2 size={16} /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="adjustment-remarks-row form-group">
            <label>Remarks</label>
            <input className="form-control" type="text" value={form.remarks} onChange={event => setForm(previous => ({ ...previous, remarks: event.target.value }))} placeholder="Reason for this adjustment" />
          </div>

          <div className="form-btn-row" style={{ marginTop: '20px' }}>
            <Button type="button" variant="outline" onClick={handleReset}>Reset</Button>
            <Button type="submit" variant="primary" disabled={saving || !form.student_id}>
              {saving ? 'Submitting...' : 'Submit Adjustment'}
            </Button>
          </div>
        </form>
      </div>
    </>
  );
};

export default StudentWaiverApplyTab;