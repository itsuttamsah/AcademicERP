import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell, Check, Trash2, Search, AlertCircle, Info,
  CheckCircle2, XCircle, Filter, ArrowUpRight
} from 'lucide-react';
import API_URL from '../../../config/api';
import AlertModal from '../../../components/AlertModal';
import { Spinner } from '../../../components/ui/Spinner';
import { getAuthToken } from '../../../utils/authUtils';
import { getSocket } from '../../../utils/socket';
import './Notification.css';

// Real values actually used across the app's other notification surfaces
// (Navbar bell, Dashboard panel, scheduler.js) — kept in sync with those,
// not invented fresh for this page.
const PRIORITIES = ['Low', 'Normal', 'High', 'Urgent'];
const CATEGORIES = ['General', 'Attendance', 'Finance', 'Academic', 'Examination', 'System'];

const TYPE_META = {
  info:    { icon: Info,        color: '#0284c7', bg: '#e0f2fe' },
  warning: { icon: AlertCircle,  color: '#d97706', bg: '#fef3c7' },
  success: { icon: CheckCircle2, color: '#059669', bg: '#d1fae5' },
  error:   { icon: XCircle,      color: '#dc2626', bg: '#fee2e2' },
};

const getAuthHeader = () => {
  const token = getAuthToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
};

const notifyBellSync = () => {
  window.dispatchEvent(new Event('erp_notifications_updated'));
};

