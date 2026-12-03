import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import API_URL from '../../config/api.js';
import { TEACHER_PORTAL_TOKEN_KEY } from '../../utils/authUtils';

// Separate localStorage key — never conflicts with admin token.
// Re-exported here (same value as authUtils.TEACHER_PORTAL_TOKEN_KEY) so
// existing imports of TEACHER_TOKEN_KEY elsewhere keep working unchanged.
export const TEACHER_TOKEN_KEY = TEACHER_PORTAL_TOKEN_KEY;   // web portal: 'erp_teacher_token'
export const TEACHER_USER_KEY  = 'erp_teacher_user';         // web portal user

// ── Mobile-specific keys (completely isolated from the web teacher portal) ──
// These are ONLY read/written by MobileApp — logging into the web teacher
// portal will NEVER auto-authenticate the mobile app and vice-versa.
export const MOBILE_TOKEN_KEY = 'erp_mobile_token';
export const MOBILE_USER_KEY  = 'erp_mobile_user';

interface TeacherUser {
  id: number;
  username: string;
  role: 'teacher' | 'coordinator' | 'accountant';
  displayName: string;
  teacher_id: number | null;
  features: Record<string, boolean> | null;
  mobile_features?: Record<string, boolean> | null;
  photo?: string;
  gender?: string;
}

interface TeacherContextType {
  user: TeacherUser | null;
  token: string | null;
  features: Record<string, boolean>;
  isFeatureEnabled: (key: string, platform?: 'web' | 'mobile') => boolean;
  login: (token: string, user: TeacherUser) => void;
  logout: () => void;
  isLoggedIn: boolean;
}

const TeacherContext = createContext<TeacherContextType | null>(null);

// Default features if config not loaded yet
const DEFAULT_FEATURES: Record<string, boolean> = {
  dashboard: true,
  profile: true,
  change_password: true,
};

const COORDINATOR_PORTAL_FEATURES = [
  'dashboard',
  'profile',
  'change_password',
  'academic_subjects',
  'academic_subject_mapping',
  'academic_schedule',
  'academic_schedule_report',
  'academic_user_credential',
  'attendance_dashboard',
  'attendance_student',
  'communication_messages',
  'student_remarks',
  'exam_schedule',
  'exam_seat_plan',
  'exam_mark_setup',
  'exam_marks_entry',
  'exam_tabulation',
  'exam_marksheet',
  'exam_division_grade',
  'exam_comment_setup',
  'exam_class_remarks',
  'exam_student_achievement',
  'exam_class_test',
  'employee_list',
];

const BLOCKED_PORTAL_FEATURES = new Set([
  'exam_result_setup',
  'exam_result_setup_admin',
  'communication_announcements',
  'communication_feedback',
  'communication_mailbox',
]);

