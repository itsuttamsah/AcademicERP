// src/utils/authUtils.ts
// UI-only helpers — decode JWT from localStorage to read role/name.
// NEVER trust these alone for security — all real checks are server-side.

// Kept in one place so both the admin app and the Teacher Portal
// (TeacherContext) agree on the storage key without a circular import.
export const ADMIN_TOKEN_KEY = 'erp_token';
export const TEACHER_PORTAL_TOKEN_KEY = 'erp_teacher_token';

interface DecodedToken {
  id?: number;
  username?: string;
  role?: string;
  displayName?: string;
  teacher_id?: number | null;
  features?: Record<string, boolean> | null;
  exp?: number;
  iat?: number;
}

function decodeJwtPayload(token: string): DecodedToken | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const json = decodeURIComponent(
      atob(padded)
        .split('')
        .map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(json);
  } catch {
    return null;
  }
}

/**
 * Returns whichever auth token is active in this browser tab.
 *
 * The Teacher Portal (teacher / coordinator / accountant) and the admin
 * app use two different localStorage keys so a user can never silently
 * clobber the other's session. Components that are SHARED between the
 * two surfaces (e.g. FeeManagement pages reused for the Accountant role)
 * must call this instead of reading 'erp_token' directly, or auth will
 * silently fail when those components are mounted inside the Teacher
 * Portal.
 *
 * The teacher-portal token is checked first because of the impersonation
 * flow in TeacherContext.logout(), which temporarily backs up the admin
 * token to sessionStorage while an admin is viewing the Teacher Portal —
 * during that window erp_teacher_token is the one that should win.
 */
export function getAuthToken(): string | null {
  const isTeacherPortal = typeof window !== 'undefined' && window.location.pathname.startsWith('/teacher-portal');
  if (isTeacherPortal) {
    return (
      localStorage.getItem(TEACHER_PORTAL_TOKEN_KEY) ||
      localStorage.getItem(ADMIN_TOKEN_KEY)
    );
  }
  return (
    localStorage.getItem(ADMIN_TOKEN_KEY) ||
    localStorage.getItem(TEACHER_PORTAL_TOKEN_KEY)
  );
}

export function getCurrentUser(): DecodedToken | null {
  const token = getAuthToken();
  if (!token) return null;
  return decodeJwtPayload(token);
}

export function getCurrentRole(): string | null {
  return getCurrentUser()?.role ?? null;
}

export function getDisplayName(): string {
  const user = getCurrentUser();
  return user?.displayName || user?.username || 'User';
}

export function isAdmin(): boolean {
  return getCurrentRole() === 'admin';
}

export function isCoordinator(): boolean {
  return getCurrentRole() === 'coordinator';
}

export function isTeacher(): boolean {
  return getCurrentRole() === 'teacher';
}

export function isAccountant(): boolean {
  return getCurrentRole() === 'accountant';
}

export function isTeacherPortalRole(): boolean {
  const role = getCurrentRole();
  return role === 'teacher' || role === 'coordinator' || role === 'accountant';
}

// Deprecated alias — kept so existing call sites don't break mid-refactor.
export const isTeacherOrCoordinator = isTeacherPortalRole;

/**
 * Returns an Authorization header object using the correct token for
 * whichever portal is active. Use this in shared components (e.g. Marksheet,
 * FeeManagement pages reused for Accountant) instead of reading
 * localStorage.getItem('erp_token') directly.
 *
 * Usage:  fetch(url, { headers: authHeaders() })
 */
export function authHeaders(): Record<string, string> {
  const token = getAuthToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}
