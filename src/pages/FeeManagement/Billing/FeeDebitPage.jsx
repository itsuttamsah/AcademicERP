import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRightLeft, Save } from 'lucide-react';
import SearchableSelect from '@/components/SearchableSelect';
import { useSchedule } from '@/context/ScheduleContext';
import Button from '@/components/ui/Button';
import { confirmDialog } from '@/components/ConfirmDialog';
import apiClient from '@/utils/apiClient';
import { TableSpinner } from '@/components/ui/Spinner';
import './FeeDebitPage.css';

const MONTHS = ['Baishakh', 'Jestha', 'Ashadh', 'Shrawan', 'Bhadra', 'Ashoj', 'Kartik', 'Mangsir', 'Poush', 'Magh', 'Falgun', 'Chaitra'];

const sortRoll = rows => [...rows].sort((a, b) => {
  const ar = String(a.roll_no ?? '').trim(); const br = String(b.roll_no ?? '').trim();
  if (!ar && !br) return Number(a.id) - Number(b.id);
  if (!ar) return 1; if (!br) return -1;
  return Number(ar) - Number(br) || ar.localeCompare(br, undefined, { numeric: true });
});

const FeeDebitPage = () => {
  const { activeYear: scheduleYear, selectedYearObj } = useSchedule();
  const academicYear = scheduleYear || selectedYearObj?.year_name || localStorage.getItem('academic_year') || '2083';
  const [classes, setClasses] = useState([]); const [sections, setSections] = useState([]);
  const [classValue, setClassValue] = useState(''); const [month, setMonth] = useState(1);
  const [rows, setRows] = useState([]); const [feeItems, setFeeItems] = useState([]);
  const [showLeft, setShowLeft] = useState(false); const [sortMode, setSortMode] = useState('roll');
  const [loading, setLoading] = useState(false); const [saving, setSaving] = useState(false);
  const [transferMonth, setTransferMonth] = useState(''); const [message, setMessage] = useState('');

  useEffect(() => {
    Promise.all([
      apiClient.get('/api/classes').catch(() => []),
      apiClient.get('/api/sections/assignments').catch(() => []),
    ]).then(([classData, sectionData]) => {
      setClasses(Array.isArray(classData) ? classData : []);
      setSections(Array.isArray(sectionData) ? sectionData : []);
    }).catch(() => setMessage('Unable to load classes.'));
  }, []);

  const classOptions = useMemo(() => classes.map(c => {
    const classSections = sections.filter(s => s.class_id === c.id);
    return classSections.length ? classSections.map(s => ({ value: `${c.id}_${s.section_id}`, label: `${c.name} - ${s.section_name}` })) : [{ value: `${c.id}_`, label: c.name }];
  }).flat(), [classes, sections]);

  const loadGrid = async () => {
    if (!classValue) { setMessage('Select a class first.'); return; }
    setLoading(true); setMessage('');
    const [classId, sectionId] = classValue.split('_');
    const params = new URLSearchParams({ class_id: classId, academic_year: academicYear, billing_month: String(month), show_left: String(showLeft) });
    if (sectionId) params.set('section_id', sectionId);
    try {
      const data = await apiClient.get(`/api/fee-debit/section?${params}`);
      const debitMap = data.debits || {};
      setFeeItems(data.feeItems || []);
      const students = (data.students || []).map(student => {
        const values = {};
        (data.feeItems || []).forEach(item => {
          const debit = debitMap[`${student.id}:${item.id}`] || {};
          values[item.id] = {
            rate: debit.rate ?? 0,
            discount_percent: debit.discount_percent ?? 0,
            discount_amount: debit.discount_amount ?? 0,
            amount: debit.amount ?? 0,
          };
        });
        return { ...student, values };
      });
      setRows(sortRoll(students));
    } catch (error) { setRows([]); setMessage(error.message); } finally { setLoading(false); }
  };

  useEffect(() => { if (classValue) loadGrid(); }, [classValue, month, showLeft, academicYear]);

  const updateValue = (studentId, itemId, field, value) => setRows(previous => previous.map(row => {
    if (row.id !== studentId) return row;
    const current = { ...row.values[itemId], [field]: value }; const rate = Number(current.rate) || 0;
    if (field === 'discount_percent') current.discount_amount = Math.min(rate, rate * Math.max(0, Math.min(100, Number(value) || 0)) / 100).toFixed(2);
    if (field === 'discount_amount') current.discount_percent = rate ? ((Number(value) || 0) / rate * 100).toFixed(2) : 0;
    current.amount = Math.max(0, rate - (Number(current.discount_amount) || 0)).toFixed(2);
    return { ...row, values: { ...row.values, [itemId]: current } };
  }));

  const save = async () => {
    setSaving(true); setMessage('');
    try {
      const entries = rows.flatMap(row => feeItems.map(item => ({ student_id: row.id, fee_item_id: item.id, ...row.values[item.id] })));
      const data = await apiClient.post('/api/fee-debit/section', { academic_year: academicYear, billing_month: month, entries });
      setMessage(data?.message || 'Saved successfully.');
      await loadGrid();
    } catch (error) { setMessage(error.message); } finally { setSaving(false); }
  };

  const transfer = async () => {
    if (!transferMonth || !await confirmDialog(`Transfer ${MONTHS[month - 1]} entries to ${MONTHS[Number(transferMonth) - 1]}?`)) return;
    setMessage('');
    const entries = rows.flatMap(row => feeItems.map(item => ({ student_id: row.id, fee_item_id: item.id })));
    try {
      const data = await apiClient.post('/api/fee-debit/transfer', { academic_year: academicYear, from_month: month, to_month: Number(transferMonth), entries });
      setMessage(data?.message || 'Transfer successful.');
    } catch (error) { setMessage(error.message); }
  };

  const visibleRows = sortMode === 'name' ? [...rows].sort((a, b) => a.name.localeCompare(b.name)) : sortRoll(rows);
  return <div className="module-container fee-debit-page">
    <div className="fee-debit-toolbar">
      <div className="fee-debit-field"><label>Class</label><SearchableSelect options={classOptions} value={classValue} onChange={setClassValue} placeholder="Select class / section" /></div>
      <label className="fee-debit-check"><input type="checkbox" checked={showLeft} onChange={e => setShowLeft(e.target.checked)} /> Show Left Students</label>
      <div className="fee-debit-field"><label>For Month</label><SearchableSelect options={MONTHS.map((label, index) => ({ value: index + 1, label: `${label}-${academicYear.slice(-2)}` }))} value={month} onChange={value => setMonth(Number(value))} /></div>
      <div className="fee-debit-field fee-debit-sort"><label>Sorting</label><SearchableSelect options={[{ value: 'roll', label: 'Roll No.' }, { value: 'name', label: 'Student Name' }]} value={sortMode} onChange={setSortMode} /></div>
      <Button variant="primary" onClick={save} disabled={saving || loading || !rows.length}><Save size={15} /> {saving ? 'Saving...' : 'Save'}</Button>
      <div className="fee-debit-transfer"><label>Transfer to month</label><SearchableSelect options={MONTHS.map((label, index) => ({ value: index + 1, label }))} value={transferMonth} onChange={setTransferMonth} placeholder="Select month" /></div>
      <button className="btn btn-success" onClick={transfer} disabled={!rows.length || !transferMonth}><ArrowRightLeft size={15} /> Transfer</button>
    </div>
    {message && <div className="fee-debit-message">{message}</div>}
    <div className="fee-debit-table-wrap"><div className="fee-debit-table-scroll"><table className="fee-debit-table"><thead><tr><th rowSpan="2">Regd. No.</th><th rowSpan="2">Roll No.</th><th rowSpan="2" className="fee-debit-student">Name</th>{feeItems.map(item => <th colSpan="4" key={item.id}>{item.fee_head_name}</th>)}</tr><tr>{feeItems.flatMap(item => ['Rate', 'Dis%', 'Dis. Amt.', 'Amount'].map(label => <th className="fee-debit-subhead" key={`${item.id}-${label}`}>{label}</th>))}</tr></thead><tbody>{loading ? <TableSpinner colSpan={3 + feeItems.length * 4} text="Loading fee debit sheet..." /> : !rows.length ? <tr><td colSpan={3 + feeItems.length * 4} className="fee-debit-empty">Select a class to load students.</td></tr> : visibleRows.map(row => <tr key={row.id}><td>{row.registration_no}</td><td>{row.roll_no || '-'}</td><td className="fee-debit-student">{row.name}</td>{feeItems.flatMap(item => { const value = row.values[item.id] || {}; return [<td key="rate"><input type="number" min="0" value={value.rate ?? ''} onChange={e => updateValue(row.id, item.id, 'rate', e.target.value)} /></td>, <td key="percent"><input type="number" min="0" max="100" value={value.discount_percent ?? ''} onChange={e => updateValue(row.id, item.id, 'discount_percent', e.target.value)} /></td>, <td key="discount"><input type="number" min="0" value={value.discount_amount ?? ''} onChange={e => updateValue(row.id, item.id, 'discount_amount', e.target.value)} /></td>, <td key="amount" className="fee-debit-amount">{Number(value.amount || 0).toFixed(2)}</td>]; })}</tr>)}</tbody></table></div></div>
  </div>;
};

export default FeeDebitPage;
