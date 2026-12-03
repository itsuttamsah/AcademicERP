import React, { useState, useEffect, useRef } from 'react';
import { Edit, Trash2 } from 'lucide-react';
import API_URL from '../../../config/api';
import ConfirmModal from '../../../components/ConfirmModal';
import TableControls from '../../../components/TableControls';
import DataTable from '../../../components/DataTable';
import { Spinner } from '../../../components/ui/Spinner';
import '../../../index.css';
import Button from '../../../components/ui/Button';

const CommitteeSetup = () => {
  const [isListView, setIsListView] = useState(true);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [formData, setFormData] = useState({
    name: '', designation: '', department: '', qualification: '', order_no: 1, image_url: '',
    facebook: '', facebook_show: 1,
    instagram: '', instagram_show: 1,
    twitter: '', twitter_show: 1,
    linkedin: '', linkedin_show: 1,
    youtube: '', youtube_show: 1,
    gmail: '', gmail_show: 1,
  });
  const [imageFile, setImageFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [editingId, setEditingId] = useState(null);

  // Page Info (Hero Section)
  const pageSlug = 'committee';
  const [pageInfo, setPageInfo] = useState({ title: '', hero_image: '' });
  const [heroFile, setHeroFile] = useState(null);
  const [heroPreview, setHeroPreview] = useState(null);
  const [updatingPage, setUpdatingPage] = useState(false);

  const [search, setSearch] = useState('');
  const [modal, setModal] = useState({ show: false, type: 'success', title: '', message: '' });

  // Employee linking
  const [employees, setEmployees] = useState([]);
  const [empSearch, setEmpSearch] = useState('');
  const [showEmpDropdown, setShowEmpDropdown] = useState(false);
  const empDropdownRef = useRef(null);

  const fetchMembers = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_URL}/api/website/pages/committee-members`, { headers: (localStorage.getItem('erp_token') || localStorage.getItem('token')) ? { Authorization: `Bearer ${localStorage.getItem('erp_token') || localStorage.getItem('token')}` } : {} });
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

  const fetchEmployees = async () => {
    try {
      const token = localStorage.getItem('erp_token');
      const res = await fetch(`${API_URL}/api/teachers`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setEmployees(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error('Failed to fetch employees:', err);
    }
  };

  useEffect(() => { fetchMembers(); loadPageInfo(); fetchEmployees(); }, []);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClick = (e) => {
      if (empDropdownRef.current && !empDropdownRef.current.contains(e.target)) {
        setShowEmpDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const handleSelectEmployee = (emp) => {
    const fullName = emp.first_name
      ? `${emp.first_name} ${emp.middle_name || ''} ${emp.last_name || ''}`.replace(/\s+/g, ' ').trim()
      : emp.name || '';
    setFormData(prev => ({
      ...prev,
      name: fullName,
      designation: emp.designation || prev.designation,
      department: emp.department || prev.department,
      qualification: emp.qualification || prev.qualification,
    }));
    // Auto-load photo if available
    if (emp.photo) {
      setPreviewUrl(emp.photo.startsWith('http') ? emp.photo : `${API_URL}${emp.photo}`);
    }
    setEmpSearch('');
    setShowEmpDropdown(false);
  };

  const filteredEmployees = employees.filter(e => {
    const name = e.first_name
      ? `${e.first_name} ${e.middle_name || ''} ${e.last_name || ''}`.toLowerCase()
      : (e.name || '').toLowerCase();
    return name.includes(empSearch.toLowerCase()) || (e.employee_code || '').toLowerCase().includes(empSearch.toLowerCase());
  });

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
    if (!formData.name || !formData.designation) {
      setModal({ show: true, type: 'warning', title: 'Required', message: 'Name and Designation are required.' });
      return;
    }

    setSaving(true);
    const data = new FormData();
    data.append('name', formData.name);
    data.append('designation', formData.designation);
    data.append('department', formData.department);
    data.append('qualification', formData.qualification);
    data.append('order_no', formData.order_no);
    data.append('facebook', formData.facebook || '');
    data.append('instagram', formData.instagram || '');
    data.append('twitter', formData.twitter || '');
    data.append('linkedin', formData.linkedin || '');
    data.append('youtube', formData.youtube || '');
    data.append('gmail', formData.gmail || '');
    data.append('facebook_show', formData.facebook_show ? 1 : 0);
    data.append('instagram_show', formData.instagram_show ? 1 : 0);
    data.append('twitter_show', formData.twitter_show ? 1 : 0);
    data.append('linkedin_show', formData.linkedin_show ? 1 : 0);
    data.append('youtube_show', formData.youtube_show ? 1 : 0);
    data.append('gmail_show', formData.gmail_show ? 1 : 0);
    if (imageFile) data.append('image', imageFile);

    try {
      const token = localStorage.getItem('erp_token');
      const url = editingId ? `${API_URL}/api/website/pages/committee-members/${editingId}` : `${API_URL}/api/website/pages/committee-members`;
      const method = editingId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Authorization': `Bearer ${token}` },
        body: data
      });

      if (res.ok) {
        setModal({ show: true, type: 'success', title: 'Success', message: 'Committee member saved!' });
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
      name: m.name, designation: m.designation, department: m.department || '',
      qualification: m.qualification || '', order_no: m.order_no, image_url: m.image_url,
      facebook: m.facebook || '', facebook_show: m.facebook_show ?? 1,
      instagram: m.instagram || '', instagram_show: m.instagram_show ?? 1,
      twitter: m.twitter || '', twitter_show: m.twitter_show ?? 1,
      linkedin: m.linkedin || '', linkedin_show: m.linkedin_show ?? 1,
      youtube: m.youtube || '', youtube_show: m.youtube_show ?? 1,
      gmail: m.gmail || '', gmail_show: m.gmail_show ?? 1,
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
          await fetch(`${API_URL}/api/website/pages/committee-members/${m.id}`, {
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
      name: '', designation: '', department: '', qualification: '',
      order_no: members.length + 1, image_url: '',
      facebook: '', facebook_show: 1, instagram: '', instagram_show: 1,
      twitter: '', twitter_show: 1, linkedin: '', linkedin_show: 1,
      youtube: '', youtube_show: 1, gmail: '', gmail_show: 1,
    });
    setImageFile(null);
    setPreviewUrl(null);
  };

  const columns = [
    { key: 'order_no', label: 'ORDER', align: 'center', width: 80 },
    { key: 'name', label: 'NAME', align: 'left' },
    { key: 'designation', label: 'DESIGNATION', align: 'left' },
    { key: 'department', label: 'DEPARTMENT', align: 'left' },
  ];

  const filteredMembers = members.filter(m =>
    `${m.name || ''} ${m.designation || ''} ${m.department || ''}`.toLowerCase().includes((search || '').toLowerCase())
  );

  if (loading && members.length === 0) return <Spinner text="Loading committee members..." container />;

  // Social media icons data (reused in form)
  const socialPlatforms = [
    { no: 1, key: 'facebook', label: 'Facebook', icon: <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="#1877f2"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg> },
    { no: 2, key: 'instagram', label: 'Instagram', icon: <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24"><defs><linearGradient id="igt" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stopColor="#f09433"/><stop offset="50%" stopColor="#dc2743"/><stop offset="100%" stopColor="#bc1888"/></linearGradient></defs><path fill="url(#igt)" d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z"/></svg> },
    { no: 3, key: 'twitter', label: 'Twitter', icon: <svg xmlns="http://www.w3.org/2000/svg" width="26" height="26" viewBox="0 0 24 24" fill="#1da1f2"><path d="M23.953 4.57a10 10 0 01-2.825.775 4.958 4.958 0 002.163-2.723c-.951.555-2.005.959-3.127 1.184a4.92 4.92 0 00-8.384 4.482C7.69 8.095 4.067 6.13 1.64 3.162a4.822 4.822 0 00-.666 2.475c0 1.71.87 3.213 2.188 4.096a4.904 4.904 0 01-2.228-.616v.06a4.923 4.923 0 003.946 4.827 4.996 4.996 0 01-2.212.085 4.936 4.936 0 004.604 3.417 9.867 9.867 0 01-6.102 2.105c-.39 0-.779-.023-1.17-.067a13.995 13.995 0 007.557 2.209c9.053 0 13.998-7.496 13.998-13.985 0-.21 0-.42-.015-.63A9.935 9.935 0 0024 4.59z"/></svg> },
    { no: 4, key: 'linkedin', label: 'Linkedin', icon: <svg xmlns="http://www.w3.org/2000/svg" width="26" height="26" viewBox="0 0 24 24" fill="#0077b5"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.225 0h.003z"/></svg> },
    { no: 5, key: 'youtube', label: 'Youtube', icon: <svg xmlns="http://www.w3.org/2000/svg" width="30" height="22" viewBox="0 0 24 24" fill="#ff0000"><path d="M23.495 6.205a3.007 3.007 0 00-2.088-2.088c-1.87-.501-9.396-.501-9.396-.501s-7.507-.01-9.396.501A3.007 3.007 0 00.527 6.205a31.247 31.247 0 00-.522 5.805 31.247 31.247 0 00.522 5.783 3.007 3.007 0 002.088 2.088c1.868.502 9.396.502 9.396.502s7.506 0 9.396-.502a3.007 3.007 0 002.088-2.088 31.247 31.247 0 00.5-5.783 31.247 31.247 0 00-.5-5.805zM9.609 15.601V8.408l6.264 3.602z"/></svg> },
    { no: 6, key: 'gmail', label: 'Gmail', icon: <svg xmlns="http://www.w3.org/2000/svg" width="28" height="22" viewBox="0 0 24 24"><path fill="#EA4335" d="M24 5.457v13.909c0 .904-.732 1.636-1.636 1.636h-3.819V11.73L12 16.64l-6.545-4.91v9.273H1.636A1.636 1.636 0 010 19.366V5.457c0-2.023 2.309-3.178 3.927-1.964L5.455 4.64 12 9.548l6.545-4.91 1.528-1.145C21.69 2.28 24 3.434 24 5.457z"/></svg> },
  ];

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
                placeholder="Banner Title (e.g. Our Management Committee)"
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
            addButtonLabel="+ Add Committee Member"
            onAddClick={() => { resetForm(); setIsListView(false); }}
            searchValue={search}
            onSearchChange={setSearch}
            showEntries={10}
            onEntriesChange={() => {}}
            data={filteredMembers}
            columns={columns}
            title="Committee_List"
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

          {/* LINK EMPLOYEE DROPDOWN */}
          <div style={{ marginBottom: '18px', padding: '12px 16px', background: '#f0f9ff', borderRadius: '6px', border: '1px solid #bae6fd' }} ref={empDropdownRef}>
            <label style={{ fontSize: '11px', fontWeight: '700', color: '#0583ad', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '6px', display: 'block' }}>
              🔗 Link From Employee Record <span style={{ fontWeight: '400', color: '#64748b', textTransform: 'none' }}>(optional — auto-fills fields)</span>
            </label>
            <div style={{ position: 'relative' }}>
              <input
                type="text"
                value={empSearch}
                onChange={e => { setEmpSearch(e.target.value); setShowEmpDropdown(true); }}
                onFocus={() => setShowEmpDropdown(true)}
                placeholder="Search employee by name or ID..."
                style={{ width: '100%', padding: '8px 12px', border: '1px solid var(--gray-border)', borderRadius: '4px', fontSize: '13px', outline: 'none', background: '#fff' }}
              />
              {showEmpDropdown && (
                <div style={{
                  position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 50,
                  background: '#fff', border: '1px solid #e2e8f0', borderRadius: '4px',
                  boxShadow: '0 8px 25px rgba(0,0,0,0.12)', maxHeight: '220px', overflowY: 'auto', marginTop: '2px'
                }}>
                  {filteredEmployees.length === 0 ? (
                    <div style={{ padding: '12px 16px', color: '#94a3b8', fontSize: '12px' }}>No employees found</div>
                  ) : (
                    filteredEmployees.slice(0, 15).map(emp => {
                      const name = emp.first_name
                        ? `${emp.first_name} ${emp.middle_name || ''} ${emp.last_name || ''}`.replace(/\s+/g, ' ').trim()
                        : emp.name || '—';
                      return (
                        <div key={emp.id}
                          onClick={() => handleSelectEmployee(emp)}
                          style={{
                            padding: '8px 14px', cursor: 'pointer', fontSize: '13px',
                            display: 'flex', alignItems: 'center', gap: '10px',
                            borderBottom: '1px solid #f8fafc', transition: 'background 0.15s'
                          }}
                          onMouseEnter={e => e.currentTarget.style.background = '#f0f9ff'}
                          onMouseLeave={e => e.currentTarget.style.background = '#fff'}
                        >
                          <div style={{
                            width: '30px', height: '30px', borderRadius: '50%', background: '#e0f2fe',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            overflow: 'hidden', flexShrink: 0, border: '1px solid #bae6fd'
                          }}>
                            {emp.photo ? (
                              <img src={emp.photo.startsWith('http') ? emp.photo : `${API_URL}${emp.photo}`} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                            ) : (
                              <span style={{ fontSize: '11px', fontWeight: '700', color: '#0583ad' }}>{name.charAt(0)}</span>
                            )}
                          </div>
                          <div>
                            <div style={{ fontWeight: '600', color: '#1e293b' }}>{name}</div>
                            <div style={{ fontSize: '11px', color: '#64748b' }}>
                              {emp.employee_code || emp.employeeCode || ''}{emp.designation ? ` • ${emp.designation}` : ''}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          </div>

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
                  <input type="text" value={formData.designation} onChange={e => setFormData({...formData, designation: e.target.value})} placeholder="e.g. Science Teacher" />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '15px' }}>
                <div className="form-group">
                  <label style={{ fontSize: '12px', fontWeight: '600', color: '#64748b' }}>Department</label>
                  <input type="text" value={formData.department} onChange={e => setFormData({...formData, department: e.target.value})} placeholder="e.g. Teaching Staff" />
                </div>
                <div className="form-group">
                  <label style={{ fontSize: '12px', fontWeight: '600', color: '#64748b' }}>Qualification</label>
                  <input type="text" value={formData.qualification} onChange={e => setFormData({...formData, qualification: e.target.value})} placeholder="e.g. M.Ed" />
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
                onClick={() => document.getElementById('committee-photo-input').click()}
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
                  Upload Photo
                </Button>
                <input id="committee-photo-input" type="file" onChange={e => {
                  const f = e.target.files[0];
                  if(f) { setImageFile(f); setPreviewUrl(URL.createObjectURL(f)); }
                }} accept="image/*" style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer' }} />
              </div>
            </div>
          </div>

          {/* SOCIAL MEDIA TABLE */}
          <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '20px', marginTop: '10px' }}>
            <p style={{ fontSize: '12px', fontWeight: '700', color: '#0583ad', marginBottom: '10px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Social Media Links</p>
            <table className="data-table" style={{ width: '100%' }}>
              <thead>
                <tr>
                  <th style={{ width: '55px' }}>S.NO</th>
                  <th style={{ width: '130px' }}>SOCIAL MEDIA</th>
                  <th style={{ width: '75px', textAlign: 'center' }}>ICONS</th>
                  <th>URL</th>
                  <th style={{ width: '140px', textAlign: 'center' }}>SHOW/HIDE</th>
                </tr>
              </thead>
              <tbody>
                {socialPlatforms.map(({ no, key, label, icon }) => {
                  const isShown = !!formData[`${key}_show`];
                  return (
                    <tr key={key}>
                      <td style={{ color: isShown ? '#0583ad' : '#94a3b8', fontWeight: '600' }}>{no}</td>
                      <td style={{ color: isShown ? '#374151' : '#94a3b8' }}>{label}</td>
                      <td style={{ textAlign: 'center', verticalAlign: 'middle' }}>{icon}</td>
                      <td>
                        <input type="text" value={formData[key] || ''}
                          onChange={e => { const val = e.target.value; setFormData(prev => ({...prev, [key]: val})); }}
                          placeholder={key === 'gmail' ? 'example@gmail.com' : `https://${key}.com/yourprofile`}
                          style={{ width: '100%', padding: '4px 8px', border: '1px solid #d1d5db', borderRadius: '3px', fontSize: '12px', outline: 'none', background: '#fff' }}
                        />
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <div style={{ display: 'inline-flex', borderRadius: '20px', overflow: 'hidden', border: '1px solid #0583ad' }}>
                          <button type="button"
                            onClick={() => setFormData(prev => ({...prev, [`${key}_show`]: 1}))}
                            style={{ padding: '4px 14px', fontSize: '12px', fontWeight: '600', border: 'none', cursor: 'pointer', background: isShown ? '#0583ad' : '#fff', color: isShown ? '#fff' : '#0583ad' }}
                          >Show</button>
                          <button type="button"
                            onClick={() => setFormData(prev => ({...prev, [`${key}_show`]: 0}))}
                            style={{ padding: '4px 14px', fontSize: '12px', fontWeight: '600', border: 'none', cursor: 'pointer', background: !isShown ? '#0583ad' : '#fff', color: !isShown ? '#fff' : '#0583ad' }}
                          >Hide</button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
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

export default CommitteeSetup;
