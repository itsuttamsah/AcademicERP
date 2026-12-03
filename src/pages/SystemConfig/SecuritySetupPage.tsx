import React, { useState, useEffect } from 'react';
import {
  Lock, Clock, Eye, EyeOff, Save, KeyRound, Info,
  AlertTriangle, CheckCircle, Activity, LogOut, LockKeyhole,
} from 'lucide-react';
import API_URL from '../../config/api';
import './SecuritySetupPage.css';

// ── Password strength helper ────────────────────────────────────────────────
function getStrength(pw: string): { score: number; label: string; cls: string } {
  if (!pw) return { score: 0, label: '', cls: '' };
  let score = 0;
  if (pw.length >= 6)  score++;
  if (pw.length >= 10) score++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
  if (/[0-9]/.test(pw) && /[^A-Za-z0-9]/.test(pw)) score++;
  const labels = ['', 'Weak', 'Fair', 'Good', 'Strong'];
  const cls    = ['', 's1',  's2',   's3',   's4'];
  return { score, label: labels[score], cls: cls[score] };
}

const SecuritySetupPage: React.FC = () => {
  // Password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword]         = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState({ current: false, new: false, confirm: false });
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState('');
  const [passwordError, setPasswordError]     = useState('');

  // Settings state
  const [inactivityTimeout, setInactivityTimeout]   = useState(15);
  const [tabCloseTimeout, setTabCloseTimeout]       = useState(2);
  const [browserCloseLogout, setBrowserCloseLogout] = useState(true);
  const [settingsLoading, setSettingsLoading] = useState(false);
  const [settingsSuccess, setSettingsSuccess] = useState('');
  const [settingsError, setSettingsError]     = useState('');

  const getAuthHeader = (): Record<string, string> => {
    const token = localStorage.getItem('erp_token');
    return token ? { Authorization: `Bearer ${token}` } : {};
  };

  // Load Settings
  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const res = await fetch(`${API_URL}/api/config/security`, { headers: getAuthHeader() });
        if (res.ok) {
          window.dispatchEvent(new Event('erp_data_changed'));
          const data = await res.json();
          setInactivityTimeout(data.inactivity_timeout || 15);
          setTabCloseTimeout(data.tab_close_timeout || 2);
          setBrowserCloseLogout(data.logout_on_browser_close === 1);
        }
      } catch (err) {
        console.error('Failed to load security settings', err);
      }
    };
    fetchSettings();
  }, []);

  // Update Password
  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError('');
    setPasswordSuccess('');

    if (newPassword !== confirmPassword) {
      setPasswordError('New password and confirm password do not match');
      return;
    }
    if (newPassword.length < 6) {
      setPasswordError('Password must be at least 6 characters long');
      return;
    }

    setPasswordLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/auth/change-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeader() },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to change password');

      setPasswordSuccess('Password updated successfully!');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      setPasswordError(err.message || 'An error occurred. Please try again.');
    } finally {
      setPasswordLoading(false);
    }
  };

  // Update Security Settings
  const handleSettingsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSettingsError('');
    setSettingsSuccess('');
    setSettingsLoading(true);

    try {
      const res = await fetch(`${API_URL}/api/config/security`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeader() },
        body: JSON.stringify({
          inactivity_timeout:     Number(inactivityTimeout),
          tab_close_timeout:      Number(tabCloseTimeout),
          logout_on_browser_close: browserCloseLogout ? 1 : 0,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update security settings');

      setSettingsSuccess('Security settings saved successfully!');
      localStorage.setItem('inactivity_timeout', String(inactivityTimeout));
      localStorage.setItem('tab_close_timeout', String(tabCloseTimeout));
      localStorage.setItem('logout_on_browser_close', browserCloseLogout ? 'true' : 'false');
    } catch (err: any) {
      setSettingsError(err.message || 'An error occurred. Please try again.');
    } finally {
      setSettingsLoading(false);
    }
  };

  const strength = getStrength(newPassword);

  const togglePass = (field: 'current' | 'new' | 'confirm') =>
    setShowPass(prev => ({ ...prev, [field]: !prev[field] }));

  return (
    <div className="sec-root">
      <div className="sec-grid">

        {/* ── Card 1: Session & Inactivity Control ── */}
        <div className="sec-card sec-settings-card">
          <div className="sec-card-accent" />
          <div className="sec-card-body">
            <div className="sec-card-header">
              <div className="sec-card-icon-wrap">
                <Clock size={18} />
              </div>
              <h2>Session &amp; Inactivity Control</h2>
            </div>
            <p className="sec-card-desc">
              Configure how the system automatically logs out inactive users or handles
              tab/browser closure.
            </p>

            {settingsSuccess && (
              <div className="sec-banner success-banner">
                <CheckCircle size={15} /><span>{settingsSuccess}</span>
              </div>
            )}
            {settingsError && (
              <div className="sec-banner error-banner">
                <AlertTriangle size={15} /><span>{settingsError}</span>
              </div>
            )}

            <form onSubmit={handleSettingsSubmit} className="sec-form">

              <div className="sec-field">
                <label>
                  <span>Auto Logout Inactivity Time</span>
                  <span className="sec-sub-label">Automatically logs out after inactivity</span>
                </label>
                <div className="sec-input-unit">
                  <input
                    type="number" min="1" max="120"
                    value={inactivityTimeout}
                    onChange={e => setInactivityTimeout(Number(e.target.value))}
                    required
                  />
                  <span className="sec-unit-tag">min</span>
                </div>
              </div>

              <div className="sec-field">
                <label>
                  <span>Tab Close Grace Period</span>
                  <span className="sec-sub-label">Logs out after tab is closed and not re-opened</span>
                </label>
                <div className="sec-input-unit">
                  <input
                    type="number" min="0" max="60"
                    value={tabCloseTimeout}
                    onChange={e => setTabCloseTimeout(Number(e.target.value))}
                    required
                  />
                  <span className="sec-unit-tag">min</span>
                </div>
              </div>

              <div className="sec-field-checkbox">
                <label className="sec-checkbox-label">
                  <input
                    type="checkbox"
                    checked={browserCloseLogout}
                    onChange={e => setBrowserCloseLogout(e.target.checked)}
                  />
                  <span className="sec-toggle" />
                  <div>
                    <span className="sec-check-title">Logout on Browser Close</span>
                    <span className="sec-sub-label">Forces re-authentication when browser is closed and re-opened</span>
                  </div>
                </label>
              </div>

              {/* Session flow diagram */}
              <div className="sec-timeline">
                <div className="sec-tl-step">
                  <div className="sec-tl-dot activity"><Activity size={13} /></div>
                  <div className="sec-tl-label">User Active</div>
                  <div className="sec-tl-sub">Session running</div>
                </div>
                <div className="sec-tl-step">
                  <div className="sec-tl-dot logout"><LogOut size={13} /></div>
                  <div className="sec-tl-label">Idle {inactivityTimeout}m</div>
                  <div className="sec-tl-sub">Auto logout</div>
                </div>
                <div className="sec-tl-step">
                  <div className="sec-tl-dot lock"><LockKeyhole size={13} /></div>
                  <div className="sec-tl-label">Session Locked</div>
                  <div className="sec-tl-sub">Re-auth required</div>
                </div>
              </div>

              <div className="sec-info-note">
                <Info size={14} className="sec-info-icon" />
                <span>
                  These constraints are monitored globally in the client.
                  Settings update instantly upon saving.
                </span>
              </div>

              <button type="submit" className="sec-submit-btn" disabled={settingsLoading}>
                <Save size={15} />
                <span>{settingsLoading ? 'Saving…' : 'Save Settings'}</span>
              </button>
            </form>
          </div>
        </div>

        {/* ── Card 2: Update Password ── */}
        <div className="sec-card sec-password-card">
          <div className="sec-card-accent" />
          <div className="sec-card-body">
            <div className="sec-card-header">
              <div className="sec-card-icon-wrap">
                <KeyRound size={18} />
              </div>
              <h2>Update Password</h2>
            </div>
            <p className="sec-card-desc">
              Change your account administrator credential password. We recommend
              updating this periodically.
            </p>

            {passwordSuccess && (
              <div className="sec-banner success-banner">
                <CheckCircle size={15} /><span>{passwordSuccess}</span>
              </div>
            )}
            {passwordError && (
              <div className="sec-banner error-banner">
                <AlertTriangle size={15} /><span>{passwordError}</span>
              </div>
            )}

            <form onSubmit={handlePasswordSubmit} className="sec-form">

              <div className="sec-input-group">
                <label htmlFor="cur-pass">Current Password</label>
                <div className="sec-input-wrapper">
                  <Lock size={15} className="sec-input-icon" />
                  <input
                    id="cur-pass"
                    type={showPass.current ? 'text' : 'password'}
                    placeholder="Enter current password"
                    value={currentPassword}
                    onChange={e => setCurrentPassword(e.target.value)}
                    required
                  />
                  <button type="button" className="sec-pass-toggle" onClick={() => togglePass('current')}>
                    {showPass.current ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              <div className="sec-input-group">
                <label htmlFor="new-pass">New Password</label>
                <div className="sec-input-wrapper">
                  <Lock size={15} className="sec-input-icon" />
                  <input
                    id="new-pass"
                    type={showPass.new ? 'text' : 'password'}
                    placeholder="At least 6 characters"
                    value={newPassword}
                    onChange={e => setNewPassword(e.target.value)}
                    required
                  />
                  <button type="button" className="sec-pass-toggle" onClick={() => togglePass('new')}>
                    {showPass.new ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
                {/* Strength bar */}
                {newPassword && (
                  <div className="sec-strength-wrap">
                    <div className="sec-strength-bar">
                      {[1, 2, 3, 4].map(n => (
                        <div
                          key={n}
                          className={`sec-strength-seg${strength.score >= n ? ` active-${strength.score}` : ''}`}
                        />
                      ))}
                    </div>
                    <span className={`sec-strength-label ${strength.cls}`}>{strength.label}</span>
                  </div>
                )}
              </div>

              <div className="sec-input-group">
                <label htmlFor="conf-pass">Confirm New Password</label>
                <div className="sec-input-wrapper">
                  <Lock size={15} className="sec-input-icon" />
                  <input
                    id="conf-pass"
                    type={showPass.confirm ? 'text' : 'password'}
                    placeholder="Re-enter new password"
                    value={confirmPassword}
                    onChange={e => setConfirmPassword(e.target.value)}
                    required
                  />
                  <button type="button" className="sec-pass-toggle" onClick={() => togglePass('confirm')}>
                    {showPass.confirm ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              <div className="sec-info-note" style={{ marginTop: 4 }}>
                <Info size={14} className="sec-info-icon" />
                <span>
                  Use at least 10 characters with uppercase, numbers and special symbols
                  for a strong password.
                </span>
              </div>

              <button type="submit" className="sec-submit-btn" disabled={passwordLoading}>
                <KeyRound size={15} />
                <span>{passwordLoading ? 'Updating…' : 'Update Password'}</span>
              </button>
            </form>
          </div>
        </div>

      </div>
    </div>
  );
};

export default SecuritySetupPage;