const NotificationPage = () => {
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [readFilter, setReadFilter] = useState('all'); // all | unread | read
  const [categoryFilter, setCategoryFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [search, setSearch] = useState('');

  const [alert, setAlert] = useState({ show: false, title: '', message: '', type: 'success' });
  const [confirmDelete, setConfirmDelete] = useState({ show: false, id: null });
  const [confirmClearRead, setConfirmClearRead] = useState(false);

  const showAlert = (title, message, type = 'success') => setAlert({ show: true, title, message, type });

  const fetchNotifications = useCallback(async () => {
    const authHeader = getAuthHeader();
    if (!authHeader.Authorization) {
      setNotifications([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: '200' });
      if (readFilter !== 'all') params.set('read', readFilter);
      if (categoryFilter) params.set('category', categoryFilter);
      if (priorityFilter) params.set('priority', priorityFilter);
      if (search) params.set('search', search);

      const res = await fetch(`${API_URL}/api/panels/notifications?${params}`, { headers: authHeader });
      if (!res.ok) throw new Error('Failed to load notifications');
      setNotifications(await res.json());
    } catch (err) {
      console.error('[Notification] fetch error:', err);
    } finally {
      setLoading(false);
    }
  }, [readFilter, categoryFilter, priorityFilter, search]);

  useEffect(() => { fetchNotifications(); }, [fetchNotifications]);

  // Real-time push: prepend incoming socket notifications immediately
  useEffect(() => {
    const socket = getSocket();
    const handleNew = (notif) => {
      if (!notif) return;
      setNotifications(prev => (prev.some(n => n.id === notif.id) ? prev : [notif, ...prev]));
    };
    socket.on('notification:new', handleNew);
    return () => { socket.off('notification:new', handleNew); };
  }, []);

  const unreadCount = notifications.filter(n => !n.is_read).length;

  const markRead = async (id) => {
    const authHeader = getAuthHeader();
    if (!authHeader.Authorization) return;

    try {
      await fetch(`${API_URL}/api/panels/notifications/${id}/read`, { method: 'PATCH', headers: authHeader });
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: 1 } : n));
      notifyBellSync();
    } catch (err) {
      console.error('[Notification] markRead error:', err);
    }
  };

  const markAllRead = async () => {
    const authHeader = getAuthHeader();
    if (!authHeader.Authorization) return;

    try {
      await fetch(`${API_URL}/api/panels/notifications/read-all`, { method: 'PATCH', headers: authHeader });
      setNotifications(prev => prev.map(n => ({ ...n, is_read: 1 })));
      notifyBellSync();
    } catch (err) {
      showAlert('Error', 'Failed to mark all as read', 'error');
    }
  };

  const requestDelete = (id) => setConfirmDelete({ show: true, id });

  const performDelete = async () => {
    const id = confirmDelete.id;
    const authHeader = getAuthHeader();
    if (!authHeader.Authorization) return;
    setConfirmDelete({ show: false, id: null });
    try {
      await fetch(`${API_URL}/api/panels/notifications/${id}`, { method: 'DELETE', headers: authHeader });
      setNotifications(prev => prev.filter(n => n.id !== id));
      notifyBellSync();
    } catch (err) {
      showAlert('Error', 'Failed to delete notification', 'error');
    }
  };

  const performClearRead = async () => {
    const authHeader = getAuthHeader();
    if (!authHeader.Authorization) return;
    setConfirmClearRead(false);
    try {
      const res = await fetch(`${API_URL}/api/panels/notifications/read`, { method: 'DELETE', headers: authHeader });
      if (!res.ok) throw new Error('Failed to clear read notifications');
      fetchNotifications();
      notifyBellSync();
    } catch (err) {
      showAlert('Error', err.message, 'error');
    }
  };

  const handleNotificationClick = (item) => {
    if (!item.is_read) markRead(item.id);
    if (!item.link) return;
    const inTeacherPortal = window.location.pathname.startsWith('/teacher-portal');
    const target = inTeacherPortal && item.link.startsWith('/') && !item.link.startsWith('/teacher-portal')
      ? `/teacher-portal${item.link}`
      : item.link;
    navigate(target);
  };

  const timeAgo = (iso) => {
    if (!iso) return '';
    const diffMs = Date.now() - new Date(iso).getTime();
    const mins = Math.floor(diffMs / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins} min${mins === 1 ? '' : 's'} ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs} hour${hrs === 1 ? '' : 's'} ago`;
    const days = Math.floor(hrs / 24);
    if (days < 7) return `${days} day${days === 1 ? '' : 's'} ago`;
    return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  };

  return (
    <div className="ntf-page">
      {/* Header */}
      <div className="ntf-header">
        <div>
          <h1 className="ntf-title"><Bell size={20} /> Notifications</h1>
          <p className="ntf-subtitle">Real-time alerts regarding attendance, fees, exams, and administrative updates.</p>
        </div>
        <div className="ntf-header-actions">
          <button className="ntf-btn-outline" onClick={markAllRead} disabled={unreadCount === 0}>
            <Check size={15} /> Mark all as read
          </button>
          <button className="ntf-btn-outline danger" onClick={() => setConfirmClearRead(true)}>
            <Trash2 size={15} /> Clear read
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="ntf-filters">
        <div className="ntf-tabs">
          {['all', 'unread', 'read'].map(tab => (
            <button
              key={tab}
              className={`ntf-tab ${readFilter === tab ? 'active' : ''}`}
              onClick={() => setReadFilter(tab)}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
              {tab === 'unread' && unreadCount > 0 && <span className="ntf-tab-badge">{unreadCount}</span>}
            </button>
          ))}
        </div>

        <div className="ntf-filter-controls">
          <div className="ntf-search-row">
            <Search size={14} color="#64748b" />
            <input type="text" placeholder="Search notifications..." value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <select value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)}>
            <option value="">All Categories</option>
            {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
          <select value={priorityFilter} onChange={e => setPriorityFilter(e.target.value)}>
            <option value="">All Priorities</option>
            {PRIORITIES.map(p => <option key={p} value={p}>{p}</option>)}
          </select>
        </div>
      </div>

      {/* List */}
      <div className="ntf-list">
        {loading ? (
          <Spinner container text="Loading notifications..." />
        ) : notifications.length === 0 ? (
          <div className="ntf-empty-note"><Filter size={22} /><span>No notifications match this filter.</span></div>
        ) : (
          notifications.map(item => {
            const meta = TYPE_META[item.type] || TYPE_META.info;
            const Icon = meta.icon;
            return (
              <div
                key={item.id}
                className={`ntf-item ${item.is_read ? '' : 'unread'}`}
                onClick={() => handleNotificationClick(item)}
                style={{ cursor: item.link ? 'pointer' : 'default' }}
              >
                <div className="ntf-item-icon" style={{ background: meta.bg }}>
                  <Icon size={18} color={meta.color} />
                </div>

                <div className="ntf-item-body">
                  <div className="ntf-item-top">
                    <div className="ntf-item-title-row">
                      <span className="ntf-item-title">{item.title || item.message}</span>
                      {!item.is_read && <span className="ntf-dot" />}
                    </div>
                    <span className="ntf-item-time">{timeAgo(item.created_at)}</span>
                  </div>

                  {item.title && <p className="ntf-item-message">{item.message}</p>}

                  <div className="ntf-item-meta">
                    <span className="ntf-chip">{item.category || 'General'}</span>
                    <span className={`ntf-chip priority-${(item.priority || 'Normal').toLowerCase()}`}>{item.priority || 'Normal'}</span>
                    {item.created_by && <span className="ntf-item-by">By {item.created_by}</span>}
                    {item.link && (
                      <span className="ntf-item-by" style={{ color: '#0284c7', display: 'inline-flex', alignItems: 'center', gap: '2px', fontWeight: 500 }}>
                        Open <ArrowUpRight size={12} />
                      </span>
                    )}
                  </div>
                </div>

                <div className="ntf-item-actions">
                  {!item.is_read && (
                    <button className="ntf-icon-btn" title="Mark as read" onClick={(e) => { e.stopPropagation(); markRead(item.id); }}>
                      <Check size={15} />
                    </button>
                  )}
                  <button className="ntf-icon-btn danger" title="Delete" onClick={(e) => { e.stopPropagation(); requestDelete(item.id); }}>
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Delete one confirm */}
      <AlertModal
        show={confirmDelete.show}
        title="Delete Notification"
        message="This notification will be permanently deleted."
        type="error"
        showCancel
        confirmText="Delete"
        onConfirm={performDelete}
        onClose={() => setConfirmDelete({ show: false, id: null })}
      />

      {/* Clear read confirm */}
      <AlertModal
        show={confirmClearRead}
        title="Clear Read Notifications"
        message="This will permanently delete every notification currently marked as read. Continue?"
        type="error"
        showCancel
        confirmText="Clear"
        onConfirm={performClearRead}
        onClose={() => setConfirmClearRead(false)}
      />

      {/* Alert */}
      <AlertModal
        show={alert.show}
        title={alert.title}
        message={alert.message}
        type={alert.type}
        onClose={() => setAlert(a => ({ ...a, show: false }))}
      />
    </div>
  );
};

export default NotificationPage;
