import React, { useState, useEffect, useRef } from 'react';
import {
  User, Briefcase, Calendar, Phone, Mail, MapPin,
  TrendingUp, CreditCard, Clock, Award, Edit2, Camera,
  FileText, Save, X, ChevronDown
} from 'lucide-react';
import API_URL from '../../../config/api.js';
import { Spinner } from '@/components/ui/Spinner';
import { useTeacher } from '../../context/TeacherContext';

// ── Shared field row component ────────────────────────────────────────────────
const FieldRow = ({
  label, value, field, editing, onChange
}: {
  label: string; value: string; field: string;
  editing: boolean; onChange: (field: string, val: string) => void;
}) => (
  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '9px 0', borderBottom: '1px solid #f8fafc', fontSize: '13.5px' }}>
    <span style={{ color: '#64748b', flexShrink: 0, width: '45%' }}>{label}</span>
    {editing ? (
      <input
        value={value || ''}
        onChange={e => onChange(field, e.target.value)}
        style={{ flex: 1, border: '1px solid #cbd5e1', borderRadius: 6, padding: '4px 8px', fontSize: '13px', fontFamily: 'inherit', outline: 'none' }}
      />
    ) : (
      <span style={{ fontWeight: 500, color: '#1e293b', textAlign: 'right' }}>{value || '—'}</span>
    )}
  </div>
);

// ── Section card with Edit/Save button ───────────────────────────────────────
const EditableSection = ({
  title, icon, children, onSave, saving, locked
}: {
  title: string; icon: React.ReactNode; children: (editing: boolean, onChange: (f: string, v: string) => void) => React.ReactNode;
  onSave: (data: any) => Promise<void>; saving: boolean; locked?: boolean;
}) => {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Record<string, string>>({});

  const handleChange = (field: string, val: string) => {
    setDraft(prev => ({ ...prev, [field]: val }));
  };

  const handleSave = async () => {
    await onSave(draft);
    setEditing(false);
    setDraft({});
  };

  return (
    <div style={{ background: '#fff', borderRadius: 12, border: '1px solid #e2e8f0', padding: '20px', boxShadow: '0 2px 6px rgba(0,0,0,0.04)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <h4 style={{ margin: 0, fontSize: '14.5px', fontWeight: 700, color: '#1e293b', display: 'flex', alignItems: 'center', gap: 8 }}>
          {icon} {title}
        </h4>
        {!locked && (
          editing ? (
            <div style={{ display: 'flex', gap: 6 }}>
              <button onClick={() => { setEditing(false); setDraft({}); }}
                style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '5px 12px', border: '1px solid #e2e8f0', borderRadius: 6, background: '#fff', fontSize: '12px', cursor: 'pointer', color: '#64748b' }}>
                <X size={13} /> Cancel
              </button>
              <button onClick={handleSave} disabled={saving}
                style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '5px 12px', border: 'none', borderRadius: 6, background: 'var(--primary)', color: '#fff', fontSize: '12px', cursor: saving ? 'not-allowed' : 'pointer', fontWeight: 600, opacity: saving ? 0.7 : 1 }}>
                <Save size={13} /> {saving ? 'Saving...' : 'Save'}
              </button>
            </div>
          ) : (
            <button onClick={() => setEditing(true)}
              style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '5px 12px', border: '1px solid #e2e8f0', borderRadius: 6, background: '#f8fafc', fontSize: '12px', cursor: 'pointer', color: '#475569', fontWeight: 500 }}>
              <Edit2 size={13} /> Edit
            </button>
          )
        )}
        {locked && (
          <span style={{ fontSize: '11px', color: '#94a3b8', background: '#f1f5f9', padding: '3px 8px', borderRadius: 20 }}>View only</span>
        )}
      </div>
      {children(editing, (field, val) => {
        handleChange(field, val);
      })}
    </div>
  );
};

