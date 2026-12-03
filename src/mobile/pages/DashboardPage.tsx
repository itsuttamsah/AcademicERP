import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell, Search, LayoutGrid, User, Megaphone,
  LogOut, X, ExternalLink, Star, SlidersHorizontal
} from 'lucide-react';
import { useTeacher } from '../../teacher/context/TeacherContext';
import { useComingSoon } from '../useComingSoon';
import API_URL from '../../config/api';
import { SECTIONS, getFilteredSections } from './dashboardSections';
import { MobileConfirmModal } from '../components';

type AnnouncementItem = {
  id?: number | string;
  title?: string;
  content?: string;
  description?: string;
};

type BannerItem = {
  image_url?: string;
  title?: string;
  description?: string;
  button_text?: string;
  link_url?: string;
};

const stripHtml = (value = '') => value.replace(/<[^>]*>/g, '').trim();
const sanitizeHtml = (value = '') => value
  .replace(/<script[\s\S]*?<\/script>/gi, '')
  .replace(/<iframe[\s\S]*?<\/iframe>/gi, '')
  .replace(/\son\w+="[^"]*"/gi, '')
  .replace(/\son\w+='[^']*'/gi, '')
  .replace(/javascript:/gi, '');

// sessionStorage (not localStorage) is intentional: it persists across
// in-app navigation — dashboard -> attendance -> back to dashboard, e.g. —
// but is cleared once the app/tab is actually closed, so the popup
// naturally reappears next time the app is opened.
const BANNER_SHOWN_KEY = 'mob_banner_shown_this_session';
const DASH_CACHE_STATS_KEY = 'mob_dash_cache_stats';
const DASH_CACHE_ANN_KEY = 'mob_dash_cache_announcements';
const DASH_CACHE_ASSIGN_KEY = 'mob_dash_cache_assignments';

