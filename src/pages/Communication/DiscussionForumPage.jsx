import React, { useState } from 'react';
import { MessageCircle, Plus, Search, ThumbsUp, MessageSquare, Pin, User, Tag, Calendar } from 'lucide-react';

const CATEGORIES = ['All', 'Subject Discussions', 'Assignments', 'Projects', 'Placements', 'General Discussion'];

const DiscussionForumPage = () => {
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [search, setSearch] = useState('');

  const [topics] = useState([
    {
      id: 1,
      title: 'Tips for solving Complex Calculus Integrals in Term Exams',
      category: 'Subject Discussions',
      author: 'Prof. Ramesh Adhikari',
      role: 'Faculty',
      date: '2083-04-08',
      replies: 18,
      likes: 34,
      pinned: true,
      snippet: 'Here are step-by-step shortcuts for integration by parts that will help in your upcoming Mathematics exam...',
    },
    {
      id: 2,
      title: 'Group Project Guidelines for Computer Science (Grade 10)',
      category: 'Projects',
      author: 'Sunita Poudel',
      role: 'HOD Tech',
      date: '2083-04-06',
      replies: 12,
      likes: 22,
      pinned: false,
      snippet: 'Please form teams of 3 to 4 members. Submit your project topic proposals by Baisakh 15.',
    },
    {
      id: 3,
      title: 'Upcoming Robotics Workshop — Student Registrations Open',
      category: 'General Discussion',
      author: 'Club Coordinator',
      role: 'Staff',
      date: '2083-04-03',
      replies: 7,
      likes: 15,
      pinned: false,
      snippet: 'Join the 2-day hands-on Arduino & Robotics workshop. Certificate will be awarded upon completion.',
    },
  ]);

  const filtered = topics.filter(t => {
    const catMatch = selectedCategory === 'All' || t.category === selectedCategory;
    const searchMatch = t.title.toLowerCase().includes(search.toLowerCase()) || t.author.toLowerCase().includes(search.toLowerCase());
    return catMatch && searchMatch;
  });

  return (
    <div style={{ padding: 'var(--page-padding)' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <div>
          <h1 style={{ fontSize: '22px', fontWeight: '700', color: '#0f172a', margin: 0 }}>Discussion Forum</h1>
          <p style={{ fontSize: '13.5px', color: '#64748b', margin: '4px 0 0 0' }}>Online academic collaboration, Q&A topics, and subject discussions.</p>
        </div>
        <button
          style={{
            display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 18px',
            background: 'var(--primary, #2563eb)', color: '#fff', border: 'none', borderRadius: '6px',
            fontSize: '13.5px', fontWeight: '600', cursor: 'pointer'
          }}
        >
          <Plus size={18} /> + Start New Topic
        </button>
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

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: '#fff', border: '1px solid #cbd5e1', borderRadius: '6px', padding: '6px 12px', minWidth: '240px' }}>
          <Search size={16} color="#64748b" />
          <input type="text" placeholder="Search forum topics..." value={search} onChange={e => setSearch(e.target.value)} style={{ border: 'none', outline: 'none', fontSize: '13px', width: '100%' }} />
        </div>
      </div>

      {/* Topic Cards */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        {filtered.map(t => (
          <div key={t.id} style={{ background: '#fff', border: t.pinned ? '2px solid #6366f1' : '1px solid #e2e8f0', borderRadius: '8px', padding: '18px', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                {t.pinned && <Pin size={16} color="#6366f1" style={{ transform: 'rotate(45deg)' }} />}
                <span style={{ fontSize: '11px', fontWeight: '700', padding: '3px 8px', borderRadius: '4px', background: '#e0e7ff', color: '#4338ca' }}>
                  {t.category}
                </span>
              </div>
              <span style={{ fontSize: '12px', color: '#94a3b8' }}>{t.date}</span>
            </div>

            <h2 style={{ fontSize: '16px', fontWeight: '700', color: '#0f172a', margin: '6px 0' }}>{t.title}</h2>
            <p style={{ fontSize: '13.5px', color: '#475569', margin: '6px 0 14px 0' }}>{t.snippet}</p>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '10px', borderTop: '1px solid #f1f5f9', fontSize: '12.5px', color: '#64748b' }}>
              <div>By: <strong>{t.author}</strong> ({t.role})</div>
              <div style={{ display: 'flex', gap: '16px' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><MessageSquare size={15} /> {t.replies} Replies</span>
                <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><ThumbsUp size={15} /> {t.likes} Likes</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default DiscussionForumPage;
