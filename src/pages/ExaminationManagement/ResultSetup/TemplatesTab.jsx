import React, { useState, useEffect } from 'react';
import SearchableSelect from '@/components/SearchableSelect';
import AlertModal from '@/components/AlertModal';
import { useSchedule } from '@/context/ScheduleContext';
import apiClient from '@/utils/apiClient';
import { Spinner } from '@/components/ui/Spinner';
import { Save, RefreshCcw } from 'lucide-react';

const TemplatesTab = () => {
  const { classes = [] } = useSchedule();
  const [examOptions, setExamOptions] = useState([]);
  const [groupOptions, setGroupOptions] = useState([]);
  const [filters, setFilters] = useState({ examId: '', groupId: '' });
  const [classTemplates, setClassTemplates] = useState({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [modal, setModal] = useState({ show: false, title: '', message: '', type: 'success' });

  const MARKSHEET_TEMPLATES = [
    { value: '', label: '-- Select Template --' },
    { value: 'standard', label: 'Standard Marksheet' },
    { value: 'modern_grading', label: 'Modern Grading Marksheet' },
    { value: 'terminal_report', label: 'Terminal Progress Report' },
    { value: 'board_certified', label: 'Board Certified Layout' },
  ];
  const ADMIT_CARD_TEMPLATES = [
    { value: '', label: '-- Select Template --' },
    { value: 'standard_v1', label: 'Standard Admit Card' },
    { value: 'compact_photo', label: 'Compact with Photo' },
    { value: 'landscape_dual', label: 'Landscape Dual Card' },
  ];

  useEffect(() => {
    const fetchDropdowns = async () => {
      try {
        const [examData, groupData] = await Promise.all([
          apiClient.get('/api/exam-types'),
          apiClient.get('/api/exam-type-groups')
        ]);
        if (Array.isArray(examData)) setExamOptions(examData.map(e => ({ value: String(e.id), label: e.display_name || e.name || e.exam_name })));
        if (Array.isArray(groupData)) setGroupOptions(groupData.map(g => ({ value: String(g.id), label: g.name })));
      } catch (err) { console.error(err); }
    };
    fetchDropdowns();
  }, []);

  useEffect(() => {
    if (!filters.examId && !filters.groupId) return;
    const fetchMappings = async () => {
      setLoading(true);
      try {
        const data = await apiClient.get(`/api/exam-setup/template-mappings?exam_id=${filters.examId}&group_id=${filters.groupId}`);
        setClassTemplates(data || {});
      } catch (err) {
        console.error(err);
        setClassTemplates({});
      } finally { setLoading(false); }
    };
    fetchMappings();
  }, [filters.examId, filters.groupId]);

  const handleSave = async () => {
    if (!filters.examId && !filters.groupId) {
      setModal({ show: true, title: 'Warning', message: 'Please select an Exam Type or Group first.', type: 'danger' });
      return;
    }
    setSaving(true);
    try {
      await apiClient.post('/api/exam-setup/template-mappings', {
        exam_id: filters.examId,
        group_id: filters.groupId,
        mappings: classTemplates
      });
      setModal({ show: true, title: 'Success', message: 'Template mappings saved successfully!', type: 'success' });
    } catch (err) {
      setModal({ show: true, title: 'Error', message: err.message, type: 'danger' });
    } finally { setSaving(false); }
  };

  const updateTemplate = (classId, field, val) => {
    setClassTemplates(prev => ({ ...prev, [classId]: { ...(prev[classId] || { marksheet: '', admitCard: '' }), [field]: val } }));
  };

  return (
    <div className="animate-fadeIn" style={{ padding: 'var(--tab-content-padding)', background: '#f8fafc', overflowY: 'auto', maxHeight: 'calc(100vh - 160px)' }}>

      {/* Filter bar */}
      <div style={{ display: 'flex', gap: '16px', alignItems: 'flex-end', flexWrap: 'wrap', marginBottom: '16px' }}>
        <div style={{ width: '280px' }}>
          <label style={labelStyle}>Exam Type</label>
          <SearchableSelect options={[{ value: '', label: 'All / Select Exam' }, ...examOptions]} value={filters.examId} onChange={v => setFilters({ ...filters, examId: v })} placeholder="Select Exam Type" />
        </div>
        <div style={{ width: '280px' }}>
          <label style={labelStyle}>Exam Type Group</label>
          <SearchableSelect options={[{ value: '', label: 'All / Select Group' }, ...groupOptions]} value={filters.groupId} onChange={v => setFilters({ ...filters, groupId: v })} placeholder="Select Exam Group" />
        </div>
        <div style={{ display: 'flex', gap: '10px' }}>
          <button onClick={() => setClassTemplates({})} style={{ height: '36px', padding: '0 20px', backgroundColor: '#f1f5f9', color: '#475569', border: '1px solid #cbd5e1', borderRadius: '4px', cursor: 'pointer', fontWeight: '600', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <RefreshCcw size={13} /> Clear
          </button>
          <button onClick={handleSave} disabled={saving}
            style={{ height: '36px', padding: '0 24px', background: 'var(--primary)', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: '600', fontSize: '13px', opacity: saving ? 0.7 : 1, display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Save size={13} /> {saving ? 'Saving...' : 'Save Templates'}
          </button>
        </div>
      </div>

      {/* Table */}
      <div style={{ border: '1.5px solid #e2e8f0', borderRadius: '6px', background: '#fff', overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
        {loading ? (
          <Spinner container text="Loading template mappings..." />
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
            <thead>
              <tr style={{ background: 'linear-gradient(135deg,#f1f5f9,#e8f0fb)' }}>
                <th style={{ ...thStyle, width: '60px', textAlign: 'center' }}>S.N</th>
                <th style={{ ...thStyle, width: '200px' }}>CLASS NAME</th>
                <th style={thStyle}>MARKSHEET TEMPLATE</th>
                <th style={thStyle}>ADMIT CARD TEMPLATE</th>
              </tr>
            </thead>
            <tbody>
              {classes.map((cls, idx) => (
                <tr key={cls.id} style={{ borderBottom: '1px solid #f1f5f9', background: idx % 2 === 0 ? '#fff' : '#fafafa' }}>
                  <td style={{ ...tdStyle, textAlign: 'center', color: '#94a3b8', fontWeight: '600' }}>{idx + 1}</td>
                  <td style={{ ...tdStyle, fontWeight: '700', color: '#1e293b' }}>{cls.name || cls.class_name}</td>
                  <td style={tdStyle}>
                    <SearchableSelect options={MARKSHEET_TEMPLATES} value={classTemplates[cls.id]?.marksheet || ''} onChange={v => updateTemplate(cls.id, 'marksheet', v)} placeholder="Select Marksheet Template" hideSearch={true} menuPortalTarget={document.body} />
                  </td>
                  <td style={tdStyle}>
                    <SearchableSelect options={ADMIT_CARD_TEMPLATES} value={classTemplates[cls.id]?.admitCard || ''} onChange={v => updateTemplate(cls.id, 'admitCard', v)} placeholder="Select Admit Card Template" hideSearch={true} menuPortalTarget={document.body} />
                  </td>
                </tr>
              ))}
              {classes.length === 0 && (
                <tr><td colSpan={4} style={{ padding: '40px', textAlign: 'center', color: '#94a3b8', fontSize: '13px' }}>No classes found.</td></tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      {/* Note */}
      <div style={{ marginTop: '16px', padding: '12px 16px', background: '#eff6ff', borderLeft: '4px solid #3b82f6', borderRadius: '4px' }}>
        <p style={{ margin: 0, fontSize: '13px', color: '#1e40af', fontWeight: '500' }}>
          <strong>Note:</strong> Selected templates will be used for all sections within the class for the specified Exam Type or Group.
        </p>
      </div>

      <AlertModal show={modal.show} title={modal.title} message={modal.message} type={modal.type} onClose={() => setModal({ ...modal, show: false })} />
    </div>
  );
};

const labelStyle = { fontSize: '12px', color: '#64748b', fontWeight: '600', display: 'block', marginBottom: '5px' };
const thStyle = { padding: '11px 14px', textAlign: 'left', color: 'var(--primary)', fontSize: '11px', fontWeight: '700', textTransform: 'uppercase', borderBottom: '1.5px solid #e2e8f0', borderRight: '1px solid #e2e8f0', whiteSpace: 'nowrap' };
const tdStyle = { padding: '9px 14px', color: '#334155', fontSize: '13px', verticalAlign: 'middle', borderRight: '1px solid #f1f5f9' };

export default TemplatesTab;
