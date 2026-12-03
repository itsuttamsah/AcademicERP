import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Calendar,
  CalendarClock,
  KeyRound,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Shield,
  Bell,
  RefreshCw,
  Smartphone,
  Wifi,
  Building2,
  MapPin,
  Phone,
  Mail,
  Globe,
  Link2,
  ListFilter,
} from 'lucide-react';
import { App as CapacitorApp } from '@capacitor/app';
import { MobilePageHeader, MobileConfirmModal } from '../../../components';
import { useTeacher } from '../../../../teacher/context/TeacherContext';
import { useSchedule } from '../../../../context/ScheduleContext';
import API_URL from '../../../../config/api';
import appPackage from '../../../../../package.json';

/* ─── Helpers ───────────────────────────────────────────────────── */
const PLATFORM_COLORS: Record<string, string> = {
  facebook:  '#1877F2',
  twitter:   '#1DA1F2',
  instagram: '#E1306C',
  youtube:   '#FF0000',
  linkedin:  '#0A66C2',
  tiktok:    '#010101',
  whatsapp:  '#25D366',
  globe:     '#0583AD',
};

const PLATFORM_ICONS: Record<string, React.ReactNode> = {
  facebook: (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
      <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
    </svg>
  ),
  twitter: (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
    </svg>
  ),
  instagram: (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="2" width="20" height="20" rx="5" ry="5"></rect>
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"></path>
      <line x1="17.5" y1="6.5" x2="17.51" y2="6.5"></line>
    </svg>
  ),
  youtube: (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
      <path d="M23.498 6.163a3.003 3.003 0 0 0-2.11-2.11C19.518 3.5 12 3.5 12 3.5s-7.518 0-9.388.553a3.002 3.002 0 0 0-2.11 2.11C0 8.033 0 12 0 12s0 3.967.502 5.837a3.003 3.003 0 0 0 2.11 2.11C4.482 20.5 12 20.5 12 20.5s7.518 0 9.388-.553a3.003 3.003 0 0 0 2.11-2.11C24 15.967 24 12 24 12s0-3.967-.502-5.837zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
    </svg>
  ),
  linkedin: (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
      <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.225 0z"/>
    </svg>
  ),
  globe: (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10"></circle>
      <line x1="2" y1="12" x2="22" y2="12"></line>
      <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path>
    </svg>
  ),
};

const getPlatformKey = (name: string) => {
  const lower = name.toLowerCase();
  for (const key of Object.keys(PLATFORM_COLORS)) {
    if (lower.includes(key)) return key;
  }
  return 'globe';
};

/* ─── Subcomponent: Collapsible Section ─────────────────────────── */
const Section: React.FC<{
  title?: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
}> = ({ title, children, defaultOpen = true }) => {
  const [open, setOpen] = useState(defaultOpen);

  if (!title) return <>{children}</>;

  return (
    <div
      style={{
        background: '#fff',
        border: '1px solid var(--gray-border)',
        borderRadius: 12,
        marginBottom: 16,
        overflow: 'hidden',
        boxShadow: 'var(--card-shadow)',
      }}
    >
      {title && (
        <div
          onClick={() => setOpen(o => !o)}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '12px 16px',
            cursor: 'pointer',
            borderBottom: open ? '1px solid var(--gray-border)' : 'none',
            background: 'var(--gray-header)',
          }}
        >
          <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-dark)', letterSpacing: '0.03em' }}>
            {title}
          </span>
          {open ? <ChevronUp size={16} color="var(--text-mid)" /> : <ChevronDown size={16} color="var(--text-mid)" />}
        </div>
      )}
      {open && <div>{children}</div>}
    </div>
  );
};

/* ─── Subcomponent: Nav Row (with chevron) ────────────────────────── */
const NavRow: React.FC<{
  icon: React.ReactNode;
  iconBg: string;
  title: string;
  subtitle?: string;
  onClick: () => void;
  last?: boolean;
}> = ({ icon, iconBg, title, subtitle, onClick, last }) => (
  <div
    onClick={onClick}
    style={{
      display: 'flex',
      alignItems: 'center',
      gap: 14,
      padding: '12px 16px',
      cursor: 'pointer',
      borderBottom: last ? 'none' : '1px solid var(--gray-border)',
      transition: 'background 0.15s',
    }}
    onMouseEnter={e => (e.currentTarget.style.background = 'var(--gray-header)')}
    onMouseLeave={e => (e.currentTarget.style.background = '#fff')}
  >
    <div
      style={{
        width: 36,
        height: 36,
        borderRadius: 9,
        background: iconBg,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
      }}
    >
      {icon}
    </div>
    <div style={{ flex: 1, minWidth: 0 }}>
      <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text-dark)' }}>{title}</div>
      {subtitle && <div style={{ fontSize: 12, color: 'var(--text-light)', marginTop: 1 }}>{subtitle}</div>}
    </div>
    <ChevronRight size={17} color="var(--text-light)" />
  </div>
);

