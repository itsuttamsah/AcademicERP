import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Menu, RefreshCw, Bell, User, ChevronDown, Check, CalendarDays, X, Trash2 } from 'lucide-react';
import API_URL from '../config/api';
import { useSchedule } from '../context/ScheduleContext';
import ConfirmModal from './ConfirmModal';
import ProfileSidebar from './ProfileSidebar';
import { getDisplayName, getCurrentRole, getAuthToken } from '../utils/authUtils';
import { getSocket, playNotificationTone } from '../utils/socket';

interface NavbarProps {
  onToggleSidebar: () => void;
  onLogout?: () => void;
  onSiteRefresh?: () => void;
  /** Small text pill next to the display name, e.g. "Coordinator" / "Accountant". Omit for admin's plain look. */
  roleBadge?: string;
  /** If set to 'page', clicking the academic-year trigger opens the dedicated selector page instead of the dropdown. */
  yearSelectorMode?: 'dropdown' | 'page';
  /** Avatar photo URL — falls back to initials-in-circle when omitted (admin's current behavior). */
  avatarSrc?: string;
  /**
   * Lets the caller supply its own profile panel instead of admin's ProfileSidebar
   * (e.g. Teacher Portal's TeacherProfileSidebar, which has different content).
   * Defaults to ProfileSidebar so admin's App.tsx needs no changes.
   */
  renderProfilePanel?: (isOpen: boolean, onClose: () => void) => React.ReactNode;
  /**
   * Whether to show the notification bell. Defaults to true (admin). Pass false
   * for the Teacher Portal — notifications there are admin-scoped and should
   * not appear for teachers / coordinators / accountants.
   */
  showNotifications?: boolean;
}

