import React, { useEffect, useState, useRef } from 'react';
import API_URL, { resolveAssetUrl } from '../../../config/api';
import { Upload, Trash2, Search, CheckCircle, UserCheck, Shield } from 'lucide-react';
import TabNavigation from '../../../components/TabNavigation';
import Button from '../../../components/ui/Button';
import { Spinner } from '../../../components/ui/Spinner';
import { confirmDialog } from '@/components/ConfirmDialog';

const TABS = [
  { label: 'UPLOAD SIGNATURE', path: '/academic/setup/upload-signature' },
];

const UploadSignaturePage: React.FC = () => {
  const [teachers, setTeachers] = useState<any[]>([]);
  const [principalSignature, setPrincipalSignature] = useState<string | null>(null);
  const [uploadingTeacherId, setUploadingTeacherId] = useState<number | null>(null);
  const [uploadingPrincipal, setUploadingPrincipal] = useState(false);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const teacherInputRefs = useRef<{ [key: number]: HTMLInputElement | null }>({});
  const principalInputRef = useRef<HTMLInputElement | null>(null);

  const showStatus = (type: 'success' | 'error', text: string) => {
    setStatusMsg({ type, text });
    setTimeout(() => setStatusMsg(null), 3000);
  };

  const getAuthHeaders = (): Record<string, string> => {
    const token = localStorage.getItem('token') || localStorage.getItem('erp_token');
    return token ? { Authorization: `Bearer ${token}` } : {};
  };

  const fetchTeachers = async () => {
    try {
      const res = await fetch(`${API_URL}/api/teachers`, {
        headers: getAuthHeaders(),
      });
      const data = await res.json();
      setTeachers(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Failed to load employees:', err);
    }
  };

  const fetchSchoolInfo = async () => {
    try {
      const res = await fetch(`${API_URL}/api/system/school_info`, {
        headers: getAuthHeaders(),
      });
      const data = await res.json();
      setPrincipalSignature(data?.principal_signature || null);
    } catch (err) {
      console.error('Failed to load principal signature:', err);
    }
  };

  useEffect(() => {
    Promise.all([fetchTeachers(), fetchSchoolInfo()]).finally(() => setLoading(false));
  }, []);

  const uploadTeacherSignature = async (teacherId: number, file: File | null) => {
    if (!file) return;
    setUploadingTeacherId(teacherId);
    const fd = new FormData();
    fd.append('signature', file);

    try {
      const res = await fetch(`${API_URL}/api/teachers/${teacherId}`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: fd
      });
      if (!res.ok) throw new Error('Upload failed');
      await fetchTeachers();
      showStatus('success', 'Employee signature updated successfully!');
    } catch (err) {
      console.error(err);
      showStatus('error', 'Failed to upload signature.');
    } finally {
      setUploadingTeacherId(null);
    }
  };

  const clearTeacherSignature = async (teacherId: number) => {
    if (!await confirmDialog('Are you sure you want to remove this employee signature?')) return;
    setUploadingTeacherId(teacherId);
    const fd = new FormData();
    fd.append('signature', ''); // send empty string to clear

    try {
      const res = await fetch(`${API_URL}/api/teachers/${teacherId}`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: fd
      });
      if (!res.ok) throw new Error('Clear failed');
      await fetchTeachers();
      showStatus('success', 'Signature removed.');
    } catch (err) {
      console.error(err);
      showStatus('error', 'Failed to remove signature.');
    } finally {
      setUploadingTeacherId(null);
    }
  };

  const uploadPrincipal = async (file: File | null) => {
    if (!file) return;
    setUploadingPrincipal(true);
    const fd = new FormData();
    fd.append('image', file);
    try {
      const res = await fetch(`${API_URL}/api/system/school_info/upload-principal-signature`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: fd
      });
      const data = await res.json();
      if (data && data.url) {
        setPrincipalSignature(data.url);
        showStatus('success', 'Principal signature uploaded successfully!');
      }
    } catch (err) {
      console.error(err);
      showStatus('error', 'Failed to upload principal signature.');
    } finally {
      setUploadingPrincipal(false);
    }
  };

  const getSigUrl = (rawPath: string | null) => {
    if (!rawPath) return null;
    if (rawPath.startsWith('http://') || rawPath.startsWith('https://') || rawPath.startsWith('data:')) {
      return rawPath;
    }
    return resolveAssetUrl(rawPath.startsWith('/') ? rawPath : `/uploads/teachers/${rawPath}`);
  };

  const filteredTeachers = teachers.filter(t => {
    const fullName = `${t.first_name || ''} ${t.last_name || ''}`.toLowerCase();
    const code = String(t.code || t.employee_code || '').toLowerCase();
    const dept = String(t.department || '').toLowerCase();
    const query = search.toLowerCase();
    return fullName.includes(query) || code.includes(query) || dept.includes(query);
  });

  return (
    <div className="module-container" style={{ padding: '20px', maxWidth: '1200px', margin: '0 auto' }}>
      <TabNavigation tabs={TABS} />

      {statusMsg && (
        <div
          style={{
            padding: '12px 16px',
            borderRadius: '6px',
            marginBottom: '16px',
            backgroundColor: statusMsg.type === 'success' ? '#dcfce7' : '#fee2e2',
            color: statusMsg.type === 'success' ? '#166534' : '#991b1b',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            fontSize: '14px',
            fontWeight: 500,
          }}
        >
          <CheckCircle size={18} />
          {statusMsg.text}
        </div>
      )}

      {/* ── Principal Signature Card Section ── */}
      <div
        style={{
          background: '#ffffff',
          borderRadius: '10px',
          border: '1px solid #e2e8f0',
          padding: '24px',
          marginBottom: '24px',
          boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
          <Shield style={{ color: '#2563eb' }} size={22} />
          <div>
            <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 600, color: '#1e293b' }}>
              Principal Signature
            </h3>
            <p style={{ margin: 0, fontSize: '13px', color: '#64748b' }}>
              This signature will appear on official certificates, ID Cards, and student vouchers.
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '24px', flexWrap: 'wrap' }}>
          <div
            style={{
              width: '240px',
              height: '100px',
              border: '2px dashed #cbd5e1',
              borderRadius: '8px',
              backgroundColor: '#f8fafc',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              position: 'relative',
              overflow: 'hidden',
            }}
          >
            {principalSignature ? (
              <img
                src={getSigUrl(principalSignature) || ''}
                alt="Principal Signature"
                style={{ maxHeight: '80px', maxWidth: '220px', objectFit: 'contain' }}
              />
            ) : (
              <span style={{ fontSize: '13px', color: '#94a3b8', fontStyle: 'italic' }}>
                No principal signature set
              </span>
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <input
              type="file"
              ref={principalInputRef}
              accept="image/*"
              style={{ display: 'none' }}
              onChange={e => uploadPrincipal(e.target.files ? e.target.files[0] : null)}
            />
            <Button
              type="button"
              variant="primary"
              disabled={uploadingPrincipal}
              onClick={() => principalInputRef.current?.click()}
              style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
            >
              <Upload size={16} />
              {principalSignature ? 'Change Principal Signature' : 'Upload Principal Signature'}
            </Button>
            {uploadingPrincipal && <span style={{ fontSize: '12px', color: '#2563eb' }}>Uploading...</span>}
          </div>
        </div>
      </div>

      {/* ── Employee / Staff Signatures Grid Section ── */}
      <div
        style={{
          background: '#ffffff',
          borderRadius: '10px',
          border: '1px solid #e2e8f0',
          padding: '24px',
          boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <UserCheck style={{ color: '#059669' }} size={22} />
            <div>
              <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 600, color: '#1e293b' }}>
                Employee / Staff Signatures
              </h3>
              <p style={{ margin: 0, fontSize: '13px', color: '#64748b' }}>
                Manage or modify staff signatures uploaded via Add Employee or here directly.
              </p>
            </div>
          </div>

          <div style={{ position: 'relative', width: '280px' }}>
            <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
            <input
              type="text"
              placeholder="Search employee by name/code..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              style={{
                width: '100%',
                padding: '8px 12px 8px 36px',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                fontSize: '13px',
                outline: 'none',
              }}
            />
          </div>
        </div>

        {loading ? (
          <Spinner container text="Loading employees..." />
        ) : filteredTeachers.length === 0 ? (
          <div style={{ padding: '40px', textAlign: 'center', color: '#94a3b8' }}>No employees found.</div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: '16px' }}>
            {filteredTeachers.map(t => {
              const sigUrl = getSigUrl(t.signature);
              const isUploading = uploadingTeacherId === t.id;

              return (
                <div
                  key={t.id}
                  style={{
                    border: '1px solid #e2e8f0',
                    borderRadius: '8px',
                    padding: '16px',
                    display: 'flex',
                    flexDirection: 'column',
                    justify: 'space-between',
                    gap: '12px',
                    backgroundColor: '#fafafa',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #f1f5f9', paddingBottom: '10px' }}>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '15px', color: '#1e293b' }}>
                        {t.first_name} {t.last_name}
                      </div>
                      <div style={{ fontSize: '12px', color: '#64748b' }}>
                        Code: {t.code || t.employee_code || t.id} {t.designation ? `• ${t.designation}` : ''}
                      </div>
                    </div>
                    {sigUrl ? (
                      <span style={{ fontSize: '11px', background: '#dcfce7', color: '#15803d', padding: '2px 8px', borderRadius: '12px', fontWeight: 500 }}>
                        Uploaded
                      </span>
                    ) : (
                      <span style={{ fontSize: '11px', background: '#f1f5f9', color: '#64748b', padding: '2px 8px', borderRadius: '12px' }}>
                        No Signature
                      </span>
                    )}
                  </div>

                  <div
                    style={{
                      height: '70px',
                      background: '#ffffff',
                      border: '1px dashed #cbd5e1',
                      borderRadius: '6px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: '4px',
                      position: 'relative',
                    }}
                  >
                    {sigUrl ? (
                      <img src={sigUrl} alt={`${t.first_name}'s signature`} style={{ maxHeight: '60px', maxWidth: '100%', objectFit: 'contain' }} />
                    ) : (
                      <span style={{ fontSize: '12px', color: '#cbd5e1' }}>Signature Preview</span>
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: '8px' }}>
                    <input
                      type="file"
                      accept="image/*"
                      style={{ display: 'none' }}
                      ref={el => (teacherInputRefs.current[t.id] = el)}
                      onChange={e => uploadTeacherSignature(t.id, e.target.files ? e.target.files[0] : null)}
                    />

                    <Button
                      type="button"
                      variant="outline"
                      disabled={isUploading}
                      onClick={() => teacherInputRefs.current[t.id]?.click()}
                      style={{ flex: 1, fontSize: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px', padding: '6px 12px' }}
                    >
                      <Upload size={14} />
                      {sigUrl ? 'Modify Signature' : 'Upload Signature'}
                    </Button>

                    {sigUrl && (
                      <Button
                        type="button"
                        variant="danger"
                        disabled={isUploading}
                        onClick={() => clearTeacherSignature(t.id)}
                        style={{ fontSize: '12px', padding: '6px 10px' }}
                        title="Remove signature"
                      >
                        <Trash2 size={14} />
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default UploadSignaturePage;

