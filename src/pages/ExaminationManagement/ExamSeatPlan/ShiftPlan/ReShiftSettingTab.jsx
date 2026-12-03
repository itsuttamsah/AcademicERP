import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  Plus, Trash2, X, Save, Clock, GraduationCap,
  Download, FileSpreadsheet, Printer, FileCode
} from 'lucide-react';
import ConfirmModal from '@/components/ConfirmModal';
import SearchableSelect from '@/components/SearchableSelect';
import ExportMenu from '@/components/ExportMenu';
import AlertModal from '@/components/AlertModal';
import { useSchedule } from '@/context/ScheduleContext';
import apiClient from '@/utils/apiClient';
import Button from '@/components/ui/Button';
const ReShiftSettingTab = () => {
  const { activeYear } = useSchedule();
  const [examId, setExamId] = useState('');
  const [reExamId, setReExamId] = useState('');
  const [examOptions, setExamOptions] = useState([]);
  const [reExamOptions, setReExamOptions] = useState([]);
  const [shiftOptions, setShiftOptions] = useState([]);
  const [classOptions, setClassOptions] = useState([]);
  const [rows, setRows] = useState([{ shift_id: '', class_ids: [] }]);
  const [saving, setSaving] = useState(false);
  const [modal, setModal] = useState({ show: false, title: '', message: '', action: null });
  const [alert, setAlert] = useState({ show: false, title: '', message: '', type: 'success' });

  // Fetch Lookups
  useEffect(() => {
    (async () => {
      try {
        const [examRes, reRes, sRes, cRes] = await Promise.all([
          apiClient.get(`/api/exam-types?academic_year=${activeYear || ''}`),
          apiClient.get('/api/re-exam-types'),
          apiClient.get('/api/exam-shifts'),
          apiClient.get('/api/classes')
        ]);
        setExamOptions(examRes.map(e => ({ value: e.id.toString(), label: e.display_name || e.name })));
        setReExamOptions(reRes.map(e => ({ value: e.id.toString(), label: e.name })));
        setShiftOptions(sRes.map(s => ({ value: s.id.toString(), label: s.name })));
        setClassOptions(cRes.map(c => ({ value: c.id.toString(), label: c.name||c.class_name })));
      } catch (err) { setAlert({ show: true, title: 'Error', message: 'Failed to load lookups.', type: 'danger' }); }
    })();
  }, [activeYear]);

  // Fetch Existing Plan
  useEffect(() => {
    if (!reExamId) { setRows([{ shift_id: '', class_ids: [] }]); return; }
    (async () => {
      try {
        const data = await apiClient.get(`/api/re-exam-shift-plans?re_exam_id=${reExamId}`);
        window.dispatchEvent(new Event('erp_data_changed'));
        if (data.length > 0) setRows(data.map(d => ({ shift_id: d.shift_id.toString(), class_ids: d.class_ids || [] })));
        else setRows([{ shift_id: '', class_ids: [] }]);
      } catch (err) { console.error(err); }
    })();
  }, [reExamId]);

  const occupiedShifts = useMemo(() => rows.map(r => r.shift_id).filter(Boolean), [rows]);
  const occupiedClasses = useMemo(() => rows.flatMap(r => r.class_ids), [rows]);

  const addRow = () => setRows([...rows, { shift_id: '', class_ids: [] }]);
  const removeRow = (idx) => {
    if (rows.length === 1) { setRows([{ shift_id: '', class_ids: [] }]); return; }
    setRows(rows.filter((_, i) => i !== idx));
  };

  const updateRow = (idx, data) => {
    const next = [...rows];
    next[idx] = { ...next[idx], ...data };
    setRows(next);
  };

  const addClassToRow = (idx, cid) => {
    if (!cid) return;
    const next = [...rows];
    if (!next[idx].class_ids.includes(cid)) {
      next[idx].class_ids = [...next[idx].class_ids, cid];
      setRows(next);
    }
  };

  const removeClassFromRow = (idx, cid) => {
    const next = [...rows];
    next[idx].class_ids = next[idx].class_ids.filter(id => id !== cid);
    setRows(next);
  };

  const handleSave = () => {
    if (!reExamId) { setAlert({ show: true, title: 'Error', message: 'Please select a Re-Exam Type.', type: 'danger' }); return; }
    const validRows = rows.filter(r => r.shift_id && r.class_ids.length > 0);
    if (validRows.length === 0) { setAlert({ show: true, title: 'Error', message: 'No valid shift mappings to save.', type: 'danger' }); return; }

    setModal({
      show: true,
      title: 'Confirm Save',
      message: `Are you sure you want to save the shift plan for this re-exam?`,
      type: 'info',
      action: async () => {
        setSaving(true);
        try {
          await apiClient.post('/api/re-exam-shift-plans', { re_exam_id: reExamId, plans: validRows });
          window.dispatchEvent(new Event('erp_data_changed'));
          setAlert({ show: true, title: 'Success', message: 'Re-Shift settings saved successfully.', type: 'success' });
        } catch (err) {
          setAlert({ show: true, title: 'Error', message: err?.message || 'An error occurred while saving.', type: 'danger' }); 
        } finally { setSaving(false); setModal(p => ({ ...p, show: false })); }
      }
    });
  };

  return (
    <div className="module-container animate-fadeIn">
      <AlertModal 
        show={alert.show} 
        title={alert.title} 
        message={alert.message} 
        type={alert.type} 
        onClose={() => setAlert({ ...alert, show: false })} 
      />
      <div style={{ padding: '5px 20px 0 20px' }}>

        <div style={styles.headerRow}>
          <div style={{ display: 'flex', gap: '20px' }}>
            <div className="form-group" style={{ width: '320px', flex: 'none' }}>
              <label style={styles.topLabel}>Select Examination</label>
              <SearchableSelect 
                options={examOptions} 
                value={examId} 
                onChange={setExamId} 
                placeholder="Choose Examination..." 
              />
            </div>
            <div className="form-group" style={{ width: '320px', flex: 'none' }}>
              <label style={styles.topLabel}>Select Re-Examination</label>
              <SearchableSelect 
                options={reExamOptions} 
                value={reExamId} 
                onChange={setReExamId} 
                placeholder="Choose Re-Examination..." 
              />
            </div>
          </div>
          <div style={styles.actionGroup}>
            <ExportMenu 
              onExcel={() => setAlert({ show: true, title: 'Export', message: 'Excel export starting...', type: 'info' })} 
              onCSV={() => setAlert({ show: true, title: 'Export', message: 'CSV export starting...', type: 'info' })}
              onPDF={() => setAlert({ show: true, title: 'Export', message: 'PDF export starting...', type: 'info' })}
            />
            <button className="tbl-icon-btn" title="Print" style={{ height: '34px' }}><Printer size={16} /></button>
            <button 
              className="btn" 
              onClick={() => setRows([{ shift_id: '', class_ids: [] }])}
              style={{ ...styles.actionBtn, background: 'rgb(230, 230, 230)', color: '#000' }}
            >
              Reset
            </button>
            <Button 
              variant="primary" 
              onClick={handleSave} 
              disabled={saving}
              style={styles.actionBtn}
            >
              {saving ? 'Saving...' : 'Save'}
            </Button>
          </div>
        </div>

        <div style={styles.tableWrap}>
          <table style={styles.table}>
            <thead>
              <tr>
                <th style={{ ...styles.th, width: '22%' }}>SELECT SHIFT</th>
                <th style={{ ...styles.th, width: '25%' }}>SELECT CLASSES</th>
                <th style={styles.th}>LIST OF CLASSES</th>
                <th style={{ ...styles.th, width: '120px', textAlign: 'center' }}>ACTION</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, idx) => (
                <tr key={idx}>
                  <td style={styles.td}>
                    <SearchableSelect
                      options={shiftOptions.filter(o => o.value === row.shift_id || !occupiedShifts.includes(o.value))}
                      value={row.shift_id}
                      onChange={val => updateRow(idx, { shift_id: val })}
                      placeholder="Select Shift"
                      menuPortalTarget={document.body}
                    />
                  </td>
                  <td style={styles.td}>
                    <SearchableSelect
                      options={classOptions.filter(o => !occupiedClasses.includes(o.value))}
                      value=""
                      onChange={val => addClassToRow(idx, val)}
                      placeholder="Select Classes"
                      disabled={!row.shift_id}
                      menuPortalTarget={document.body}
                    />
                  </td>
                  <td style={styles.td}>
                    <div style={styles.tagGroup}>
                      {row.class_ids.length === 0 ? (
                        <span style={{ color: '#94a3b8', fontSize: '12px' }}>No classes added.</span>
                      ) : (
                        row.class_ids.map(cid => {
                          const cls = classOptions.find(o => o.value === cid.toString());
                          return (
                            <div key={cid} style={styles.tag}>
                              <GraduationCap size={12} color="#0583ad" />
                              <span>{cls?.label || cid}</span>
                              <X size={12} style={styles.tagX} onClick={() => removeClassFromRow(idx, cid)} />
                            </div>
                          );
                        })
                      )}
                    </div>
                  </td>
                  <td style={{ ...styles.td, textAlign: 'center' }}>
                    <div style={styles.btnActionGroup}>
                      <Plus 
                        size={18} 
                        color="#0583ad" 
                        style={{ cursor: 'pointer' }} 
                        onClick={addRow} 
                      />
                      <Trash2 
                        size={18} 
                        color="#ef4444" 
                        style={{ cursor: 'pointer' }} 
                        onClick={() => removeRow(idx)} 
                      />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <ConfirmModal
          isOpen={modal.show}
          onClose={() => setModal(p => ({ ...p, show: false }))}
          onConfirm={modal.action}
          title={modal.title}
          message={modal.message}
          type="info"
        />
      </div>
    </div>
  );
};