const isJwtExpired = (tokenStr: string | null): boolean => {
  if (!tokenStr) return true;
  try {
    const parts = tokenStr.split('.');
    if (parts.length !== 3) return true;
    const base64Url = parts[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    const payload = JSON.parse(jsonPayload);
    if (!payload.exp) return false;
    return payload.exp * 1000 <= Date.now();
  } catch {
    return false;
  }
};

export const TeacherProvider: React.FC<{
  children: React.ReactNode;
  /** Override the storage keys — used by MobileApp so it has its own
   *  isolated session that never conflicts with the web Teacher Portal. */
  tokenKey?: string;
  userKey?: string;
}> = ({ children, tokenKey = TEACHER_TOKEN_KEY, userKey = TEACHER_USER_KEY }) => {
  const [token, setToken] = useState<string | null>(() => {
    const saved = localStorage.getItem(tokenKey);
    if (!saved || isJwtExpired(saved)) {
      if (saved) {
        localStorage.removeItem(tokenKey);
        localStorage.removeItem(userKey);
      }
      return null;
    }
    return saved;
  });
  const [user, setUser] = useState<TeacherUser | null>(() => {
    try {
      const savedToken = localStorage.getItem(tokenKey);
      if (!savedToken || isJwtExpired(savedToken)) return null;
      const u = localStorage.getItem(userKey);
      return u ? JSON.parse(u) : null;
    } catch { return null; }
  });

  useEffect(() => {
    const handleAuthExpired = () => {
      localStorage.removeItem(tokenKey);
      localStorage.removeItem(userKey);
      setToken(null);
      setUser(null);
    };
    window.addEventListener('erp_auth_expired', handleAuthExpired);
    return () => window.removeEventListener('erp_auth_expired', handleAuthExpired);
  }, [tokenKey, userKey]);

  const features: Record<string, boolean> = user?.features || DEFAULT_FEATURES;
  const mobileFeatures: Record<string, boolean> = user?.mobile_features || DEFAULT_FEATURES;

  const isFeatureEnabled = useCallback((key: string, platform: 'web' | 'mobile' = 'web'): boolean => {
    if (!user) return false;
    const activeFeatures = platform === 'mobile' ? mobileFeatures : features;
    if (activeFeatures.hasOwnProperty(key)) return activeFeatures[key];
    if (platform === 'mobile' && user.mobile_features) return false;
    if (BLOCKED_PORTAL_FEATURES.has(key)) return false;

    // Fallback defaults, used only until /api/app-config/:role has loaded.
    // Coordinator is treated as the combined teacher+coordinator permission set,
    // but the setup/result pages remain intentionally blocked.
    if (user.role === 'coordinator') {
      return COORDINATOR_PORTAL_FEATURES.includes(key);
    }
    if (user.role === 'accountant') {
      return [
        'dashboard', 'profile', 'change_password',
        'fee_setup', 'fee_billing', 'fee_receipt_book',
        'fee_ledger', 'fee_returns', 'fee_reports', 'student_list_billing',
        'communication_messages',
      ].includes(key);
    }
    // Mailbox is intentionally excluded from every portal role's defaults —
    // it's a single shared institutional inbox and stays admin portal only.
    return [
      'dashboard', 'profile', 'change_password',
      'communication_messages',
      'communication_announcements', 'communication_feedback',
      'academic_subjects', 'academic_subject_mapping',
      'academic_schedule', 'academic_schedule_report',
      'attendance_student', 'attendance_dashboard',
      'exam_schedule', 'exam_seat_plan', 'exam_marks_entry',
      'exam_tabulation', 'exam_marksheet', 'exam_class_remarks',
      'exam_student_achievement', 'exam_class_test',
    ].includes(key);
  }, [user, features, mobileFeatures]);

  const login = useCallback((newToken: string, newUser: TeacherUser) => {
    localStorage.setItem(tokenKey, newToken);
    localStorage.setItem(userKey, JSON.stringify(newUser));
    setToken(newToken);
    setUser(newUser);
  }, [tokenKey, userKey]);

  const logout = useCallback(() => {
    // Notify server to clear HttpOnly cookies
    fetch(`${API_URL}/api/auth/logout`, { method: 'POST', credentials: 'include' }).catch(() => {});

    localStorage.removeItem(tokenKey);
    localStorage.removeItem(userKey);
    // Restore admin token if it was backed up
    const adminBackup = sessionStorage.getItem('erp_admin_token_backup');
    if (adminBackup) {
      localStorage.setItem('erp_token', adminBackup);
      sessionStorage.removeItem('erp_admin_token_backup');
    }
    setToken(null);
    setUser(null);
  }, [tokenKey, userKey]);

  // Refresh features from server on mount (in case admin changed config)
  useEffect(() => {
    if (!token || !user) return;
    Promise.all([
      fetch(`${API_URL}/api/app-config/${user.role}?platform=web`, {
        headers: { Authorization: `Bearer ${token}` }
      }),
      fetch(`${API_URL}/api/app-config/${user.role}?platform=mobile`, {
        headers: { Authorization: `Bearer ${token}` }
      }),
    ])
      .then(async ([webResponse, mobileResponse]) => ({
        web: webResponse.ok ? await webResponse.json() : null,
        mobile: mobileResponse.ok ? await mobileResponse.json() : null,
      }))
      .then(({ web, mobile }) => {
        if (!web?.features && !mobile?.features) return;
        const featureMap: Record<string, boolean> = {};
        const mobileFeatureMap: Record<string, boolean> = {};
        (web?.features || []).forEach((f: any) => {
          featureMap[f.key] = f.web_enabled ?? f.is_enabled;
        });
        (mobile?.features || []).forEach((f: any) => {
          mobileFeatureMap[f.key] = f.mobile_enabled ?? f.is_enabled;
        });
        const updated = { ...user, features: featureMap, mobile_features: mobileFeatureMap };
        localStorage.setItem(userKey, JSON.stringify(updated));
        setUser(updated);
      })
      .catch(() => { });
  }, [token]);

  return (
    <TeacherContext.Provider value={{ user, token, features, isFeatureEnabled, login, logout, isLoggedIn: !!token && !!user }}>
      {children}
    </TeacherContext.Provider>
  );
};

export const useTeacher = (): TeacherContextType => {
  const ctx = useContext(TeacherContext);
  if (!ctx) throw new Error('useTeacher must be used inside TeacherProvider');
  return ctx;
};