/* ─── Subcomponent: Info Row (no chevron, just label+value) ────────── */
const InfoRow: React.FC<{
  icon: React.ReactNode;
  iconBg: string;
  label: string;
  value?: string;
  last?: boolean;
}> = ({ icon, iconBg, label, value, last }) => (
  <div
    style={{
      display: 'flex',
      alignItems: 'center',
      gap: 14,
      padding: '11px 16px',
      borderBottom: last ? 'none' : '1px solid var(--gray-border)',
    }}
  >
    <div
      style={{
        width: 36,
        height: 36,
        borderRadius: 9,
        background: iconBg,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
      }}
    >
      {icon}
    </div>
    <div style={{ flex: 1, minWidth: 0 }}>
      <div style={{ fontSize: 11.5, color: 'var(--text-light)' }}>{label}</div>
      <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text-dark)', marginTop: 1 }}>
        {value || '—'}
      </div>
    </div>
  </div>
);

/* ─── Subcomponent: Toggle Row ───────────────────────────────────── */
const ToggleRow: React.FC<{
  icon: React.ReactNode;
  iconBg: string;
  title: string;
  subtitle?: string;
  checked: boolean;
  onToggle: () => void;
  last?: boolean;
}> = ({ icon, iconBg, title, subtitle, checked, onToggle, last }) => (
  <div
    style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 14,
      padding: '12px 16px',
      borderBottom: last ? 'none' : '1px solid var(--gray-border)',
    }}
  >
    <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
      <div
        style={{
          width: 36,
          height: 36,
          borderRadius: 9,
          background: iconBg,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        {icon}
      </div>
      <div>
        <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text-dark)' }}>{title}</div>
        {subtitle && <div style={{ fontSize: 12, color: 'var(--text-light)', marginTop: 1 }}>{subtitle}</div>}
      </div>
    </div>
    {/* Toggle Switch */}
    <button
      type="button"
      onClick={onToggle}
      style={{
        width: 46,
        height: 26,
        borderRadius: 13,
        background: checked ? 'var(--primary)' : '#cbd5e1',
        border: 'none',
        position: 'relative',
        cursor: 'pointer',
        padding: 0,
        flexShrink: 0,
        transition: 'background 0.2s',
      }}
    >
      <div
        style={{
          width: 22,
          height: 22,
          borderRadius: '50%',
          background: '#fff',
          position: 'absolute',
          top: 2,
          left: checked ? 22 : 2,
          transition: 'left 0.2s',
          boxShadow: '0 1px 3px rgba(0,0,0,0.25)',
        }}
      />
    </button>
  </div>
);

