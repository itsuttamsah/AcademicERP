import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, CheckCircle2, AlertCircle } from 'lucide-react';
import { MobilePageHeader } from '../../../components';
import { useTeacher } from '../../../../teacher/context/TeacherContext';
import API_URL from '../../../../config/api';

const ChangePasswordPage: React.FC = () => {
  const navigate = useNavigate();
  const { token } = useTeacher();

  const [form, setForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });

  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<{ text: string; type: 'success' | 'error' | '' }>({ text: '', type: '' });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg({ text: '', type: '' });

    if (!form.currentPassword) {
      setMsg({ text: 'Please enter your current password', type: 'error' });
      return;
    }
    if (form.newPassword.length < 4) {
      setMsg({ text: 'New password must be at least 4 characters long', type: 'error' });
      return;
    }
    if (form.newPassword !== form.confirmPassword) {
      setMsg({ text: 'New password and confirmation do not match', type: 'error' });
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/auth/change-password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          currentPassword: form.currentPassword,
          newPassword: form.newPassword
        })
      });

      const data = await res.json().catch(() => ({}));

      if (res.ok) {
        setMsg({ text: 'Password changed successfully!', type: 'success' });
        setForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
        setTimeout(() => {
          navigate('/mobile-app/dashboard');
        }, 1500);
      } else {
        setMsg({ text: data.error || 'Failed to update password', type: 'error' });
      }
    } catch (err) {
      setMsg({ text: 'Network error. Please try again.', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  /* ── shared input field renderer ── */
  const PasswordField = ({
    label,
    value,
    show,
    onToggle,
    onChange,
    placeholder,
  }: {
    label: string;
    value: string;
    show: boolean;
    onToggle: () => void;
    onChange: (v: string) => void;
    placeholder: string;
  }) => (
    <div style={{ marginBottom: 20 }}>
      <label style={{ display: 'block', fontSize: 13.5, fontWeight: 700, color: 'var(--text-dark)', marginBottom: 8 }}>
        {label} <span style={{ color: 'var(--red)' }}>*</span>
      </label>
      <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
        <input
          type={show ? 'text' : 'password'}
          placeholder={placeholder}
          value={value}
          onChange={e => onChange(e.target.value)}
          required
          style={{
            width: '100%',
            height: 46,
            border: '1.5px solid var(--gray-border)',
            borderRadius: 4,
            padding: '0 46px 0 16px',
            fontSize: 14,
            color: 'var(--text-dark)',
            outline: 'none',
            boxSizing: 'border-box',
            background: '#fff',
            transition: 'border-color 0.2s',
          }}
          onFocus={e => (e.target.style.borderColor = 'var(--primary)')}
          onBlur={e => (e.target.style.borderColor = 'var(--gray-border)')}
        />
        <button
          type="button"
          onClick={onToggle}
          style={{
            position: 'absolute',
            right: 14,
            background: 'transparent',
            border: 'none',
            color: 'var(--text-mid)',
            cursor: 'pointer',
            padding: 4,
            display: 'flex',
            alignItems: 'center',
          }}
        >
          {show ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
    </div>
  );

  return (
    <div
      className="mob-dash"
      style={{ display: 'flex', flexDirection: 'column', height: '100%', background: 'var(--gray-header)' }}
    >
      <MobilePageHeader
        title="Change Password"
        subtitle="Secure your account with a strong password"
        onBack={() => navigate('/mobile-app/dashboard')}
      />

      <div style={{ flex: 1, padding: '24px 16px', overflowY: 'auto' }}>
        {/* Message Alert */}
        {msg.text && (
          <div
            style={{
              padding: '11px 14px',
              borderRadius: 8,
              marginBottom: 18,
              background: msg.type === 'error' ? '#fef2f2' : '#f0fdf4',
              border: `1px solid ${msg.type === 'error' ? '#fecaca' : '#bbf7d0'}`,
              color: msg.type === 'error' ? 'var(--red)' : '#16a34a',
              fontSize: 13,
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
            }}
          >
            {msg.type === 'error' ? <AlertCircle size={17} /> : <CheckCircle2 size={17} />}
            <span>{msg.text}</span>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit}>
          <PasswordField
            label="Current Password"
            placeholder="Enter current password"
            value={form.currentPassword}
            show={showCurrent}
            onToggle={() => setShowCurrent(p => !p)}
            onChange={v => setForm(p => ({ ...p, currentPassword: v }))}
          />

          <PasswordField
            label="New Password"
            placeholder="Enter new password"
            value={form.newPassword}
            show={showNew}
            onToggle={() => setShowNew(p => !p)}
            onChange={v => setForm(p => ({ ...p, newPassword: v }))}
          />

          <PasswordField
            label="Confirm New Password"
            placeholder="Enter current password"
            value={form.confirmPassword}
            show={showConfirm}
            onToggle={() => setShowConfirm(p => !p)}
            onChange={v => setForm(p => ({ ...p, confirmPassword: v }))}
          />

          {/* Submit — right-aligned, primary color, 4px radius */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 4 }}>
            <button
              type="submit"
              disabled={loading}
              style={{
                height: 42,
                padding: '0 22px',
                borderRadius: 4,
                border: 'none',
                background: loading ? 'var(--text-light)' : 'var(--primary)',
                color: '#fff',
                fontSize: 14,
                fontWeight: 700,
                cursor: loading ? 'not-allowed' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                transition: 'background 0.2s',
              }}
              onMouseOver={e => {
                if (!loading) (e.currentTarget as HTMLButtonElement).style.background = 'var(--primary-hover)';
              }}
              onMouseOut={e => {
                if (!loading) (e.currentTarget as HTMLButtonElement).style.background = 'var(--primary)';
              }}
            >
              <Lock size={15} />
              {loading ? 'Updating...' : 'Update Password'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ChangePasswordPage;