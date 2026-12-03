import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Search } from 'lucide-react';
import apiClient from '@/utils/apiClient';
import { useSchedule } from '@/context/ScheduleContext';
import SearchableSelect from '@/components/SearchableSelect';
import AlertModal from '@/components/AlertModal';
import Button from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import FeeMappingTable from '../components/FeeMappingTable';

const HEAD_FOR = 'Day Boarders Fee';

const BoardingPlansTab = ({ academicYearId, isReadOnly, onDataLoaded }) => {
  const { assignedSections } = useSchedule();

  const [classSectionKey, setClassSectionKey] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  const [students, setStudents] = useState([]);
  const [feeItems, setFeeItems] = useState([]);
  const [dirtyStatuses, setDirtyStatuses] = useState({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [alertConfig, setAlertConfig] = useState({ show: false, title: '', message: '', type: 'info' });
  const showAlert = (type, title, message) => setAlertConfig({ show: true, type, title, message });

  const controlsRowRef = useRef(null);
  useEffect(() => {
    const el = controlsRowRef.current;
    if (!el) return;
    const updateHeight = () => {
      document.documentElement.style.setProperty('--feemapping-controls-height', `${el.offsetHeight}px`);
    };
    updateHeight();
    const observer = new ResizeObserver(updateHeight);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const classSectionOptions = useMemo(() => {
    const seen = new Set();
    const opts = [];
    (assignedSections || []).forEach(cs => {
      const key = `${cs.class_id}-${cs.section_id || ''}`;
      if (seen.has(key)) return;
      seen.add(key);
      opts.push({
        value: key,
        label: cs.section_name ? `${cs.class_name} - ${cs.section_name}` : cs.class_name,
        classOrder: Number(cs.class_id) || Number.MAX_SAFE_INTEGER,
        sectionName: cs.section_name || ''
      });
    });
    return opts.sort((a, b) => {
      if (a.classOrder !== b.classOrder) return a.classOrder - b.classOrder;
      return (a.sectionName || a.label).localeCompare(b.sectionName || b.label);
    });
  }, [assignedSections]);

  useEffect(() => {
    if (classSectionKey && classSectionOptions.length > 0) {
      const exists = classSectionOptions.some(opt => opt.value === classSectionKey);
      if (!exists) setClassSectionKey('');
    }
  }, [classSectionOptions, classSectionKey]);

  const [classId, sectionId] = classSectionKey ? classSectionKey.split('-') : [null, null];

  const fetchData = async () => {
    if (!classId || !academicYearId) return;
    setLoading(true);
    try {
      const params = new URLSearchParams({ class_id: classId, academic_year: academicYearId, head_for: HEAD_FOR });
      if (sectionId) params.append('section_id', sectionId);
      const data = await apiClient.get(`/api/fee-mappings/individual/section?${params.toString()}`);

      const orderedStudents = [...(data.students || [])].sort((a, b) => {
        const rollA = String(a.roll_no ?? '').trim();
        const rollB = String(b.roll_no ?? '').trim();
        if (!rollA && !rollB) return Number(a.id) - Number(b.id);
        if (!rollA) return 1;
        if (!rollB) return -1;
        const numericOrder = Number(rollA) - Number(rollB);
        return Number.isNaN(numericOrder) || numericOrder === 0
          ? rollA.localeCompare(rollB, undefined, { numeric: true })
          : numericOrder;
      });
      setStudents(orderedStudents);
      setFeeItems(data.feeItems);
      setDirtyStatuses({});

      if (onDataLoaded) {
        onDataLoaded(data.feeItems.length, new Date().toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true }), 'Admin');
      }
    } catch (err) {
      showAlert('danger', 'Error', err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (classSectionKey) fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classSectionKey, academicYearId]);

  const handleDayBoarderChange = (studentId, checked) => {
    setStudents(prev => prev.map(student => (
      student.id === studentId ? { ...student, is_day_boarder: checked } : student
    )));
    setDirtyStatuses(prev => ({ ...prev, [studentId]: checked }));
  };

  const handleReset = async () => {
    if (!academicYearId || !classSectionKey || loading || saving) return;
    setSaving(true);
    try {
      const statuses = students.map(s => ({
        student_id: Number(s.id),
        is_day_boarder: false,
      }));

      if (statuses.length === 0) {
        setSaving(false);
        return;
      }

      await apiClient.post(`/api/fee-mappings/individual/section?academic_year=${academicYearId}`, {
        entries: [],
        statuses,
        academic_year: academicYearId
      });

      setStudents(prev => prev.map(student => ({ ...student, is_day_boarder: false })));
      setDirtyStatuses({});
      showAlert('success', 'Reset Complete', 'Day-boarder status has been cleared for this class-section.');
    } catch (err) {
      showAlert('danger', 'Error', 'Reset failed: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async () => {
    if (!academicYearId) return;
    const statuses = Object.entries(dirtyStatuses).map(([studentId, isDayBoarder]) => ({
      student_id: Number(studentId),
      is_day_boarder: isDayBoarder,
    }));

    if (statuses.length === 0) {
      showAlert('info', 'Nothing to Save', 'No day-boarder statuses were changed.');
      return;
    }

    setSaving(true);
    try {
      await apiClient.post(`/api/fee-mappings/individual/section?academic_year=${academicYearId}`, {
        entries: [],
        statuses,
        academic_year: academicYearId
      });

      showAlert('success', 'Saved!', `${statuses.length} day-boarder status change(s) saved successfully.`);
      fetchData();
    } catch (err) {
      showAlert('danger', 'Save Failed', err.message);
    } finally {
      setSaving(false);
    }
  };

  const filteredStudents = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return students;
    return students.filter(s =>
      s.name.toLowerCase().includes(term) || String(s.roll_no || '').toLowerCase().includes(term)
    );
  }, [students, searchTerm]);

  if (!academicYearId) {
    return <div style={{ padding: '40px', textAlign: 'center', color: '#64748b' }}>Select an academic year above to manage Day Boarder fees.</div>;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Row 1: Class-Section + Search (left), Reset + Save (right) */}
      <div ref={controlsRowRef} className="feemapping-controls-sticky" style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: '16px', padding: '0px 0', marginBottom: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: '16px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', width: '240px' }}>
            <label style={{ fontSize: '13px', color: '#475569', fontWeight: '600', marginBottom: '6px' }}>Class - Section</label>
            <SearchableSelect
              options={classSectionOptions}
              value={classSectionKey}
              onChange={setClassSectionKey}
              placeholder="Select a class and section..."
            />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', width: '240px' }}>
            <label style={{ fontSize: '13px', color: '#475569', fontWeight: '600', marginBottom: '6px' }}>Search Student</label>
            <div className="tbl-search" style={{ width: '240px' }}>
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Name or roll no..."
                aria-label="Search students by name or roll number"
                style={{ width: '206px' }}
              />
              <div className="tbl-search-icon" aria-hidden="true">
                <Search size={16} />
              </div>
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '10px' }}>
          <Button onClick={handleReset} disabled={!classSectionKey || loading} variant="outline" style={{ gap: '6px', opacity: (!classSectionKey || loading) ? 0.6 : 1 }}>
            Reset
          </Button>
          <Button onClick={handleSave} disabled={saving || isReadOnly || !classSectionKey} variant="primary" style={{ gap: '6px', opacity: (saving || isReadOnly || !classSectionKey) ? 0.6 : 1 }}>
            {saving ? 'Saving...' : isReadOnly ? 'Year Closed' : 'Save'}
          </Button>
        </div>
      </div>

      {/* Row 2: matrix table */}
      {loading ? (
        <Spinner text="Loading boarding plans..." container />
      ) : feeItems.length === 0 && classSectionKey ? (
        <div style={{ padding: '40px', textAlign: 'center', color: '#94a3b8' }}>No fee items are set up under the "Day Boarder Fee" head yet.</div>
      ) : classSectionKey && filteredStudents.length === 0 ? (
        <div style={{ padding: '40px', textAlign: 'center', color: '#94a3b8' }}>No students match your search.</div>
      ) : (
      <FeeMappingTable style={{ border: '1px solid #e2e8f0', borderRadius: '4px' }}>
        <table className="data-table" style={{ width: '100%', borderCollapse: 'separate', borderSpacing: 0 }}>
          <thead>
            <tr>
              <th className="sticky-col" style={{ position: 'sticky', top: 0, left: 0, zIndex: 30, width: '80px', minWidth: '80px', background: '#f8fafc', padding: '12px 16px', borderBottom: '2px solid #e2e8f0', textAlign: 'left' }}>
                ADM
              </th>
              <th className="sticky-col" style={{ position: 'sticky', top: 0, left: '80px', zIndex: 30, width: '200px', minWidth: '200px', background: '#f8fafc', padding: '12px 16px', borderBottom: '2px solid #e2e8f0', textAlign: 'left' }}>
                Student
              </th>
              <th className="sticky-col" style={{ position: 'sticky', top: 0, left: '280px', zIndex: 30, width: '90px', minWidth: '90px', background: '#f8fafc', padding: '12px 16px', borderBottom: '2px solid #e2e8f0', textAlign: 'left' }}>
                Roll No
              </th>
              <th style={{ background: '#f8fafc', padding: '12px 16px', borderBottom: '2px solid #e2e8f0', textAlign: 'left' }}>
                Class-Sec
              </th>
              <th style={{ background: '#f8fafc', padding: '12px 16px', borderBottom: '2px solid #e2e8f0', textAlign: 'left' }}>
                Day Boarder
              </th>
              {feeItems.map(fi => (
                <th key={fi.fee_item_id} style={{ position: 'sticky', top: 0, zIndex: 20, background: '#f8fafc', textAlign: 'right', whiteSpace: 'nowrap', padding: '12px 16px', borderBottom: '2px solid #e2e8f0' }}>
                  {fi.name}
                  <div style={{ fontWeight: '400', fontSize: '11px', color: '#64748b', marginTop: '2px' }}>
                    Class rule: {fi.class_amount.toLocaleString()}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {!classSectionKey || filteredStudents.length === 0 ? (
              <tr>
                <td colSpan={feeItems.length + 5} style={{ textAlign: 'center', padding: '30px', color: '#94a3b8' }}>
                  {classSectionKey ? 'No students match your search.' : 'Select a class-section to view students.'}
                </td>
              </tr>
            ) : (
              filteredStudents.map(s => (
                <tr key={s.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td className="sticky-col" style={{ position: 'sticky', left: 0, width: '80px', minWidth: '80px', background: '#fff', zIndex: 10, whiteSpace: 'nowrap', fontWeight: '600', color: '#64748b', padding: '10px 16px' }}>
                    {s.registration_no || s.id}
                  </td>
                  <td className="sticky-col" style={{ position: 'sticky', left: '80px', width: '200px', minWidth: '200px', background: '#fff', zIndex: 10, whiteSpace: 'nowrap', fontWeight: '600', color: '#1e293b', padding: '10px 16px' }}>
                    {s.name}
                  </td>
                  <td className="sticky-col" style={{ position: 'sticky', left: '280px', width: '90px', minWidth: '90px', background: '#fff', zIndex: 10, whiteSpace: 'nowrap', color: '#475569', padding: '10px 16px' }}>
                    {s.roll_no || '-'}
                  </td>
                  <td style={{ whiteSpace: 'nowrap', color: '#475569', padding: '10px 16px' }}>
                    {[s.class_name, s.section_name].filter(Boolean).join(' - ') || '-'}
                  </td>
                  <td style={{ textAlign: 'center', padding: '10px 16px' }}>
                    <input
                      type="checkbox"
                      checked={Boolean(s.is_day_boarder)}
                      disabled={isReadOnly || saving}
                      onChange={(e) => handleDayBoarderChange(s.id, e.target.checked)}
                      title="Include Day Boarders Fee in bill and receipt"
                      style={{ width: '16px', height: '16px', accentColor: 'var(--primary)', cursor: isReadOnly ? 'not-allowed' : 'pointer' }}
                    />
                  </td>
                  {feeItems.map(fi => (
                    <td key={fi.fee_item_id} style={{ padding: '10px 12px', textAlign: 'right', color: '#475569', fontVariantNumeric: 'tabular-nums' }}>
                      {fi.class_amount.toLocaleString()}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </FeeMappingTable>
      )}

      <AlertModal
        show={alertConfig.show}
        title={alertConfig.title}
        message={alertConfig.message}
        type={alertConfig.type}
        onClose={() => setAlertConfig({ ...alertConfig, show: false })}
      />
    </div>
  );
};

export default BoardingPlansTab;