const styles = {
  headerRow: { display: 'flex', justifyContent: 'space-between', alignItems: 'end', marginBottom: '20px', gap: '40px' },
  topLabel: { fontSize: '13px', fontWeight: '500', color: 'var(--text-mid)', marginBottom: '8px', display: 'block' },
  actionGroup: { display: 'flex', gap: '8px', alignItems: 'center' },
  actionBtn: { width: '100px', height: '34px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px', fontWeight: '600', padding: '0' },
  
  tableWrap: { border: '1px solid #c2d1df', borderRadius: '4px', overflow: 'hidden', background: '#fff' },
  table: { width: '100%', borderCollapse: 'collapse' },
  th: { background: '#f0f5f9', padding: '12px 15px', textAlign: 'center', fontSize: '12px', fontWeight: '800', color: '#334155', borderBottom: '1px solid #c2d1df', borderRight: '1px solid #c2d1df' },
  td: { padding: '15px', borderBottom: '1px solid #e2e8f0', borderRight: '1px solid #e2e8f0', verticalAlign: 'middle' },
  
  select: { width: '100%', height: '38px', border: '1px solid #c2d1df', borderRadius: '4px', padding: '0 12px', fontSize: '13px', outline: 'none', background: '#fff', color: '#475569' },
  
  tagGroup: { display: 'flex', flexWrap: 'wrap', gap: '6px', minHeight: '38px', alignItems: 'center' },
  tag: { display: 'flex', alignItems: 'center', gap: '6px', background: '#f0f9ff', border: '1px solid #bae6fd', borderRadius: '4px', padding: '4px 10px', fontSize: '12px', fontWeight: '600', color: '#0369a1' },
  tagX: { cursor: 'pointer', color: '#ef4444', marginLeft: '4px' },
  
  btnActionGroup: { display: 'flex', gap: '15px', justifyContent: 'center', alignItems: 'center' }
};

export default ReShiftSettingTab;
