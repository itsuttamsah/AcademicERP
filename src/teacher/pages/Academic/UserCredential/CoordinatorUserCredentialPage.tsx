import React, { useState, useMemo } from 'react';
import { RefreshCw, Trash2, Edit, UserCheck } from 'lucide-react';
import TabNavigation from '../../../../components/TabNavigation';
import TableControls from '../../../../components/TableControls';
import DataTable from '../../../../components/DataTable';
import ConfirmModal from '../../../../components/ConfirmModal';
import API_URL from '../../../../config/api';
import { useTeacher } from '../../../context/TeacherContext';
import usePageRefresh from '../../../../hooks/usePageRefresh';
import Button, { TableEditButton, TableDeleteButton } from '../../../../components/ui/Button';

interface Teacher {
  id: number;
  name: string;
  code: string;
  designation: string;
  contact_no: string;
  address?: string;
  username?: string;
  is_coordinator?: boolean;
}

const CoordinatorUserCredentialPage: React.FC = () => {
  const { token } = useTeacher();
  const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };

  const tabs = [
    { label: 'STUDENT USERS', value: 'student' as const },
    { label: 'EMPLOYEE USERS', value: 'teacher' as const },
    { label: 'PARENT USERS', value: 'parent' as const },
  ];

  const TABS = [
    { label: 'STUDENT USERS', path: '/academic/user-credential' },
    { label: 'EMPLOYEE USERS', path: '/academic/user-credential/employee' },
    { label: 'PARENT USERS', path: '/academic/user-credential/parent' },
  ];

  const activeTabFromPath = window.location.pathname.endsWith('/parent')
    ? 'parent'
    : window.location.pathname.endsWith('/employee')
      ? 'teacher'
      : 'student';

  const [activeTab, setActiveTab] = useState<'student' | 'teacher' | 'parent'>(activeTabFromPath);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [entries, setEntries] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  const [prefix, setPrefix] = useState('E.');
  const [suffix, setSuffix] = useState('');
  const [canUpdateUsername, setCanUpdateUsername] = useState(false);
  const [bulkLoading, setBulkLoading] = useState(false);

  const [editRow, setEditRow] = useState<Teacher | null>(null);
  const [editUsername, setEditUsername] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [modal, setModal] = useState<any>({ show: false });
  const [saveMsg, setSaveMsg] = useState('');
  const [createdCreds, setCreatedCreds] = useState<{ name: string; username: string; password?: string; list?: any[] } | null>(null);
  const [universalPassword, setUniversalPassword] = useState('');
  const [showUniversalModal, setShowUniversalModal] = useState(false);

  const showMsg = (text: string) => {
    setSaveMsg(text);
    setTimeout(() => setSaveMsg(''), 3000);
  };

  const fetchTeachers = async () => {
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
      }
    } catch (err) {
      showMsg('Failed to load teachers');
    } finally {
      setLoading(false);
    }
  };

  usePageRefresh(fetchTeachers, []);

  const filtered = useMemo(() => {
    if (!search.trim()) return teachers;
    const q = search.toLowerCase();
    return teachers.filter((t) =>
      t.name?.toLowerCase().includes(q) ||
      t.code?.toLowerCase().includes(q) ||
      t.designation?.toLowerCase().includes(q) ||
      t.username?.toLowerCase().includes(q)
    );
  }, [teachers, search]);

  const perPage = entries === 999999 ? filtered.length : entries;
  const totalPages = Math.ceil(filtered.length / perPage);
  const displayed = filtered.slice((currentPage - 1) * perPage, currentPage * perPage);

  const generateSingle = async (t: Teacher) => {
    const username = canUpdateUsername || !t.username ? `${prefix}${t.id}${suffix}` : t.username;
    const plain_password = String(Math.floor(100000 + Math.random() * 900000));
    try {
      const res = await fetch(`${API_URL}/api/teacher-credentials/generate`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ teacher_id: t.id, username, plain_password }),
      });
      if (res.ok) {
        setCreatedCreds({ name: t.name, username, password: plain_password });
        window.dispatchEvent(new Event('erp_data_changed'));
        fetchTeachers();
      } else {
        const d = await res.json();
        showMsg(d.error || 'Failed');
      }
    } catch (err) {
      showMsg('Error generating credentials');
    }
  };

  const resetSingle = async (t: Teacher) => {
    if (!t.username) return showMsg('Generate credentials first');
    const plain_password = String(Math.floor(100000 + Math.random() * 900000));
    try {
      const res = await fetch(`${API_URL}/api/teacher-credentials/reset/${t.id}`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ plain_password }),
      });
      if (res.ok) {
        setCreatedCreds({ name: t.name, username: t.username, password: plain_password });
        window.dispatchEvent(new Event('erp_data_changed'));
        fetchTeachers();
      } else {
        showMsg('Failed to reset password');
      }
    } catch (err) {
      showMsg('Error resetting password');
    }
  };

  const handleBulkGenerate = async () => {
    setBulkLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/teacher-credentials/generate-bulk`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ prefix, suffix, overwrite_username: canUpdateUsername }),
      });
      const d = await res.json();
      if (res.ok) {
        setCreatedCreds({ name: 'Bulk generated credentials', username: '', list: d.credentials });
        window.dispatchEvent(new Event('erp_data_changed'));
        fetchTeachers();
      } else {
        showMsg(d.error || 'Failed');
      }
    } catch (err) {
      showMsg('Error generating bulk credentials');
    }
    setBulkLoading(false);
  };

  const handleBulkReset = async () => {
    try {
      const res = await fetch(`${API_URL}/api/teacher-credentials/reset-bulk`, { method: 'POST', headers });
      const d = await res.json();
      if (res.ok) {
        setCreatedCreds({ name: 'Bulk reset credentials', username: '', list: d.credentials });
        window.dispatchEvent(new Event('erp_data_changed'));
        fetchTeachers();
      } else {
        showMsg('Failed to bulk reset');
      }
    } catch (err) {
      showMsg('Error resetting bulk credentials');
    }
  };

  const handleSetPasswordAll = async () => {
    if (!universalPassword.trim() || universalPassword.trim().length < 4) {
      showMsg('Password must be at least 4 characters');
      return;
    }
    try {
      const res = await fetch(`${API_URL}/api/teacher-credentials/set-password-all`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ plain_password: universalPassword.trim() }),
      });
      const d = await res.json();
      if (res.ok) {
        showMsg(`Successfully updated password for all teachers!`);
        setShowUniversalModal(false);
        setUniversalPassword('');
        window.dispatchEvent(new Event('erp_data_changed'));
        fetchTeachers();
      } else {
        showMsg(d.error || 'Failed');
      }
    } catch (err) {
      showMsg('Error updating universal password');
    }
  };

  const handleEditSave = async () => {
    if (!editRow) return;
    const body: any = {};
    if (editUsername.trim()) body.username = editUsername.trim();
    if (editPassword.trim()) body.plain_password = editPassword.trim();
    try {
      const res = await fetch(`${API_URL}/api/teacher-credentials/${editRow.id}`, {
        method: 'PUT',
        headers,
        body: JSON.stringify(body),
      });
      const d = await res.json();
      if (res.ok) {
        showMsg('Updated');
        setEditRow(null);
        window.dispatchEvent(new Event('erp_data_changed'));
        fetchTeachers();
      } else {
        showMsg(d.error || 'Failed');
      }
    } catch (err) {
      showMsg('Error updating credentials');
    }
  };

  const handleDelete = (t: Teacher) => {
    setModal({
      show: true,
      type: 'danger',
      title: 'Remove Credentials',
      message: `Are you sure you want to remove login credentials for "${t.name}"?`,
      confirmLabel: 'Remove',
      onConfirm: async () => {
        await fetch(`${API_URL}/api/teacher-credentials/${t.id}`, { method: 'DELETE', headers });
        showMsg(`Credentials removed for ${t.name}`);
        window.dispatchEvent(new Event('erp_data_changed'));
        setModal({ show: false });
        fetchTeachers();
      },
    });
  };

  const columns = [
    { key: 'sno', label: 'S.NO.', align: 'center' as const, width: 55, render: (_: any, i: number) => (currentPage - 1) * perPage + i + 1 },
    { key: 'id', label: 'ID', align: 'center' as const, width: 55 },
    { key: 'code', label: 'CODE', width: 70 },
    {
      key: 'name',
      label: 'NAME',
      render: (t: Teacher) => (
        <span>
          {t.name}
          {t.is_coordinator ? (
            <span style={{ marginLeft: 6, fontSize: '10px', background: '#e0f2fe', color: '#0082a6', padding: '1px 7px', borderRadius: 20, fontWeight: 600 }}>
              Coordinator
            </span>
          ) : null}
        </span>
      ),
    },
    { key: 'address', label: 'ADDRESS', render: (t: Teacher) => t.address || '—' },
    { key: 'designation', label: 'DESIGNATION' },
    { key: 'contact_no', label: 'CONTACT NO.' },
    {
      key: 'username',
      label: 'USER NAME',
      render: (t: Teacher) => t.username || <span style={{ color: '#cbd5e1' }}>—</span>,
    },
    {
      key: 'password',
      label: 'PASSWORD',
      render: (t: Teacher) => (t.username ? <span style={{ color: '#10b981' }}>(Hidden)</span> : <span style={{ color: '#cbd5e1' }}>—</span>),
    },
  ];

  const renderActions = (t: Teacher) => (
    <div className="tbl-action-btns" style={{ justifyContent: 'center' }}>
      {t.username ? (
        <>
          <TableEditButton
            icon={Edit}
            title="Edit credentials"
            onClick={() => { setEditRow(t); setEditUsername(t.username || ''); setEditPassword(''); }}
          />
          <TableEditButton
            icon={RefreshCw}
            title="Reset password"
            style={{ color: '#f59e0b' }}
            onClick={() => resetSingle(t)}
          />
          <TableDeleteButton
            icon={Trash2}
            title="Remove credentials"
            onClick={() => handleDelete(t)}
          />
        </>
      ) : (
        <TableEditButton
          icon={UserCheck}
          title="Generate credentials"
          style={{ color: '#16a34a' }}
          onClick={() => generateSingle(t)}
        />
      )}
    </div>
  );

  const columnsWithAction = [
    ...columns,
    { key: '__action', label: 'ACTION', align: 'center' as const, width: 110, render: renderActions },
  ];

  return (
    <div className="module-container" style={{ padding: '0 0 24px' }}>
      {saveMsg && (
        <div style={{ margin: '12px 20px 0', padding: '10px 14px', background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 4, color: '#16a34a', fontSize: 13 }}>
          {saveMsg}
        </div>
      )}

      <div style={{ padding: '0 20px' }}>
        <TabNavigation tabs={TABS} />
      </div>

      {activeTab !== 'teacher' ? (
        <div style={{ textAlign: 'center', padding: '60px 20px', color: '#94a3b8' }}>
          <p style={{ fontSize: '1rem', fontWeight: 500, margin: 0 }}>Coming Soon</p>
          <p style={{ fontSize: '0.875rem', margin: '0.5rem 0 0' }}>This section will be available in a future update.</p>
        </div>
      ) : (
        <div className="sub-tab-content" style={{ padding: '0 20px' }}>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 12, flexWrap: 'wrap', padding: '14px 0 10px' }}>
            <div className="form-group" style={{ margin: 0, minWidth: 110 }}>
              <label style={{ fontSize: 12, fontWeight: 500, color: '#475569', display: 'block', marginBottom: 4 }}>Prefix</label>
              <input value={prefix} onChange={e => setPrefix(e.target.value)} placeholder="E." style={{ width: '100%', padding: '6px 10px', borderRadius: 4, border: '1px solid #cbd5e1' }} />
            </div>
            <div className="form-group" style={{ margin: 0, minWidth: 110 }}>
              <label style={{ fontSize: 12, fontWeight: 500, color: '#475569', display: 'block', marginBottom: 4 }}>Suffix</label>
              <input value={suffix} onChange={e => setSuffix(e.target.value)} placeholder="" style={{ width: '100%', padding: '6px 10px', borderRadius: 4, border: '1px solid #cbd5e1' }} />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, paddingBottom: 2 }}>
              <input type="checkbox" id="canUpdate" checked={canUpdateUsername} onChange={e => setCanUpdateUsername(e.target.checked)} style={{ width: 14, height: 14, accentColor: '#0082a6' }} />
              <label htmlFor="canUpdate" style={{ fontSize: 13, color: '#475569', cursor: 'pointer', fontWeight: 500, userSelect: 'none' }}>
                Can Update Exists UserName
              </label>
            </div>
            <div style={{ marginLeft: 'auto', display: 'flex', gap: 8, alignItems: 'center' }}>
              <Button variant="primary" disabled={bulkLoading} onClick={() => setModal({ show: true, type: 'warning', title: 'Generate Users', message: `Generate credentials for ALL teachers using prefix "${prefix}" and suffix "${suffix}"?`, confirmLabel: 'Generate', onConfirm: async () => { setModal({ show: false }); await handleBulkGenerate(); } })}>
                {bulkLoading ? 'Generating...' : 'Generate User'}
              </Button>
              <Button variant="outline" style={{ color: '#ef4444', borderColor: '#ef4444' }} onClick={() => setModal({ show: true, type: 'danger', title: 'Reset All Passwords', message: 'Are you sure you want to reset passwords for ALL teachers?', confirmLabel: 'Reset All', onConfirm: async () => { setModal({ show: false }); await handleBulkReset(); } })}>
                Reset Password
              </Button>
              <Button variant="outline" style={{ color: '#0082a6', borderColor: '#0082a6' }} onClick={() => setShowUniversalModal(true)}>
                Set Universal Password
              </Button>
            </div>
          </div>

          <TableControls 
            hideAdd 
            searchValue={search} 
            onSearchChange={val => { setSearch(val); setCurrentPage(1); }} 
            showEntries={entries} 
            onEntriesChange={val => { setEntries(val); setCurrentPage(1); }} 
            data={displayed} 
            columns={columnsWithAction} 
            title="Teacher Users" 
          />

          {/* UPDATED: Wrapped DataTable in a scrollable container with sticky header CSS */}
          <div className="sticky-table-wrapper" style={{ overflow: 'auto', maxHeight: 'calc(100vh - 340px)', border: '1px solid #e2e8f0', borderRadius: 8 }}>
            <style>{`
              .sticky-table-wrapper table thead th {
                position: sticky !important;
                top: 0 !important;
                background: #f8fafc !important;
                z-index: 10 !important;
                box-shadow: 0 1px 0 #e2e8f0;
              }
            `}</style>
            <DataTable 
              columns={columnsWithAction} 
              rows={loading ? [] : displayed} 
              showActions={false} 
              totalCount={filtered.length} 
              pagination={{ current: currentPage, total: totalPages, perPage, onChange: setCurrentPage }} 
            />
          </div>
        </div>
      )}

      {editRow && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ background: 'white', borderRadius: 8, padding: '1.75rem', width: '100%', maxWidth: 400, boxShadow: '0 20px 40px rgba(0,0,0,0.2)' }}>
            <h3 style={{ margin: '0 0 1.25rem', fontSize: '1rem', fontWeight: 700, color: '#1e293b' }}>
              Edit Credentials — {editRow.name}
            </h3>
            <div className="form-group">
              <label style={{ fontSize: 12, fontWeight: 500, color: '#475569', display: 'block', marginBottom: 4 }}>Username</label>
              <input value={editUsername} onChange={e => setEditUsername(e.target.value)} style={{ width: '100%', padding: '8px 10px', borderRadius: 4, border: '1px solid #cbd5e1' }} />
            </div>
            <div className="form-group" style={{ marginTop: 12 }}>
              <label style={{ fontSize: 12, fontWeight: 500, color: '#475569', display: 'block', marginBottom: 4 }}>New Password <span style={{ color: '#94a3b8', fontWeight: 400 }}>(leave blank to keep current)</span></label>
              <input value={editPassword} onChange={e => setEditPassword(e.target.value)} style={{ width: '100%', padding: '8px 10px', borderRadius: 4, border: '1px solid #cbd5e1' }} />
            </div>
            <div className="form-btn-row" style={{ marginTop: '1.25rem', justifyContent: 'flex-end', gap: 10 }}>
              <Button variant="outline" onClick={() => setEditRow(null)}>Cancel</Button>
              <Button variant="primary" onClick={handleEditSave}>Save Changes</Button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal isOpen={modal.show} onClose={() => setModal({ show: false })} onConfirm={modal.onConfirm} title={modal.title} message={modal.message} type={modal.type} confirmLabel={modal.confirmLabel} cancelLabel="Cancel" />

      {createdCreds && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ background: 'white', borderRadius: 8, padding: '1.75rem', width: '100%', maxWidth: 500, boxShadow: '0 20px 40px rgba(0,0,0,0.2)' }}>
            <h3 style={{ margin: '0 0 1rem', fontSize: '1.1rem', fontWeight: 700, color: '#0082a6' }}>
              🔑 Credentials Generated Successfully
            </h3>
            <p style={{ fontSize: 13, color: '#475569', marginBottom: '1.25rem' }}>
              <strong>IMPORTANT:</strong> These credentials are shown <strong>only once</strong> for security. Please copy them now before closing.
            </p>

            {createdCreds.list ? (
              <div style={{ border: '1px solid #e2e8f0', borderRadius: 6, maxHeight: 200, overflowY: 'auto', padding: 8, background: '#f8fafc', marginBottom: '1.25rem' }}>
                <table style={{ width: '100%', fontSize: 12, borderCollapse: 'collapse' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid #cbd5e1', textAlign: 'left' }}>
                      <th style={{ padding: '4px 8px' }}>Name</th>
                      <th style={{ padding: '4px 8px' }}>Username</th>
                      <th style={{ padding: '4px 8px' }}>Password</th>
                    </tr>
                  </thead>
                  <tbody>
                    {createdCreds.list.map((c, i) => (
                      <tr key={i} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '6px 8px', fontWeight: 500 }}>{c.name}</td>
                        <td style={{ padding: '6px 8px', fontFamily: 'monospace' }}>{c.username}</td>
                        <td style={{ padding: '6px 8px', fontFamily: 'monospace', color: '#16a34a', fontWeight: 600 }}>{c.password}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div style={{ background: '#f8fafc', padding: 16, borderRadius: 6, border: '1px solid #e2e8f0', fontSize: 14, marginBottom: '1.25rem' }}>
                <div style={{ marginBottom: 8 }}><strong>Teacher:</strong> {createdCreds.name}</div>
                <div style={{ marginBottom: 8 }}><strong>Username:</strong> <code style={{ background: '#e2e8f0', padding: '2px 6px', borderRadius: 4, fontFamily: 'monospace' }}>{createdCreds.username}</code></div>
                {createdCreds.password && (
                  <div><strong>Password:</strong> <code style={{ background: '#d1fae5', color: '#065f46', padding: '2px 6px', borderRadius: 4, fontFamily: 'monospace', fontWeight: 600 }}>{createdCreds.password}</code></div>
                )}
              </div>
            )}

            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <Button variant="outline" onClick={() => {
                let text = '';
                if (createdCreds.list) {
                  text = createdCreds.list.map(c => `${c.name} | Username: ${c.username} | Password: ${c.password}`).join('\n');
                } else {
                  text = `Teacher: ${createdCreds.name}\nUsername: ${createdCreds.username}\nPassword: ${createdCreds.password}`;
                }
                navigator.clipboard.writeText(text);
                showMsg('Copied to clipboard!');
              }}>
                Copy to Clipboard
              </Button>

              {createdCreds.list && (
                <Button variant="outline" onClick={() => {
                  const csvContent = 'data:text/csv;charset=utf-8,' + ['Name,Username,Password', ...createdCreds.list!.map(c => `"${c.name}",${c.username},${c.password}`)].join('\n');
                  const encodedUri = encodeURI(csvContent);
                  const link = document.createElement('a');
                  link.setAttribute('href', encodedUri);
                  link.setAttribute('download', `credentials_export_${Date.now()}.csv`);
                  document.body.appendChild(link);
                  link.click();
                  document.body.removeChild(link);
                }}>
                  Download CSV
                </Button>
              )}

              <Button variant="primary" onClick={() => setCreatedCreds(null)}>
                Close
              </Button>
            </div>
          </div>
        </div>
      )}

      {showUniversalModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ background: 'white', borderRadius: 8, padding: '1.75rem', width: '100%', maxWidth: 400, boxShadow: '0 20px 40px rgba(0,0,0,0.2)' }}>
            <h3 style={{ margin: '0 0 1.25rem', fontSize: '1rem', fontWeight: 700, color: '#1e293b' }}>
              Set Same Password for All
            </h3>
            <p style={{ fontSize: 13, color: '#64748b', marginBottom: '1.25rem' }}>
              This will update the password of <strong>every teacher user</strong> to the password you enter below.
            </p>
            <div className="form-group">
              <label style={{ fontSize: 12, fontWeight: 500, color: '#475569', display: 'block', marginBottom: 4 }}>New Universal Password</label>
              <input type="text" placeholder="Enter password" value={universalPassword} onChange={e => setUniversalPassword(e.target.value)} style={{ width: '100%', padding: '8px 10px', borderRadius: 4, border: '1px solid #cbd5e1' }} />
            </div>
            <div className="form-btn-row" style={{ marginTop: '1.25rem', justifyContent: 'flex-end', gap: 10 }}>
              <Button variant="outline" onClick={() => { setShowUniversalModal(false); setUniversalPassword(''); }}>Cancel</Button>
              <Button variant="primary" onClick={handleSetPasswordAll}>Set Password</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CoordinatorUserCredentialPage;