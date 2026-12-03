import React, { useState, useEffect } from 'react';
import { Search, Star } from 'lucide-react';
import API_URL from '../../config/api';
import { getCurrentRole, getAuthToken } from '../../utils/authUtils';
import { Spinner } from '@/components/ui/Spinner';

const CATEGORIES = ['All', 'Faculty Feedback', 'Course Feedback', 'Library Feedback', 'Hostel Feedback', 'Cafeteria Feedback', 'General Suggestions'];

// Who the feedback is from — this is what the admin needs to triage by
// first (a parent complaint and a teacher suggestion get routed very
// differently), category is the secondary filter.
const ROLES = ['All', 'Student', 'Parent', 'Teacher', 'Staff'];

const tok = () => getAuthToken();
const authH = () => ({ Authorization: `Bearer ${tok()}` });

const FeedbackPage = () => {
  const myRole = getCurrentRole();
  const isAdmin = myRole === 'admin';
  const effectiveRoles = isAdmin ? ROLES : ['Parent'];

  const [selectedRole, setSelectedRole] = useState(effectiveRoles[0]);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [feedbacks, setFeedbacks] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchFeedbacks = async () => {
    setLoading(true);
    try {
      const r = await fetch(`${API_URL}/api/feedback`, { headers: authH() });
      if (r.ok) setFeedbacks(await r.json());
    } catch (e) { console.error(e); } finally { setLoading(false); }
  };

  useEffect(() => { fetchFeedbacks(); }, []);

  // Counts per submitter type — lets the admin see at a glance how much
  // feedback has come in from each audience, before drilling into a tab.
  const roleCounts = effectiveRoles.reduce((acc, r) => {
    acc[r] = r === 'All' ? feedbacks.length : feedbacks.filter(f => f.submitter_role === r).length;
    return acc;
  }, {});

  const filtered = feedbacks.filter(f => {
    // Non-admins only see their effectiveRoles
    if (!isAdmin && !effectiveRoles.includes(f.submitter_role)) return false;

    const roleMatch = selectedRole === 'All' || f.submitter_role === selectedRole;
    const catMatch = selectedCategory === 'All' || f.category === selectedCategory;
    const searchMatch = f.title.toLowerCase().includes(search.toLowerCase())
      || f.category.toLowerCase().includes(search.toLowerCase())
      || (f.submitter_name || '').toLowerCase().includes(search.toLowerCase());
    return roleMatch && catMatch && searchMatch;
  });

  const statusColors = {
    New: { bg: '#e0f2fe', color: '#0369a1' },
    'In Progress': { bg: '#fef3c7', color: '#d97706' },
    Reviewed: { bg: '#ede9fe', color: '#7c3aed' },
    Resolved: { bg: '#dcfce7', color: '#16a34a' },
  };

  return (
    <div style={{ padding: '20px 24px' }}>
      {/* Header */}
      <div style={{ marginBottom: '20px' }}>
        <h1 style={{ fontSize: '22px', fontWeight: '700', color: '#0f172a', margin: 0 }}>Feedback System</h1>
        <p style={{ fontSize: '13.5px', color: '#64748b', margin: '4px 0 0 0' }}>Feedback received from students, teachers, parents, and staff.</p>
      </div>

      {/* Received From — Student / Parent / Teacher / Staff breakdown, styled
          to match the same chip convention used for category filters below. */}
      <div style={{ display: 'flex', gap: '8px', marginBottom: '12px', flexWrap: 'wrap' }}>
        {effectiveRoles.map(role => {
          const active = selectedRole === role;
          return (
            <button
              key={role}
              onClick={() => setSelectedRole(role)}
              style={{
                display: 'flex', alignItems: 'center', gap: '7px', padding: '7px 14px', borderRadius: '20px',
                border: active ? '1.5px solid var(--primary)' : '1.5px solid #e2e8f0',
                background: active ? 'var(--primary)' : '#fff',
                cursor: 'pointer', fontSize: '12.5px', fontWeight: '600',
                color: active ? '#fff' : '#475569'
              }}
            >
              {role === 'All' ? 'All' : `${role}s`}
              <span style={{
                fontSize: '11px', fontWeight: '700', padding: '1px 7px', borderRadius: '10px',
                background: active ? 'rgba(255,255,255,0.25)' : '#f1f5f9',
                color: active ? '#fff' : '#64748b'
              }}>
                {roleCounts[role]}
              </span>
            </button>
          );
        })}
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
          <input type="text" placeholder="Search feedback..." value={search} onChange={e => setSearch(e.target.value)} style={{ border: 'none', outline: 'none', fontSize: '13px', width: '100%' }} />
        </div>
      </div>

      {/* Feedback Items */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        {loading ? (
          <Spinner text="Loading feedback..." container />
        ) : filtered.length === 0 ? (
          <div style={{ textAlign: 'center', color: '#94a3b8', padding: '30px', fontSize: '13px', background: '#fff', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
            No feedback found.
          </div>
        ) : filtered.map(item => (
          <div key={item.id} style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '18px', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '6px' }}>
              <div>
                {item.submitter_role && (
                  <span style={{ fontSize: '11px', fontWeight: '700', padding: '3px 8px', borderRadius: '4px', background: '#e6f3f5', color: 'var(--primary)' }}>
                    {item.submitter_role}
                  </span>
                )}
                <span style={{ marginLeft: 8, fontSize: '11px', fontWeight: '700', padding: '3px 8px', borderRadius: '4px', background: '#fef3c7', color: '#d97706' }}>
                  {item.category}
                </span>
                <span style={{
                  marginLeft: 8, fontSize: '11px', fontWeight: '700', padding: '3px 8px', borderRadius: '4px',
                  background: statusColors[item.status]?.bg || '#f1f5f9', color: statusColors[item.status]?.color || '#475569'
                }}>
                  {item.status}
                </span>
                <h2 style={{ fontSize: '16px', fontWeight: '700', color: '#0f172a', margin: '8px 0 4px 0' }}>{item.title}</h2>
                {item.message && <p style={{ fontSize: '13px', color: '#475569', margin: '0 0 8px 0' }}>{item.message}</p>}
              </div>
              {!!item.rating && (
                <div style={{ display: 'flex', gap: '2px', flexShrink: 0 }}>
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} size={16} color={i < item.rating ? '#f59e0b' : '#cbd5e1'} fill={i < item.rating ? '#f59e0b' : 'none'} />
                  ))}
                </div>
              )}
            </div>

            <div style={{ fontSize: '12px', color: '#64748b', marginBottom: '12px' }}>
              Submitted by: <strong>{item.submitter_name}</strong> &bull; Date: {new Date(item.created_at).toLocaleDateString()}
            </div>

            {item.admin_response && (
              <div style={{ background: '#ecfdf5', padding: '10px 14px', borderRadius: '6px', borderLeft: '3px solid #10b981', fontSize: '13px', color: '#065f46' }}>
                <strong>Admin Response:</strong> {item.admin_response}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

export default FeedbackPage;
