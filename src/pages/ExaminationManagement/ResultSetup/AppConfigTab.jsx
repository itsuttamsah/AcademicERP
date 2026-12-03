import { useSchedule } from '@/context/ScheduleContext';
import SearchableSelect from '@/components/SearchableSelect';
import AlertModal from '@/components/AlertModal';
import apiClient from '@/utils/apiClient';
import { useEffect, useState } from 'react';
import { Save, RefreshCcw } from 'lucide-react';
import { confirmDialog, alertDialog } from '@/components/ConfirmDialog';

const ChkRow = ({ label, checked, onChange }) => (
  <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', userSelect: 'none', padding: '6px 0' }}>
    <div style={{
      width: '17px', height: '17px',
      border: checked ? '2px solid var(--primary)' : '2px solid #cbd5e1',
      borderRadius: '3px', background: checked ? 'var(--primary)' : '#fff',
      display: 'flex', justifyContent: 'center', alignItems: 'center', transition: 'all 0.15s ease', flexShrink: 0
    }}>
      {checked && <div style={{ width: '4px', height: '8px', border: 'solid white', borderWidth: '0 2px 2px 0', transform: 'rotate(45deg)', marginBottom: '2px' }} />}
      <input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} style={{ display: 'none' }} />
    </div>
    <span style={{ fontSize: '13px', color: '#334155', fontWeight: '500' }}>{label}</span>
  </label>
);

