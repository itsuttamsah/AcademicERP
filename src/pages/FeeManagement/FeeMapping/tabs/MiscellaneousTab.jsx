import React, { useEffect, useMemo, useRef, useState } from 'react';
import { RefreshCw, Save, Search } from 'lucide-react';
import { useSchedule } from '@/context/ScheduleContext';
import SearchableSelect from '@/components/SearchableSelect';
import AlertModal from '@/components/AlertModal';
import Button from '@/components/ui/Button';
import { TableSpinner } from '@/components/ui/Spinner';
import FeeMappingTable from '../components/FeeMappingTable';
import { confirmDialog } from '@/components/ConfirmDialog';
import { apiClient } from '@/utils/apiClient';

const HEAD_FOR = 'Miscellaneous Fee';

const MiscellaneousTab = ({ onDataLoaded, academicYearId, isReadOnly }) => {
  const { assignedSections } = useSchedule();
  const [classSectionKey, setClassSectionKey] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [students, setStudents] = useState([]);
  const [feeItems, setFeeItems] = useState([]);
  const [cellValues, setCellValues] = useState({});
  const [dirtyCells, setDirtyCells] = useState({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [alert, setAlert] = useState({ show: false });
  const controlsRowRef = useRef(null);

  const showAlert = (type, title, message) => setAlert({ show: true, type, title, message });
  const classSectionOptions = useMemo(() => {
    const seen = new Set();
    return (assignedSections || []).reduce((options, section) => {
      const key = `${section.class_id}-${section.section_id || ''}`;
      if (seen.has(key)) return options;
      seen.add(key);
      options.push({
        value: key,
        label: section.section_name ? `${section.class_name} - ${section.section_name}` : section.class_name,
        classOrder: Number(section.class_id) || Number.MAX_SAFE_INTEGER,
        sectionName: section.section_name || ''
      });
      return options;
    }, []).sort((a, b) => {
      if (a.classOrder !== b.classOrder) return a.classOrder - b.classOrder;
      return (a.sectionName || a.label).localeCompare(b.sectionName || b.label);
    });
  }, [assignedSections]);

  useEffect(() => {
    if (classSectionKey && classSectionOptions.length > 0) {
      const exists = classSectionOptions.some(option => option.value === classSectionKey);
      if (!exists) setClassSectionKey('');
    }
  }, [classSectionOptions, classSectionKey]);
  const [classId, sectionId] = classSectionKey ? classSectionKey.split('-') : [null, null];

  useEffect(() => {
    const element = controlsRowRef.current;
    if (!element) return undefined;
    const updateHeight = () => document.documentElement.style.setProperty('--feemapping-controls-height', `${element.offsetHeight}px`);
    updateHeight();
    const observer = new ResizeObserver(updateHeight);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const fetchData = async () => {
    if (!academicYearId || !classId) return;
    setLoading(true);
    try {
      const params = {
        class_id: classId,
        academic_year: String(academicYearId),
        head_for: HEAD_FOR,
        ...(sectionId ? { section_id: sectionId } : {}),
      };
      const data = await apiClient.get('/api/fee-mappings/individual/section', { params });
      setStudents(data.students || []);
      setFeeItems(data.feeItems || []);
      const values = {};
      (data.students || []).forEach(student => {
        values[student.id] = {};
        (data.feeItems || []).forEach(item => {
          const override = data.overrides?.[student.id]?.[item.fee_item_id];
          values[student.id][item.fee_item_id] = override === undefined ? '' : String(override);
        });
      });
      setCellValues(values);
      setDirtyCells({});
      onDataLoaded?.(data.feeItems?.length || 0, new Date().toLocaleString('en-GB'), 'Admin');
    } catch (error) {
      showAlert('danger', 'Error', error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, [classSectionKey, academicYearId]);

  const filteredStudents = useMemo(() => {
    const ordered = [...students];
    const term = searchTerm.trim().toLowerCase();
    return term ? ordered.filter(student => student.name.toLowerCase().includes(term) || String(student.roll_no || '').includes(term)) : ordered;
  }, [students, searchTerm]);

  const updateCell = (studentId, feeItemId, value) => {
    if (!/^\d*\.?\d*$/.test(value)) return;
    setCellValues(previous => ({ ...previous, [studentId]: { ...previous[studentId], [feeItemId]: value } }));
    setDirtyCells(previous => ({ ...previous, [studentId]: { ...previous[studentId], [feeItemId]: true } }));
  };

  const handleSave = async () => {
    const entries = Object.entries(dirtyCells).flatMap(([studentId, items]) => Object.keys(items).filter(feeItemId => items[feeItemId] && cellValues[studentId]?.[feeItemId] !== '').map(feeItemId => ({ student_id: Number(studentId), fee_item_id: Number(feeItemId), amount: Number(cellValues[studentId][feeItemId]) })));
    if (!entries.length) return showAlert('info', 'Nothing to Save', 'No miscellaneous fees were changed.');
    setSaving(true);
    try {
      await apiClient.post(
        '/api/fee-mappings/individual/section',
        { entries, academic_year: academicYearId },
        { params: { academic_year: String(academicYearId) } }
      );
      showAlert('success', 'Saved!', `${entries.length} miscellaneous fee change(s) saved successfully.`);
      fetchData();
    } catch (error) {
      showAlert('danger', 'Save Failed', error.message);
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => { if (await confirmDialog('Reset miscellaneous fees to their saved values?')) fetchData(); };

  if (!academicYearId) return <div style={{ padding: '40px', textAlign: 'center', color: '#64748b' }}>Select an academic year above to manage miscellaneous fees.</div>;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div ref={controlsRowRef} className="feemapping-controls-sticky" style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: '16px', padding: '0px 0', marginBottom: '10px', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: '14px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', flexDirection: 'column', width: '220px' }}>
            <label style={{ fontSize: '13px', color: '#475569', fontWeight: '600', marginBottom: '6px' }}>Class - Section</label>
            <SearchableSelect options={classSectionOptions} value={classSectionKey} onChange={setClassSectionKey} placeholder="Select a class and section..." />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', width: '220px' }}>
            <label style={{ fontSize: '13px', color: '#475569', fontWeight: '600', marginBottom: '6px' }}>Search Student</label>
            <div className="tbl-search" style={{ width: '220px' }}>
              <input type="text" value={searchTerm} onChange={event => setSearchTerm(event.target.value)} placeholder="Name, roll or ADM..." aria-label="Search students by name, roll number or admission number" style={{ width: '186px' }} />
              <div className="tbl-search-icon" aria-hidden="true"><Search size={16} /></div>
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '10px' }}>
          <Button onClick={handleReset} disabled={!classSectionKey || loading || isReadOnly} variant="outline" style={{ gap: '6px', opacity: (!classSectionKey || loading || isReadOnly) ? 0.6 : 1 }}>
            Reset
          </Button>
          <Button onClick={handleSave} disabled={saving || isReadOnly || !classSectionKey} variant="primary" style={{ gap: '6px', opacity: (saving || isReadOnly || !classSectionKey) ? 0.6 : 1 }}>
            {saving ? 'Saving...' : isReadOnly ? 'Year Closed' : 'Save'}
          </Button>
        </div>
      </div>

      <FeeMappingTable style={{ border: '1px solid #e2e8f0', borderRadius: '4px' }}>
        <table className="data-table" style={{ width: '100%', minWidth: '980px', tableLayout: 'fixed', borderCollapse: 'separate', borderSpacing: 0 }}>
          <thead className="sticky-thead"><tr style={{ height: '48px' }}>
            <th className="sticky-header-cell sticky-col" style={{ position: 'sticky', top: 0, left: 0, zIndex: 30, width: '120px', minWidth: '120px', background: '#f8fafc', padding: '12px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', lineHeight: '1.35', whiteSpace: 'nowrap', textAlign: 'left' }}>ADM</th>
            <th className="sticky-header-cell sticky-col" style={{ position: 'sticky', top: 0, left: '120px', zIndex: 30, width: '260px', minWidth: '260px', background: '#f8fafc', padding: '12px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', lineHeight: '1.35', whiteSpace: 'nowrap', textAlign: 'left' }}>Student Name</th>
            {feeItems.map(item => <th key={item.fee_item_id} className="sticky-header-cell" style={{ position: 'sticky', top: 0, zIndex: 20, textAlign: 'right', whiteSpace: 'nowrap', padding: '12px 12px', verticalAlign: 'middle', width: '180px', minWidth: '180px', background: '#f8fafc', borderBottom: '1px solid #cbd5e1', lineHeight: '1.35' }}>{item.name}</th>)}
          </tr></thead>
          <tbody>
            {!classSectionKey ? <tr><td colSpan={feeItems.length + 2} style={{ textAlign: 'center', padding: '30px', color: '#94a3b8' }}>Select a class-section to view students.</td></tr> : loading ? <TableSpinner colSpan={feeItems.length + 2} text="Loading students..." /> : !filteredStudents.length ? <tr><td colSpan={feeItems.length + 2} style={{ textAlign: 'center', padding: '30px', color: '#94a3b8' }}>No students match your search.</td></tr> : filteredStudents.map((student, index) => <tr key={student.id} style={{ background: index % 2 === 0 ? '#fff' : '#f8fafc', height: '42px' }}>
              <td className="sticky-col" style={{ position: 'sticky', left: 0, width: '120px', minWidth: '120px', zIndex: 10, background: index % 2 === 0 ? '#fff' : '#f8fafc', borderRight: '1px solid #cbd5e1', whiteSpace: 'nowrap', color: '#64748b', fontWeight: 600, padding: '6px 16px', lineHeight: '1.2' }}>{student.registration_no || student.id}</td>
              <td className="sticky-col" style={{ position: 'sticky', left: '120px', width: '260px', minWidth: '260px', zIndex: 10, background: index % 2 === 0 ? '#fff' : '#f8fafc', borderRight: '1px solid #cbd5e1', whiteSpace: 'nowrap', fontWeight: 500, padding: '6px 16px', color: '#1e293b', lineHeight: '1.2' }}>{student.name}{student.roll_no ? <span style={{ color: '#94a3b8', fontWeight: '400' }}> (Roll {student.roll_no})</span> : ''}</td>
              {feeItems.map(item => <td key={item.fee_item_id} style={{ padding: '4px 10px', textAlign: 'right', height: '42px' }}><input type="text" value={cellValues[student.id]?.[item.fee_item_id] ?? ''} placeholder={String(item.class_amount ?? 0)} disabled={isReadOnly} onChange={event => updateCell(student.id, item.fee_item_id, event.target.value)} style={{ width: '110px', padding: '6px 8px', textAlign: 'right', border: dirtyCells[student.id]?.[item.fee_item_id] ? '1px solid #3b82f6' : '1px solid #e2e8f0', background: isReadOnly ? '#f8fafc' : (dirtyCells[student.id]?.[item.fee_item_id] ? '#fefce8' : '#fff'), borderRadius: '4px', fontSize: '13px', outline: 'none', cursor: isReadOnly ? 'not-allowed' : 'text', lineHeight: '1.2', height: '28px' }} /></td>)}
            </tr>)}
          </tbody>
        </table>
      </FeeMappingTable>
      <AlertModal show={alert.show} title={alert.title} message={alert.message} type={alert.type} />
    </div>
  );
};

export default MiscellaneousTab;