import React, { useState, useEffect } from 'react';
import SearchableSelect from '@/components/SearchableSelect';
import TableControls from '@/components/TableControls';
import DataTable from '@/components/DataTable';
import AlertModal from '@/components/AlertModal';
import apiClient from '@/utils/apiClient';
import { useSchedule } from '@/context/ScheduleContext';

const BlockMarksheetTab = () => {
  const { classes = [], sections = [], assignedSections = [] } = useSchedule();
  const [examOptions, setExamOptions] = useState([]);
  const [formData, setFormData] = useState({ classId: '', sectionId: '', examId: '' });
  const [students, setStudents] = useState([]);
  const [blockData, setBlockData] = useState({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [modal, setModal] = useState({ show: false, title: '', message: '', type: 'success' });
  const [searchTerm, setSearchTerm] = useState('');
  const [entries, setEntries] = useState(50);

  // Fetch exam types
  useEffect(() => {
    const fetchExams = async () => {
      try {
        const data = await apiClient.get('/api/exam-types');
        setExamOptions((data || []).map(e => ({ value: String(e.id), label: e.display_name || e.name || e.exam_name })));
      } catch (err) { console.error(err); }
    };
    fetchExams();
  }, []);

  // Fetch students + block data when class/section/exam changes
  useEffect(() => {
    if (!formData.classId) { setStudents([]); return; }
    const fetchStudents = async () => {
      setLoading(true);
      try {
        let url = `/api/students?class_id=${formData.classId}`;
        if (formData.sectionId) url += `&section_id=${formData.sectionId}`;

        const [sData, bData] = await Promise.all([
          apiClient.get(url),
          apiClient.get(`/api/exam-setup/blocked-marksheets?class_id=${formData.classId}&section_id=${formData.sectionId || ''}&exam_id=${formData.examId || ''}`).catch(() => [])
        ]);

        if (Array.isArray(sData)) {
          sData.sort((a, b) => (parseInt(a.roll_no) || 0) - (parseInt(b.roll_no) || 0));
          setStudents(sData);
        }
        if (Array.isArray(bData)) {
          const blockMap = {};
          bData.forEach(b => { blockMap[b.student_id] = { isBlocked: true, remarks: b.remarks || '' }; });
          setBlockData(blockMap);
        } else {
          setBlockData({});
        }
      } catch (err) { console.error(err); }
      finally { setLoading(false); }
    };
    fetchStudents();
  }, [formData.classId, formData.sectionId, formData.examId]);

  const toggleBlock = (id) => {
    setBlockData(prev => ({ ...prev, [id]: { ...(prev[id] || { remarks: '' }), isBlocked: !(prev[id]?.isBlocked) } }));
  };

  const updateRemarks = (id, val) => {
    setBlockData(prev => ({ ...prev, [id]: { ...(prev[id] || { isBlocked: false }), remarks: val } }));
  };

  const handleSave = async () => {
    if (!formData.examId) { setModal({ show: true, title: 'Warning', message: 'Please select an Exam Type first.', type: 'danger' }); return; }
    setSaving(true);
    try {
      const payload = {
        class_id: formData.classId,
        section_id: formData.sectionId || null,
        exam_id: formData.examId,
        blocks: Object.keys(blockData).filter(id => blockData[id].isBlocked).map(id => ({ student_id: id, remarks: blockData[id].remarks || '' }))
      };
      await apiClient.post('/api/exam-setup/block-marksheets', payload);
      setModal({ show: true, title: 'Success', message: 'Block marksheet settings saved!', type: 'success' });
    } catch (err) {
      setModal({ show: true, title: 'Error', message: err.message, type: 'danger' });
    } finally { setSaving(false); }
  };

  // Build class+section options
  const classSectionOptions = [{ value: '', label: 'Select Class / Section' }];
  classes.forEach(c => {
    const clsName = c.name || c.class_name || 'Unnamed';
    classSectionOptions.push({ value: `${c.id}_`, label: clsName });
    const assigned = (assignedSections || []).filter(as => String(as.class_id) === String(c.id));
    assigned.forEach(as => {
      const sec = sections.find(s => String(s.id) === String(as.section_id));
      if (sec) classSectionOptions.push({ value: `${c.id}_${sec.id}`, label: `${clsName} - ${sec.name || sec.section_name}` });
    });
  });

  const filteredStudents = students.filter(st => {
    const name = `${st.first_name || ''} ${st.last_name || ''}`.toLowerCase();
    return name.includes(searchTerm.toLowerCase()) || (st.registration_no || '').toLowerCase().includes(searchTerm.toLowerCase());
  });

  const columns = [
    { key: 'roll_no', label: 'ROLL NO.', width: 90 },
    { key: 'registration_no', label: 'REGD. NO.', width: 130 },
    { key: 'name', label: 'STUDENT NAME', render: row => `${row.first_name || ''} ${row.last_name || ''}`.trim() },
    {
      key: 'is_blocked', label: 'BLOCK MARKSHEET', width: 140, align: 'center',
      render: row => (
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <div onClick={() => toggleBlock(row.id)} style={{
            width: '18px', height: '18px',
            border: blockData[row.id]?.isBlocked ? '2px solid var(--primary)' : '2px solid #cbd5e1',
            borderRadius: '3px', background: blockData[row.id]?.isBlocked ? 'var(--primary)' : '#fff',
            display: 'flex', justifyContent: 'center', alignItems: 'center', cursor: 'pointer'
          }}>
            {blockData[row.id]?.isBlocked && <div style={{ width: '4px', height: '8px', border: 'solid white', borderWidth: '0 2px 2px 0', transform: 'rotate(45deg)', marginBottom: '2px' }} />}
          </div>
        </div>
      )
    },
    {
      key: 'remarks', label: 'REMARKS',
      render: row => (
        <input type="text" value={blockData[row.id]?.remarks || ''} onChange={e => updateRemarks(row.id, e.target.value)}
          style={{ width: '100%', height: '30px', border: '1px solid #cbd5e1', borderRadius: '3px', padding: '0 8px', fontSize: '13px', outline: 'none' }}
          placeholder="Enter remarks..." />
      )
    }
  ];

  return (
    <div className="animate-fadeIn" style={{ padding: '0' }}>
      {/* Filters */}
      <div style={{ padding: '14px 20px', borderBottom: '1px solid #e2e8f0', background: '#fff', display: 'flex', gap: '16px', alignItems: 'flex-end', flexWrap: 'wrap' }}>
        <div style={{ width: '260px' }}>
          <label style={labelStyle}>Class / Section</label>
          <SearchableSelect
            options={classSectionOptions}
            value={formData.classId ? `${formData.classId}_${formData.sectionId || ''}` : ''}
            onChange={val => {
              const [cId, sId] = val.split('_');
              setFormData({ ...formData, classId: cId || '', sectionId: sId || '' });
            }}
            placeholder="Select Class / Section"
          />
        </div>
        <div style={{ width: '260px' }}>
          <label style={labelStyle}>Exam Type</label>
          <SearchableSelect options={[{ value: '', label: 'Select Exam' }, ...examOptions]} value={formData.examId} onChange={val => setFormData({ ...formData, examId: val })} hideSearch={true} />
        </div>
        <button onClick={handleSave} disabled={saving || !formData.examId}
          style={{ height: '36px', padding: '0 24px', background: 'var(--primary)', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: '600', fontSize: '13px', opacity: (saving || !formData.examId) ? 0.6 : 1 }}>
          {saving ? 'Saving...' : 'Save'}
        </button>
      </div>

      <div style={{ padding: '0 20px' }}>
        <TableControls searchValue={searchTerm} onSearchChange={setSearchTerm} showEntries={entries} onEntriesChange={setEntries} hideAdd={true} hideExport={true} hidePrint={true} />
        <DataTable columns={columns} rows={filteredStudents.slice(0, entries)} loading={loading} hideActions={true} />
      </div>

      <AlertModal show={modal.show} title={modal.title} message={modal.message} type={modal.type} onClose={() => setModal({ ...modal, show: false })} />
    </div>
  );
};

const labelStyle = { fontSize: '12px', color: '#64748b', fontWeight: '600', display: 'block', marginBottom: '5px' };

export default BlockMarksheetTab;
