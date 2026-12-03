import React, { useState, useEffect, useRef } from 'react';
import { Camera } from 'lucide-react';
import JoditEditor from 'jodit-react';
import API_URL from '../../../config/api';
import ConfirmModal from '../../../components/ConfirmModal';
import TableControls from '../../../components/TableControls';
import DataTable from '../../../components/DataTable';
import { useEditorConfig } from '../../../utils/editorConfig';
import { Spinner } from '../../../components/ui/Spinner';
import '../../../index.css';
import Button from '../../../components/ui/Button';

const AcademicProgramSetup = () => {
  const [isListView, setIsListView] = useState(true);
  const [programs, setPrograms] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const editor = useRef(null);

  const [formData, setFormData] = useState({
    heading: '', content: '', order_no: 1, image_url: ''
  });
  const [imageFile, setImageFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [editingId, setEditingId] = useState(null);

  // Page Info (Hero Section)
  const pageSlug = 'academic-program-page';
  const [pageInfo, setPageInfo] = useState({ title: '', hero_image: '' });
  const [heroFile, setHeroFile] = useState(null);
  const [heroPreview, setHeroPreview] = useState(null);
  const [updatingPage, setUpdatingPage] = useState(false);

  const [search, setSearch] = useState('');
  const [modal, setModal] = useState({ show: false, type: 'success', title: '', message: '' });

  const editorConfig = useEditorConfig('Start typing program details...', 400);

  const fetchPrograms = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_URL}/api/website/pages/academic-programs`, { headers: (localStorage.getItem('erp_token') || localStorage.getItem('token')) ? { Authorization: `Bearer ${localStorage.getItem('erp_token') || localStorage.getItem('token')}` } : {} });
      if (res.ok) {
        const data = await res.json();
        setPrograms(Array.isArray(data) ? data : []);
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

  useEffect(() => { fetchPrograms(); loadPageInfo(); }, []);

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
    if (!formData.heading) {
      setModal({ show: true, type: 'warning', title: 'Required', message: 'Heading is required.' });
      return;
    }

    setSaving(true);
    const data = new FormData();
    data.append('heading', formData.heading);
    data.append('description', formData.content);
    data.append('content', formData.content);
    data.append('order_no', formData.order_no);
    if (imageFile) data.append('image', imageFile);

    try {
      const token = localStorage.getItem('erp_token');
      const url = editingId ? `${API_URL}/api/website/pages/academic-programs/${editingId}` : `${API_URL}/api/website/pages/academic-programs`;
      const method = editingId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Authorization': `Bearer ${token}` },
        body: data
      });

      if (res.ok) {
        setModal({ show: true, type: 'success', title: 'Success', message: 'Program saved!' });
        setIsListView(true);
        fetchPrograms();
        resetForm();
      }
    } catch (err) {
      setModal({ show: true, type: 'danger', title: 'Error', message: 'Network error.' });
    } finally {
      setSaving(false);
    }
  };

  const editProgram = (p) => {
    setEditingId(p.id);
    setFormData({
      heading: p.heading,
      content: p.description || p.content || '',
      order_no: p.order_no, image_url: p.image_url
    });
    setPreviewUrl(p.image_url ? `${API_URL}${p.image_url}` : null);
    setIsListView(false);
  };

  const deleteProgram = async (p) => {
    setModal({
      show: true, type: 'danger', title: 'Delete Program',
      message: `Are you sure you want to delete "${p.heading}"?`,
      confirmLabel: 'Delete Now',
      onConfirm: async () => {
        try {
          const token = localStorage.getItem('erp_token');
          await fetch(`${API_URL}/api/website/pages/academic-programs/${p.id}`, {
            method: 'DELETE', headers: { 'Authorization': `Bearer ${token}` }
          });
          fetchPrograms();
        } catch (err) { console.error(err); }
        setModal({ ...modal, show: false });
      }
    });
  };

  const resetForm = () => {
    setEditingId(null);
    setFormData({
      heading: '', content: '',
      order_no: programs.length + 1, image_url: ''
    });
    setImageFile(null);
    setPreviewUrl(null);
  };

  const columns = [
    { 
      key: 'image', 
      label: 'PHOTO', 
      align: 'center', 
      width: 80,
      render: row => (
        <div style={{ width: '40px', height: '40px', borderRadius: '4px', overflow: 'hidden', background: '#e2e8f0', margin: '0 auto', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          {row.image_url ? (
            <img src={`${API_URL}${row.image_url}`} alt={row.heading} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          ) : (
            <span style={{ fontSize: '10px', fontWeight: 'bold', color: '#64748b' }}>N/A</span>
          )}
        </div>
      )
    },
    { key: 'order_no', label: 'ORDER', align: 'center', width: 80 },
    { key: 'heading', label: 'PROGRAM HEADING', align: 'left', width: 250 },
    { 
      key: 'description', 
      label: 'DESCRIPTION', 
      align: 'left', 
      render: row => {
        if (!row.description) return '-';
        const stripped = row.description.replace(/<[^>]+>/g, '');
        return stripped.length > 80 ? stripped.substring(0, 80) + '...' : stripped;
      }
    },
  ];

  const filteredPrograms = programs.filter(p =>
    `${p.heading || ''} ${p.description || ''}`.toLowerCase().includes((search || '').toLowerCase())
  );

  if (loading && programs.length === 0) return <Spinner text="Loading academic programs..." container />;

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
                placeholder="Banner Title (e.g. Academic Program)"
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
            addButtonLabel="+ Add Program"
            onAddClick={() => { resetForm(); setIsListView(false); }}
            searchValue={search}
            onSearchChange={setSearch}
            showEntries={10}
            onEntriesChange={() => {}}
            data={filteredPrograms}
            columns={columns}
            title="Academic_Program_List"
          />
          <DataTable
            columns={columns}
            rows={filteredPrograms}
            onEdit={editProgram}
            onDelete={deleteProgram}
            totalCount={filteredPrograms.length}
          />
        </div>
      ) : (
        <div className="form-section animate-fadeIn" style={{ padding: 0 }}>
          
          <div style={{ display: 'flex', gap: '30px', marginBottom: '20px', alignItems: 'flex-start' }}>
            {/* LEFT INPUTS */}
            <div style={{ flex: 1 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 140px', gap: '15px', marginBottom: '15px' }}>
                <div className="form-group">
                  <label style={{ fontSize: '12px', fontWeight: '600', color: '#64748b' }}>Heading <span className="req">*</span></label>
                  <input type="text" value={formData.heading} onChange={e => setFormData({...formData, heading: e.target.value})} placeholder="e.g. Primary Education" />
                </div>
                <div className="form-group">
                  <label style={{ fontSize: '12px', fontWeight: '600', color: '#64748b' }}>Order No.</label>
                  <input type="number" value={formData.order_no} onChange={e => setFormData({...formData, order_no: e.target.value})} />
                </div>
              </div>
              
              <div className="form-group">
                <label style={{ fontSize: '12px', fontWeight: '600', color: '#64748b' }}>Description</label>
                <div style={{ border: '1px solid var(--gray-border)', borderRadius: '4px', overflow: 'hidden' }}>
                  <JoditEditor
                    ref={editor}
                    value={formData.content}
                    config={editorConfig}
                    onBlur={newContent => setFormData({...formData, content: newContent})}
                  />
                </div>
              </div>
            </div>

            {/* RIGHT PHOTO */}
            <div style={{ width: '180px', textAlign: 'center', marginTop: '24px' }}>
              <div style={{ width: '100%', height: '160px', border: '1px solid var(--gray-border)', background: 'var(--gray-header)', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', marginBottom: '10px', cursor: 'pointer' }}
                onClick={() => document.getElementById('program-photo-input').click()}
              >
                {previewUrl ? (
                  <img src={previewUrl} alt="Preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  <div style={{ color: 'var(--text-light)', fontSize: '11px' }}>NO IMAGE</div>
                )}
              </div>
              <div style={{ position: 'relative' }}>
                <Button
                  variant="outline"
                  icon={Camera}
                  style={{
                    width: '100%',
                    display: 'inline-flex',
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                    fontSize: '13px',
                    cursor: 'pointer',
                  }}
                >
                  Upload Image
                </Button>
                <input id="program-photo-input" type="file" onChange={e => {
                  const f = e.target.files[0];
                  if(f) { setImageFile(f); setPreviewUrl(URL.createObjectURL(f)); }
                }} accept="image/*" style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer' }} />
              </div>
            </div>
          </div>

          <div className="form-btn-row">
            <button type="button" onClick={() => setIsListView(true)} className="btn btn-success">Back To List</button>
            <Button type="button" onClick={resetForm} variant="outline">Reset</Button>
            <Button type="button" onClick={handleSave} variant="primary" disabled={saving}>
              {saving ? 'Saving...' : editingId ? 'Update' : 'Save'}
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

export default AcademicProgramSetup;

