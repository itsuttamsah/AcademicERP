import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { KeyRound, RefreshCw, Trash2, Edit2, Search, X, Check, Copy } from 'lucide-react';
import API_URL from '../../../../config/api';
import { useTeacher } from '../../../../teacher/context/TeacherContext';
import { MobilePageHeader, MobileSearchInput, MobileButton } from '../../../components';

interface Teacher {
  id: number;
  name: string;
  code: string;
  designation: string;
  contact_no: string;
  address?: string;
  username?: string;
  is_coordinator?: boolean;
  user_id?: number | null;
}

const UserCredentialPage: React.FC = () => {
  const navigate = useNavigate();
  const { token } = useTeacher();
  const headers = useMemo(() => ({
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`
  }), [token]);

  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Modal states
  const [editRow, setEditRow] = useState<Teacher | null>(null);
  const [editUsername, setEditUsername] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [updating, setUpdating] = useState(false);

  const [showConfirmDelete, setShowConfirmDelete] = useState<Teacher | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [createdCreds, setCreatedCreds] = useState<{ name: string; username: string; password?: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const showMsg = (text: string, isSuccess = true) => {
    if (isSuccess) {
      setSuccessMsg(text);
      setTimeout(() => setSuccessMsg(null), 3000);
    } else {
      setErrorMsg(text);
      setTimeout(() => setErrorMsg(null), 3000);
    }
  };

  const fetchTeachers = async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/teacher-portal/coordinator-teachers`, { headers });
      if (res.ok) {
        const data = await res.json();
        const normalized = (Array.isArray(data) ? data : []).map((row: any) => ({
          ...row,
          id: row.id,
          code: row.code || row.employee_code || '',
          name: row.name || [row.first_name, row.last_name].filter(Boolean).join(' ').trim(),
          address: row.address || row.perm_address || row.temp_address || '',
          designation: row.designation || '',
          contact_no: row.contact_no || '',
          username: row.username || '',
          user_id: row.user_id ?? null,
          is_coordinator: Boolean(row.is_coordinator),
        }));
        setTeachers(normalized);
      } else {
        showMsg('Failed to load employee list', false);
      }
    } catch (err) {
      showMsg('Failed to load employee list', false);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTeachers();
  }, [token]);

  // Filter list to only show teachers that have already had credentials generated (username is not empty)
  const filteredTeachers = useMemo(() => {
    const activeTeachers = teachers.filter(t => !!t.username);
    if (!search.trim()) return activeTeachers;
    const q = search.toLowerCase();
    return activeTeachers.filter((t) =>
      t.name?.toLowerCase().includes(q) ||
      t.code?.toLowerCase().includes(q) ||
      t.designation?.toLowerCase().includes(q) ||
      t.username?.toLowerCase().includes(q)
    );
  }, [teachers, search]);

  // Quick reset password
  const resetSingle = async (t: Teacher) => {
    const plain_password = String(Math.floor(100000 + Math.random() * 900000));
    try {
      const res = await fetch(`${API_URL}/api/teacher-credentials/reset/${t.id}`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ plain_password }),
      });
      if (res.ok) {
        setCreatedCreds({ name: t.name, username: t.username || '', password: plain_password });
        setCopied(false);
        fetchTeachers();
      } else {
        showMsg('Failed to reset password', false);
      }
    } catch (err) {
      showMsg('Error resetting password', false);
    }
  };

  // Save manual username/password edits
  const handleEditSave = async () => {
    if (!editRow) return;
    if (!editUsername.trim()) {
      showMsg('Username cannot be empty', false);
      return;
    }
    setUpdating(true);
    const body: any = {};
    body.username = editUsername.trim();
    if (editPassword.trim()) {
      body.plain_password = editPassword.trim();
    }

    try {
      const res = await fetch(`${API_URL}/api/teacher-credentials/${editRow.id}`, {
        method: 'PUT',
        headers,
        body: JSON.stringify(body),
      });
      if (res.ok) {
        showMsg('Credentials updated successfully!');
        setEditRow(null);
        setEditUsername('');
        setEditPassword('');
        fetchTeachers();
      } else {
        const d = await res.json().catch(() => ({}));
        showMsg(d.error || 'Failed to update credentials', false);
      }
    } catch (err) {
      showMsg('Error updating credentials', false);
    } finally {
      setUpdating(false);
    }
  };

  // Delete credentials (remove login access)
  const handleDeleteConfirm = async () => {
    if (!showConfirmDelete) return;
    setDeleting(true);
    try {
      const res = await fetch(`${API_URL}/api/teacher-credentials/${showConfirmDelete.id}`, {
        method: 'DELETE',
        headers
      });
      if (res.ok) {
        showMsg(`Credentials removed for ${showConfirmDelete.name}`);
        setShowConfirmDelete(null);
        fetchTeachers();
      } else {
        showMsg('Failed to remove credentials', false);
      }
    } catch (err) {
      showMsg('Error removing credentials', false);
    } finally {
      setDeleting(false);
    }
  };

  const handleCopyToClipboard = () => {
    if (!createdCreds) return;
    const text = `Employee: ${createdCreds.name}\nUsername: ${createdCreds.username}\nPassword: ${createdCreds.password}`;
    navigator.clipboard.writeText(text);
    setCopied(true);
    showMsg('Copied to clipboard!');
  };

  return (
    <div className="mob-dash uc-page" style={{ display: 'flex', flexDirection: 'column', height: '100vh', background: '#f8fafc' }}>
      <style>{`
        .uc-page {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
        }

        .uc-search-container {
          background: white;
          padding: 12px 16px;
          border-bottom: 1px solid #e2e8f0;
          flex-shrink: 0;
        }

        .uc-count-banner {
          background: #eff6ff;
          color: #1e40af;
          padding: 8px 16px;
          font-size: 13px;
          font-weight: 600;
          border-bottom: 1px solid #dbeafe;
          flex-shrink: 0;
        }

        .uc-list {
          flex: 1;
          overflow-y: auto;
          background: white;
        }

        .uc-row {
          display: flex;
          flex-direction: column;
          border-bottom: 1px solid #f1f5f9;
          padding: 12px 16px;
          gap: 8px;
        }

        .uc-row-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
        }

        .uc-info {
          min-width: 0;
          flex: 1;
        }

        .uc-name {
          font-weight: 700;
          font-size: 14px;
          color: #0f172a;
        }

        .uc-sub {
          font-size: 11.5px;
          color: #64748b;
          margin-top: 2px;
        }

        .uc-username-badge {
          font-size: 12px;
          font-weight: 700;
          background: #e0f2fe;
          color: #0369a1;
          padding: 3px 8px;
          border-radius: 6px;
          font-family: monospace;
          align-self: center;
        }

        .uc-actions-row {
          display: flex;
          gap: 8px;
          margin-top: 4px;
          border-top: 1px dashed #e2e8f0;
          padding-top: 8px;
        }

        .uc-btn {
          flex: 1;
          height: 34px;
          border: 1px solid #e2e8f0;
          border-radius: 6px;
          font-size: 12px;
          font-weight: 600;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          background: white;
          color: #475569;
          transition: all 0.2s;
        }

        .uc-btn:active {
          background: #f8fafc;
        }

        .uc-btn-reset {
          border-color: #fbd38d;
          color: #c05621;
          background: #fffaf0;
        }

        .uc-btn-reset:active {
          background: #fffaf0;
          opacity: 0.8;
        }

        .uc-btn-delete {
          border-color: #fca5a5;
          color: #b91c1c;
          background: #fff5f5;
        }

        .uc-btn-delete:active {
          background: #fff5f5;
          opacity: 0.8;
        }

        /* Modal Sheet */
        .uc-modal-overlay {
          position: fixed;
          inset: 0;
          background: rgba(15, 23, 42, 0.45);
          backdrop-filter: blur(4px);
          z-index: 1000;
          display: flex;
          align-items: flex-end;
          justify-content: center;
        }

        .uc-modal-sheet {
          width: 100%;
          max-width: 430px;
          background: white;
          border-radius: 20px 20px 0 0;
          padding: 20px;
          box-sizing: border-box;
          box-shadow: 0 -4px 20px rgba(0,0,0,0.15);
          animation: uc-slide-up 0.25s cubic-bezier(0.16, 1, 0.3, 1);
        }

        @keyframes uc-slide-up {
          from { transform: translateY(100%); }
          to { transform: translateY(0); }
        }

        .uc-modal-title {
          font-size: 16px;
          font-weight: 800;
          color: #0f172a;
          margin-bottom: 16px;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }

        .uc-form-group {
          margin-bottom: 14px;
        }

        .uc-form-label {
          font-size: 11px;
          font-weight: 700;
          color: #64748b;
          text-transform: uppercase;
          letter-spacing: 0.4px;
          margin-bottom: 4px;
          display: block;
        }

        .uc-form-input {
          width: 100%;
          padding: 10px 12px;
          border: 1px solid #cbd5e1;
          border-radius: 8px;
          font-size: 14px;
          box-sizing: border-box;
          outline: none;
        }

        .uc-form-input:focus {
          border-color: var(--primary, #0e7c86);
        }

        .uc-toast {
          padding: 10px 14px;
          background: #dcfce7;
          border-left: 4px solid #15803d;
          color: #15803d;
          font-size: 13px;
          font-weight: 600;
          text-align: center;
          position: fixed;
          top: 10px;
          left: 50%;
          transform: translateX(-50%);
          z-index: 1100;
          border-radius: 6px;
          box-shadow: 0 4px 12px rgba(0,0,0,0.1);
        }

        .uc-toast.error {
          background: #fee2e2;
          border-left-color: #b91c1c;
          color: #b91c1c;
        }

        .uc-empty {
          padding: 48px 24px;
          text-align: center;
          color: #94a3b8;
          font-size: 13.5px;
        }
      `}</style>

      <MobilePageHeader title="User Credentials" onBack={() => navigate('/mobile-app/dashboard')} />

      {/* Search Header */}
      <div className="uc-search-container">
        <MobileSearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search generated users by name..."
        />
      </div>

      {/* Counts Banner */}
      {!loading && !errorMsg && (
        <div className="uc-count-banner">
          Active generated accounts: {filteredTeachers.length}
        </div>
      )}

      {/* Toast Alert */}
      {successMsg && <div className="uc-toast">{successMsg}</div>}
      {errorMsg && <div className="uc-toast error">{errorMsg}</div>}

      {/* Scrollable list */}
      <div className="uc-list">
        {loading ? (
          <div className="uc-empty">Loading teacher users...</div>
        ) : filteredTeachers.length === 0 ? (
          <div className="uc-empty">
            {search ? 'No users found matching query' : 'No teacher credentials generated yet.'}
          </div>
        ) : (
          filteredTeachers.map((t) => (
            <div key={t.id} className="uc-row">
              <div className="uc-row-header">
                <div className="uc-info">
                  <div className="uc-name">{t.name}</div>
                  <div className="uc-sub">
                    {t.designation} {t.code ? `• Code: ${t.code}` : ''}
                  </div>
                </div>
                <div className="uc-username-badge">{t.username}</div>
              </div>

              <div className="uc-actions-row">
                <button
                  type="button"
                  className="uc-btn"
                  onClick={() => {
                    setEditRow(t);
                    setEditUsername(t.username || '');
                    setEditPassword('');
                  }}
                >
                  <Edit2 size={13} /> Edit Login
                </button>
                <button
                  type="button"
                  className="uc-btn uc-btn-reset"
                  onClick={() => resetSingle(t)}
                >
                  <RefreshCw size={13} /> Reset Pass
                </button>
                <button
                  type="button"
                  className="uc-btn uc-btn-delete"
                  onClick={() => setShowConfirmDelete(t)}
                >
                  <Trash2 size={13} /> Remove
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Modal 1: Edit Username/Password */}
      {editRow && (
        <div className="uc-modal-overlay" onClick={() => setEditRow(null)}>
          <div className="uc-modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="uc-modal-title">
              <span>Edit Credentials — {editRow.name}</span>
              <button
                type="button"
                onClick={() => setEditRow(null)}
                style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>

            <div className="uc-form-group">
              <label className="uc-form-label">Username</label>
              <input
                className="uc-form-input"
                type="text"
                value={editUsername}
                onChange={(e) => setEditUsername(e.target.value)}
              />
            </div>

            <div className="uc-form-group">
              <label className="uc-form-label">New Password</label>
              <input
                className="uc-form-input"
                type="text"
                placeholder="Leave blank to keep current password"
                value={editPassword}
                onChange={(e) => setEditPassword(e.target.value)}
              />
            </div>

            <div style={{ marginTop: 24, display: 'flex', gap: 10 }}>
              <MobileButton
                variant="secondary"
                onClick={() => setEditRow(null)}
                style={{ flex: 1 }}
              >
                Cancel
              </MobileButton>
              <MobileButton
                variant="primary"
                onClick={handleEditSave}
                disabled={updating}
                style={{ flex: 2 }}
              >
                {updating ? 'Updating...' : 'Save Changes'}
              </MobileButton>
            </div>
          </div>
        </div>
      )}

      {/* Modal 2: Confirm Delete Access */}
      {showConfirmDelete && (
        <div className="uc-modal-overlay" onClick={() => setShowConfirmDelete(null)}>
          <div className="uc-modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="uc-modal-title" style={{ color: '#b91c1c' }}>
              <span>Remove Access</span>
              <button
                type="button"
                onClick={() => setShowConfirmDelete(null)}
                style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>

            <p style={{ fontSize: 14, color: '#475569', lineHeight: 1.5, margin: '0 0 20px 0' }}>
              Are you sure you want to remove login credentials and portal access for <strong>{showConfirmDelete.name}</strong>?
            </p>

            <div style={{ display: 'flex', gap: 10 }}>
              <MobileButton
                variant="secondary"
                onClick={() => setShowConfirmDelete(null)}
                style={{ flex: 1 }}
              >
                Cancel
              </MobileButton>
              <MobileButton
                variant="danger"
                onClick={handleDeleteConfirm}
                disabled={deleting}
                style={{ flex: 1, background: '#ef4444', color: 'white' }}
              >
                {deleting ? 'Removing...' : 'Remove Login'}
              </MobileButton>
            </div>
          </div>
        </div>
      )}

      {/* Modal 3: Show Newly Reset Password */}
      {createdCreds && (
        <div className="uc-modal-overlay" onClick={() => setCreatedCreds(null)}>
          <div className="uc-modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="uc-modal-title" style={{ color: '#0369a1' }}>
              <span>🔑 Password Reset Successfully</span>
              <button
                type="button"
                onClick={() => setCreatedCreds(null)}
                style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>

            <p style={{ fontSize: 13, color: '#475569', lineHeight: 1.5, margin: '0 0 16px 0' }}>
              <strong>IMPORTANT:</strong> This reset password is shown only once for security reasons. Copy it now before closing this panel.
            </p>

            <div style={{ background: '#f8fafc', padding: 14, borderRadius: 10, border: '1px solid #e2e8f0', fontSize: 13.5, display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 20 }}>
              <div><strong>Employee:</strong> {createdCreds.name}</div>
              <div>
                <strong>Username:</strong> <code style={{ background: '#e2e8f0', padding: '2px 6px', borderRadius: 4, fontFamily: 'monospace' }}>{createdCreds.username}</code>
              </div>
              <div>
                <strong>New Password:</strong> <code style={{ background: '#d1fae5', color: '#065f46', padding: '2px 6px', borderRadius: 4, fontFamily: 'monospace', fontWeight: 700 }}>{createdCreds.password}</code>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              <button
                type="button"
                className="uc-btn"
                onClick={handleCopyToClipboard}
                style={{ flex: 1, height: 44, borderRadius: 10, fontSize: 13 }}
              >
                {copied ? <Check size={16} color="#16a34a" /> : <Copy size={16} />}
                {copied ? 'Copied!' : 'Copy Info'}
              </button>
              <MobileButton
                variant="primary"
                onClick={() => setCreatedCreds(null)}
                style={{ flex: 1 }}
              >
                Done
              </MobileButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default UserCredentialPage;
