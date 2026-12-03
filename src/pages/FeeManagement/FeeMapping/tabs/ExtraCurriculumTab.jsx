import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Search } from 'lucide-react';
import apiClient from '@/utils/apiClient';
import { useSchedule } from '@/context/ScheduleContext';
import SearchableSelect from '@/components/SearchableSelect';
import AlertModal from '@/components/AlertModal';
import Button from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import FeeMappingTable from '../components/FeeMappingTable';

const HEAD_FOR = 'ECA Fee';

const ExtraCurriculumTab = ({ academicYearId, isReadOnly, onDataLoaded }) => {
  const { assignedSections } = useSchedule();

  const [classSectionKey, setClassSectionKey] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  const [students, setStudents] = useState([]);
  const [feeItems, setFeeItems] = useState([]);
  const [cellValues, setCellValues] = useState({});
  const [dirtyCells, setDirtyCells] = useState({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [alertConfig, setAlertConfig] = useState({ show: false, title: '', message: '', type: 'info' });
  const showAlert = (type, title, message) => setAlertConfig({ show: true, type, title, message });

  // Same sticky-toolbar-height measuring pattern as Class Rules, so the
  // table header freezes exactly below this tab's own toolbar row.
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

      setStudents(data.students);
      setFeeItems(data.feeItems);

      const initialValues = {};
      data.students.forEach(s => {
        initialValues[s.id] = {};
        data.feeItems.forEach(fi => {
          const override = data.overrides[s.id]?.[fi.fee_item_id];
          initialValues[s.id][fi.fee_item_id] = override !== undefined ? String(override) : '';
        });
      });
      setCellValues(initialValues);
      setDirtyCells({});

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

  const handleCellChange = (studentId, feeItemId, value) => {
    if (!/^\d*\.?\d*$/.test(value)) return;
    setCellValues(prev => ({ ...prev, [studentId]: { ...prev[studentId], [feeItemId]: value } }));
    setDirtyCells(prev => ({ ...prev, [studentId]: { ...prev[studentId], [feeItemId]: true } }));
  };

  const handleReset = async () => {
    if (!academicYearId || !classSectionKey || loading || saving) return;
    setSaving(true);
    try {
      const clearedValues = {};
      const entries = [];
      students.forEach(s => {
        clearedValues[s.id] = {};
        feeItems.forEach(fi => {
          clearedValues[s.id][fi.fee_item_id] = '0';
          entries.push({ student_id: Number(s.id), fee_item_id: Number(fi.fee_item_id), amount: 0 });
        });
      });

      if (entries.length === 0) {
        setSaving(false);
        return;
      }

      await apiClient.post(`/api/fee-mappings/individual/section?academic_year=${academicYearId}`, {
        entries,
        academic_year: academicYearId
      });

      setCellValues(clearedValues);
      setDirtyCells({});
      showAlert('success', 'Reset Complete', 'All fee amounts have been reset to 0 and saved to the database.');
    } catch (err) {
      showAlert('danger', 'Error', 'Reset failed: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async () => {
    if (!academicYearId) return;
    const entries = [];
    Object.keys(dirtyCells).forEach(studentId => {
      Object.keys(dirtyCells[studentId] || {}).forEach(feeItemId => {
        if (!dirtyCells[studentId][feeItemId]) return;
        const value = cellValues[studentId]?.[feeItemId];
        if (value === '' || value === undefined) return;
        entries.push({ student_id: Number(studentId), fee_item_id: Number(feeItemId), amount: Number(value) });
      });
    });

    if (entries.length === 0) {
      showAlert('info', 'Nothing to Save', 'No activity charges were changed.');
      return;
    }

    setSaving(true);
    try {
      await apiClient.post(`/api/fee-mappings/individual/section?academic_year=${academicYearId}`, {
        entries,
        academic_year: academicYearId
      });

      showAlert('success', 'Saved!', `${entries.length} activity charge(s) saved successfully.`);
      setDirtyCells({});
      fetchData();
    } catch (err) {
      showAlert('danger', 'Save Failed', err.message);
    } finally {
      setSaving(false);
    }
  };

  const [selectedFeeItemId, setSelectedFeeItemId] = useState('');
  const [bulkCharge, setBulkCharge] = useState('');

  // Auto-select first class-section if none is selected
  const feeItemOptions = useMemo(() => {
    return (feeItems || []).map(fi => ({
      value: String(fi.fee_item_id),
      label: fi.name
    }));
  }, [feeItems]);

  useEffect(() => {
    if (feeItems.length > 0) {
      const exists = feeItems.some(fi => String(fi.fee_item_id) === String(selectedFeeItemId));
      if (!selectedFeeItemId || !exists) {
        setSelectedFeeItemId(String(feeItems[0].fee_item_id));
      }
    } else {
      setSelectedFeeItemId('');
    }
  }, [feeItems, selectedFeeItemId]);

  const handleBulkChargeChange = (value) => {
    if (!/^\d*\.?\d*$/.test(value)) return;
    setBulkCharge(value);
    if (selectedFeeItemId && students.length > 0) {
      students.forEach(s => {
        handleCellChange(s.id, selectedFeeItemId, value);
      });
    }
  };

  const handleApplyBulkCharge = () => {
    if (!selectedFeeItemId || bulkCharge === '' || students.length === 0) return;
    students.forEach(s => {
      handleCellChange(s.id, selectedFeeItemId, bulkCharge);
    });
  };

  const filteredStudents = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return students;
    return students.filter(s =>
      s.name.toLowerCase().includes(term) ||
      String(s.roll_no || '').toLowerCase().includes(term) ||
      String(s.registration_no || '').toLowerCase().includes(term)
    );
  }, [students, searchTerm]);

  if (!academicYearId) {
    return <div style={{ padding: '40px', textAlign: 'center', color: '#64748b' }}>Select an academic year above to manage activity charges.</div>;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Row 1: Class-Section + Fee Item + Charge + Search (left), Reset + Save (right) — sticky */}
      <div ref={controlsRowRef} className="feemapping-controls-sticky" style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: '16px', padding: '0px 0', marginBottom: '10px', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: '14px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', flexDirection: 'column', width: '220px' }}>
            <label style={{ fontSize: '13px', color: '#475569', fontWeight: '600', marginBottom: '6px' }}>Class - Section</label>
            <SearchableSelect
              options={classSectionOptions}
              value={classSectionKey}
              onChange={setClassSectionKey}
              placeholder="Select a class and section..."
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', width: '200px' }}>
            <label style={{ fontSize: '13px', color: '#475569', fontWeight: '600', marginBottom: '6px' }}>Fee Item</label>
            <SearchableSelect
              options={feeItemOptions}
              value={selectedFeeItemId}
              onChange={(val) => {
                setSelectedFeeItemId(val);
                setBulkCharge('');
              }}
              placeholder={feeItemOptions.length === 0 ? "No ECA Fee Items" : "Select Fee Item..."}
              disabled={feeItemOptions.length === 0}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', width: '180px' }}>
            <label style={{ fontSize: '13px', color: '#475569', fontWeight: '600', marginBottom: '6px' }}>Charge</label>
            <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
              <input
                type="text"
                value={bulkCharge}
                onChange={(e) => handleBulkChargeChange(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') handleApplyBulkCharge(); }}
                placeholder="Enter charge..."
                disabled={isReadOnly || !selectedFeeItemId || students.length === 0}
                style={{
                  width: '100px',
                  padding: '8px 10px',
                  fontSize: '13px',
                  border: '1px solid #cbd5e1',
                  borderRadius: '4px',
                  outline: 'none',
                  textAlign: 'right',
                  background: (isReadOnly || !selectedFeeItemId || students.length === 0) ? '#f8fafc' : '#fff'
                }}
              />
              <Button
                type="button"
                variant="outline"
                onClick={handleApplyBulkCharge}
                disabled={isReadOnly || !selectedFeeItemId || bulkCharge === '' || students.length === 0}
                style={{ padding: '0 10px', fontSize: '12px', height: '36px' }}
                title="Fill this charge into all students for the selected fee item"
              >
                Fill
              </Button>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', width: '220px' }}>
            <label style={{ fontSize: '13px', color: '#475569', fontWeight: '600', marginBottom: '6px' }}>Search Student</label>
            <div className="tbl-search" style={{ width: '220px' }}>
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Name, roll or ADM..."
                aria-label="Search students by name, roll number or admission number"
                style={{ width: '186px' }}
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
        <Spinner text="Loading extra curriculum fees..." container />
      ) : feeItems.length === 0 && classSectionKey ? (
        <div style={{ padding: '40px', textAlign: 'center', color: '#94a3b8' }}>No fee items are set up under the "ECA Fee" head yet — add one in Fee Item Setup first.</div>
      ) : classSectionKey && filteredStudents.length === 0 ? (
        <div style={{ padding: '40px', textAlign: 'center', color: '#94a3b8' }}>No students match your search.</div>
      ) : (
        <FeeMappingTable style={{ border: '1px solid #e2e8f0', borderRadius: '4px' }}>
          <table
            className="data-table"
            style={{
              width: '100%',
              minWidth: '980px',
              tableLayout: 'fixed',
              borderCollapse: 'separate',
              borderSpacing: 0
            }}
          >
            <thead className="sticky-thead">
              <tr style={{ height: '48px' }}>
                <th
                  className="sticky-header-cell sticky-col"
                  style={{
                    position: 'sticky',
                    top: 0,
                    left: 0,
                    zIndex: 30,
                    width: '120px',
                    minWidth: '120px',
                    background: '#f8fafc',
                    padding: '12px 16px',
                    borderRight: '1px solid #cbd5e1',
                    borderBottom: '1px solid #cbd5e1',
                    lineHeight: '1.35',
                    whiteSpace: 'nowrap',
                    textAlign: 'left'
                  }}
                >
                  ADM
                </th>
                <th
                  className="sticky-header-cell sticky-col"
                  style={{
                    position: 'sticky',
                    top: 0,
                    left: '120px',
                    zIndex: 30,
                    width: '260px',
                    minWidth: '260px',
                    background: '#f8fafc',
                    padding: '12px 16px',
                    borderRight: '1px solid #cbd5e1',
                    borderBottom: '1px solid #cbd5e1',
                    lineHeight: '1.35',
                    whiteSpace: 'nowrap',
                    textAlign: 'left'
                  }}
                >
                  Student Name
                </th>
                {feeItems.map(fi => (
                  <th
                    key={fi.fee_item_id}
                    className="sticky-header-cell"
                    style={{
                      position: 'sticky',
                      top: 0,
                      textAlign: 'right',
                      whiteSpace: 'nowrap',
                      padding: '12px 12px',
                      verticalAlign: 'middle',
                      width: '180px',
                      minWidth: '180px',
                      background: '#f8fafc',
                      borderBottom: '1px solid #cbd5e1',
                      lineHeight: '1.35',
                      zIndex: 20
                    }}
                  >
                    <div style={{
                      display: 'flex',
                      justifyContent: 'flex-end',
                      alignItems: 'center',
                      minHeight: '18px',
                      fontWeight: '700',
                      fontSize: '11px',
                      color: '#334155',
                      lineHeight: '1.35',
                      textAlign: 'right'
                    }}>
                      {fi.name}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {!classSectionKey ? (
                <tr>
                  <td colSpan={feeItems.length + 2} style={{ textAlign: 'center', padding: '30px', color: '#94a3b8' }}>
                    Select a class-section to view students.
                  </td>
                </tr>
              ) : filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={feeItems.length + 2} style={{ textAlign: 'center', padding: '30px', color: '#94a3b8' }}>
                    No students match your search.
                  </td>
                </tr>
              ) : filteredStudents.map((s, idx) => (
                <tr key={s.id} style={{ background: idx % 2 === 0 ? '#fff' : '#f8fafc', height: '42px' }}>
                  <td
                    className="sticky-col"
                    style={{
                      position: 'sticky',
                      left: 0,
                      width: '90px',
                      minWidth: '90px',
                      zIndex: 10,
                      background: idx % 2 === 0 ? '#fff' : '#f8fafc',
                      borderRight: '1px solid #cbd5e1',
                      whiteSpace: 'nowrap',
                      color: '#64748b',
                      fontWeight: 600,
                      padding: '6px 16px',
                      lineHeight: '1.2'
                    }}
                  >
                    {s.registration_no || s.id}
                  </td>
                  <td
                    className="sticky-col"
                    style={{
                      position: 'sticky',
                      left: '90px',
                      minWidth: '200px',
                      zIndex: 10,
                      background: idx % 2 === 0 ? '#fff' : '#f8fafc',
                      borderRight: '1px solid #cbd5e1',
                      whiteSpace: 'nowrap',
                      fontWeight: 500,
                      padding: '6px 16px',
                      color: '#1e293b',
                      lineHeight: '1.2'
                    }}
                  >
                    {s.name}{s.roll_no ? <span style={{ color: '#94a3b8', fontWeight: '400' }}> (Roll {s.roll_no})</span> : ''}
                  </td>
                  {feeItems.map(fi => (
                    <td key={fi.fee_item_id} style={{ padding: '4px 10px', textAlign: 'right', height: '42px' }}>
                      <input
                        type="text"
                        value={cellValues[s.id]?.[fi.fee_item_id] ?? ''}
                        placeholder={String(fi.class_amount ?? 0)}
                        disabled={isReadOnly}
                        onChange={(e) => handleCellChange(s.id, fi.fee_item_id, e.target.value)}
                        style={{
                          width: '110px', padding: '6px 8px', textAlign: 'right',
                          border: dirtyCells[s.id]?.[fi.fee_item_id] ? '1px solid #3b82f6' : '1px solid #e2e8f0',
                          background: isReadOnly ? '#f8fafc' : (dirtyCells[s.id]?.[fi.fee_item_id] ? '#fefce8' : '#fff'),
                          borderRadius: '4px', fontSize: '13px', outline: 'none',
                          cursor: isReadOnly ? 'not-allowed' : 'text', lineHeight: '1.2', height: '28px'
                        }}
                      />
                    </td>
                  ))}
                </tr>
              ))}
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

export default ExtraCurriculumTab;