function readCache<T>(key: string, fallback: T): T {
  try {
    const v = sessionStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
}
const writeCache = (key: string, value: unknown) => {
  try { sessionStorage.setItem(key, JSON.stringify(value)); } catch { /* quota */ }
};

const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, token, logout, isFeatureEnabled } = useTeacher();
  const { showComingSoon, ComingSoonToast } = useComingSoon();

  // Real Backend Data State — seeded from sessionStorage cache for instant render
  const [stats, setStats] = useState<Record<string, number> | null>(
    () => readCache<Record<string, number> | null>(DASH_CACHE_STATS_KEY, null)
  );
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>(
    () => readCache<AnnouncementItem[]>(DASH_CACHE_ANN_KEY, [])
  );
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [unreadCount, setUnreadCount] = useState<number>(0);

  useEffect(() => {
    if (!token) return;
    fetch(`${API_URL}/api/panels/notifications`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(res => res.ok ? res.json() : [])
      .then(data => {
        if (Array.isArray(data)) {
          const unread = data.filter((item: any) => Number(item.is_read) !== 1).length;
          setUnreadCount(unread);
        }
      })
      .catch(() => {});
  }, [token]);

  // User assignment tracking for coordinator-specific features
  const [isTeachingAnything, setIsTeachingAnything] = useState<boolean>(
    () => readCache<boolean>(`${DASH_CACHE_ASSIGN_KEY}_teaching`, false)
  );
  const [isClassTeacher, setIsClassTeacher] = useState<boolean>(
    () => readCache<boolean>(`${DASH_CACHE_ASSIGN_KEY}_class_teacher`, false)
  );

  // Admin-published popup banners (same source/format as the Teacher Portal)
  const [banners, setBanners] = useState<BannerItem[]>([]);
  const [showPopupModal, setShowPopupModal] = useState<boolean>(false);
  const [popupIndex, setPopupIndex] = useState<number>(0);
  const [announcementIndex, setAnnouncementIndex] = useState<number>(0);
  const [showProfileCard, setShowProfileCard] = useState<boolean>(false);
  const [profileData, setProfileData] = useState<Record<string, unknown> | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [loggingOut, setLoggingOut] = useState(false);
  const dashRef = React.useRef<HTMLDivElement>(null);

  // Restore dashboard scroll position when returning from any module
  React.useLayoutEffect(() => {
    const raw = sessionStorage.getItem('mob_dash_scroll_top');
    const savedTop = raw ? parseInt(raw, 10) : 0;
    if (savedTop <= 0) return;

    const tryApply = () => {
      if (dashRef.current) {
        dashRef.current.scrollTop = savedTop;
      }
    };

    tryApply();
    const t1 = window.setTimeout(tryApply, 30);
    const t2 = window.setTimeout(tryApply, 80);
    const t3 = window.setTimeout(tryApply, 180);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, []);

  const handleDashScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const top = e.currentTarget.scrollTop;
    if (top >= 0) {
      sessionStorage.setItem('mob_dash_scroll_top', String(top));
    }
  };

  useEffect(() => {
    if (announcements.length <= 1) return;

    const timer = setInterval(() => {
      setAnnouncementIndex((prev) => (prev + 1) % announcements.length);
    }, 5000);

    return () => clearInterval(timer);
  }, [announcements.length]);

  useEffect(() => {
    if (!token) return;

    const headers = { Authorization: `Bearer ${token}` };

    const fetchList: Promise<Response | null>[] = [
      // Only fetch teacher stats if the logged-in user is a teacher account
      user?.teacher_id
        ? fetch(`${API_URL}/api/teacher-portal/stats`, { headers })
        : Promise.resolve(null),
      fetch(`${API_URL}/api/announcements?limit=3&page=1`, { headers }),
      fetch(`${API_URL}/api/public/website/banners`, { headers }),
    ];

    Promise.all(fetchList)
      .then(async ([statsRes, announcementsRes, bannersRes]) => {
        if (statsRes?.ok) {
          const data = await statsRes.json();
          setStats(data);
          writeCache(DASH_CACHE_STATS_KEY, data);
        }
        if (announcementsRes.ok) {
          const annData = await announcementsRes.json();
          const list = Array.isArray(annData?.data) ? annData.data as AnnouncementItem[] : [];
          setAnnouncements(list);
          writeCache(DASH_CACHE_ANN_KEY, list);
        }
        if (bannersRes.ok) {
          const bannerData = await bannersRes.json();
          const list = Array.isArray(bannerData) ? bannerData as BannerItem[] : [];
          setBanners(list);
          if (list.length > 0 && !sessionStorage.getItem(BANNER_SHOWN_KEY)) {
            setPopupIndex(0);
            setShowPopupModal(true);
            sessionStorage.setItem(BANNER_SHOWN_KEY, '1');
          }
        }
      })
      .catch((err) => console.error('Failed to load mobile dashboard data:', err));
  }, [token, user?.teacher_id]);

  // Fetch user assignment information for role-based feature visibility
  useEffect(() => {
    if (!token || !user?.teacher_id) return;

    const headers = { Authorization: `Bearer ${token}` };

    Promise.all([
      fetch(`${API_URL}/api/teacher-portal/my-classes`, { headers }).catch(() => null),
      fetch(`${API_URL}/api/teacher-portal/my-classes?is_class_teacher=true`, { headers }).catch(() => null),
    ])
      .then(async ([allClassesRes, classTeacherRes]) => {
        try {
          if (allClassesRes?.ok) {
            const data = await allClassesRes.json();
            // If user has any class/subject assignments
            const teaching = Array.isArray(data) && data.length > 0;
            setIsTeachingAnything(teaching);
            writeCache(`${DASH_CACHE_ASSIGN_KEY}_teaching`, teaching);
          }
        } catch (err) {
          console.error('Failed to fetch teaching assignments:', err);
        }

        try {
          if (classTeacherRes?.ok) {
            const data = await classTeacherRes.json();
            // If user has class teacher assignment
            const classTeacher = Array.isArray(data) && data.length > 0;
            setIsClassTeacher(classTeacher);
            writeCache(`${DASH_CACHE_ASSIGN_KEY}_class_teacher`, classTeacher);
          }
        } catch (err) {
          console.error('Failed to fetch class teacher assignment:', err);
        }
      })
      .catch((err) => console.error('Failed to load assignment data:', err));
  }, [token, user?.teacher_id]);


  // Closing a banner (via the X button or the backdrop) advances to the next
  // one published by the admin, in order — once the last one is closed the
  // popup goes away. There is no manual prev/next control.
  const handleCloseBanner = () => {
    setPopupIndex((prev) => {
      const next = prev + 1;
      if (next >= banners.length) {
        setShowPopupModal(false);
        return prev;
      }
      return next;
    });
  };

  const resolvePhotoUrl = (photo: string | null | undefined) => {
    if (!photo) return null;
    if (photo.startsWith('http') || photo.startsWith('data:')) return photo;
    const normalized = photo.replace(/^\/+/, '');
    if (!normalized) return null;
    return `${API_URL}/${normalized}`;
  };

  const getString = (value: unknown, fallback = 'N/A') =>
    typeof value === 'string' && value.trim() ? value : fallback;

  const displayName = user?.displayName || user?.username || 'Teacher';
  const idLabel = user?.username ? `#${user.username}` : (user?.teacher_id ? `#${user.teacher_id}` : '');
  const roleLabel = user?.role === 'coordinator' ? 'Coordinator' : 'Teacher';
  const userPhoto = resolvePhotoUrl((user?.photo as string | null | undefined));
  const profilePhoto = resolvePhotoUrl((profileData?.photo || user?.photo) as string | null | undefined);
  const profileName = getString(profileData?.full_name ?? profileData?.displayName ?? displayName, displayName);
  const profileCode = getString(profileData?.employee_code ?? profileData?.emp_code ?? user?.teacher_id ?? user?.username ?? 'N/A', 'N/A');
  const profileDesignation = getString(profileData?.designation, roleLabel);
  const profileDepartment = getString(profileData?.department, 'N/A');
  const profilePhone = getString(profileData?.contact_no, 'N/A');
  const profileEmail = getString(profileData?.office_email ?? profileData?.personal_email, 'N/A');

  const handleLogout = () => {
    if (loggingOut) return;
    setLoggingOut(true);
    window.setTimeout(() => {
      logout();
      navigate('/mobile-app/home', { replace: true });
    }, 260);
  };

  const handleAvatarClick = async () => {
    if (!token) return;
    setShowProfileCard(true);
    try {
      const res = await fetch(`${API_URL}/api/teacher-portal/me`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setProfileData(data);
      }
    } catch (err) {
      console.error('Failed to fetch profile:', err);
    }
  };

  const [menuSelection, setMenuSelection] = useState<string[] | null>(() => {
    try {
      const stored = localStorage.getItem('mobile_menu_selection');
      return stored ? JSON.parse(stored) : null;
    } catch { return null; }
  });

  const FAVORITES_STORAGE_KEY = 'mob_dash_favorites';
  const DEFAULT_FAVORITES = [
    '/mobile-app/students/quick-access',
    '/mobile-app/attendance/class',
    '/mobile-app/academics/timetable',
  ];

  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const stored = localStorage.getItem(FAVORITES_STORAGE_KEY);
      return stored ? JSON.parse(stored) : DEFAULT_FAVORITES;
    } catch {
      return DEFAULT_FAVORITES;
    }
  });

  const toggleFavorite = (tileKey: string, e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    setFavorites((prev) => {
      const next = prev.includes(tileKey)
        ? prev.filter((k) => k !== tileKey)
        : [...prev, tileKey];
      try {
        localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const safeAnnouncementIndex = announcements.length > 0 ? announcementIndex % announcements.length : 0;

  // Get role-based sections, then apply search/filter on top
  const roleSections = getFilteredSections(
    user?.role || 'teacher',
    { isTeachingAnything, isClassTeacher },
    isTeachingAnything,
    isClassTeacher,
    isFeatureEnabled
  );

  // All available tiles map to populate favorites dynamically
  const uniqueTilesMap = new Map<string, (typeof roleSections)[0]['tiles'][0]>();
  roleSections.forEach((s) => {
    s.tiles.forEach((t) => {
      const key = t.to || t.label;
      if (!uniqueTilesMap.has(key)) {
        uniqueTilesMap.set(key, t);
      }
    });
  });

  const favoriteTiles = favorites
    .map((key) => uniqueTilesMap.get(key))
    .filter((t): t is NonNullable<typeof t> => Boolean(t))
    .filter((tile) => {
      if (!searchQuery.trim()) return true;
      return tile.label.toLowerCase().includes(searchQuery.toLowerCase());
    });

  const filteredSections = roleSections.map((section) => ({
    ...section,
    tiles: section.tiles.filter((tile) => {
      if (menuSelection && menuSelection.length > 0) {
        if (tile.to === '/mobile-app/settings/menu-setup') return true;
        const tileId = `${section.title}:${tile.to || tile.label}`;
        return menuSelection.includes(tileId);
      }
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return tile.label.toLowerCase().includes(q);
    }),
  })).filter((section) => section.tiles.length > 0);

  return (
    <div className="mob-dash" ref={dashRef} onScroll={handleDashScroll}>
      {/* Popup Splash Banner Modal on Load / Login — mirrors the Teacher
          Portal's popup, minus the manual prev/next controls. Banners
          advance automatically, in order, as each one is closed. */}
      {/* Profile Card Modal — matches project design system */}
      {showProfileCard && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 99999,
            background: 'rgba(23, 48, 66, 0.45)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'center',
          }}
          onClick={() => setShowProfileCard(false)}
        >
          <div
            style={{
              position: 'relative',
              background: '#ffffff',
              borderRadius: '20px 20px 0 0',
              width: '100%',
              maxWidth: '430px',
              paddingBottom: 'env(safe-area-inset-bottom, 12px)',
              boxShadow: '0 -4px 24px rgba(5, 131, 173, 0.13)',
              animation: 'profileSlideUp 0.28s ease-out',
              overflow: 'hidden',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Primary header — matches mob-dash-header style */}
            <div style={{
              background: 'var(--primary)',
              padding: '20px 20px 28px',
              color: 'white',
              position: 'relative',
            }}>
              {/* Close button */}
              <button
                onClick={() => setShowProfileCard(false)}
                style={{
                  position: 'absolute', top: '14px', right: '14px',
                  background: 'rgba(255,255,255,0.2)',
                  border: '1px solid rgba(255,255,255,0.3)',
                  borderRadius: '50%', width: '32px', height: '32px',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  cursor: 'pointer', color: 'white',
                }}
              >
                <X size={15} />
              </button>

              {/* Avatar + name row */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                <div style={{
                  width: '62px', height: '62px', borderRadius: '50%',
                  background: 'rgba(255,255,255,0.95)',
                  border: '2px solid rgba(255,255,255,0.4)',
                  overflow: 'hidden', flexShrink: 0,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                  {profilePhoto ? (
                    <img
                      src={profilePhoto}
                      alt={profileName}
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                        const next = e.currentTarget.nextElementSibling as HTMLElement | null;
                        if (next) next.style.display = 'block';
                      }}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  ) : null}
                  <img
                    src={user?.gender?.toLowerCase() === 'female' ? '/assets/Employee-Female-Icon.png' : '/assets/Employee-Male-Icon.png'}
                    alt={profileName}
                    style={{
                      width: '90%', height: '90%', objectFit: 'contain',
                      display: profilePhoto ? 'none' : 'block',
                    }}
                  />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <h2 style={{
                    margin: '0 0 4px', fontSize: '18px', fontWeight: '800',
                    color: '#ffffff', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                  }}>
                    {profileName}
                  </h2>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                    <span style={{
                      background: 'rgba(255,255,255,0.22)',
                      border: '1px solid rgba(255,255,255,0.3)',
                      borderRadius: '20px', padding: '2px 10px',
                      fontSize: '11px', fontWeight: '700', color: 'white',
                    }}>
                      {profileDesignation}
                    </span>
                    <span style={{ fontSize: '12px', opacity: 0.85, fontWeight: '600' }}>
                      {idLabel || `#${profileCode}`}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Content area — overlapping card effect */}
            <div style={{
              background: 'var(--gray-header)',
              marginTop: '-1px',
              padding: '16px 16px 0',
            }}>
              {/* Info card */}
              <div style={{
                background: '#ffffff',
                border: '1px solid var(--gray-border)',
                borderRadius: '14px',
                overflow: 'hidden',
                boxShadow: '0 1px 4px rgba(0,0,0,0.04)',
                marginBottom: '14px',
              }}>
                {[
                  { label: 'Phone', value: profilePhone, color: 'var(--primary)' },
                  { label: 'Email', value: profileEmail, color: 'var(--green)' },
                  { label: 'Department', value: profileDepartment, color: '#f59e0b' },
                  { label: 'Emp. Code', value: profileCode, color: 'var(--primary)' },
                  { label: 'Joined', value: typeof profileData?.join_date === 'string' ? profileData.join_date : 'N/A', color: '#8b5cf6' },
                ].map((row, i, arr) => (
                  <div
                    key={row.label}
                    style={{
                      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                      padding: '12px 16px',
                      borderBottom: i < arr.length - 1 ? '1px solid var(--gray-border)' : 'none',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <div style={{
                        width: '4px', height: '28px', borderRadius: '4px',
                        background: row.color, flexShrink: 0,
                      }} />
                      <span style={{ fontSize: '12px', color: 'var(--text-light)', fontWeight: '600' }}>
                        {row.label}
                      </span>
                    </div>
                    <span style={{
                      fontSize: '13px', fontWeight: '700', color: 'var(--text-dark)',
                      maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap', textAlign: 'right',
                    }}>
                      {row.value}
                    </span>
                  </div>
                ))}
              </div>

              {/* CTA Button — matches mob-login-btn style */}
              <button
                onClick={() => { setShowProfileCard(false); navigate('/mobile-app/profile'); }}
                style={{
                  width: '100%', padding: '13px',
                  background: 'var(--primary)',
                  color: 'white', border: 'none',
                  borderRadius: '26px',
                  fontWeight: '700', fontSize: '14.5px', cursor: 'pointer',
                  boxShadow: '0 4px 12px rgba(5, 131, 173, 0.25)',
                  marginBottom: '16px',
                  transition: 'all 0.2s ease',
                }}
              >
                View Full Profile
              </button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        @keyframes slideUp {
          from { transform: translateY(100px); opacity: 0; }
          to { transform: translateY(0); opacity: 1; }
        }
        @keyframes profileSlideUp {
          from { transform: translateY(100%); opacity: 0; }
          to { transform: translateY(0); opacity: 1; }
        }
      `}</style>

      {/* Popup Splash Banner Modal on Load / Login */}
      {showPopupModal && banners.length > 0 && (() => {
        const currentBanner = banners[popupIndex];
        if (!currentBanner) return null;
        const bannerImage = currentBanner.image_url?.startsWith('http')
          ? currentBanner.image_url
          : `${API_URL}${currentBanner.image_url}`;
        const buttonLabel = currentBanner.button_text || 'Learn More';
        const buttonLink = currentBanner.link_url || '#';

        return (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 999999,
              background: 'rgba(51, 65, 85, 0.45)',
              backdropFilter: 'blur(6px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '20px',
            }}
            onClick={handleCloseBanner}
          >
            <div
              style={{
                position: 'relative',
                background: '#ffffff',
                borderRadius: '20px',
                maxWidth: '520px',
                width: '100%',
                overflow: 'hidden',
                boxShadow: '0 20px 45px rgba(0, 0, 0, 0.18)',
                display: 'flex',
                flexDirection: 'column',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Banner Image with Floating X Close Button */}
              {bannerImage && (
                <div style={{ position: 'relative', width: '100%', maxHeight: '300px', overflow: 'hidden', background: '#f8fafc' }}>
                  <img
                    src={bannerImage}
                    alt={currentBanner.title || 'Banner'}
                    style={{ width: '100%', height: '100%', maxHeight: '300px', objectFit: 'cover', display: 'block' }}
                  />

                  <button
                    onClick={handleCloseBanner}
                    style={{
                      position: 'absolute',
                      top: '14px',
                      right: '14px',
                      width: '36px',
                      height: '36px',
                      borderRadius: '50%',
                      background: '#ffffff',
                      boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
                      border: 'none',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      zIndex: 10,
                    }}
                    title="Close"
                  >
                    <X size={20} color="#0f172a" strokeWidth={2.5} />
                  </button>

                  {/* Multi-banner progress indicator (no manual arrows — advances automatically) */}
                  {banners.length > 1 && (
                    <div style={{ position: 'absolute', bottom: '12px', right: '12px', background: 'rgba(15, 23, 42, 0.75)', color: '#fff', padding: '4px 10px', borderRadius: '20px', fontSize: '11px', fontWeight: '600' }}>
                      {popupIndex + 1} / {banners.length}
                    </div>
                  )}
                </div>
              )}

              {/* Card Body Content */}
              <div style={{ padding: '24px 28px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <h2 style={{ margin: 0, fontSize: '20px', fontWeight: '800', color: '#0f172a' }}>
                  {currentBanner.title || 'Announcement'}
                </h2>
                {currentBanner.description && (
                  <p style={{ margin: 0, fontSize: '14px', color: '#334155', lineHeight: '1.65' }}>
                    {stripHtml(currentBanner.description)}
                  </p>
                )}

                {/* Footer Meta & Controls */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '16px', paddingTop: '12px', borderTop: '1px solid #f1f5f9' }}>
                  <span style={{ fontSize: '13px', color: '#64748b', fontWeight: '500' }}>
                    From Administration
                  </span>

                  {buttonLink && buttonLink !== '#' && (
                    <a
                      href={buttonLink}
                      target={buttonLink.startsWith('http') ? '_blank' : '_self'}
                      rel="noreferrer"
                      style={{
                        background: '#0f172a',
                        color: '#fff',
                        padding: '7px 16px',
                        borderRadius: '8px',
                        fontSize: '12px',
                        fontWeight: '700',
                        textDecoration: 'none',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px'
                      }}
                    >
                      {buttonLabel} <ExternalLink size={13} />
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Mobile Top Navigation */}
      <div className="mob-dash-header">
        <div className="mob-dash-top">
          <div className="mob-dash-avatar" onClick={handleAvatarClick} style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', background: '#f0f9fa' }}>
            {userPhoto ? (
              <img
                src={userPhoto}
                alt={displayName}
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                  const next = e.currentTarget.nextElementSibling as HTMLElement | null;
                  if (next) next.style.display = 'block';
                }}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            ) : null}
            <img
              src={user?.gender?.toLowerCase() === 'female' ? '/assets/Employee-Female-Icon.png' : '/assets/Employee-Male-Icon.png'}
              alt={displayName}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'contain',
                padding: '4px',
                display: userPhoto ? 'none' : 'block',
              }}
            />
          </div>
          <div className="mob-dash-who" style={{ cursor: 'default' }}>
            <p className="name">{displayName}</p>
            <div className="meta">
              {idLabel && <span className="id">{idLabel}</span>}
              <span className="role-pill">{roleLabel}</span>
            </div>
          </div>
          <button className="mob-dash-bell" onClick={() => navigate('/mobile-app/notifications')}>
            <Bell size={18} />
            {unreadCount > 0 && <span className="dot" />}
          </button>
        </div>

        <div className="mob-dash-search">
          <Search size={16} color="#94a3b8" />
          <input
            value={searchQuery}
            placeholder="Search modules..."
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{ flex: 1, border: 'none', outline: 'none', background: 'transparent', color: '#0f172a', fontSize: 13.5 }}
          />
        </div>

        <div className="mob-dash-quicklinks">
          <button className="mob-dash-quicklink" onClick={() => navigate('/mobile-app/dashboard/overview')}>
            <span className="ico"><LayoutGrid size={16} /></span>
            <span>Dashboard</span>
          </button>
          <button className="mob-dash-quicklink" onClick={() => navigate('/mobile-app/profile')}>
            <span className="ico"><User size={16} /></span>
            <span>My Profile</span>
          </button>
          <button className="mob-dash-quicklink" onClick={() => navigate('/mobile-app/announcement')}>
            <span className="ico"><Megaphone size={16} /></span>
            <span>Announcements</span>
          </button>
        </div>
      </div>

      <div className="mob-dash-body">
        {/* Real Live Teacher Stats Overview */}
        {stats && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr 1fr',
              gap: '10px',
              margin: '0 0 0px',
            }}
          >
            <div
              style={{
                background: '#eff6ff',
                border: '1px solid #bfdbfe',
                borderRadius: '12px',
                padding: '12px',
                textAlign: 'center',
              }}
            >
              <div style={{ fontSize: '18px', fontWeight: '800', color: '#1d4ed8' }}>{stats.my_classes ?? 0}</div>
              <div style={{ fontSize: '11px', color: '#3b82f6', fontWeight: '600', marginTop: '2px' }}>My Classes</div>
            </div>

            <div
              style={{
                background: '#ecfdf5',
                border: '1px solid #a7f3d0',
                borderRadius: '12px',
                padding: '12px',
                textAlign: 'center',
              }}
            >
              <div style={{ fontSize: '18px', fontWeight: '800', color: '#15803d' }}>{stats.my_students ?? 0}</div>
              <div style={{ fontSize: '11px', color: '#16a34a', fontWeight: '600', marginTop: '2px' }}>Students</div>
            </div>

            <div
              style={{
                background: '#fef3c7',
                border: '1px solid #fde68a',
                borderRadius: '12px',
                padding: '12px',
                textAlign: 'center',
              }}
            >
              <div style={{ fontSize: '18px', fontWeight: '800', color: '#b45309' }}>{stats.today_periods ?? 0}</div>
              <div style={{ fontSize: '11px', color: '#d97706', fontWeight: '600', marginTop: '2px' }}>Today Periods</div>
            </div>
          </div>
        )}

        {/* Favorites Section */}
        {(!searchQuery.trim() || favoriteTiles.length > 0) && (
          <div className="mob-dash-section mob-dash-section--gold" style={{ marginBottom: 12 }}>
            <div className="mob-dash-section-head" style={{ justifyContent: 'space-between' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Star size={15} fill="#f59e0b" color="#f59e0b" /> Favorites
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: '#ca8a04', background: '#fef3c7', padding: '2px 8px', borderRadius: 10 }}>
                  {favoriteTiles.length} pinned
                </span>
                <button
                  type="button"
                  onClick={() => navigate('/mobile-app/settings/menu-setup')}
                  style={{
                    background: 'none',
                    border: 'none',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    color: '#b45309',
                    fontSize: 11.5,
                    fontWeight: 700,
                    cursor: 'pointer',
                    padding: '3px 8px',
                    borderRadius: 6,
                    backgroundColor: '#fef3c7',
                  }}
                  title="Customize favorites in Menu Setup"
                >
                  <SlidersHorizontal size={12} /> Edit
                </button>
              </div>
            </div>

            {favoriteTiles.length === 0 ? (
              <div
                style={{
                  padding: '18px 16px',
                  textAlign: 'center',
                  color: '#64748b',
                  fontSize: 12.5,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <div>No favorite modules pinned yet.</div>
                <button
                  type="button"
                  onClick={() => navigate('/mobile-app/settings/menu-setup')}
                  style={{
                    padding: '6px 14px',
                    borderRadius: 8,
                    border: '1px solid #d97706',
                    background: '#fff',
                    color: '#b45309',
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  + Choose Favorites in Menu Setup
                </button>
              </div>
            ) : (
              <div className="mob-dash-section-grid">
                {favoriteTiles.map((tile) => {
                  const Icon = tile.icon;
                  const goTo = tile.to as string | undefined;
                  return (
                    <button
                      key={`fav-${tile.label}`}
                      className="mob-dash-tile"
                      onClick={() => (goTo ? navigate(goTo) : showComingSoon(tile.label))}
                    >
                      <span className="tile-ico"><Icon size={20} /></span>
                      <span>{tile.label}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Feature Sections & Grid Tiles */}
        {filteredSections.length === 0 && favoriteTiles.length === 0 ? (
          <div
            style={{
              background: '#fff',
              borderRadius: '16px',
              border: '1px solid #e2e8f0',
              padding: '18px 14px',
              textAlign: 'center',
              color: '#64748b',
              fontSize: 13,
              fontWeight: 600,
            }}
          >
            No modules found for "{searchQuery}".
          </div>
        ) : (
          filteredSections.map((section) => {
            const colorClass = section.colorScheme ? `mob-dash-section--${section.colorScheme}` : '';
            return (
              <div className={`mob-dash-section ${colorClass}`} key={section.title}>
                <div className="mob-dash-section-head">{section.title}</div>
                <div className="mob-dash-section-grid">
                  {section.tiles.map((tile) => {
                    const Icon = tile.icon;
                    const goTo = tile.to as string | undefined;
                    return (
                      <button
                        key={tile.label}
                        className="mob-dash-tile"
                        onClick={() => (goTo ? navigate(goTo) : showComingSoon(tile.label))}
                      >
                        <span className="tile-ico"><Icon size={20} /></span>
                        <span>{tile.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}

        <div className="mob-dash-logout-wrap">
          <button
            onClick={() => setShowLogoutConfirm(true)}
            style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
              width: '100%',
              padding: '13px', borderRadius: 12, border: '1.5px solid #fecaca', background: '#fff',
              color: '#dc2626', fontSize: 13.5, fontWeight: 700, cursor: 'pointer', marginTop: 12,
              marginBottom: 'env(safe-area-inset-bottom, 8px)',
            }}
          >
            <LogOut size={16} /> Log Out
          </button>
        </div>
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
          handleLogout();
        }}
        onClose={() => setShowLogoutConfirm(false)}
      />

      {ComingSoonToast}
      {loggingOut && (
        <div className="mob-transition-overlay" role="status" aria-live="polite">
          <div className="mob-transition-spinner" aria-label="Logging out" />
        </div>
      )}
    </div>
  );
};

export default DashboardPage;