const Navbar: React.FC<NavbarProps> = ({ onToggleSidebar, onLogout, onSiteRefresh, roleBadge, avatarSrc, renderProfilePanel, showNotifications = true, yearSelectorMode = 'dropdown' }) => {
  const { academicYears, activeYear, setActiveYear, refreshData, isRefreshing, schoolInfo } = useSchedule() as any;
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [hovered, setHovered] = useState<string | null>(null);
  const [confirmYear, setConfirmYear] = useState<string | null>(null);
  const [isSiteRefreshing, setIsSiteRefreshing] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  const [notifications, setNotifications] = useState<any[]>([]);
  const [showNotif, setShowNotif] = useState(false);

  const fetchNotifications = async () => {
    if (!showNotifications) return;
    try {
      const token = getAuthToken();
      if (!token) {
        setNotifications([]);
        return;
      }
      const res = await fetch(`${API_URL}/api/panels/notifications`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (res.ok) {
        const data = await res.json();
        setNotifications(data);
      }
    } catch (e) {
      console.error('Failed to fetch notifications', e);
    }
  };

  useEffect(() => {
    if (!showNotifications) return;
    fetchNotifications();
    // Backup resync only — real-time delivery now happens over the socket
    // below, so this just protects against a missed event (e.g. a brief
    // disconnect) rather than being the primary delivery mechanism.
    const interval = setInterval(fetchNotifications, 5 * 60000);
    const handleSync = () => fetchNotifications();
    window.addEventListener('erp_notifications_updated', handleSync);
    window.addEventListener('erp_notification_created', handleSync);
    return () => {
      clearInterval(interval);
      window.removeEventListener('erp_notifications_updated', handleSync);
      window.removeEventListener('erp_notification_created', handleSync);
    };
  }, [showNotifications]);

  // ── Real-time push: new notification appears in the bell instantly ──────
  useEffect(() => {
    if (!showNotifications) return; // teacher portal: no admin notifications
    const socket = getSocket();
    const handleNewNotification = (notification: any) => {
      setNotifications(prev => {
        if (prev.some(n => n.id === notification.id)) return prev; // already have it (e.g. from a resync)
        return [notification, ...prev];
      });
      playNotificationTone();
    };
    socket.on('notification:new', handleNewNotification);
    return () => { socket.off('notification:new', handleNewNotification); };
  }, [showNotifications]);

  const markRead = async (id: number) => {
    try {
      const token = getAuthToken();
      if (!token) return;
      await fetch(`${API_URL}/api/panels/notifications/${id}/read`, { 
        method: 'PATCH',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: 1 } : n));
      window.dispatchEvent(new Event('erp_notifications_updated'));
    } catch (e) { console.error(e); }
  };

  // Clicking a notification marks it read and, if it points somewhere
  // (mail, message, etc.), takes the user straight to that page. Notification
  // links are stored as plain admin-style absolute paths (e.g.
  // '/communication/messages'); when viewed from inside the Teacher Portal
  // shell (this Navbar isn't wrapped by TeacherRouterPatch, since it's part
  // of the persistent layout, not a routed page) that needs the
  // /teacher-portal prefix or it navigates to the wrong app entirely.
  const handleNotificationClick = (n: any) => {
    if (!n.is_read) markRead(n.id);
    setShowNotif(false);
    if (!n.link) return;
    const inTeacherPortal = window.location.pathname.startsWith('/teacher-portal');
    const target = inTeacherPortal && n.link.startsWith('/') && !n.link.startsWith('/teacher-portal')
      ? `/teacher-portal${n.link}`
      : n.link;
    navigate(target);
  };

  const markAllRead = async () => {
    try {
      const token = getAuthToken();
      if (!token) return;
      await fetch(`${API_URL}/api/panels/notifications/read-all`, { 
        method: 'PATCH',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      setNotifications(prev => prev.map(n => ({ ...n, is_read: 1 })));
      window.dispatchEvent(new Event('erp_notifications_updated'));
    } catch (e) { console.error(e); }
  };

  const deleteNotification = async (e: React.MouseEvent, id: number) => {
    e.stopPropagation();
    try {
      const token = getAuthToken();
      if (!token) return;
      await fetch(`${API_URL}/api/panels/notifications/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      setNotifications(prev => prev.filter(n => n.id !== id));
      window.dispatchEvent(new Event('erp_notifications_updated'));
    } catch (err) { console.error(err); }
  };

  const role = getCurrentRole();
  const isTeacherRole = role === 'teacher' || role === 'coordinator' || role === 'accountant';
  const navDisplayName = isTeacherRole ? getDisplayName() : (schoolInfo?.name || 'School Name');

  const handleSiteRefreshClick = () => {
    refreshData();
    if (onSiteRefresh) {
      onSiteRefresh();
      setIsSiteRefreshing(true);
      setTimeout(() => setIsSiteRefreshing(false), 700);
    }
  };

  // Close on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setShowNotif(false);
      }
    };
    if (isOpen || showNotif) document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen, showNotif]);

  // Close on Escape
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setIsOpen(false); };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, []);

  const handleSelect = (yearName: string) => {
    setConfirmYear(yearName);
  };

  const executeSelect = () => {
    if (confirmYear) {
      setActiveYear(confirmYear);
    }
    setConfirmYear(null);
    setIsOpen(false);
  };

  return (
    <>
      <nav className="navbar">
        {/* Left */}
        <div className="navbar-left" style={{ display: 'flex', alignItems: 'center' }}>
          <button className="navbar-hamburger" title="Toggle Sidebar" onClick={onToggleSidebar}>
            <Menu size={22} strokeWidth={2} />
          </button>
          <div style={{ marginLeft: '18px', fontWeight: '500', fontSize: '15px', color: '#ffffff', letterSpacing: '0.3px', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: '8px' }}>
            {navDisplayName}
            {roleBadge && (
              <span style={{
                fontSize: '10.5px', fontWeight: 600, padding: '2px 8px', borderRadius: '10px',
                background: 'rgba(255,255,255,0.18)', color: '#fff', letterSpacing: '0.4px', textTransform: 'uppercase',
              }}>
                {roleBadge}
              </span>
            )}
          </div>
        </div>

        {/* Center — Custom Year Dropdown */}
        <div className="navbar-center" style={{ flex: 1, display: 'flex', justifyContent: 'center' }}>
          <div ref={dropdownRef} style={{ position: 'relative' }}>
            {/* Trigger button */}
            <button
              onClick={() => {
                if (yearSelectorMode === 'page') {
                  navigate('/teacher-portal/academic-year');
                  return;
                }
                setIsOpen(!isOpen);
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                background: isOpen ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.12)',
                border: '1px solid rgba(255,255,255,0.3)',
                borderRadius: '4px',
                padding: '5px 12px 5px 10px',
                color: '#ffffff',
                cursor: 'pointer',
                height: '34px',
                minWidth: '190px',
                transition: 'background 0.15s ease',
                outline: 'none',
              }}
              onMouseEnter={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.2)')}
              onMouseLeave={e => (e.currentTarget.style.background = isOpen ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.12)')}
            >
              <CalendarDays size={14} strokeWidth={2} style={{ opacity: 0.8, flexShrink: 0 }} />
              <span style={{ fontSize: '11px', fontWeight: '500', opacity: 0.75, whiteSpace: 'nowrap' }}>
                Academic Year
              </span>
              <span style={{
                width: '1px',
                height: '14px',
                background: 'rgba(255,255,255,0.3)',
                flexShrink: 0
              }} />
              <span style={{
                flex: 1,
                fontWeight: '600',
                fontSize: '13.5px',
                textAlign: 'left',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis'
              }}>
                {activeYear || 'Select Year'}
              </span>
              <ChevronDown
                size={14}
                strokeWidth={2}
                style={{
                  transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                  transition: 'transform 0.2s ease',
                  flexShrink: 0,
                  opacity: 0.8
                }}
              />
            </button>

            {/* Dropdown panel */}
            {isOpen && (
              <div style={{
                position: 'absolute',
                top: 'calc(100% + 6px)',
                left: '50%',
                transform: 'translateX(-50%)',
                background: '#ffffff',
                borderRadius: '2px',
                border: '1px solid var(--primary)',
                borderTop: 'none',
                boxShadow: '0 8px 24px rgba(0,0,0,0.15)',
                zIndex: 9999,
                minWidth: '220px',
                overflow: 'hidden',
                animation: 'slideDownFade 0.15s ease-out',
              }}>
                {/* Accent bar */}
                <div style={{ height: '4px', background: 'var(--primary)' }} />

                {/* Header */}
                <div style={{
                  padding: '8px 12px 6px',
                  fontSize: '10.5px',
                  fontWeight: '600',
                  color: '#94a3b8',
                  letterSpacing: '0.8px',
                  textTransform: 'uppercase',
                  borderBottom: '1px solid #f1f5f9',
                }}>
                  Select Session
                </div>

                {/* Options list */}
                <div style={{ maxHeight: '240px', overflowY: 'auto' }}>
                  {academicYears && academicYears.length > 0 ? (
                    academicYears.map((y: any) => {
                      const isActive = y.year_name === activeYear;
                      const isHighlighted = hovered === y.year_name;
                      return (
                        <div
                          key={y.id}
                          onClick={() => handleSelect(y.year_name)}
                          onMouseEnter={() => setHovered(y.year_name)}
                          onMouseLeave={() => setHovered(null)}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '9px 14px',
                            cursor: 'pointer',
                            background: isHighlighted
                              ? 'var(--primary)'
                              : isActive
                                ? '#f0f9fc'
                                : '#ffffff',
                            color: isHighlighted ? '#ffffff' : '#1e293b',
                            borderBottom: '1px solid #f8fafc',
                            fontWeight: isActive ? '600' : '400',
                            fontSize: '13.5px',
                            transition: 'background 0.1s',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span>{y.year_name}</span>
                            {y.is_active === 1 && (
                              <span style={{
                                fontSize: '9.5px',
                                fontWeight: '600',
                                padding: '1px 6px',
                                borderRadius: '10px',
                                background: isHighlighted ? 'rgba(255,255,255,0.25)' : '#d1fae5',
                                color: isHighlighted ? '#fff' : '#059669',
                                letterSpacing: '0.3px',
                                textTransform: 'uppercase',
                              }}>
                                Active
                              </span>
                            )}
                          </div>
                          {isActive && (
                            <Check size={13} strokeWidth={2.5} color={isHighlighted ? '#fff' : 'var(--primary)'} />
                          )}
                        </div>
                      );
                    })
                  ) : (
                    <div style={{ padding: '16px', textAlign: 'center', fontSize: '12.5px', color: '#94a3b8' }}>
                      No academic years found
                    </div>
                  )}
                </div>

                {/* Footer hint */}
                <div style={{
                  padding: '7px 12px',
                  fontSize: '10.5px',
                  color: '#94a3b8',
                  borderTop: '1px solid #f1f5f9',
                  textAlign: 'center',
                }}>
                  Changing year filters view only · Use Academic Year tab to set active
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right */}
        <div className="navbar-right">
          <button
            type="button"
            className="navbar-icon-btn"
            title="Site Refresh — Reload active page data"
            onClick={handleSiteRefreshClick}
            disabled={isRefreshing || isSiteRefreshing}
          >
            <RefreshCw
              size={20}
              strokeWidth={2}
              style={{
                animation: (isRefreshing || isSiteRefreshing) ? 'spin 0.7s linear infinite' : 'none',
                opacity: (isRefreshing || isSiteRefreshing) ? 0.6 : 1,
                transition: 'opacity 0.2s',
              }}
            />
          </button>
          {showNotifications && (() => {
            const unreadCount = notifications.filter(n => !n.is_read).length;
            const inTeacherPortal = window.location.pathname.startsWith('/teacher-portal');
            const notifPagePath = inTeacherPortal ? '/teacher-portal/communication/notifications' : '/communication/notifications';
            return (
            <div style={{ position: 'relative' }} ref={notifRef}>
              <button className="navbar-icon-btn" title="Notifications" onClick={() => setShowNotif(!showNotif)} style={{ position: 'relative' }}>
                <Bell size={20} strokeWidth={2} />
                {unreadCount > 0 && (
                  <span
                    style={{
                      position: 'absolute', top: '2px', right: '2px',
                      minWidth: '16px', height: '16px', padding: '0 4px',
                      borderRadius: '999px', background: '#ef4444', color: '#fff',
                      fontSize: '10px', fontWeight: 700, lineHeight: '16px',
                      textAlign: 'center', pointerEvents: 'none',
                    }}
                  >
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </button>
              
              {showNotif && (
                <div style={{
                  position: 'absolute', top: '120%', right: 0, width: '340px',
                  background: '#fff', borderRadius: '8px', boxShadow: '0 10px 25px rgba(0,0,0,0.12)',
                  border: '1px solid #e2e8f0', zIndex: 100, overflow: 'hidden'
                }}>
                  <div style={{ padding: '12px 16px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#f8fafc' }}>
                    <span style={{ fontWeight: 600, fontSize: '13px', color: '#334155' }}>
                      Notifications {unreadCount > 0 ? `(${unreadCount})` : ''}
                    </span>
                    {unreadCount > 0 && (
                      <button onClick={markAllRead} style={{ background: 'none', border: 'none', color: '#0ea5e9', fontSize: '12px', fontWeight: 500, cursor: 'pointer' }}>Mark all read</button>
                    )}
                  </div>
                  <div style={{ maxHeight: '350px', overflowY: 'auto' }}>
                    {notifications.length === 0 ? (
                      <div style={{ padding: '30px', textAlign: 'center', color: '#94a3b8', fontSize: '13px' }}>No notifications</div>
                    ) : notifications.map(n => (
                      <div key={n.id} onClick={() => handleNotificationClick(n)} style={{ padding: '12px 14px', borderBottom: '1px solid #f1f5f9', cursor: 'pointer', background: n.is_read ? '#fff' : '#f0f9ff', display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
                        <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: n.is_read ? 'transparent' : '#0ea5e9', marginTop: '6px', flexShrink: 0 }} />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          {n.title && (
                            <div style={{ fontSize: '12.5px', color: '#0f172a', fontWeight: 600, marginBottom: '2px' }}>{n.title}</div>
                          )}
                          <div style={{ fontSize: '13px', color: '#334155', fontWeight: n.is_read ? 400 : 500, wordBreak: 'break-word' }}>{n.message}</div>
                          <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '4px' }}>{new Date(n.created_at).toLocaleString()}</div>
                        </div>
                        <button
                          type="button"
                          title="Delete notification"
                          onClick={(e) => deleteNotification(e, n.id)}
                          style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: '2px', flexShrink: 0 }}
                        >
                          <X size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                  <div style={{ padding: '8px 16px', borderTop: '1px solid #e2e8f0', background: '#f8fafc', textAlign: 'center' }}>
                    <button
                      type="button"
                      onClick={() => { setShowNotif(false); navigate(notifPagePath); }}
                      style={{ background: 'none', border: 'none', color: '#0284c7', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}
                    >
                      View all notifications
                    </button>
                  </div>
                </div>
              )}
            </div>
            );
          })()}
          <button
            className="navbar-icon-btn profile-nav-btn"
            title="Profile Options"
            onClick={() => setProfileOpen(!profileOpen)}
            style={{
              background: '#e0f2fe',
              color: '#036687',
              fontSize: '12px',
              fontWeight: '700',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              border: '1.5px solid rgba(255, 255, 255, 0.6)',
              position: 'relative',
              overflow: 'hidden',
            }}
          >
            {avatarSrc ? (
              <img
                src={avatarSrc}
                alt="Avatar"
                style={{ width: '100%', height: '100%', objectFit: 'cover', position: 'absolute', top: 0, left: 0 }}
                onError={(e) => { e.currentTarget.style.display = 'none'; }}
              />
            ) : null}
            {avatarSrc ? (
              <span>{getDisplayName().trim().split(/\s+/).map(n => n[0]).join('').slice(0, 2).toUpperCase() || 'A'}</span>
            ) : (
              <User size={18} strokeWidth={2} />
            )}
          </button>
          <ConfirmModal
            isOpen={!!confirmYear}
            onClose={() => setConfirmYear(null)}
            onConfirm={executeSelect}
            title="Change Academic Year"
            message={`Are you sure you want to change the active academic year to ${confirmYear}? This will refresh your current view.`}
            type="warning"
            confirmLabel="Yes, Change Year"
            cancelLabel="Cancel"
          />
        </div>
      </nav>

      {renderProfilePanel
        ? renderProfilePanel(profileOpen, () => setProfileOpen(false))
        : (
          <ProfileSidebar
            isOpen={profileOpen}
            onClose={() => setProfileOpen(false)}
            onLogout={onLogout}
          />
        )}
    </>
  );
};

export default Navbar;
