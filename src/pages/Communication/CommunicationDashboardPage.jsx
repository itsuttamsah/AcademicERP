import React, { useState, useEffect } from 'react';
import {
  MessageSquare, Bell, Megaphone, Mail, FileText, MessageCircle,
  ThumbsUp, HelpCircle, ArrowUpRight, TrendingUp, Users, CheckCircle2, Clock
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import API_URL from '../../config/api';
import { Spinner } from '../../components/ui/Spinner';

const tok = () => localStorage.getItem('erp_token');
const authH = () => ({ Authorization: `Bearer ${tok()}` });

const typeStyles = {
  Announcement: { bg: '#fef3c7', color: '#d97706' },
  Ticket: { bg: '#fee2e2', color: '#b91c1c' },
  Message: { bg: '#e0e7ff', color: '#4338ca' },
  Feedback: { bg: '#dcfce7', color: '#15803d' },
  Notification: { bg: '#f1f5f9', color: '#475569' },
};

const timeAgo = (iso) => {
  if (!iso) return '';
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min${mins === 1 ? '' : 's'} ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} hour${hrs === 1 ? '' : 's'} ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days} day${days === 1 ? '' : 's'} ago`;
  return new Date(iso).toLocaleDateString();
};

const CommunicationDashboardPage = () => {
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchDashboard = async () => {
    setLoading(true);
    try {
      const [statsRes, activityRes] = await Promise.all([
        fetch(`${API_URL}/api/communication/dashboard/stats`, { headers: authH() }),
        fetch(`${API_URL}/api/communication/dashboard/activity?limit=8`, { headers: authH() }),
      ]);
      if (statsRes.ok) setStats(await statsRes.json());
      if (activityRes.ok) setActivities(await activityRes.json());
    } catch (e) {
      console.error('[CommunicationDashboard] fetch error:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchDashboard(); }, []);

  const summaryCards = [
    {
      label: 'Unread Messages', icon: MessageSquare, color: '#3b82f6', bg: '#eff6ff', link: '/communication/messages',
      count: stats?.unreadMessages ?? 0,
      change: stats ? `${stats.messagesToday} new today` : '—',
    },
    {
      label: 'Active Announcements', icon: Megaphone, color: '#f59e0b', bg: '#fffbeb', link: '/communication/announcements',
      count: stats?.activeAnnouncements ?? 0,
      change: stats ? `${stats.announcementsExpiringSoon} expiring soon` : '—',
    },
    {
      label: "Today's Notifications", icon: Bell, color: '#10b981', bg: '#ecfdf5', link: '/communication/notifications',
      count: stats?.notificationsToday ?? 0,
      change: 'Logged today',
    },
    {
      label: 'Open Help Tickets', icon: HelpCircle, color: '#ef4444', bg: '#fef2f2', link: '/communication/helpdesk',
      count: stats?.openTickets ?? 0,
      change: stats ? `${stats.highPriorityOpenTickets} high priority` : '—',
    },
  ];

  const quickActions = [
    { label: 'New Announcement', icon: Megaphone, color: '#8b5cf6', path: '/communication/announcements' },
    { label: 'Send Message', icon: MessageSquare, color: '#3b82f6', path: '/communication/messages' },
    { label: 'Compose Mail', icon: Mail, color: '#06b6d4', path: '/communication/mailbox' },
    { label: 'View Feedback', icon: ThumbsUp, color: '#10b981', path: '/communication/feedback' },
  ];

  return (
    <div style={{ padding: '20px 24px' }}>
      {/* Header */}
      <div style={{ marginBottom: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1 style={{ fontSize: '22px', fontWeight: '700', color: '#0f172a', margin: 0 }}>Communication Overview</h1>
          <p style={{ fontSize: '13.5px', color: '#64748b', margin: '4px 0 0 0' }}>Monitor institutional announcements, alerts, messages, and feedback activities.</p>
        </div>
      </div>

      {/* Summary Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '16px', marginBottom: '24px' }}>
        {summaryCards.map((s, idx) => {
          const Icon = s.icon;
          return (
            <div
              key={idx}
              onClick={() => navigate(s.link)}
              style={{
                background: '#fff',
                borderRadius: '10px',
                padding: '20px',
                border: '1px solid #e2e8f0',
                cursor: 'pointer',
                transition: 'all 0.2s ease',
                boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
              }}
              onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-2px)'}
              onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
                <div style={{ width: '42px', height: '42px', borderRadius: '10px', background: s.bg, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Icon size={22} color={s.color} />
                </div>
                <ArrowUpRight size={18} color="#94a3b8" />
              </div>
              <div style={{ fontSize: '26px', fontWeight: '700', color: '#0f172a', lineHeight: 1 }}>
                {loading ? '—' : s.count}
              </div>
              <div style={{ fontSize: '13.5px', fontWeight: '600', color: '#334155', marginTop: '6px' }}>{s.label}</div>
              <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>{loading ? '\u00A0' : s.change}</div>
            </div>
          );
        })}
      </div>

      {/* Quick Actions Bar */}
      <div style={{ background: '#fff', padding: '16px 20px', borderRadius: '10px', border: '1px solid #e2e8f0', marginBottom: '24px' }}>
        <div style={{ fontSize: '13px', fontWeight: '600', color: '#475569', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '12px' }}>Quick Actions</div>
        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
          {quickActions.map((qa, idx) => {
            const Icon = qa.icon;
            return (
              <button
                key={idx}
                onClick={() => navigate(qa.path)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '9px 16px',
                  background: '#f8fafc',
                  border: '1px solid #cbd5e1',
                  borderRadius: '6px',
                  fontSize: '13px',
                  fontWeight: '600',
                  color: '#1e293b',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                }}
                onMouseEnter={e => { e.currentTarget.style.background = '#f1f5f9'; e.currentTarget.style.borderColor = '#94a3b8'; }}
                onMouseLeave={e => { e.currentTarget.style.background = '#f8fafc'; e.currentTarget.style.borderColor = '#cbd5e1'; }}
              >
                <Icon size={16} color={qa.color} />
                {qa.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Recent Activity Table */}
      <div style={{ background: '#fff', borderRadius: '10px', border: '1px solid #e2e8f0', overflow: 'hidden' }}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ fontSize: '15px', fontWeight: '700', color: '#0f172a', margin: 0 }}>Recent Communication Activity</h2>
          <span style={{ fontSize: '12px', color: '#64748b' }}>{loading ? 'Loading…' : 'Live'}</span>
        </div>
        <div>
          {loading ? (
            <Spinner container text="Loading recent activity..." />
          ) : activities.length === 0 ? (
            <div style={{ padding: '30px', textAlign: 'center', color: '#94a3b8', fontSize: '13px' }}>No recent communication activity yet.</div>
          ) : activities.map((act, i) => {
            const style = typeStyles[act.type] || typeStyles.Notification;
            return (
              <div
                key={act.id}
                onClick={() => act.link && navigate(act.link)}
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 20px',
                  borderBottom: i !== activities.length - 1 ? '1px solid #f1f5f9' : 'none',
                  cursor: act.link ? 'pointer' : 'default',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px', minWidth: 0 }}>
                  <span style={{
                    padding: '4px 10px', borderRadius: '4px', fontSize: '11.5px', fontWeight: '700',
                    background: style.bg, color: style.color, flexShrink: 0,
                  }}>
                    {act.type}
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '13.5px', fontWeight: '600', color: '#1e293b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{act.title}</div>
                    <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                      By: {act.author}{act.target ? ` • Target: ${act.target}` : ''}
                    </div>
                  </div>
                </div>
                <div style={{ fontSize: '12px', color: '#94a3b8', display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0, marginLeft: 12 }}>
                  <Clock size={13} /> {timeAgo(act.time)}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default CommunicationDashboardPage;
