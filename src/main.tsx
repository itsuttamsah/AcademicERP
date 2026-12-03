import { StrictMode, lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { Capacitor } from '@capacitor/core'
import './index.css'
import { ScheduleProvider } from './context/ScheduleContext'
import NotFoundPage from './components/NotFoundPage'
import { ToastProvider } from './components/Toast'
import { ConfirmDialogProvider } from './components/ConfirmDialog'

const App = lazy(() => import('./App.tsx'))
const TeacherApp = lazy(() => import('./teacher/TeacherApp.tsx'))
const MobileApp = lazy(() => import('./mobile/MobileApp.tsx'))
const StudentApp = lazy(() => import('./student/StudentApp.tsx'))

// Prevent browser extension scripts (e.g. Grammarly, chext_loader) from crashing the console or app
if (typeof window !== 'undefined') {
  window.addEventListener('error', (event: ErrorEvent) => {
    const filename = event.filename || '';
    const message = event.message || '';
    if (
      filename.includes('Grammarly') ||
      filename.includes('chext_loader') ||
      message.includes('Grammarly') ||
      message.includes('chext')
    ) {
      event.stopImmediatePropagation();
      event.preventDefault();
    }
  }, true);
}

const PortalLoader = () => (
  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', width: '100vw', background: '#f8fafc', color: '#64748b', fontSize: '15px', gap: '10px' }}>
    <svg style={{ animation: 'spin 0.8s linear infinite' }} xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>
    Loading portal...
    <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
  </div>
);

// Global Loading Interceptor for all fetch API requests
(function () {
  let activeRequests = 0;
  let delayTimeout: any = null;

  const showLoader = () => {
    let loader = document.getElementById('global-page-loader');
    if (!loader) {
      loader = document.createElement('div');
      loader.id = 'global-page-loader';
      Object.assign(loader.style, {
        position: 'fixed',
        top: '0',
        left: '0',
        width: '100%',
        height: '3px',
        background: 'linear-gradient(90deg, #0082a6 0%, #0ea5e9 50%, #3b82f6 100%)',
        boxShadow: '0 1px 10px rgba(14, 165, 233, 0.5)',
        zIndex: '999999',
        transform: 'scaleX(0)',
        transformOrigin: '0% 50%',
        transition: 'transform 0.15s ease-out, opacity 0.15s ease-in-out',
        opacity: '0'
      });
      document.body.appendChild(loader);

      // Inject animation keyframes
      const style = document.createElement('style');
      style.innerHTML = `
        @keyframes loading-progress-scan {
          0% { transform: scaleX(0); transform-origin: 0% 50%; opacity: 1; }
          40% { transform: scaleX(0.75); transform-origin: 0% 50%; opacity: 1; }
          85% { transform: scaleX(0.95); transform-origin: 0% 50%; opacity: 1; }
          95% { transform: scaleX(0.98); transform-origin: 0% 50%; opacity: 0.8; }
          100% { transform: scaleX(0.98); transform-origin: 0% 50%; opacity: 0; }
        }
      `;
      document.head.appendChild(style);
    }

    loader.style.opacity = '1';
    loader.style.animation = 'loading-progress-scan 3s cubic-bezier(0.1, 0.8, 0.3, 1) infinite';
  };

  const hideLoader = () => {
    const loader = document.getElementById('global-page-loader');
    if (loader) {
      loader.style.opacity = '0';
      loader.style.transform = 'scaleX(1)';
      setTimeout(() => {
        if (activeRequests === 0) {
          loader.style.animation = 'none';
          loader.style.transform = 'scaleX(0)';
        }
      }, 150);
    }
  };

  const originalFetch = window.fetch;
  let isHandling401 = false;

  window.fetch = async function (...args) {
    // Automatically attach credentials: 'include' so HttpOnly cookies are transmitted
    let isApi = false;
    let url = '';
    try {
      let [input, init] = args;
      url = typeof input === 'string' ? input : (input && 'url' in (input as any) ? (input as any).url : '');
      if (url && (url.includes('/api/') || url.startsWith('/api'))) {
        isApi = true;
        if (input instanceof Request) {
          if (input.credentials !== 'include') {
            input = new Request(input, { credentials: 'include' });
            args[0] = input;
          }
        } else {
          init = { ...init, credentials: init?.credentials || 'include' };
          args[1] = init;
        }
      }
    } catch {
      // Fallback silently if URL inspection fails
    }

    activeRequests++;

    if (!delayTimeout) {
      delayTimeout = setTimeout(() => {
        if (activeRequests > 0) {
          showLoader();
        }
      }, 200); // 200ms delay threshold: don't flash for instant/fast requests
    }

    try {
      const response = await originalFetch.apply(this, args);

      // Centralized 401 Unauthorized handling (session expiry)
      if (
        response.status === 401 &&
        isApi &&
        !url.includes('/api/auth/login') &&
        !url.includes('/api/auth/student-login') &&
        !url.includes('/api/teacher/auth/login') &&
        !isHandling401
      ) {
        isHandling401 = true;
        const path = window.location.pathname;
        if (path.startsWith('/teacher-portal') && path !== '/teacher-portal/login') {
          localStorage.removeItem('erp_teacher_token');
          sessionStorage.removeItem('erp_token_override');
          window.location.href = '/teacher-portal/login';
        } else if (path.startsWith('/student-portal') && path !== '/student-portal/login') {
          localStorage.removeItem('studentToken');
          window.location.href = '/student-portal/login';
        } else if (path.startsWith('/mobile-app') && path !== '/mobile-app/login') {
          localStorage.removeItem('erp_mobile_token');
          localStorage.removeItem('erp_mobile_user');
          sessionStorage.removeItem('erp_token_override');
          window.dispatchEvent(new CustomEvent('erp_auth_expired'));
          if (path !== '/mobile-app/home') {
            window.location.href = '/mobile-app/home';
          }
        } else if (path !== '/login' && !path.startsWith('/auth')) {
          localStorage.removeItem('erp_token');
          window.location.href = '/login';
        } else {
          isHandling401 = false;
        }
      }

      return response;
    } finally {
      activeRequests--;
      if (activeRequests === 0) {
        if (delayTimeout) {
          clearTimeout(delayTimeout);
          delayTimeout = null;
        }
        hideLoader();
      }
    }
  };
})();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <ToastProvider>
        <ConfirmDialogProvider>
        <Suspense fallback={
          window.location.pathname.startsWith('/mobile-app') || Capacitor.isNativePlatform()
            ? null
            : <PortalLoader />
        }>
          <Routes>
            {/* Teacher portal — completely separate, no admin context */}
            <Route path="/teacher-portal/*" element={<TeacherApp />} />

            {/* Student portal — separate from admin /student/* routes */}
            <Route path="/student-portal/*" element={<StudentApp />} />

            {/* Mobile app — this is what Capacitor points its WebView at.
                Splash → PreLogin (public, hardcoded) → Login → Dashboard. */}
            <Route path="/mobile-app/*" element={<MobileApp />} />

            {Capacitor.isNativePlatform() ? (
              <Route path="/*" element={<Navigate to="/mobile-app" replace />} />
            ) : (
              <Route path="/*" element={
                <ScheduleProvider>
                  <App />
                </ScheduleProvider>
              } />
            )}
          </Routes>
        </Suspense>
        </ConfirmDialogProvider>
      </ToastProvider>
    </BrowserRouter>
  </StrictMode>,
)