// ── Teacher Profile Page ──────────────────────────────────────────────────────
export const TeacherProfilePage: React.FC = () => {
  const { user, token } = useTeacher();
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState('profile');
  const [uploading, setUploading] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<any>(null);
  const [msg, setMsg] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const authHeaders = { Authorization: `Bearer ${token}` };

  const showMsg = (text: string) => {
    setMsg(text);
    setTimeout(() => setMsg(''), 3000);
  };

  const fetchProfile = async () => {
    if (!user?.teacher_id) { setLoading(false); return; }
    try {
      const res = await fetch(`${API_URL}/api/teachers/${user.teacher_id}`, { headers: authHeaders });
      if (res.ok) setProfile(await res.json());
    } finally { setLoading(false); }
  };

  useEffect(() => { fetchProfile(); }, [user?.teacher_id]);

  // Merge draft + current profile values for display
  const merged = (draft: Record<string, string>) => ({ ...profile, ...draft });

  const handleSaveSection = async (draft: Record<string, string>, endpoint = 'personal') => {
    if (!user?.teacher_id || Object.keys(draft).length === 0) return;
    setSaving(true);
    try {
      const res = await fetch(`${API_URL}/api/teachers/${user.teacher_id}/${endpoint}`, {
        method: 'PUT',
        headers: { ...authHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify(draft)
      });
      if (res.ok) {
        setProfile((prev: any) => ({ ...prev, ...draft }));
        showMsg('Saved successfully');
        window.dispatchEvent(new Event('erp_data_changed'));
      } else {
        const d = await res.json();
        showMsg(d.error || 'Failed to save');
      }
    } finally { setSaving(false); }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user?.teacher_id) return;
    const formData = new FormData();
    formData.append('photo', file);
    setUploading(true);
    try {
      const res = await fetch(`${API_URL}/api/teachers/${user.teacher_id}/upload-photo`, {
        method: 'POST', headers: authHeaders, body: formData
      });
      const data = await res.json();
      if (data.success) { setProfile((prev: any) => ({ ...prev, photo: data.photo })); showMsg('Photo updated'); }
      else showMsg(data.error || 'Upload failed');
    } finally { setUploading(false); }
  };

  const fullName = profile ? `${profile.first_name || ''} ${profile.middle_name ? profile.middle_name + ' ' : ''}${profile.last_name || ''}`.trim() : user?.displayName || '';

  const getTeacherPhotoSrc = () => {
    if (!profile?.photo) return '';
    const p = profile.photo;
    if (p.startsWith('http')) return p;
    if (p.startsWith('/')) return `${API_URL}${p}`;
    return `${API_URL}/uploads/teachers/${p}`;
  };

  const getTeacherPlaceholderPhoto = () => {
    const key = (profile?.gender || '').toLowerCase().trim();
    return ['female', 'f', 'girl', 'woman', 'women'].includes(key)
      ? '/assets/Employee-Female-Icon.png'
      : '/assets/Employee-Male-Icon.png';
  };

  if (loading) return <Spinner container size="lg" text="Loading profile..." />;

  const TABS = ['profile', 'professional', 'payroll', 'documents'];

  return (
    <div style={{ background: '#f8fafc', minHeight: '100vh', fontFamily: '"IBM Plex Sans",Outfit,Inter,sans-serif', padding: 24 }}>

      {/* Toast message */}
      {msg && (
        <div style={{ position: 'fixed', top: 80, right: 20, zIndex: 9999, padding: '10px 18px', background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 8, color: '#16a34a', fontSize: 13, fontWeight: 500, boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}>
          {msg}
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '300px 1fr', gap: 24 }}>

        {/* ── LEFT: Profile hero ──────────────────────────────────────────── */}
        <div style={{ background: '#fff', borderRadius: 16, border: '1px solid #e2e8f0', overflow: 'hidden', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)', alignSelf: 'start' }}>
          <div style={{ height: 90, background: 'linear-gradient(135deg, var(--primary) 0%, #007f98 100%)' }} />
          <div style={{ padding: '0 20px 24px', marginTop: -45, textAlign: 'center' }}>
            {/* Photo */}
            <div
              style={{ width: 90, height: 90, borderRadius: '50%', border: '4px solid #fff', boxShadow: '0 4px 10px rgba(0,0,0,0.1)', margin: '0 auto', background: '#f1f5f9', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative', cursor: 'pointer' }}
              onClick={() => fileInputRef.current?.click()}
              title="Click to change photo"
            >
              {uploading ? (
                <div style={{ animation: 'spin 1s linear infinite' }}><TrendingUp size={22} color="var(--primary)" /></div>
              ) : getTeacherPhotoSrc() ? (
                <>
                  <img
                    src={getTeacherPhotoSrc()}
                    alt="Profile"
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    onError={(e) => {
                      const target = e.currentTarget as HTMLImageElement;
                      target.onerror = null;
                      target.src = getTeacherPlaceholderPhoto();
                    }}
                  />
                  <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: 0, transition: '0.2s' }}
                    onMouseEnter={e => (e.currentTarget.style.opacity = '1')}
                    onMouseLeave={e => (e.currentTarget.style.opacity = '0')}>
                    <Camera size={22} color="#fff" />
                  </div>
                </>
              ) : (
                <img
                  src={getTeacherPlaceholderPhoto()}
                  alt="Teacher placeholder"
                  style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: 0.9 }}
                />
              )}
            </div>
            <input type="file" ref={fileInputRef} style={{ display: 'none' }} accept="image/*" onChange={handlePhotoUpload} />

            <h2 style={{ marginTop: 14, fontSize: 18, fontWeight: 700, color: '#1e293b', marginBottom: 4 }}>{fullName}</h2>
            <div style={{ fontSize: 12, color: '#64748b', marginBottom: 10 }}>Code: {profile?.employee_code || profile?.id}</div>
            <div style={{ display: 'inline-block', padding: '4px 12px', borderRadius: 20, background: '#ecfdf5', color: '#059669', fontSize: 11, fontWeight: 700, textTransform: 'uppercase' }}>
              {profile?.status || 'Active'}
            </div>
            {user?.role === 'coordinator' && (
              <div style={{ display: 'inline-block', marginLeft: 6, padding: '4px 12px', borderRadius: 20, background: '#e0f2fe', color: 'var(--primary)', fontSize: 11, fontWeight: 700 }}>
                Coordinator
              </div>
            )}

            <div style={{ borderTop: '1px solid #f1f5f9', marginTop: 18, paddingTop: 18, textAlign: 'left', display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '13px', color: '#475569' }}>
                <Briefcase size={15} /> <strong>{profile?.designation || 'Not Set'}</strong>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '13px', color: '#475569' }}>
                <Award size={15} /> Dept: <strong>{profile?.department || 'General'}</strong>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '13px', color: '#475569' }}>
                <Calendar size={15} /> Joined: <strong>{profile?.join_date || 'N/A'}</strong>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '13px', color: '#475569' }}>
                <Phone size={15} /> <strong>{profile?.contact_no || '—'}</strong>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '13px', color: '#475569' }}>
                <Mail size={15} /> <strong>{profile?.email || profile?.personal_email || '—'}</strong>
              </div>
            </div>
          </div>
        </div>

        {/* ── RIGHT: Tabs + Sections ──────────────────────────────────────── */}
        <div>
          {/* Stat cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 16, marginBottom: 20 }}>
            {[
              { icon: Clock, label: 'Leave Balance', value: 'N/A', color: '#3b82f6' },
              { icon: TrendingUp, label: 'Service Status', value: profile?.status ? profile.status.charAt(0).toUpperCase() + profile.status.slice(1) : 'Active', color: '#8b5cf6' },
              { icon: CreditCard, label: 'Payroll Status', value: profile?.bank_acc_no ? 'Verified' : 'Pending', color: '#f59e0b' },
            ].map(({ icon: Icon, label, value, color }) => (
              <div key={label} style={{ background: '#fff', padding: 18, borderRadius: 12, border: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', gap: 14, boxShadow: '0 2px 6px rgba(0,0,0,0.04)' }}>
                <div style={{ width: 44, height: 44, borderRadius: 10, background: `${color}18`, color, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Icon size={22} />
                </div>
                <div>
                  <div style={{ fontSize: 12, color: '#64748b', fontWeight: 500 }}>{label}</div>
                  <div style={{ fontSize: 18, fontWeight: 700, color: '#1e293b' }}>{value}</div>
                </div>
              </div>
            ))}
          </div>

          {/* Tab bar */}
          <div style={{ background: '#fff', borderRadius: '12px 12px 0 0', border: '1px solid #e2e8f0', borderBottom: 'none', display: 'flex' }}>
            {TABS.map(tab => (
              <button key={tab} onClick={() => setActiveTab(tab)}
                style={{ padding: '14px 22px', fontSize: 13, fontWeight: 600, color: activeTab === tab ? 'var(--primary)' : '#64748b', background: 'none', border: 'none', borderBottom: activeTab === tab ? '2px solid var(--primary)' : '2px solid transparent', textTransform: 'capitalize', cursor: 'pointer' }}>
                {tab}
              </button>
            ))}
          </div>

          {/* Tab content */}
          <div style={{ background: '#fff', borderRadius: '0 0 12px 12px', border: '1px solid #e2e8f0', padding: 24, display: 'flex', flexDirection: 'column', gap: 20 }}>

            {/* PROFILE TAB */}
            {activeTab === 'profile' && (
              <>
                <EditableSection title="Personal Details" icon={<User size={15} />} onSave={draft => handleSaveSection(draft, 'personal')} saving={saving}>
                  {(editing, onChange) => {
                    const d: Record<string, string> = {};
                    const val = (f: string) => editing && d[f] !== undefined ? d[f] : (profile?.[f] || '');
                    const change = (f: string, v: string) => { d[f] = v; onChange(f, v); };
                    return (
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 30px' }}>
                        {[
                          ['Gender', 'gender'], ['Date of Birth (AD)', 'dob_ad'],
                          ['Date of Birth (BS)', 'dob_bs'], ['Marital Status', 'marital_status'],
                          ['Blood Group', 'blood_group'], ['Nationality', 'nationality'], ['Religion', 'religion'],
                        ].map(([lbl, f]) => <FieldRow key={f} label={lbl} value={profile?.[f] || ''} field={f} editing={editing} onChange={onChange} />)}
                      </div>
                    );
                  }}
                </EditableSection>

                <EditableSection title="Contact Information" icon={<Phone size={15} />} onSave={draft => handleSaveSection(draft, 'personal')} saving={saving}>
                  {(editing, onChange) => (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 30px' }}>
                      {[
                        ['Mobile No', 'contact_no'], ['Alt Contact', 'alt_contact'],
                        ['Personal Email', 'personal_email'], ['Office Email', 'office_email'],
                        ['Permanent Address', 'perm_address'], ['Temporary Address', 'temp_address'],
                      ].map(([lbl, f]) => <FieldRow key={f} label={lbl} value={profile?.[f] || ''} field={f} editing={editing} onChange={onChange} />)}
                    </div>
                  )}
                </EditableSection>

                <EditableSection title="Emergency Contact" icon={<Phone size={15} />} onSave={draft => handleSaveSection(draft, 'personal')} saving={saving}>
                  {(editing, onChange) => (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 30px' }}>
                      {[
                        ['Name', 'emerg_name'], ['Relation', 'emerg_rel'],
                        ['Phone', 'emerg_phone'], ['Address', 'emerg_addr'],
                      ].map(([lbl, f]) => <FieldRow key={f} label={lbl} value={profile?.[f] || ''} field={f} editing={editing} onChange={onChange} />)}
                    </div>
                  )}
                </EditableSection>
              </>
            )}

            {/* PROFESSIONAL TAB */}
            {activeTab === 'professional' && (
              <>
                <EditableSection title="Education & Qualifications" icon={<Award size={15} />} onSave={draft => handleSaveSection(draft, 'personal')} saving={saving}>
                  {(editing, onChange) => (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 30px' }}>
                      {[
                        ['Highest Qualification', 'qualification'], ['Level', 'level'],
                        ['Category', 'category'], ['Teaching Staff', 'is_teaching'],
                      ].map(([lbl, f]) => <FieldRow key={f} label={lbl} value={profile?.[f] || ''} field={f} editing={editing} onChange={onChange} />)}
                    </div>
                  )}
                </EditableSection>

                {/* Official Details */}
                <EditableSection title="Official Details" icon={<Briefcase size={15} />} onSave={draft => handleSaveSection(draft, 'official')} saving={saving}>
                  {(editing, onChange) => (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 30px' }}>
                      {[
                        ['Employee Code', 'employee_code'], ['Designation', 'designation'],
                        ['Department', 'department'], ['Date of Joining', 'join_date'],
                        ['Status', 'status'],
                      ].map(([lbl, f]) => <FieldRow key={f} label={lbl} value={profile?.[f] || ''} field={f} editing={editing} onChange={onChange} />)}
                    </div>
                  )}
                </EditableSection>
              </>
            )}

            {/* PAYROLL TAB */}
            {activeTab === 'payroll' && (
              <>
                <EditableSection title="Identification Numbers" icon={<CreditCard size={15} />} onSave={draft => handleSaveSection(draft, 'personal')} saving={saving}>
                  {(editing, onChange) => (
                    <div>
                      {[
                        ['PAN Number', 'pan_id'], ['Citizenship No', 'citizenship_no'],
                      ].map(([lbl, f]) => <FieldRow key={f} label={lbl} value={profile?.[f] || ''} field={f} editing={editing} onChange={onChange} />)}
                    </div>
                  )}
                </EditableSection>

                <EditableSection title="Banking Information" icon={<CreditCard size={15} />} onSave={draft => handleSaveSection(draft, 'personal')} saving={saving}>
                  {(editing, onChange) => (
                    <div>
                      {[
                        ['Bank Name', 'bank_name'], ['Branch', 'bank_branch'],
                        ['Account Name', 'bank_acc_name'], ['Account Number', 'bank_acc_no'],
                      ].map(([lbl, f]) => <FieldRow key={f} label={lbl} value={profile?.[f] || ''} field={f} editing={editing} onChange={onChange} />)}
                    </div>
                  )}
                </EditableSection>
              </>
            )}

            {/* DOCUMENTS TAB — VIEW ONLY */}
            {activeTab === 'documents' && (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                  <h4 style={{ margin: 0, fontSize: '14.5px', fontWeight: 700, color: '#1e293b' }}>Uploaded Documents</h4>
                  <span style={{ fontSize: '11px', color: '#94a3b8', background: '#f1f5f9', padding: '3px 8px', borderRadius: 20 }}>View only</span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))', gap: 16 }}>
                  {[
                    { key: 'photo', label: 'Profile Photo', color: 'var(--primary)' },
                    { key: 'signature', label: 'Signature', color: '#059669' },
                    { key: 'citizenshipPhoto', label: 'Citizenship', color: '#8b5cf6' },
                    { key: 'panPhoto', label: 'PAN', color: '#f59e0b' },
                    { key: 'licensePhoto', label: 'License', color: '#ec4899' },
                    { key: 'nationalIdPhoto', label: 'National ID', color: '#ef4444' },
                  ].filter(d => profile?.[d.key] && !profile[d.key].includes('undefined') && !profile[d.key].includes('null'))
                    .map(doc => (
                      <div key={doc.key} style={{ padding: 14, border: '1px solid #e2e8f0', borderRadius: 10, textAlign: 'center' }}>
                        <FileText size={30} color={doc.color} style={{ marginBottom: 8 }} />
                        <div style={{ fontSize: 11, fontWeight: 600, color: '#475569', marginBottom: 8 }}>{doc.label}</div>
                        <button type="button"
                          onClick={() => { const url = profile[doc.key].startsWith('http') ? profile[doc.key] : `${API_URL}${profile[doc.key]}`; setPreviewDoc({ url, label: doc.label }); }}
                          style={{ background: 'none', border: 'none', color: 'var(--primary)', fontSize: 11, fontWeight: 700, textDecoration: 'underline', cursor: 'pointer' }}>
                          Preview
                        </button>
                      </div>
                    ))}
                  {!profile?.photo && !profile?.signature && !profile?.citizenshipPhoto && !profile?.panPhoto && (
                    <div style={{ gridColumn: '1/-1', textAlign: 'center', padding: '40px', color: '#94a3b8', fontSize: 13 }}>
                      No documents uploaded yet.
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Document preview modal */}
      {previewDoc && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 1100, display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(2px)' }} onClick={() => setPreviewDoc(null)}>
          <div style={{ background: '#fff', borderRadius: 12, width: 800, maxWidth: '95vw', height: '80vh', display: 'flex', flexDirection: 'column', overflow: 'hidden', boxShadow: '0 20px 40px rgba(0,0,0,0.2)' }} onClick={e => e.stopPropagation()}>
            <div style={{ padding: '14px 20px', borderBottom: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: '#1e293b' }}>{previewDoc.label}</h3>
              <button onClick={() => setPreviewDoc(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8', padding: 4 }}><X size={16} /></button>
            </div>
            <div style={{ flex: 1, padding: 16, background: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
              {/\.(jpg|jpeg|png|gif|webp|bmp)$/i.test(previewDoc.url)
                ? <img src={previewDoc.url} alt={previewDoc.label} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', borderRadius: 4 }} />
                : <iframe src={previewDoc.url} title={previewDoc.label} style={{ width: '100%', height: '100%', border: 'none', borderRadius: 4 }} />
              }
            </div>
          </div>
        </div>
      )}

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
};

// ── Change Password Page ──────────────────────────────────────────────────────
export const TeacherChangePasswordPage: React.FC = () => {
  const { token } = useTeacher();
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [msg, setMsg] = useState({ text: '', type: '' });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.newPassword !== form.confirmPassword) { setMsg({ text: 'New passwords do not match', type: 'error' }); return; }
    if (form.newPassword.length < 4) { setMsg({ text: 'Password must be at least 4 characters', type: 'error' }); return; }
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/auth/change-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ currentPassword: form.currentPassword, newPassword: form.newPassword })
      });
      const data = await res.json();
      if (res.ok) { setMsg({ text: 'Password changed successfully!', type: 'success' }); setForm({ currentPassword: '', newPassword: '', confirmPassword: '' }); }
      else setMsg({ text: data.error || 'Failed to change password', type: 'error' });
    } finally { setLoading(false); }
  };

  return (
    <div style={{ padding: 'var(--page-padding)', fontFamily: 'Outfit,Inter,sans-serif', maxWidth: 480 }}>
      <h2 style={{ margin: '0 0 1.75rem', fontSize: '1.35rem', fontWeight: 700, color: '#1e293b' }}>Change Password</h2>
      {msg.text && (
        <div style={{ marginBottom: '1rem', padding: '0.75rem 1rem', borderRadius: 8, background: msg.type === 'error' ? '#fef2f2' : '#f0fdf4', color: msg.type === 'error' ? '#dc2626' : '#16a34a', border: `1px solid ${msg.type === 'error' ? '#fee2e2' : '#bbf7d0'}`, fontSize: '0.875rem' }}>
          {msg.text}
        </div>
      )}
      <div style={{ background: 'white', borderRadius: 12, border: '1px solid #e2e8f0', padding: '1.75rem', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {[
            { key: 'currentPassword', label: 'Current Password' },
            { key: 'newPassword', label: 'New Password' },
            { key: 'confirmPassword', label: 'Confirm New Password' },
          ].map(({ key, label }) => (
            <div key={key}>
              <label style={{ fontSize: '0.8rem', fontWeight: 500, color: '#475569', display: 'block', marginBottom: '0.3rem' }}>{label}</label>
              <input type="password" value={(form as any)[key]} onChange={e => setForm(prev => ({ ...prev, [key]: e.target.value }))} required
                style={{ width: '100%', height: 38, border: '1px solid #cbd5e1', borderRadius: 8, padding: '0 0.75rem', fontSize: '0.9rem', fontFamily: 'inherit', boxSizing: 'border-box' }} />
            </div>
          ))}
          <button type="submit" disabled={loading}
            style={{ marginTop: '0.5rem', height: 40, background: loading ? '#94a3b8' : 'var(--primary)', color: 'white', border: 'none', borderRadius: 8, fontSize: '0.9rem', fontWeight: 600, cursor: loading ? 'not-allowed' : 'pointer', fontFamily: 'inherit' }}>
            {loading ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      </div>
    </div>
  );
};
