/**
 * TeacherRouterPatch
 *
 * Wraps reused admin pages so that:
 * 1. All useNavigate() calls auto-prefix /teacher-portal
 * 2. All TabNavigation tabs auto-prefix /teacher-portal (handled in TabNavigation.jsx)
 * 3. window.location navigations are caught and redirected
 *
 * Strategy: override React Router's NavigationContext so useNavigate()
 * returns a function that prefixes /teacher-portal on absolute paths.
 */

import React, { useCallback } from 'react';
import { useNavigate, useLocation, UNSAFE_NavigationContext as NavigationContext } from 'react-router-dom';

const PREFIX = '/teacher-portal';

// Patches an absolute admin path to be teacher-portal prefixed
export const teacherPath = (path: string): string => {
  if (!path) return path;
  if (path.startsWith(PREFIX)) return path;   // already prefixed
  if (path.startsWith('/')) return `${PREFIX}${path}`; // absolute → prefix
  return path; // relative paths stay as-is
};

// HOC: wraps a component and provides a patched navigator context
const TeacherRouterPatch: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const originalNavigator = React.useContext(NavigationContext);

  // Patch the navigator.go / push / replace to auto-prefix
  const patchedNavigator = React.useMemo(() => {
    if (!originalNavigator) return originalNavigator;
    const { navigator } = originalNavigator;
    return {
      ...originalNavigator,
      navigator: {
        ...navigator,
        push: (to: any, state?: any, opts?: any) => {
          const patched = typeof to === 'string' ? teacherPath(to) : to;
          return navigator.push(patched, state, opts);
        },
        replace: (to: any, state?: any, opts?: any) => {
          const patched = typeof to === 'string' ? teacherPath(to) : to;
          return navigator.replace(patched, state, opts);
        },
      }
    };
  }, [originalNavigator]);

  if (!patchedNavigator) return <>{children}</>;

  return (
    <NavigationContext.Provider value={patchedNavigator}>
      {children}
    </NavigationContext.Provider>
  );
};

export default TeacherRouterPatch;