/* ─── Main Page ─────────────────────────────────────────────────── */
const SettingsPage: React.FC = () => {
  const navigate = useNavigate();
  const { token, logout } = useTeacher();
  const schedule = useSchedule() as any;
  const activeYear = schedule?.activeYear;
  const schoolInfo = schedule?.schoolInfo;
  const [publicSchoolInfo, setPublicSchoolInfo] = useState<Record<string, string> | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [appVersion, setAppVersion] = useState<string>('1.0.5');

  useEffect(() => {
    CapacitorApp.getInfo()
      .then(info => {
        if (info?.version) {
          setAppVersion(info.version);
        }
      })
      .catch(() => {});
  }, []);

  const [notifEnabled, setNotifEnabled] = useState<boolean>(
    () => localStorage.getItem('mob_notif_enabled') !== 'false'
  );
  const [quickLock, setQuickLock] = useState<boolean>(
    () => localStorage.getItem('mob_biometric_enabled') === 'true'
  );
  const [socialLinks, setSocialLinks] = useState<{ platform: string; url: string; visible?: boolean }[]>([]);

  const dateFormat = localStorage.getItem('mob_date_format') || 'YYYY-MM-DD';
  const dateStyle  = localStorage.getItem('mob_date_style')  || 'B.S.';

  /* Fetch social links once from website settings */
  useEffect(() => {
    const settingsUrl = token ? `${API_URL}/api/website/settings` : `${API_URL}/api/public/website/settings`;
    const schoolInfoRequest = fetch(`${API_URL}/api/public/website/school-info`)
      .then(r => (r.ok ? r.json() : null));

    Promise.all([
      fetch(settingsUrl, token ? { headers: { Authorization: `Bearer ${token}` } } : {}).then(r => (r.ok ? r.json() : {})),
      schoolInfoRequest,
    ])
      .then(([data, publicInfo]: [any, any]) => {
        if (publicInfo) setPublicSchoolInfo(publicInfo);
        if (data.social_links) {
          try {
            const parsed = JSON.parse(data.social_links);
            setSocialLinks(Array.isArray(parsed) ? parsed.filter((l: any) => l.url && l.visible !== false) : []);
          } catch {/* ignore */}
        }
      })
      .catch(() => {/* ignore */ });
  }, [token]);

  const handleResetCache = () => {
    ['as_school_info', 'as_menu_visibility', 'as_fee_setup_config',
     'as_classes', 'as_sections', 'as_website_settings'].forEach(k => localStorage.removeItem(k));
    window.location.reload();
  };

  const ICON_BG = {
    blue:    '#e8f4f8',
    purple:  '#eef2ff',
    amber:   '#fef3c7',
    pink:    '#fdf2f8',
    green:   '#ecfdf5',
    gray:    '#f1f5f9',
    teal:    '#e6f6f7',
  };
  const ICON_COLOR = {
    blue:    'var(--primary)',
    purple:  '#7c3aed',
    amber:   '#d97706',
    pink:    '#db2777',
    green:   '#16a34a',
    gray:    'var(--text-mid)',
    teal:    '#0e7c86',
  };
  const visibleSchoolInfo = {
    name: schoolInfo?.name || schoolInfo?.school_name || publicSchoolInfo?.name || publicSchoolInfo?.school_name,
    address: schoolInfo?.address || publicSchoolInfo?.address,
    phone: schoolInfo?.phone || publicSchoolInfo?.phone,
    email: schoolInfo?.email || publicSchoolInfo?.email,
  };

  return (
    <div
      className="mob-dash mob-settings-page"
      style={{ display: 'flex', flexDirection: 'column', height: '100%', background: 'var(--gray-header)' }}
    >
      <MobilePageHeader
        title="Settings"
        subtitle={token ? 'Manage your app preferences & account' : 'Learn about our institute and app'}
        onBack={() => navigate(token ? '/mobile-app/dashboard' : '/mobile-app/home')}
      />

      <div style={{ flex: 1, padding: '16px 14px 28px', overflowY: 'auto' }}>

        {token && (
          <>
        {/* ── Preferences ────────────────────────── */}
        <Section title="PREFERENCES">
          <ToggleRow
            icon={<Bell size={18} color={ICON_COLOR.pink} />}
            iconBg={ICON_BG.pink}
            title="Push Notification"
            subtitle="Notice & Announcement alerts"
            checked={notifEnabled}
            onToggle={() => {
              const next = !notifEnabled;
              setNotifEnabled(next);
              localStorage.setItem('mob_notif_enabled', String(next));
            }}
          />
          <ToggleRow
            icon={<Shield size={18} color={ICON_COLOR.green} />}
            iconBg={ICON_BG.green}
            title="Quick Lock Protection"
            subtitle="Update your security login password"
            checked={quickLock}
            onToggle={() => {
              const next = !quickLock;
              setQuickLock(next);
              localStorage.setItem('mob_biometric_enabled', String(next));
            }}
            last
          />
        </Section>

        {/* ── System Info ────────────────────────── */}
        <Section title="SYSTEM INFO">
          <NavRow
            icon={<RefreshCw size={18} color={ICON_COLOR.blue} />}
            iconBg={ICON_BG.blue}
            title="Reset Status Data"
            subtitle="Force Refresh Cached Class & Section Data"
            onClick={handleResetCache}
          />
          <NavRow
            icon={<Smartphone size={18} color={ICON_COLOR.purple} />}
            iconBg={ICON_BG.purple}
            title="App Current Version"
            subtitle={`v${appVersion}`}
            onClick={() => {}}
          />
          <NavRow
            icon={<Wifi size={18} color={ICON_COLOR.amber} />}
            iconBg={ICON_BG.amber}
            title="Active Session"
            subtitle="Connected"
            onClick={() => {}}
            last
          />
        </Section>
          </>
        )}

        {/* ── Contact Information ─────────────────── */}
        <Section title="Contact Information">
          <InfoRow
            icon={<Building2 size={17} color={ICON_COLOR.blue} />}
            iconBg={ICON_BG.blue}
            label="Institute Name:"
            value={visibleSchoolInfo?.name}
          />
          <InfoRow
            icon={<MapPin size={17} color={ICON_COLOR.blue} />}
            iconBg={ICON_BG.blue}
            label="Address:"
            value={visibleSchoolInfo?.address}
          />
          <InfoRow
            icon={<Phone size={17} color={ICON_COLOR.blue} />}
            iconBg={ICON_BG.blue}
            label="Official Phone:"
            value={visibleSchoolInfo?.phone}
          />
          <InfoRow
            icon={<Mail size={17} color={ICON_COLOR.blue} />}
            iconBg={ICON_BG.blue}
            label="Official Email"
            value={visibleSchoolInfo?.email}
            last
          />
        </Section>

        {/* ── Social Media ───────────────────────── */}
        <Section title="Social Media">
          {socialLinks.length === 0 ? (
            <div style={{ padding: '20px 16px', fontSize: 13, color: 'var(--text-light)', textAlign: 'center' }}>
              No social media links configured yet.
            </div>
          ) : (
            <div style={{ display: 'flex', gap: '16px', padding: '16px 20px', flexWrap: 'wrap', justifyContent: 'center' }}>
              {socialLinks.map((link, i) => {
                const key   = getPlatformKey(link.platform);
                const color = PLATFORM_COLORS[key] || PLATFORM_COLORS.globe;
                const icon  = PLATFORM_ICONS[key]  || PLATFORM_ICONS.globe;
                return (
                  <button
                    key={i}
                    onClick={() => link.url && window.open(link.url, '_blank', 'noopener')}
                    title={link.platform}
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: '50%',
                      background: color,
                      color: '#fff',
                      border: 'none',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      boxShadow: '0 2px 8px rgba(0,0,0,0.12)',
                      transition: 'transform 0.15s ease',
                      outline: 'none',
                      padding: 0,
                    }}
                    onFocus={e => (e.currentTarget.style.transform = 'scale(1.08)')}
                    onBlur={e => (e.currentTarget.style.transform = 'scale(1)')}
                  >
                    {icon}
                  </button>
                );
              })}
            </div>
          )}
        </Section>

        <Section title="APP INFO">
          <InfoRow
            icon={<Smartphone size={17} color={ICON_COLOR.purple} />}
            iconBg={ICON_BG.purple}
            label="App Version:"
            value={`v${appVersion}`}
            last
          />
        </Section>

        {/* ── Logout ─────────────────────────────── */}
        {token && <button
          onClick={() => setShowLogoutConfirm(true)}
          style={{
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            padding: '13px',
            borderRadius: 10,
            border: '1.5px solid var(--red)',
            background: '#fff',
            color: 'var(--red)',
            fontSize: 14,
            fontWeight: 700,
            cursor: 'pointer',
            transition: 'background 0.15s',
            marginTop: 4,
          }}
          onMouseEnter={e => (e.currentTarget.style.background = '#fef2f2')}
          onMouseLeave={e => (e.currentTarget.style.background = '#fff')}
        >
          Log Out from Account
        </button>}
      </div>

      <MobileConfirmModal
        open={showLogoutConfirm}
        title="Confirm Logout"
        message="Are you sure you want to log out?"
        confirmText="Log Out"
        confirmVariant="danger"
        icon="danger"
        isLoading={loggingOut}
        onConfirm={() => {
          setShowLogoutConfirm(false);
          if (loggingOut) return;
          setLoggingOut(true);
          window.setTimeout(() => {
            logout();
            navigate('/mobile-app/login', { replace: true });
          }, 260);
        }}
        onClose={() => setShowLogoutConfirm(false)}
      />
      {loggingOut && (
        <div className="mob-transition-overlay" role="status" aria-live="polite">
          <div className="mob-transition-spinner" aria-label="Logging out" />
        </div>
      )}
    </div>
  );
};

export default SettingsPage;