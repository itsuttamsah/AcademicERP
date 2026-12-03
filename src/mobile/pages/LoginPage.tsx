import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { User, Lock, Eye, EyeOff } from 'lucide-react';
import API_URL from '../../config/api.js';
import { useTeacher } from '../../teacher/context/TeacherContext';

interface SchoolInfo {
  name: string;
  address: string;
}

interface WebsiteSettings {
  name?: string;
  displayName?: string;
  address?: string;
  [key: string]: string | undefined;
}

const REMEMBER_ME_KEY = 'erp_mobile_remember_me';
const REMEMBER_USERNAME_KEY = 'erp_mobile_remember_username';

const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { login, isLoggedIn } = useTeacher();
  const [rememberMe, setRememberMe] = useState<boolean>(() => {
    try {
      return localStorage.getItem(REMEMBER_ME_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [username, setUsername] = useState<string>(() => {
    try {
      const isRemembered = localStorage.getItem(REMEMBER_ME_KEY) === 'true';
      return isRemembered ? (localStorage.getItem(REMEMBER_USERNAME_KEY) || '') : '';
    } catch {
      return '';
    }
  });
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [schoolInfo, setSchoolInfo] = useState<SchoolInfo>({
    name: 'School',
    address: '',
  });

  const handleRememberMeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const checked = e.target.checked;
    setRememberMe(checked);
    if (!checked) {
      try {
        localStorage.removeItem(REMEMBER_ME_KEY);
        localStorage.removeItem(REMEMBER_USERNAME_KEY);
      } catch {
        // ignore storage errors
      }
    }
  };

  useEffect(() => {
    if (isLoggedIn) navigate('/mobile-app/dashboard', { replace: true });
  }, [isLoggedIn, navigate]);

  useEffect(() => {
    // Fetch school info from public endpoint - GET /api/public/website/school-info
    fetch(`${API_URL}/api/public/website/school-info`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: WebsiteSettings | null) => {
        if (data) {
          setSchoolInfo({
            name: data.displayName || data.name || 'School',
            address: data.address || '',
          });
        }
      })
      .catch((err: Error) => {
        console.error('Failed to load school info', err);
        // Silently fail - will use default
      });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password.trim()) {
      setError('Please enter both username and password');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      let data: any = null;
      try {
        data = await res.json();
      } catch {
        throw new Error(
          res.status === 429
            ? 'Too many login attempts from this network. Please wait a few minutes and try again.'
            : 'School server is temporarily unreachable. Please try again shortly.'
        );
      }
      if (!res.ok) throw new Error(data?.error || 'Invalid username or password');
      if (data.user?.role === 'admin') {
        throw new Error('This app is for teachers. Please use the admin web panel to sign in.');
      }
      if (rememberMe) {
        try {
          localStorage.setItem(REMEMBER_ME_KEY, 'true');
          localStorage.setItem(REMEMBER_USERNAME_KEY, username.trim());
        } catch {
          // ignore storage errors
        }
      } else {
        try {
          localStorage.removeItem(REMEMBER_ME_KEY);
          localStorage.removeItem(REMEMBER_USERNAME_KEY);
        } catch {
          // ignore storage errors
        }
      }
      login(data.token, data.user);
      navigate('/mobile-app/dashboard', { replace: true });
    } catch (err: unknown) {
      let errorMessage = 'Unable to connect to the server';
      if (err instanceof Error) {
        if (err.message.includes('Failed to fetch') || err.message.includes('NetworkError')) {
          errorMessage = 'Network connection failed. Please check your internet connection and try again.';
        } else {
          errorMessage = err.message;
        }
      }
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mob-login">
      {loading && (
        <div className="mob-transition-overlay" role="status" aria-live="polite">
          <div className="mob-transition-spinner" aria-label="Logging in" />
        </div>
      )}
      {/* PreLogin Header - Clickable Button */}
      <button
        className="mob-login-prelogin-header"
        onClick={() => navigate('/mobile-app/home', { replace: true })}
        style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, textAlign: 'left' }}
      >
        ← Back to Home
      </button>

      {/* Student Avatar */}
      <div className="mob-login-avatar-section">
        <img
          src="/assets/Student-Girl-Icon.png"
          alt="Student Avatar"
          className="mob-login-avatar"
        />
      </div>

      {/* School Name */}
      <h2 className="mob-login-school-title">{schoolInfo.name}</h2>
      
      {/* School Address */}
      {schoolInfo.address && (
        <p className="mob-login-school-subtitle">{schoolInfo.address}</p>
      )}

      {/* Greeting */}
      <p className="mob-login-greeting">Namaste, Welcome Back!</p>

      {/* Login Card */}
      <div className="mob-login-card">
        {error && <div className="mob-login-error">{error}</div>}
        <form onSubmit={handleSubmit}>
          <div className="mob-login-field">
            <label>Username</label>
            <div className="mob-login-input-wrap">
              <User size={17} />
              <input
                type="text"
                placeholder="Enter Username"
                value={username}
                onChange={e => setUsername(e.target.value)}
                autoComplete="username"
              />
            </div>
          </div>

          <div className="mob-login-field">
            <label>Password</label>
            <div className="mob-login-input-wrap">
              <Lock size={17} />
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder="Enter Password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                autoComplete="current-password"
              />
              <button type="button" onClick={() => setShowPassword(s => !s)}>
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </div>

          <label className="mob-login-remember">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={handleRememberMeChange}
            />
            Remember Me
          </label>

          <button type="submit" className="mob-login-btn" disabled={loading}>
            {loading ? 'Logging in...' : 'Log In'}
          </button>
        </form>
      </div>

      {/* Enquiry Section */}
      <p className="mob-login-enquiry">
        For Online Enquiry<br />
        <a href="#" onClick={e => e.preventDefault()}>Click Here</a>
      </p>

      {/* Footer */}
      <p className="mob-login-footer">Powered by Medhavan Academy ERP</p>
    </div>
  );
};

export default LoginPage;
