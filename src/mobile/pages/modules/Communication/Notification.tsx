import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Bell, CheckCheck, ChevronRight, Circle } from 'lucide-react';
import API_URL from '../../../../config/api';
import { useTeacher } from '../../../../teacher/context/TeacherContext';

type NotificationItem = {
  id: number;
  message: string;
  type?: string;
  is_read?: number;
  created_at?: string;
  created_by?: string;
  link?: string | null;
};

const TYPE_COLORS: Record<string, string> = {
  info: '#38bdf8',
  warning: '#f59e0b',
  success: '#10b981',
  error: '#ef4444',
};

const formatTime = (value?: string) => {
  if (!value) return 'Just now';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Just now';

  const diffMin = Math.max(1, Math.round((Date.now() - date.getTime()) / 60000));
  if (diffMin < 60) return `${diffMin} min ago`;

  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr} hr ago`;

  const diffDay = Math.round(diffHr / 24);
  if (diffDay < 7) return `${diffDay} day ago`;

  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
};

const NotificationPage: React.FC = () => {
  const navigate = useNavigate();
  const { token } = useTeacher();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [markingAll, setMarkingAll] = useState(false);

  const unreadCount = useMemo(
    () => items.filter((item) => Number(item.is_read) !== 1).length,
    [items],
  );

  const fetchNotifications = async () => {
    if (!token) {
      setItems([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/panels/notifications`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) throw new Error('Failed to load notifications');
      const data = await res.json();
      setItems(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Failed to fetch notifications:', err);
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, [token]);

  const markOneAsRead = async (id: number) => {
    if (!token) return;

    try {
      await fetch(`${API_URL}/api/panels/notifications/${id}/read`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
      });

      setItems((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, is_read: 1 } : item,
        ),
      );
    } catch (err) {
      console.error('Failed to mark notification as read:', err);
    }
  };

  const markAllRead = async () => {
    if (!token || unreadCount === 0) return;

    setMarkingAll(true);
    try {
      await fetch(`${API_URL}/api/panels/notifications/read-all`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
      });

      setItems((prev) => prev.map((item) => ({ ...item, is_read: 1 })));
    } catch (err) {
      console.error('Failed to mark all notifications as read:', err);
    } finally {
      setMarkingAll(false);
    }
  };

  const handleOpenNotification = async (item: NotificationItem) => {
    if (Number(item.is_read) !== 1) {
      await markOneAsRead(item.id);
    }

    if (item.link) {
      const target = item.link.startsWith('http') ? item.link : `/mobile-app${item.link}`;
      if (target.startsWith('http')) {
        window.open(target, '_blank', 'noopener,noreferrer');
      } else {
        navigate(target);
      }
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: '#f6f8fb', color: '#0f172a' }}>
      <div style={{ background: 'var(--primary)', color: '#fff', padding: 'max(38px, calc(16px + env(safe-area-inset-top, 0px))) 18px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', boxShadow: '0 10px 24px rgba(19, 135, 173, 0.18)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <button
            onClick={() => navigate('/mobile-app/dashboard')}
            style={{
              width: '32px',
              height: '32px',
              borderRadius: '50%',
              background: 'rgba(255,255,255,0.14)',
              border: '1px solid rgba(255,255,255,0.25)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              color: '#fff',
            }}
            aria-label="Go back"
          >
            <ArrowLeft size={18} />
          </button>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Bell size={18} />
            <div style={{ fontSize: '18px', fontWeight: 800 }}>Notifications</div>
          </div>
        </div>

        <button
          onClick={markAllRead}
          disabled={markingAll || unreadCount === 0}
          style={{
            border: 'none',
            borderRadius: '999px',
            background: unreadCount > 0 ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.08)',
            color: '#fff',
            fontWeight: 700,
            fontSize: '12px',
            padding: '8px 10px',
            cursor: unreadCount > 0 ? 'pointer' : 'not-allowed',
          }}
        >
          {markingAll ? 'Reading...' : 'Read all'}
        </button>
      </div>

      <div style={{ padding: '14px 14px 90px' }}>
        {loading ? (
          <div style={{ textAlign: 'center', padding: '30px 12px', color: '#64748b', fontWeight: 600 }}>
            Loading notifications...
          </div>
        ) : items.length === 0 ? (
          <div style={{ background: '#fff', borderRadius: '16px', border: '1px solid #e2e8f0', padding: '28px 18px', textAlign: 'center', color: '#64748b' }}>
            <Bell size={28} style={{ margin: '0 auto 10px', display: 'block', opacity: 0.7 }} />
            No notification yet.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {items.map((item) => {
              const isRead = Number(item.is_read) === 1;
              const accent = TYPE_COLORS[item.type || 'info'] || TYPE_COLORS.info;

              return (
                <button
                  key={item.id}
                  onClick={() => handleOpenNotification(item)}
                  style={{
                    width: '100%',
                    border: '1px solid #e2e8f0',
                    background: isRead ? '#ffffff' : '#f8fbff',
                    borderRadius: '16px',
                    padding: '14px 14px 12px',
                    boxShadow: '0 6px 18px rgba(15, 23, 42, 0.04)',
                    textAlign: 'left',
                    cursor: 'pointer',
                    display: 'flex',
                    gap: '10px',
                    alignItems: 'flex-start',
                  }}
                >
                  <div
                    style={{
                      width: '12px',
                      height: '12px',
                      borderRadius: '50%',
                      background: accent,
                      marginTop: '6px',
                      boxShadow: `0 0 0 4px ${accent}22`,
                    }}
                  />

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                      <div style={{ fontSize: '12px', fontWeight: 700, color: accent, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                        {item.type || 'info'}
                      </div>
                      {!isRead && <Circle size={8} fill="#0ea5e9" color="#0ea5e9" />}
                    </div>

                    <div style={{ marginTop: '6px', fontSize: '15px', fontWeight: 700, color: '#0f172a', lineHeight: 1.4 }}>
                      {item.message}
                    </div>

                    <div style={{ marginTop: '8px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', color: '#64748b', fontSize: '12px' }}>
                      <span>{item.created_by ? `By ${item.created_by}` : 'System'}</span>
                      <span>{formatTime(item.created_at)}</span>
                    </div>
                  </div>

                  <ChevronRight size={18} color="#94a3b8" style={{ marginTop: '8px', flexShrink: 0 }} />
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default NotificationPage;
