import React, { useState, useEffect, useRef } from 'react';
import API_URL from '../../../config/api';
import ConfirmModal from '../../../components/ConfirmModal';
import TableControls from '../../../components/TableControls';
import DataTable from '../../../components/DataTable';
import { Spinner } from '../../../components/ui/Spinner';
import '../../../index.css';
import Button from '../../../components/ui/Button';

const GrievanceSetup = () => {
  const [isListView, setIsListView] = useState(true);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [formData, setFormData] = useState({
    name: '', designation: '', qualification: '', contact: '', email: '', department: '', order_no: 1, image_url: ''
  });
  const [imageFile, setImageFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [editingId, setEditingId] = useState(null);

  // Page Info (Hero Section)
  const pageSlug = 'grievance';
  const [pageInfo, setPageInfo] = useState({ title: '', hero_image: '' });
  const [heroFile, setHeroFile] = useState(null);
  const [heroPreview, setHeroPreview] = useState(null);
  const [updatingPage, setUpdatingPage] = useState(false);

  const [search, setSearch] = useState('');
  const [modal, setModal] = useState({ show: false, type: 'success', title: '', message: '' });

  const fetchMembers = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_URL}/api/website/pages/grievance-members`, { headers: (localStorage.getItem('erp_token') || localStorage.getItem('token')) ? { Authorization: `Bearer ${localStorage.getItem('erp_token') || localStorage.getItem('token')}` } : {} });
      if (res.ok) {
        const data = await res.json();
        setMembers(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error('Fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  const loadPageInfo = async () => {
    try {
      const res = await fetch(`${API_URL}/api/website/pages/${pageSlug}`, { headers: (localStorage.getItem('erp_token') || localStorage.getItem('token')) ? { Authorization: `Bearer ${localStorage.getItem('erp_token') || localStorage.getItem('token')}` } : {} });
      if (res.ok) {
        const data = await res.json();
        setPageInfo({ title: data.title || '', hero_image: data.hero_image || '' });
        if (data.hero_image) setHeroPreview(`${API_URL}${data.hero_image}`);
      }
    } catch (err) {}
  };

  useEffect(() => { fetchMembers(); loadPageInfo(); }, []);

  const handleUpdatePageInfo = async () => {
    setUpdatingPage(true);
    const data = new FormData();
    data.append('title', pageInfo.title);
    if (heroFile) data.append('hero_image', heroFile);
    try {
      const token = localStorage.getItem('erp_token');
      const res = await fetch(`${API_URL}/api/website/pages/${pageSlug}`, {
        method: 'PUT',
        headers: { 'Authorization': `Bearer ${token}` },
        body: data
      });
      if (res.ok) {
        setModal({ show: true, type: 'success', title: 'Success', message: 'Hero section updated!' });
        loadPageInfo();
      }
    } catch (err) {
      setModal({ show: true, type: 'danger', title: 'Error', message: 'Failed to update.' });
    } finally {
      setUpdatingPage(false);
    }
  };

  const handleSave = async (e) => {
    if (e) e.preventDefault();
    if (!formData.name || !formData.designation || !formData.contact) {
      setModal({ show: true, type: 'warning', title: 'Required', message: 'Name, Designation and Contact are required.' });
      return;
    }

    setSaving(true);
    const data = new FormData();
    data.append('name', formData.name);
    data.append('designation', formData.designation);
    data.append('qualification', formData.qualification);
    data.append('contact', formData.contact);
    data.append('email', formData.email);
    data.append('department', formData.department);
    data.append('order_no', formData.order_no);
    if (imageFile) data.append('image', imageFile);

    try {
      const token = localStorage.getItem('erp_token');
      const url = editingId ? `${API_URL}/api/website/pages/grievance-members/${editingId}` : `${API_URL}/api/website/pages/grievance-members`;
      const method = editingId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Authorization': `Bearer ${token}` },
        body: data
      });

      if (res.ok) {
        setModal({ show: true, type: 'success', title: 'Success', message: 'Grievance member saved!' });
        setIsListView(true);
        fetchMembers();
        resetForm();
      }
    } catch (err) {
      setModal({ show: true, type: 'danger', title: 'Error', message: 'Network error.' });
    } finally {
      setSaving(false);
    }
  };

  const editMember = (m) => {
    setEditingId(m.id);
    setFormData({
      name: m.name, designation: m.designation, qualification: m.qualification || '',
      contact: m.contact || '', email: m.email || '', department: m.department || '',
      order_no: m.order_no, image_url: m.image_url
    });
    setPreviewUrl(m.image_url ? `${API_URL}${m.image_url}` : null);
    setIsListView(false);
  };

  const deleteMember = async (m) => {
    setModal({
      show: true, type: 'danger', title: 'Delete Member',
      message: `Are you sure you want to delete "${m.name}"?`,
      confirmLabel: 'Delete Now',
      onConfirm: async () => {
        try {
          const token = localStorage.getItem('erp_token');
          await fetch(`${API_URL}/api/website/pages/grievance-members/${m.id}`, {
            method: 'DELETE', headers: { 'Authorization': `Bearer ${token}` }
          });
          fetchMembers();
        } catch (err) { console.error(err); }
        setModal({ ...modal, show: false });
      }
    });
  };

  const resetForm = () => {
    setEditingId(null);
    setFormData({
      name: '', designation: '', qualification: '', contact: '', email: '', department: '',
      order_no: members.length + 1, image_url: ''
    });
    setImageFile(null);
    setPreviewUrl(null);
  };

  const columns = [
    { key: 'order_no', label: 'ORDER', align: 'center', width: 80 },
    { key: 'name', label: 'NAME', align: 'left' },
    { key: 'designation', label: 'DESIGNATION', align: 'left' },
    { key: 'contact', label: 'CONTACT', align: 'left' },
    { key: 'department', label: 'DEPARTMENT', align: 'left' },
  ];

  const filteredMembers = members.filter(m =>
    `${m.name || ''} ${m.designation || ''} ${m.department || ''}`.toLowerCase().includes((search || '').toLowerCase())
  );

  if (loading && members.length === 0) return <Spinner text="Loading grievances..." container />;

  return (
    <div className="module-container" style={{ padding: 0 }}>
      {isListView ? (
        <div>
          <div style={{ background: '#fff', border: '1px solid var(--gray-border, #dce6eb)', borderRadius: '4px', padding: '16px 20px', marginBottom: '20px' }}>
            <h4 style={{ margin: '0 0 12px', fontSize: '12px', fontWeight: '700', color: 'var(--secondary, #0a2f4b)', textTransform: 'uppercase' }}>PAGE HERO BANNER SETUP</h4>
            <div style={{ display: 'flex', gap: '15px', alignItems: 'center' }}>
              <input 
                type="text" 
                value={pageInfo.title} 
                onChange={e => setPageInfo({...pageInfo, title: e.target.value})} 
                placeholder="Banner Title (e.g. Grievance Redressal Team)"
                style={{ flex: 1, height: '36px', border: '1px solid var(--gray-border, #dce6eb)', borderRadius: '4px', padding: '0 12px', fontSize: '13px' }}
              />
              <div style={{ 
                width: '120px', 
                height: '36px', 
                border: '1px solid var(--gray-border, #dce6eb)', 
                borderRadius: '4px',
                background: '#f8fafc',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
                position: 'relative'
              }}>
                {heroPreview ? (
                  <img src={heroPreview} alt="Hero" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
                )}
                <input type="file" onChange={e => {
                  const f = e.target.files[0];
                  if(f) { setHeroFile(f); setHeroPreview(URL.createObjectURL(f)); }
                }} accept="image/*" style={{ position: 'absolute', opacity: 0, cursor: 'pointer', inset: 0 }} />
              </div>
              <Button 
                onClick={handleUpdatePageInfo} 
                variant="primary" 
                style={{ height: '36px', padding: '0 20px', fontWeight: '600' }}
                disabled={updatingPage}
              >
                {updatingPage ? 'Updating...' : 'Update Hero'}
              </Button>
            </div>
          </div>

          <TableControls
            addButtonLabel="+ Add Grievance Member"
            onAddClick={() => { resetForm(); setIsListView(false); }}
            searchValue={search}
            onSearchChange={setSearch}
            showEntries={10}
            onEntriesChange={() => {}}
            data={filteredMembers}
            columns={columns}
            title="Grievance_List"
          />
          <DataTable
            columns={columns}
            rows={filteredMembers}
            onEdit={editMember}
            onDelete={deleteMember}
            totalCount={filteredMembers.length}
          />
        </div>
      ) : (
        <div className="form-section animate-fadeIn" style={{ padding: 0 }}>
          
          <div style={{ display: 'flex', gap: '30px', marginBottom: '20px' }}>
            {/* LEFT INPUTS */}
            <div style={{ flex: 1 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px', marginBottom: '15px' }}>
                <div className="form-group">
                  <label style={{ fontSize: '12px', fontWeight: '600', color: '#64748b' }}>Full Name <span className="req">*</span></label>
                  <input type="text" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} placeholder="e.g. Ram Sharma" />
                </div>
                <div className="form-group">
                  <label style={{ fontSize: '12px', fontWeight: '600', color: '#64748b' }}>Designation <span className="req">*</span></label>
                  <input type="text" value={formData.designation} onChange={e => setFormData({...formData, designation: e.target.value})} placeholder="e.g. Coordinator" />
                </div>
              </div>
              
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px', marginBottom: '15px' }}>
                <div className="form-group">
                  <label style={{ fontSize: '12px', fontWeight: '600', color: '#64748b' }}>Qualification</label>
                  <input type="text" value={formData.qualification} onChange={e => setFormData({...formData, qualification: e.target.value})} placeholder="e.g. M.Ed" />
                </div>
                <div className="form-group">
                  <label style={{ fontSize: '12px', fontWeight: '600', color: '#64748b' }}>Contact <span className="req">*</span></label>
                  <input type="text" value={formData.contact} onChange={e => setFormData({...formData, contact: e.target.value})} placeholder="e.g. 9800000000" />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 100px', gap: '15px' }}>
                <div className="form-group">
                  <label style={{ fontSize: '12px', fontWeight: '600', color: '#64748b' }}>Email</label>
                  <input type="email" value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} placeholder="e.g. test@example.com" />
                </div>
                <div className="form-group">
                  <label style={{ fontSize: '12px', fontWeight: '600', color: '#64748b' }}>Department</label>
                  <input type="text" value={formData.department} onChange={e => setFormData({...formData, department: e.target.value})} placeholder="e.g. Administration" />
                </div>
                <div className="form-group">
                  <label style={{ fontSize: '12px', fontWeight: '600', color: '#64748b' }}>Order No.</label>
                  <input type="number" value={formData.order_no} onChange={e => setFormData({...formData, order_no: e.target.value})} />
                </div>
              </div>
            </div>

            {/* RIGHT PHOTO */}
            <div style={{ width: '150px', textAlign: 'center' }}>
              <div style={{ width: '100%', height: '140px', border: '1px solid var(--gray-border)', background: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', marginBottom: '10px', cursor: 'pointer' }}
                onClick={() => document.getElementById('grievance-photo-input').click()}
              >
                {previewUrl ? (
                  <img src={previewUrl} alt="Preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  <div style={{ color: '#94a3b8', fontSize: '10px' }}>NO PHOTO</div>
                )}
              </div>
              <div style={{ position: 'relative' }}>
                <Button variant="outline" style={{ width: '100%', padding: '6px', fontSize: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '5px', cursor: 'pointer' }}>
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
                  Upload Photo*
                </Button>
                <input id="grievance-photo-input" type="file" onChange={e => {
                  const f = e.target.files[0];
                  if(f) { setImageFile(f); setPreviewUrl(URL.createObjectURL(f)); }
                }} accept="image/*" style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer' }} />
              </div>
            </div>
          </div>

          <div className="form-btn-row" style={{ justifyContent: 'center', gap: '12px', marginTop: '30px', paddingTop: '20px', borderTop: '1px solid #f1f5f9' }}>
            <button onClick={() => setIsListView(true)} className="btn btn-success">Back To List</button>
            <Button onClick={resetForm} variant="outline">Reset</Button>
            <Button onClick={handleSave} variant="primary" disabled={saving}>
              {saving ? 'Saving...' : (editingId ? 'Modify' : 'Save')}
            </Button>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={modal.show}
        onClose={() => setModal({ ...modal, show: false })}
        onConfirm={modal.onConfirm || (() => setModal({ ...modal, show: false }))}
        title={modal.title}
        message={modal.message}
        type={modal.type}
        confirmLabel={modal.confirmLabel || "Okay"}
        cancelLabel={modal.onConfirm ? "Cancel" : ""}
      />
    </div>
  );
};

export default GrievanceSetup;
