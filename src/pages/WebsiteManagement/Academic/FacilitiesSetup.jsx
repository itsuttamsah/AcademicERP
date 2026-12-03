import React, { useState, useEffect, useRef } from 'react';
import DOMPurify from 'dompurify';
import JoditEditor from 'jodit-react';
import API_URL from '../../../config/api';
import AlertModal from '../../../components/AlertModal';
import TableControls from '../../../components/TableControls';
import DataTable from '../../../components/DataTable';
import { useEditorConfig, useMinimalEditorConfig } from '../../../utils/editorConfig';
import '../../../index.css';
import Button from '../../../components/ui/Button';

const FacilitiesSetup = () => {
  const [isListView, setIsListView] = useState(true);
  const [facilities, setFacilities] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const editor = useRef(null);

  const [formData, setFormData] = useState({
    heading: '', description: '', order_no: 0, image_url: ''
  });
  const [imageFile, setImageFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [editingId, setEditingId] = useState(null);

  const pageSlug = 'facilities';
  const [pageInfo, setPageInfo] = useState({ title: '', hero_image: '' });
  const [heroFile, setHeroFile] = useState(null);
  const [heroPreview, setHeroPreview] = useState(null);
  const [updatingPage, setUpdatingPage] = useState(false);

  const [search, setSearch] = useState('');
  const [modal, setModal] = useState({ show: false, type: 'success', title: '', message: '' });

  const editorConfig = useEditorConfig('Start typing details here...', 400);
  const minimalConfig = useMinimalEditorConfig('Brief summary...', 120);

  const fetchFacilities = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_URL}/api/website/pages/facilities-list`, { headers: (localStorage.getItem('erp_token') || localStorage.getItem('token')) ? { Authorization: `Bearer ${localStorage.getItem('erp_token') || localStorage.getItem('token')}` } : {} });
      if (res.ok) {
        const data = await res.json();
        setFacilities(Array.isArray(data) ? data : []);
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

  useEffect(() => { fetchFacilities(); loadPageInfo(); }, []);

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
    } catch (err) {} finally {
      setUpdatingPage(false);
    }
  };

  const handleSave = async (e) => {
    if (e) e.preventDefault();
    if (!formData.heading) {
      setModal({ show: true, type: 'warning', title: 'Required', message: 'Heading is required.' });
      return;
    }

    setSaving(true);
    const data = new FormData();
    data.append('heading', formData.heading);
    data.append('description', formData.description);
    data.append('order_no', formData.order_no);
    if (imageFile) data.append('image', imageFile);

    try {
      const token = localStorage.getItem('erp_token');
      const url = editingId ? `${API_URL}/api/website/pages/facilities-list/${editingId}` : `${API_URL}/api/website/pages/facilities-list`;
      const method = editingId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Authorization': `Bearer ${token}` },
        body: data
      });

      if (res.ok) {
        setModal({ show: true, type: 'success', title: 'Success', message: 'Facility saved successfully!' });
        setIsListView(true);
        fetchFacilities();
        resetForm();
      }
    } catch (err) {} finally {
      setSaving(false);
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setFormData({
      heading: '', description: '',
      order_no: facilities.length + 1, image_url: ''
    });
    setImageFile(null);
    setPreviewUrl(null);
  };

  const editFacility = (f) => {
    setEditingId(f.id);
    setFormData({
      heading: f.heading, description: f.description || '',
      order_no: f.order_no, image_url: f.image_url
    });
    setPreviewUrl(f.image_url ? `${API_URL}${f.image_url}` : null);
    setIsListView(false);
  };

  const deleteFacility = async (f) => {
    setModal({
      show: true, type: 'danger', title: 'Delete Facility',
      message: `Are you sure you want to delete "${f.heading}"?`,
      onConfirm: async () => {
        try {
          const token = localStorage.getItem('erp_token');
          await fetch(`${API_URL}/api/website/pages/facilities-list/${f.id}`, {
            method: 'DELETE', headers: { 'Authorization': `Bearer ${token}` }
          });
          fetchFacilities();
        } catch (err) {}
      }
    });
  };

  const columns = [
    { key: 'order_no', label: 'ORDER', align: 'center', width: 80 },
    { key: 'image_url', label: 'PHOTO', align: 'center', width: 100, render: row => (
      <div style={{ width: '40px', height: '40px', borderRadius: '4px', overflow: 'hidden', margin: '0 auto', border: '1px solid #e2e8f0' }}>
        {row.image_url ? <img src={`${API_URL}${row.image_url}`} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <div style={{ background: '#f1f5f9', height: '100%' }} />}
      </div>
    )},
    { key: 'heading', label: 'FACILITY HEADING', align: 'left', width: 250 },
    { key: 'description', label: 'PREVIEW', align: 'left', render: row => <div style={{ fontSize: '12px', color: '#64748b', maxHeight: '40px', overflow: 'hidden' }} dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(row.description || '-') }} /> },
  ];

  const filtered = facilities.filter(f =>
    `${f.heading || ''} ${f.description || ''}`.toLowerCase().includes((search || '').toLowerCase())
  );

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
                placeholder="Banner Title (e.g. Services & Facilities)"
                style={{ flex: 1, height: '36px', border: '1px solid var(--gray-border)', borderRadius: '4px', padding: '0 12px', fontSize: '13px' }}
              />
              <div style={{ 
                width: '120px', 
                height: '36px', 
                border: '1px solid var(--gray-border)', 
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
                style={{ height: '36px', padding: '0 20px' }}
                disabled={updatingPage}
              >
                {updatingPage ? 'Updating...' : 'Update Hero'}
              </Button>
            </div>
          </div>

          <TableControls
            addButtonLabel="+ Add Services & Facilities"
            onAddClick={() => { resetForm(); setIsListView(false); }}
            searchValue={search}
            onSearchChange={setSearch}
            showEntries={10}
            onEntriesChange={() => {}}
            data={filtered}
            columns={columns}
            title="Facilities_List"
          />
          <DataTable
            columns={columns}
            rows={filtered}
            onEdit={editFacility}
            onDelete={deleteFacility}
            totalCount={filtered.length}
          />
        </div>
      ) : (
        <div className="form-section animate-fadeIn" style={{ padding: 0 }}>
          <form onSubmit={handleSave}>
            <div className="form-row" style={{ gap: '20px', marginBottom: '20px' }}>
              <div className="form-group" style={{ flex: 3 }}>
                <label style={{ fontWeight: '600', color: '#475569' }}>Heading <span className="req">*</span></label>
                <input 
                  type="text" 
                  value={formData.heading} 
                  onChange={e => setFormData({...formData, heading: e.target.value})} 
                  placeholder="e.g. Modern Computer Laboratory" 
                />
              </div>
              <div className="form-group" style={{ flex: 1 }}>
                <label style={{ fontWeight: '600', color: '#475569' }}>Order No.</label>
                <input 
                  type="number" 
                  value={formData.order_no} 
                  onChange={e => setFormData({...formData, order_no: e.target.value})} 
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '3fr 1fr', gap: '30px', marginBottom: '30px' }}>
              <div className="form-group">
                <label style={{ fontWeight: '600', color: '#475569', marginBottom: '10px', display: 'block' }}>Description & Details</label>
                <div style={{ border: '1px solid #e2e8f0', borderRadius: '8px', overflow: 'hidden', boxShadow: '0 1px 2px rgba(0,0,0,0.05)' }}>
                  <JoditEditor
                    ref={editor}
                    value={formData.description}
                    config={editorConfig}
                    onBlur={newContent => setFormData({...formData, description: newContent})}
                  />
                </div>
              </div>

              <div className="form-group">
                <label style={{ fontWeight: '600', color: '#475569', marginBottom: '10px', display: 'block' }}>Facility Photo</label>
                <div 
                  style={{ 
                    width: '100%', 
                    aspectRatio: '1/1', 
                    border: '2px dashed #cbd5e1', 
                    background: '#f8fafc', 
                    borderRadius: '12px', 
                    display: 'flex', 
                    flexDirection: 'column',
                    alignItems: 'center', 
                    justifyContent: 'center', 
                    overflow: 'hidden', 
                    cursor: 'pointer',
                    transition: 'all 0.3s ease',
                    position: 'relative'
                  }}
                  onMouseOver={(e) => e.currentTarget.style.borderColor = '#0583ad'}
                  onMouseOut={(e) => e.currentTarget.style.borderColor = '#cbd5e1'}
                  onClick={() => document.getElementById('facility-photo-input').click()}
                >
                  {previewUrl ? (
                    <>
                      <img src={previewUrl} alt="Preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      <div style={{ 
                        position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.4)', 
                        display: 'flex', alignItems: 'center', justifyContent: 'center', 
                        opacity: 0, transition: '0.3s' 
                      }} className="photo-hover-overlay">
                        <span style={{ color: '#fff', fontSize: '12px', fontWeight: '600' }}>CHANGE PHOTO</span>
                      </div>
                    </>
                  ) : (
                    <div style={{ textAlign: 'center', padding: '20px' }}>
                      <div style={{ background: '#f1f5f9', width: '50px', height: '50px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 10px' }}>
                        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
                      </div>
                      <div style={{ fontSize: '12px', fontWeight: '600', color: '#64748b' }}>UPLOAD IMAGE</div>
                      <div style={{ fontSize: '10px', color: '#94a3b8', marginTop: '4px' }}>PNG, JPG up to 5MB</div>
                    </div>
                  )}
                </div>
                <input 
                  id="facility-photo-input" 
                  type="file" 
                  onChange={e => {
                    const f = e.target.files[0];
                    if(f) { setImageFile(f); setPreviewUrl(URL.createObjectURL(f)); }
                  }} 
                  accept="image/*" 
                  style={{ display: 'none' }} 
                />
              </div>
            </div>

            <div className="form-btn-row">
              <button type="button" className="btn btn-success" onClick={() => setIsListView(true)}>Back To List</button>
              <Button type="button" variant="outline" onClick={resetForm}>Reset</Button>
              <Button type="submit" variant="primary" disabled={saving}>
                {saving ? 'Saving...' : editingId ? 'Update' : 'Save'}
              </Button>
            </div>
          </form>
        </div>
      )}
      <AlertModal show={modal.show} onClose={() => setModal({ ...modal, show: false })} onConfirm={modal.onConfirm || (() => setModal({ ...modal, show: false }))} title={modal.title} message={modal.message} type={modal.type} />
      <style>{`
        .photo-hover-overlay:hover {
          opacity: 1 !important;
        }
        .form-section input:focus, .form-section select:focus {
          border-color: #0583ad !important;
          box-shadow: 0 0 0 3px rgba(5, 131, 173, 0.1) !important;
          outline: none;
        }
      `}</style>
    </div>
  );
};

export default FacilitiesSetup;

