import React, { useState, useEffect } from 'react';
import { Search } from 'lucide-react';
import API_URL from '../../config/api';
import { TableSpinner } from '@/components/ui/Spinner';

const CATEGORIES = ['All', 'IT Support', 'Examination', 'Finance', 'Library', 'Hostel', 'Transport', 'Administration'];

const tok = () => localStorage.getItem('erp_token');
const authH = () => ({ Authorization: `Bearer ${tok()}` });

const HelpDeskPage = () => {
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchTickets = async () => {
    setLoading(true);
    try {
      const r = await fetch(`${API_URL}/api/helpdesk`, { headers: authH() });
      if (r.ok) setTickets(await r.json());
    } catch (e) { console.error(e); } finally { setLoading(false); }
  };

  useEffect(() => { fetchTickets(); }, []);

  const filtered = tickets.filter(t => {
    const catMatch = selectedCategory === 'All' || t.category === selectedCategory;
    const searchMatch = t.title.toLowerCase().includes(search.toLowerCase()) || t.ticket_no.toLowerCase().includes(search.toLowerCase());
    return catMatch && searchMatch;
  });

  return (
    <div style={{ padding: 'var(--page-padding)' }}>
      {/* Header */}
      <div style={{ marginBottom: '20px' }}>
        <h1 style={{ fontSize: '22px', fontWeight: '700', color: '#0f172a', margin: 0 }}>Help Desk & Support Tickets</h1>
        <p style={{ fontSize: '13.5px', color: '#64748b', margin: '4px 0 0 0' }}>Tickets raised by visitors, students, and staff for IT, Finance, Library, Transport, and Administration issues.</p>
      </div>

      {/* Categories & Search */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px', marginBottom: '20px', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', gap: '6px', overflowX: 'auto', paddingBottom: '4px' }}>
          {CATEGORIES.map(cat => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              style={{
                padding: '6px 14px', borderRadius: '20px', fontSize: '12.5px', fontWeight: '600', border: 'none', cursor: 'pointer',
                background: selectedCategory === cat ? '#0f172a' : '#e2e8f0',
                color: selectedCategory === cat ? '#fff' : '#475569',
              }}
            >
              {cat}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: '#fff', border: '1px solid #cbd5e1', borderRadius: '6px', padding: '6px 12px', minWidth: '220px' }}>
          <Search size={16} color="#64748b" />
          <input type="text" placeholder="Search ticket ID or subject..." value={search} onChange={e => setSearch(e.target.value)} style={{ border: 'none', outline: 'none', fontSize: '13px', width: '100%' }} />
        </div>
      </div>

      {/* Tickets Table */}
      <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '8px', overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
          <thead>
            <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#475569', fontWeight: '600' }}>
              <th style={{ padding: '12px 16px' }}>TICKET ID</th>
              <th style={{ padding: '12px 16px' }}>SUBJECT</th>
              <th style={{ padding: '12px 16px' }}>RAISED BY</th>
              <th style={{ padding: '12px 16px' }}>CATEGORY</th>
              <th style={{ padding: '12px 16px' }}>PRIORITY</th>
              <th style={{ padding: '12px 16px' }}>STATUS</th>
              <th style={{ padding: '12px 16px' }}>ASSIGNED TO</th>
              <th style={{ padding: '12px 16px' }}>DATE</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <TableSpinner colSpan={8} text="Loading tickets..." />
            ) : filtered.length === 0 ? (
              <tr><td colSpan={8} style={{ padding: '30px', textAlign: 'center', color: '#94a3b8' }}>No tickets found.</td></tr>
            ) : filtered.map(t => (
              <tr key={t.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                <td style={{ padding: '14px 16px', fontWeight: '700', color: 'var(--primary)' }}>{t.ticket_no}</td>
                <td style={{ padding: '14px 16px', fontWeight: '600', color: '#0f172a' }}>{t.title}</td>
                <td style={{ padding: '14px 16px', color: '#475569' }}>
                  {t.requester_name || 'Anonymous'}
                  {t.requester_role ? <span style={{ color: '#94a3b8' }}> ({t.requester_role})</span> : null}
                </td>
                <td style={{ padding: '14px 16px', color: '#475569' }}>{t.category}</td>
                <td style={{ padding: '14px 16px' }}>
                  <span style={{
                    padding: '3px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: '700',
                    background: t.priority === 'High' ? '#fee2e2' : t.priority === 'Medium' ? '#fef3c7' : '#f1f5f9',
                    color: t.priority === 'High' ? '#dc2626' : t.priority === 'Medium' ? '#d97706' : '#475569'
                  }}>
                    {t.priority}
                  </span>
                </td>
                <td style={{ padding: '14px 16px' }}>
                  <span style={{
                    padding: '3px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: '700',
                    background: t.status === 'Resolved' ? '#dcfce7' : t.status === 'In Progress' ? '#e0f2fe' : '#fef3c7',
                    color: t.status === 'Resolved' ? '#16a34a' : t.status === 'In Progress' ? '#0369a1' : '#d97706'
                  }}>
                    {t.status}
                  </span>
                </td>
                <td style={{ padding: '14px 16px', color: '#475569' }}>{t.assigned_to || '—'}</td>
                <td style={{ padding: '14px 16px', color: '#94a3b8' }}>{new Date(t.created_at).toLocaleDateString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default HelpDeskPage;
