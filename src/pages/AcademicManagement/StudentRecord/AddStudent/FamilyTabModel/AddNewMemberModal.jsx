import React from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import SearchableSelect from '../../../../../components/SearchableSelect';

const AddNewMemberModal = ({
  show,
  rows,
  classes,
  students,
  relationsOptions,
  onRowChange,
  onRemoveRow,
  onAddRow,
  onSave,
  onClose,
}) => {
  if (!show) return null;

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(2px)' }}>
      <div style={{ background: '#fff', width: '700px', borderRadius: '4px', overflow: 'hidden', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)', fontFamily: 'inherit' }}>
        <div style={{ background: '#0284c7', padding: '16px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ margin: 0, color: '#fff', fontSize: '18px', fontWeight: '500', fontFamily: 'inherit' }}>Add new member</h3>
          <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#fff' }}><X size={20} /></button>
        </div>

        <div style={{ padding: '20px' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', border: '1px solid #e5e7eb', tableLayout: 'fixed' }}>
            <thead>
              <tr style={{ background: '#f8fafc' }}>
                <th style={{ padding: '10px 8px', textAlign: 'center', border: '1px solid #e5e7eb', fontSize: '13px', letterSpacing: '0.5px', textTransform: 'uppercase', color: '#475569', fontWeight: '700' }}>Adm. No</th>
                <th style={{ padding: '10px 8px', textAlign: 'center', border: '1px solid #e5e7eb', fontSize: '13px', letterSpacing: '0.5px', textTransform: 'uppercase', color: '#475569', fontWeight: '700' }}>Class</th>
                <th style={{ padding: '10px 8px', textAlign: 'center', border: '1px solid #e5e7eb', fontSize: '13px', letterSpacing: '0.5px', textTransform: 'uppercase', color: '#475569', fontWeight: '700' }}>Name of Student</th>
                <th style={{ padding: '10px 8px', textAlign: 'center', border: '1px solid #e5e7eb', fontSize: '13px', letterSpacing: '0.5px', textTransform: 'uppercase', color: '#475569', fontWeight: '700' }}>Relation</th>
                <th style={{ padding: '10px 8px', textAlign: 'center', border: '1px solid #e5e7eb', fontSize: '13px', letterSpacing: '0.5px', textTransform: 'uppercase', color: '#475569', fontWeight: '700', width: '80px' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(row => (
                <tr key={row.id} style={{ background: '#fff' }}>
                  <td style={{ padding: '8px', border: '1px solid #e5e7eb', fontSize: '14px', color: '#334155', textAlign: 'center' }}></td>
                  <td style={{ padding: '8px', border: '1px solid #e5e7eb' }}>
                    <SearchableSelect
                      options={(classes || []).map(c => ({ value: c.id?.toString() || '', label: c.name || c.class_name }))}
                      value={row.classId}
                      onChange={(val) => onRowChange(row.id, 'classId', val)}
                      placeholder="Select Class"
                      size="small"
                      hideSearch={false}
                    />
                  </td>
                  <td style={{ padding: '8px', border: '1px solid #e5e7eb' }}>
                    <SearchableSelect
                      options={(students || [])
                        .filter(s => (s.hist_class_id ?? s.class_id)?.toString() === row.classId?.toString())
                        .map(s => ({ value: String(s.id), label: `${s.first_name || ''} ${s.last_name || ''}`.trim() || `Student #${s.id}` }))}
                      value={row.studentId ? String(row.studentId) : ''}
                      onChange={(val) => onRowChange(row.id, 'studentId', val)}
                      placeholder="Select Student Name"
                      size="small"
                      disabled={!row.classId}
                    />
                  </td>
                  <td style={{ padding: '8px', border: '1px solid #e5e7eb' }}>
                    <SearchableSelect
                      options={relationsOptions.map(o => ({ value: o, label: o }))}
                      value={row.relation}
                      onChange={(val) => onRowChange(row.id, 'relation', val)}
                      placeholder="Relation"
                      size="small"
                    />
                  </td>
                  <td style={{ padding: '8px', border: '1px solid #e5e7eb', textAlign: 'center' }}>
                    <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', alignItems: 'center' }}>
                      <Trash2 size={16} color="#ef4444" onClick={() => onRemoveRow(row.id)} style={{ cursor: 'pointer' }} />
                      <Plus size={16} color="#22c55e" strokeWidth={3} onClick={onAddRow} style={{ cursor: 'pointer' }} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '20px' }}>
            <button onClick={onSave} style={{ background: '#0284c7', color: '#fff', border: 'none', borderRadius: '4px', padding: '8px 24px', fontWeight: '600', cursor: 'pointer', fontSize: '14px', fontFamily: 'inherit' }}>
              Save
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AddNewMemberModal;
