import React, { useState, useEffect, useRef } from 'react';
import JoditEditor from 'jodit-react';
import API_URL from '../../../config/api';
import AlertModal from '../../../components/AlertModal';
import TableControls from '../../../components/TableControls';
import DataTable from '../../../components/DataTable';
import NepaliDatePicker from '../../../components/NepaliDatePicker';
import NepaliDate from 'nepali-date-converter';
import { useEditorConfig } from '../../../utils/editorConfig';
import { Upload, Bell, Calendar, Eye, EyeOff, Trash2 } from 'lucide-react';
import Button from '../../../components/ui/Button';

const NoticeSetup = () => {
  const activeType = 'notice';
  const pageLabel = 'Notice';
  
  const [isListView, setIsListView] = useState(true);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const editor = useRef(null);

  // Hero Section State
  const [pageInfo, setPageInfo] = useState({ title: '', hero_image: '' });
  const [heroFile, setHeroFile] = useState(null);
  const [heroPreview, setHeroPreview] = useState(null);
  const [updatingHero, setUpdatingHero] = useState(false);

  const [formData, setFormData] = useState({
    heading: '', description: '', content: '', 
    event_date: new NepaliDate().format('YYYY-MM-DD'), 
    order_no: 0, is_active: true, show_as_banner: false,
    valid_from: '', valid_until: ''
  });
  const [imageFile, setImageFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState({ show: false, type: 'success', title: '', message: '' });

  const editorConfig = useEditorConfig('Write full notice details here...', 400);

  const fetchItems = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_URL}/api/website/pages/engagement/notice`, { headers: (localStorage.getItem('erp_token') || localStorage.getItem('token')) ? { Authorization: `Bearer ${localStorage.getItem('erp_token') || localStorage.getItem('token')}` } : {} });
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
      const res = await fetch(`${API_URL}/api/website/pages/notice`, { headers: (localStorage.getItem('erp_token') || localStorage.getItem('token')) ? { Authorization: `Bearer ${localStorage.getItem('erp_token') || localStorage.getItem('token')}` } : {} });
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
      const res = await fetch(`${API_URL}/api/website/pages/notice`, {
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
    data.append('type', 'notice');
    data.append('heading', formData.heading);
    data.append('description', formData.description);
    data.append('content', formData.content);
    data.append('event_date', formData.event_date);
    data.append('order_no', formData.order_no);
    data.append('is_active', formData.is_active);
    data.append('show_as_banner', formData.show_as_banner);
    if (formData.valid_from) data.append('valid_from', formData.valid_from);
    if (formData.valid_until) data.append('valid_until', formData.valid_until);
    if (imageFile) data.append('image', imageFile);

    try {
      const token = localStorage.getItem('erp_token');
      const url = editingId ? `${API_URL}/api/website/pages/engagement/${editingId}` : `${API_URL}/api/website/pages/engagement`;
      const method = editingId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Authorization': `Bearer ${token}` },
        body: data
      });

      if (res.ok) {
        setModal({ show: true, type: 'success', title: 'Success', message: 'Notice saved successfully!' });
        setIsListView(true);
        fetchItems();
        resetForm();
      }
    } catch (err) {} finally { setSaving(false); }
  };

  const resetForm = () => {
    setEditingId(null);
    setFormData({
      heading: '', description: '', content: '',
      event_date: new NepaliDate().format('YYYY-MM-DD'),
      order_no: items.length + 1, is_active: true, show_as_banner: false,
      valid_from: '', valid_until: ''
    });
    setImageFile(null);
    setPreviewUrl(null);
  };

  const editItem = (item) => {
    setEditingId(item.id);
    setFormData({
      heading: item.heading, 
      description: item.description || '', 
      content: item.content || '',
      event_date: item.event_date || new NepaliDate().format('YYYY-MM-DD'),
      order_no: item.order_no, 
      is_active: !!item.is_active,
      show_as_banner: !!item.show_as_banner,
      valid_from: item.valid_from || '',
      valid_until: item.valid_until || ''
    });
    setPreviewUrl(item.image_url ? `${API_URL}${item.image_url}` : null);
    setIsListView(false);
  };

  const deleteItem = async (item) => {
    setModal({
      show: true, type: 'danger', title: 'Delete Notice',
      message: `Are you sure you want to delete "${item.heading}"?`,
      onConfirm: async () => {
        try {
          const token = localStorage.getItem('erp_token');
          const res = await fetch(`${API_URL}/api/website/pages/engagement/${item.id}`, {
            method: 'DELETE', headers: { 'Authorization': `Bearer ${token}` }
          });
          if (res.ok) fetchItems();
        } catch (err) {}
      }
    });
  };

  const columns = [
    { key: 'order_no', label: 'ORDER', align: 'center', width: 80 },
    { key: 'heading', label: 'NOTICE TITLE', align: 'left' },
    { 
      key: 'event_date', 
      label: 'DATE', 
      width: 120,
      render: row => row.event_date || '-'
    },
    {
      key: 'show_as_banner',
      label: 'POPUP',
      width: 80,
      align: 'center',
      render: row => row.show_as_banner ? <span style={{ color: '#10b981' }}>Yes</span> : '-'
    },
    { 
      key: 'is_active', 
      label: 'STATUS', 
      width: 100, 
      align: 'center',
      render: row => (
        <span className={`status-badge ${row.is_active ? 'active' : 'inactive'}`}>
          {row.is_active ? 'Active' : 'Hidden'}
        </span>
      )
    },
  ];

  const filtered = items.filter(i => i.heading.toLowerCase().includes(search.toLowerCase()));

  if (!isListView) {
    return (
      <div className="module-container" style={{ padding: 0 }}>
        <div className="form-section animate-fadeIn" style={{ padding: 0 }}>
          <form onSubmit={handleSave}>
            <div className="form-row" style={{ gap: '20px', marginBottom: '20px' }}>
              <div className="form-group" style={{ flex: 3 }}>
                <label>Notice Heading<span className="req">*</span></label>
                <input type="text" value={formData.heading} onChange={e => setFormData({...formData, heading: e.target.value})} placeholder="e.g. Annual Sports Day Notice" />
              </div>
              <div className="form-group" style={{ flex: 1 }}>
                <label>Date (BS)</label>
                <NepaliDatePicker value={formData.event_date} onChange={date => setFormData({...formData, event_date: date})} />
              </div>
              <div className="form-group" style={{ flex: 0.5 }}>
                <label>Order</label>
                <input type="number" value={formData.order_no} onChange={e => setFormData({...formData, order_no: e.target.value})} />
              </div>
            </div>

            <div className="form-row" style={{ gap: '30px', marginBottom: '20px', alignItems: 'flex-start' }}>
              <div style={{ flex: 3 }}>
                <div className="form-group">
                  <label>Full Content</label>
                  <div style={{ border: '1px solid var(--gray-border)', borderRadius: '4px', overflow: 'hidden' }}>
                    <JoditEditor ref={editor} value={formData.content} config={editorConfig} onBlur={newContent => setFormData({...formData, content: newContent})} />
                  </div>
                </div>
              </div>
              <div style={{ flex: 1 }}>
                <div className="form-group" style={{ marginBottom: '20px' }}>
                  <label>Featured Image</label>
                  <div style={{ width: '100%', height: '200px', border: '1px dashed var(--gray-border)', borderRadius: '4px', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', cursor: 'pointer' }} onClick={() => document.getElementById('photo-input').click()}>
                    {previewUrl ? <img src={previewUrl} alt="Preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <Upload color="#94a3b8" />}
                  </div>
                  <input id="photo-input" type="file" onChange={e => { const f = e.target.files[0]; if(f){setImageFile(f); setPreviewUrl(URL.createObjectURL(f));}}} style={{ display: 'none' }} />
                </div>
                <div style={{ marginTop: '20px', display: 'flex', flexDirection: 'column', gap: '15px' }}>
                  <label className="premium-toggle">
                    <input 
                      type="checkbox" 
                      checked={formData.show_as_banner} 
                      onChange={e => setFormData({...formData, show_as_banner: e.target.checked})} 
                    />
                    <span className="slider"></span>
                    <span className="toggle-label">Show as Popup Banner</span>
                  </label>

                  <label className="premium-toggle">
                    <input 
                      type="checkbox" 
                      checked={formData.is_active} 
                      onChange={e => setFormData({...formData, is_active: e.target.checked})} 
                    />
                    <span className="slider"></span>
                    <span className="toggle-label">Active / Published</span>
                  </label>
                </div>
              </div>
            </div>

            {formData.show_as_banner && (
              <div style={{ background: '#f0fdf4', padding: '15px', borderRadius: '4px', marginBottom: '20px', display: 'flex', gap: '20px' }}>
                <div className="form-group" style={{ flex: 1 }}>
                  <label>Valid From (BS)</label>
                  <NepaliDatePicker value={formData.valid_from} onChange={date => setFormData({...formData, valid_from: date})} />
                </div>
                <div className="form-group" style={{ flex: 1 }}>
                  <label>Valid Until (BS)</label>
                  <NepaliDatePicker value={formData.valid_until} onChange={date => setFormData({...formData, valid_until: date})} />
                </div>
              </div>
            )}

            <div className="form-btn-row">
              <button type="button" className="btn btn-success" onClick={() => setIsListView(true)}>Back To List</button>
              <Button type="button" variant="outline" onClick={resetForm}>Reset</Button>
              <Button type="submit" variant="primary" disabled={saving}>{saving ? 'Saving...' : 'Save Notice'}</Button>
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
          <h4 style={{ margin: '0 0 15px', fontSize: '11px', fontWeight: '800', color: '#475569' }}>BANNER SETUP</h4>
          <div style={{ display: 'flex', gap: '15px', alignItems: 'center' }}>
            <input type="text" value={pageInfo.title} onChange={e => setPageInfo({...pageInfo, title: e.target.value})} placeholder="Banner Title" style={{ flex: 1, height: '36px', border: '1px solid var(--gray-border)', borderRadius: '4px', padding: '0 12px' }} />
            <Button onClick={handleUpdateHero} variant="primary" style={{ height: '36px' }} disabled={updatingHero}>{updatingHero ? 'Updating...' : 'Update Hero'}</Button>
          </div>
        </div>

        <TableControls
          addButtonLabel="+ Add Notice"
          onAddClick={() => { resetForm(); setIsListView(false); }}
          searchValue={search}
          onSearchChange={setSearch}
          title="Notice_Board"
        />
        <DataTable columns={columns} rows={filtered} onEdit={editItem} onDelete={deleteItem} totalCount={filtered.length} />
      </div>
      <AlertModal show={modal.show} onClose={() => setModal({ ...modal, show: false })} title={modal.title} message={modal.message} type={modal.type} />
    </div>
  );
};

export default NoticeSetup;