const AppConfigTab = () => {
  const { classes = [] } = useSchedule();
  const [config, setConfig] = useState({
    showResultSummaryStudent: false,
    showResultSummaryClassTeacher: false,
    showResultSummaryAdmin: false,
    classConfigs: {}
  });
  const [loading, setLoading] = useState(false);
  const [modal, setModal] = useState({ show: false, title: '', message: '', type: 'success' });

  const fetchConfig = async () => {
    try {
      setLoading(true);
      const data = await apiClient.get('/api/exam-setup/app-config');
      if (data && Object.keys(data).length > 0) setConfig(prev => ({ ...prev, ...data }));
    } catch (err) { console.error('Failed to fetch app config', err); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchConfig(); }, []);

  const handleSave = async () => {
    try {
      setLoading(true);
      await apiClient.post('/api/exam-setup/app-config', config);
      setModal({ show: true, title: 'Success', message: 'App configuration saved successfully!', type: 'success' });
    } catch (err) {
      setModal({ show: true, title: 'Error', message: err.message, type: 'danger' });
    } finally { setLoading(false); }
  };

  const updateGlobal = (key, value) => setConfig(prev => ({ ...prev, [key]: value }));

  const updateClassRow = (classId, field, value) => {
    setConfig(prev => ({
      ...prev,
      classConfigs: {
        ...prev.classConfigs,
        [classId]: {
          ...(prev.classConfigs[classId] || { minDues: '0', uptoMonth: 'Baisakh', markType: 'Both', generalMarksheet: 'school_marksheet', aggregateMarksheet: 'Grading' }),
          [field]: value
        }
      }
    }));
  };

  const MONTH_OPTIONS = ['Baisakh','Jestha','Ashadh','Shrawan','Bhadra','Ashwin','Kartik','Mangsir','Poush','Magh','Falgun','Chaitra'].map(m => ({ value: m, label: m }));
  const MARK_TYPE_OPTIONS = [{ value: 'Both', label: 'Both' }, { value: 'Theory', label: 'Theory' }, { value: 'Practical', label: 'Practical' }];
  const MARKSHEET_OPTS = [{ value: 'school_marksheet', label: 'School Marksheet' }, { value: 'board_marksheet', label: 'Board Marksheet' }];
  const AGGREGATE_OPTS = [{ value: 'Grading', label: 'Grading' }, { value: 'Percentage', label: 'Percentage' }, { value: 'GPA', label: 'GPA' }];

  return (
    <div className="animate-fadeIn" style={{ padding: '16px 20px 30px', background: '#f8fafc', overflowY: 'auto', maxHeight: 'calc(100vh - 160px)' }}>

      {/* Classwise Table */}
      <div style={{ border: '1.5px solid #e2e8f0', borderRadius: '6px', background: '#fff', overflow: 'hidden', marginBottom: '20px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
        <div style={{ background: 'linear-gradient(135deg,#f1f5f9,#e8f0fb)', padding: '10px 16px', borderBottom: '1.5px solid #e2e8f0' }}>
          <h3 style={{ fontSize: '13px', fontWeight: '700', color: 'var(--primary)', margin: 0 }}>CLASS-WISE APP CONFIGURATION</h3>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', minWidth: '750px' }}>
            <thead>
              <tr style={{ background: '#f8fafc' }}>
                {['CLASS', 'MIN. DUES', 'UPTO MONTH', 'OBTAINED MARK TYPE', 'GENERAL MARKSHEET', 'AGGREGATE MARKSHEET'].map(h => (
                  <th key={h} style={thStyle}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {classes.map((cls, idx) => {
                const row = config.classConfigs[cls.id] || { minDues: '0', uptoMonth: 'Baisakh', markType: 'Both', generalMarksheet: 'school_marksheet', aggregateMarksheet: 'Grading' };
                return (
                  <tr key={cls.id} style={{ borderBottom: '1px solid #f1f5f9', background: idx % 2 === 0 ? '#fff' : '#fafafa' }}>
                    <td style={{ ...tdStyle, fontWeight: '700' }}>{cls.name || cls.class_name}</td>
                    <td style={tdStyle}>
                      <input type="number" value={row.minDues} onChange={e => updateClassRow(cls.id, 'minDues', e.target.value)} style={gridInputStyle} />
                    </td>
                    <td style={tdStyle}>
                      <SearchableSelect options={MONTH_OPTIONS} value={row.uptoMonth} onChange={v => updateClassRow(cls.id, 'uptoMonth', v)} hideSearch={true} menuPortalTarget={document.body} />
                    </td>
                    <td style={tdStyle}>
                      <SearchableSelect options={MARK_TYPE_OPTIONS} value={row.markType} onChange={v => updateClassRow(cls.id, 'markType', v)} hideSearch={true} menuPortalTarget={document.body} />
                    </td>
                    <td style={tdStyle}>
                      <SearchableSelect options={MARKSHEET_OPTS} value={row.generalMarksheet} onChange={v => updateClassRow(cls.id, 'generalMarksheet', v)} hideSearch={true} menuPortalTarget={document.body} />
                    </td>
                    <td style={tdStyle}>
                      <SearchableSelect options={AGGREGATE_OPTS} value={row.aggregateMarksheet} onChange={v => updateClassRow(cls.id, 'aggregateMarksheet', v)} hideSearch={true} menuPortalTarget={document.body} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* App Summary Toggles */}
      <div style={{ maxWidth: '480px', border: '1.5px solid #e2e8f0', borderRadius: '6px', background: '#fff', overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', marginBottom: '24px' }}>
        <div style={{ background: 'linear-gradient(135deg,#f1f5f9,#e8f0fb)', padding: '10px 16px', borderBottom: '1.5px solid #e2e8f0' }}>
          <h3 style={{ fontSize: '13px', fontWeight: '700', color: 'var(--primary)', margin: 0 }}>APP RESULT SUMMARY</h3>
        </div>
        <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <ChkRow label="Show Result Summary For Student" checked={config.showResultSummaryStudent} onChange={v => updateGlobal('showResultSummaryStudent', v)} />
          <ChkRow label="Show Result Summary For Class Teacher" checked={config.showResultSummaryClassTeacher} onChange={v => updateGlobal('showResultSummaryClassTeacher', v)} />
          <ChkRow label="Show Result Summary For Admin" checked={config.showResultSummaryAdmin} onChange={v => updateGlobal('showResultSummaryAdmin', v)} />
        </div>
      </div>

      {/* Actions */}
      <div style={{ display: 'flex', justifyContent: 'center', gap: '12px' }}>
        <button onClick={async () => { if (await confirmDialog('Reset all changes?')) fetchConfig(); }} disabled={loading}
          style={{ height: '38px', padding: '0 24px', backgroundColor: '#f1f5f9', color: '#475569', border: '1px solid #cbd5e1', borderRadius: '4px', cursor: 'pointer', fontWeight: '600', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px' }}>
          <RefreshCcw size={14} /> Reset
        </button>
        <button onClick={handleSave} disabled={loading}
          style={{ height: '38px', padding: '0 28px', background: 'var(--primary)', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: '600', fontSize: '13px', opacity: loading ? 0.7 : 1, display: 'flex', alignItems: 'center', gap: '6px' }}>
          <Save size={14} /> {loading ? 'Saving...' : 'Save Configuration'}
        </button>
      </div>

      <AlertModal show={modal.show} title={modal.title} message={modal.message} type={modal.type} onClose={() => setModal({ ...modal, show: false })} />
    </div>
  );
};

const thStyle = { padding: '10px 12px', textAlign: 'left', color: '#475569', fontSize: '11px', fontWeight: '700', textTransform: 'uppercase', borderBottom: '1.5px solid #e2e8f0', borderRight: '1px solid #e2e8f0', whiteSpace: 'nowrap' };
const tdStyle = { padding: '8px 12px', color: '#334155', fontSize: '13px', borderRight: '1px solid #f1f5f9', verticalAlign: 'middle' };
const gridInputStyle = { width: '80px', height: '32px', border: '1px solid #cbd5e1', borderRadius: '3px', padding: '0 8px', fontSize: '13px', color: '#334155', outline: 'none', textAlign: 'center' };

export default AppConfigTab;
