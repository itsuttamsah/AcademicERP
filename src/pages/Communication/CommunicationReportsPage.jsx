import React, { useState } from 'react';
import { BarChart2, FileDown, Calendar, Filter, Search, MessageSquare, Bell, Megaphone, ThumbsUp, HelpCircle } from 'lucide-react';

const CommunicationReportsPage = () => {
  const [reportType, setReportType] = useState('messages');
  const [dateRange, setDateRange] = useState('this_month');

  const reportStats = [
    { title: 'Total Messages Sent', count: '1,420', deliveryRate: '99.2%', exportable: true },
    { title: 'Notifications Pushed', count: '5,890', deliveryRate: '98.7%', exportable: true },
    { title: 'Announcements Published', count: '24', avgReadRate: '86.4%', exportable: true },
    { title: 'Help Tickets Resolved', count: '48', avgResolutionTime: '4.2 hrs', exportable: true },
  ];

  return (
    <div style={{ padding: 'var(--page-padding)' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <div>
          <h1 style={{ fontSize: '22px', fontWeight: '700', color: '#0f172a', margin: 0 }}>Communication Reports & Analytics</h1>
          <p style={{ fontSize: '13.5px', color: '#64748b', margin: '4px 0 0 0' }}>Detailed delivery tracking, user activity reports, and communication statistics.</p>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '9px 14px', background: '#fff', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '13px', fontWeight: '600', color: '#334155', cursor: 'pointer' }}>
            <FileDown size={16} /> Export PDF
          </button>
          <button style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '9px 14px', background: '#10b981', color: '#fff', border: 'none', borderRadius: '6px', fontSize: '13px', fontWeight: '600', cursor: 'pointer' }}>
            <FileDown size={16} /> Export Excel
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div style={{ background: '#fff', padding: '16px', borderRadius: '8px', border: '1px solid #e2e8f0', marginBottom: '20px', display: 'flex', gap: '16px', flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <label style={{ fontSize: '12.5px', fontWeight: '600', color: '#475569' }}>Report Type:</label>
          <select value={reportType} onChange={e => setReportType(e.target.value)} style={{ padding: '6px 12px', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '13px' }}>
            <option value="messages">Message Activity Report</option>
            <option value="notifications">Notification Delivery Report</option>
            <option value="announcements">Announcement Read Report</option>
            <option value="feedback">Feedback & Surveys Report</option>
            <option value="helpdesk">Help Desk SLA & Resolution Report</option>
          </select>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <label style={{ fontSize: '12.5px', fontWeight: '600', color: '#475569' }}>Date Range:</label>
          <select value={dateRange} onChange={e => setDateRange(e.target.value)} style={{ padding: '6px 12px', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '13px' }}>
            <option value="today">Today</option>
            <option value="this_week">This Week</option>
            <option value="this_month">This Month</option>
            <option value="this_academic_year">This Academic Year</option>
          </select>
        </div>
      </div>

      {/* Summary Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px', marginBottom: '24px' }}>
        {reportStats.map((st, i) => (
          <div key={i} style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '18px' }}>
            <div style={{ fontSize: '12.5px', color: '#64748b', fontWeight: '600' }}>{st.title}</div>
            <div style={{ fontSize: '24px', fontWeight: '700', color: '#0f172a', margin: '6px 0 2px 0' }}>{st.count}</div>
            <div style={{ fontSize: '12px', color: '#16a34a', fontWeight: '600' }}>
              {st.deliveryRate ? `Delivery: ${st.deliveryRate}` : st.avgReadRate ? `Avg Read: ${st.avgReadRate}` : `Avg Resolution: ${st.avgResolutionTime}`}
            </div>
          </div>
        ))}
      </div>

      {/* Preview Table */}
      <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '8px', overflow: 'hidden' }}>
        <div style={{ padding: '14px 18px', borderBottom: '1px solid #e2e8f0', fontSize: '14px', fontWeight: '700', color: '#0f172a' }}>
          Detailed Log ({reportType.toUpperCase()})
        </div>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
          <thead>
            <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#475569', fontWeight: '600' }}>
              <th style={{ padding: '12px 16px' }}>S.NO</th>
              <th style={{ padding: '12px 16px' }}>DATE & TIME</th>
              <th style={{ padding: '12px 16px' }}>SENDER / INITIATOR</th>
              <th style={{ padding: '12px 16px' }}>TARGET AUDIENCE</th>
              <th style={{ padding: '12px 16px' }}>SUBJECT / TITLE</th>
              <th style={{ padding: '12px 16px' }}>DELIVERY STATUS</th>
            </tr>
          </thead>
          <tbody>
            {[
              { id: 1, date: '2083-04-09 10:15 AM', sender: 'Admin', target: 'Class 10 A', subject: 'Exam Time Change Notice', status: 'Delivered (38/38)' },
              { id: 2, date: '2083-04-09 09:30 AM', sender: 'Ramesh (Faculty)', target: 'Aarav Sharma', subject: 'Math Homework Clarification', status: 'Read' },
              { id: 3, date: '2083-04-08 04:00 PM', sender: 'Accounts', target: 'All Parents', subject: 'Term 2 Bill Statement Published', status: 'Delivered (180/180)' },
            ].map(r => (
              <tr key={r.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                <td style={{ padding: '12px 16px', color: '#64748b' }}>{r.id}</td>
                <td style={{ padding: '12px 16px', color: '#475569' }}>{r.date}</td>
                <td style={{ padding: '12px 16px', fontWeight: '600', color: '#0f172a' }}>{r.sender}</td>
                <td style={{ padding: '12px 16px', color: '#475569' }}>{r.target}</td>
                <td style={{ padding: '12px 16px', color: '#334155' }}>{r.subject}</td>
                <td style={{ padding: '12px 16px' }}>
                  <span style={{ padding: '3px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: '700', background: '#dcfce7', color: '#16a34a' }}>
                    {r.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default CommunicationReportsPage;
