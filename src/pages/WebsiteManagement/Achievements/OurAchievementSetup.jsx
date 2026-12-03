import React, { useState, useEffect, useRef } from 'react';
import JoditEditor from 'jodit-react';
import API_URL from '../../../config/api';
import AlertModal from '../../../components/AlertModal';
import TableControls from '../../../components/TableControls';
import DataTable from '../../../components/DataTable';
import { useEditorConfig } from '../../../utils/editorConfig';
import { Upload, Trophy, Globe, Save } from 'lucide-react';
import Button from '../../../components/ui/Button';

const OurAchievementSetup = () => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isListView, setIsListView] = useState(true);
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState({ show: false, type: 'success', title: '', message: '' });
  const editor = useRef(null);

  // Hero Section State
  const [pageInfo, setPageInfo] = useState({ title: '', hero_image: '' });
  const [heroFile, setHeroFile] = useState(null);
  const [heroPreview, setHeroPreview] = useState(null);
  const [updatingHero, setUpdatingHero] = useState(false);

  const [formData, setFormData] = useState({
    heading: '', description: '', content: '', order_no: 0, is_active: true
  });
  const [imageFile, setImageFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [editingId, setEditingId] = useState(null);

  const editorConfig = useEditorConfig('Describe the achievement in detail...', 400);

  const fetchItems = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_URL}/api/website/achievements?type=general`, { headers: (localStorage.getItem('erp_token') || localStorage.getItem('token')) ? { Authorization: `Bearer ${localStorage.getItem('erp_token') || localStorage.getItem('token')}` } : {} });
      if (res.ok) {
        const data = await res.json();
        setItems(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchPageInfo = async () => {
    try {
      const res = await fetch(`${API_URL}/api/website/pages/achievements`, { headers: (localStorage.getItem('erp_token') || localStorage.getItem('token')) ? { Authorization: `Bearer ${localStorage.getItem('erp_token') || localStorage.getItem('token')}` } : {} });
      if (res.ok) {
        const data = await res.json();
        setPageInfo({ title: data.title || '', hero_image: data.hero_image || '' });
        setHeroPreview(data.hero_image ? `${API_URL}${data.hero_image}` : null);
      }
    } catch (err) {}
  };

  useEffect(() => { 
    fetchItems(); 
    fetchPageInfo();
  }, []);

  const handleUpdateHero = async () => {
    if (!pageInfo.title.trim()) {
      setModal({ show: true, type: 'warning', title: 'Banner Title Required', message: 'Please enter a title for the banner.' });
      return;
    }
    setUpdatingHero(true);
    const data = new FormData();
    data.append('title', pageInfo.title);
    if (heroFile) data.append('hero_image', heroFile);

    try {
      const token = localStorage.getItem('erp_token');
      const res = await fetch(`${API_URL}/api/website/pages/achievements`, {
        method: 'PUT',
        headers: { 'Authorization': `Bearer ${token}` },
        body: data
      });
      if (res.ok) {
        setModal({ show: true, type: 'success', title: 'Success', message: 'Banner updated successfully!' });
        fetchPageInfo();
        setHeroFile(null);
      }
    } catch (err) {} finally { setUpdatingHero(false); }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!formData.heading) {
      setModal({ show: true, type: 'warning', title: 'Required', message: 'Heading is required.' });
      return;
    }

    setSaving(true);
    const data = new FormData();
    data.append('type', 'general');
    Object.keys(formData).forEach(key => data.append(key, formData[key]));
    if (imageFile) data.append('image', imageFile);

    try {
      const token = localStorage.getItem('erp_token');
      const url = editingId ? `${API_URL}/api/website/achievements/${editingId}` : `${API_URL}/api/website/achievements`;
      const method = editingId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Authorization': `Bearer ${token}` },
        body: data
      });

      if (res.ok) {
        setModal({ show: true, type: 'success', title: 'Success', message: 'Achievement saved successfully!' });
        setIsListView(true);
        fetchItems();
        resetForm();
      }
    } catch (err) {} finally { setSaving(false); }
  };

  const resetForm = () => {
    setEditingId(null);
    setFormData({ heading: '', description: '', content: '', order_no: items.length + 1, is_active: true });
    setImageFile(null);
    setPreviewUrl(null);
  };

  const editItem = (item) => {
    setEditingId(item.id);
    setFormData({
      heading: item.heading, 
      description: item.description || '', 
      content: item.content || '',
      order_no: item.order_no, 
      is_active: !!item.is_active
    });
    setPreviewUrl(item.image_url ? `${API_URL}${item.image_url}` : null);
    setIsListView(false);
  };

  const deleteItem = async (item) => {
    setModal({
      show: true, type: 'danger', title: 'Delete Achievement',
      message: `Are you sure you want to delete "${item.heading}"?`,
      onConfirm: async () => {
        try {
          const token = localStorage.getItem('erp_token');
          const res = await fetch(`${API_URL}/api/website/achievements/${item.id}`, {
            method: 'DELETE', headers: { 'Authorization': `Bearer ${token}` }
          });
          if (res.ok) fetchItems();
        } catch (err) {}
      }
    });
  };

  const columns = [
    { key: 'order_no', label: 'ORDER', align: 'center', width: 80 },
    { key: 'heading', label: 'ACHIEVEMENT TITLE', align: 'left' },
    { key: 'description', label: 'SHORT SUMMARY', align: 'left' },
    { 
      key: 'is_active', 
      label: 'STATUS', 
      width: 100, 
      align: 'center',
      render: row => row.is_active ? <span className="status-badge active">Active</span> : <span className="status-badge inactive">Hidden</span>
    }
  ];

  const filtered = items.filter(i => i.heading.toLowerCase().includes(search.toLowerCase()));

  if (!isListView) {
    return (
      <div className="module-container" style={{ padding: 0 }}>
        <div className="form-section animate-fadeIn" style={{ padding: 0 }}>
          <form onSubmit={handleSave}>
            <div className="form-row" style={{ gap: '20px', marginBottom: '20px' }}>
              <div className="form-group" style={{ flex: 3 }}>
                <label>Achievement Title<span className="req">*</span></label>
                <input type="text" value={formData.heading} onChange={e => setFormData({...formData, heading: e.target.value})} placeholder="e.g. Best School Award 2023" />
              </div>
              <div className="form-group" style={{ flex: 1 }}>
                <label>Display Order</label>
                <input type="number" value={formData.order_no} onChange={e => setFormData({...formData, order_no: e.target.value})} />
              </div>
            </div>

            <div className="form-group" style={{ marginBottom: '20px' }}>
              <label>Short Description</label>
              <textarea value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} placeholder="Briefly summarize the achievement..." rows="3" />
            </div>

            <div className="form-row" style={{ gap: '30px', marginBottom: '20px', alignItems: 'flex-start' }}>
              <div style={{ flex: 3 }}>
                <div className="form-group">
                  <label>Full Content / Details</label>
                  <div style={{ border: '1px solid var(--gray-border)', borderRadius: '4px', overflow: 'hidden' }}>
                    <JoditEditor ref={editor} value={formData.content} config={editorConfig} onBlur={newContent => setFormData({...formData, content: newContent})} />
                  </div>
                </div>
              </div>
              <div style={{ flex: 1 }}>
                <div className="form-group" style={{ marginBottom: '20px' }}>
                  <label>Featured Image</label>
                  <div style={{ width: '100%', height: '220px', border: '1px dashed var(--gray-border)', borderRadius: '4px', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', cursor: 'pointer' }} onClick={() => document.getElementById('photo-input').click()}>
                    {previewUrl ? <img src={previewUrl} alt="Preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <Upload color="#94a3b8" />}
                  </div>
                  <input id="photo-input" type="file" onChange={e => { const f = e.target.files[0]; if(f){setImageFile(f); setPreviewUrl(URL.createObjectURL(f));}}} style={{ display: 'none' }} />
                </div>
                <div style={{ marginTop: '20px' }}>
                  <label className="premium-toggle">
                    <input 
                      type="checkbox" 
                      checked={formData.is_active} 
                      onChange={e => setFormData({...formData, is_active: e.target.checked})} 
                    />
                    <span className="slider"></span>
                    <span className="toggle-label">Active & Published</span>
                  </label>
                </div>
              </div>
            </div>

            <div className="form-btn-row">
              <button type="button" className="btn btn-success" onClick={() => setIsListView(true)}>Back To List</button>
              <Button type="button" variant="outline" onClick={resetForm}>Reset</Button>
              <Button type="submit" variant="primary" disabled={saving}>{saving ? 'Saving...' : 'Save Achievement'}</Button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="module-container" style={{ padding: 0 }}>
      <div>
        <div style={{ background: '#fff', border: '1px solid var(--gray-border)', borderRadius: '4px', padding: '20px', marginBottom: '20px' }}>
          <h4 style={{ margin: '0 0 15px', fontSize: '11px', fontWeight: '800', color: '#475569' }}>PAGE HERO BANNER</h4>
          <div style={{ display: 'flex', gap: '15px', alignItems: 'center' }}>
            <input type="text" value={pageInfo.title} onChange={e => setPageInfo({...pageInfo, title: e.target.value})} placeholder="Banner Title" style={{ flex: 1, height: '36px', border: '1px solid var(--gray-border)', borderRadius: '4px', padding: '0 12px' }} />
            <Button onClick={handleUpdateHero} variant="primary" style={{ height: '36px' }} disabled={updatingHero}>{updatingHero ? 'Updating...' : 'Update Hero'}</Button>
          </div>
        </div>

        <TableControls
          addButtonLabel="+ Add Achievement"
          onAddClick={() => { resetForm(); setIsListView(false); }}
          searchValue={search}
          onSearchChange={setSearch}
          title="Institutional_Achievements"
        />
        <DataTable columns={columns} rows={filtered} onEdit={editItem} onDelete={deleteItem} totalCount={filtered.length} />
      </div>
      <AlertModal show={modal.show} onClose={() => setModal({ ...modal, show: false })} title={modal.title} message={modal.message} type={modal.type} />
    </div>
  );
};

export default OurAchievementSetup;
