import React, { useState, useEffect, useMemo } from 'react';
import { Search, Users } from 'lucide-react';
import API_URL from '../../../config/api.js';
import { Spinner } from '../../../components/ui/Spinner';
import { useTeacher } from '../../context/TeacherContext';

const MyStudentsPage: React.FC = () => {
  const { token } = useTeacher();
  const [students, setStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterClass, setFilterClass] = useState('');

  useEffect(() => {
    fetch(`${API_URL}/api/teacher-portal/my-students`, {
      headers: { Authorization: `Bearer ${token}` }
    }).then(r => r.ok ? r.json() : [])
      .then(data => setStudents(data))
      .finally(() => setLoading(false));
  }, []);

  const classes = useMemo(() => {
    const seen = new Set<string>();
    const result: string[] = [];
    students.forEach(s => {
      const label = s.class_name + (s.section_name ? ` - ${s.section_name}` : '');
      if (!seen.has(label)) { seen.add(label); result.push(label); }
    });
    return result;
  }, [students]);

  const filtered = useMemo(() => {
    return students.filter(s => {
      const label = s.class_name + (s.section_name ? ` - ${s.section_name}` : '');
      const matchClass = !filterClass || label === filterClass;
      const matchSearch = !search || `${s.first_name} ${s.last_name}`.toLowerCase().includes(search.toLowerCase()) || String(s.roll_no).includes(search);
      return matchClass && matchSearch;
    });
  }, [students, search, filterClass]);

  return (
    <div style={{ padding: 'var(--page-padding)', fontFamily: 'Outfit,Inter,sans-serif' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 700, color: '#1e293b' }}>My Students</h2>
          <p style={{ margin: '0.25rem 0 0', color: '#64748b', fontSize: '0.85rem' }}>{filtered.length} students</p>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          <select value={filterClass} onChange={e => setFilterClass(e.target.value)}
            style={{ height: 36, border: '1px solid #cbd5e1', borderRadius: 7, padding: '0 0.75rem', fontSize: '0.875rem', fontFamily: 'inherit', background: '#fff' }}>
            <option value="">All Classes</option>
            {classes.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
          <div style={{ position: 'relative' }}>
            <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name or roll no..."
              style={{ height: 36, paddingLeft: 30, paddingRight: 12, border: '1px solid #cbd5e1', borderRadius: 7, fontSize: '0.875rem', fontFamily: 'inherit', width: 200, background: '#fff' }} />
          </div>
        </div>
      </div>

      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem' }}><Spinner text="Loading students..." /></div>
      ) : filtered.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '4rem', color: '#94a3b8' }}>
          <Users size={40} style={{ opacity: 0.3, marginBottom: 12 }} />
          <p style={{ margin: 0, fontWeight: 500 }}>No students found</p>
        </div>
      ) : (
        <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12, overflow: 'hidden', boxShadow: '0 2px 6px rgba(0,0,0,0.04)' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
            <thead>
              <tr style={{ background: '#f8fafc' }}>
                {['Roll No','Name','Class','Gender','Contact'].map(h => (
                  <th key={h} style={{ padding: '0.75rem 1rem', textAlign: 'left', fontWeight: 700, color: '#374151', borderBottom: '1px solid #e2e8f0', fontSize: '0.78rem', letterSpacing: '0.03em', textTransform: 'uppercase' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((s, i) => (
                <tr key={s.id} style={{ borderBottom: '1px solid #f8fafc', background: i % 2 === 0 ? '#fff' : '#fafafa' }}>
                  <td style={{ padding: '0.75rem 1rem', fontWeight: 600, color: '#0082a6' }}>{s.roll_no || '—'}</td>
                  <td style={{ padding: '0.75rem 1rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      {s.photo
                        ? <img src={s.photo.startsWith('http') ? s.photo : `${API_URL}${s.photo}`} alt="" style={{ width: 28, height: 28, borderRadius: '50%', objectFit: 'cover' }} />
                        : <div style={{ width: 28, height: 28, borderRadius: '50%', background: '#e0f2fe', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.7rem', fontWeight: 700, color: '#0082a6' }}>{s.first_name?.[0]}</div>
                      }
                      <span style={{ fontWeight: 600, color: '#1e293b' }}>{s.first_name} {s.last_name}</span>
                    </div>
                  </td>
                  <td style={{ padding: '0.75rem 1rem', color: '#475569' }}>{s.class_name}{s.section_name ? ` - ${s.section_name}` : ''}</td>
                  <td style={{ padding: '0.75rem 1rem', color: '#475569', textTransform: 'capitalize' }}>{s.gender || '—'}</td>
                  <td style={{ padding: '0.75rem 1rem', color: '#475569' }}>{s.contact_no || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default MyStudentsPage;
