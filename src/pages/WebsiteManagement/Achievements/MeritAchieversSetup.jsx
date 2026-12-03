import React, { useState, useEffect } from 'react';
import API_URL from '../../../config/api';
import AlertModal from '../../../components/AlertModal';
import TableControls from '../../../components/TableControls';
import DataTable from '../../../components/DataTable';
import { Upload, Trophy, Medal, Star } from 'lucide-react';
import Button from '../../../components/ui/Button';

const MeritAchieversSetup = () => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isListView, setIsListView] = useState(true);
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState({ show: false, type: 'success', title: '', message: '' });

  const [formData, setFormData] = useState({
    heading: '', description: '', content: '', order_no: 0, is_active: true
  });
  const [imageFile, setImageFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [editingId, setEditingId] = useState(null);

  const fetchItems = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_URL}/api/website/achievements?type=merit`, { headers: (localStorage.getItem('erp_token') || localStorage.getItem('token')) ? { Authorization: `Bearer ${localStorage.getItem('erp_token') || localStorage.getItem('token')}` } : {} });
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

  useEffect(() => { fetchItems(); }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!formData.heading) {
      setModal({ show: true, type: 'warning', title: 'Required', message: 'Title is required.' });
      return;
    }

    setSaving(true);
    const data = new FormData();
    data.append('type', 'merit');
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
        setModal({ show: true, type: 'success', title: 'Success', message: 'Merit record saved successfully!' });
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
    { key: 'heading', label: 'STUDENT NAME / TITLE', align: 'left' },
    { key: 'description', label: 'ACHIEVEMENT / RANK', align: 'left' },
    { 
      key: 'is_active', 
      label: 'STATUS', 
      width: 100, 
      align: 'center',
      render: row => row.is_active ? <span className="status-badge active">Visible</span> : <span className="status-badge inactive">Hidden</span>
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
                <label>Student Name & Title<span className="req">*</span></label>
                <input type="text" value={formData.heading} onChange={e => setFormData({...formData, heading: e.target.value})} placeholder="e.g. Master Bibek - 1st Rank" />
              </div>
              <div className="form-group" style={{ flex: 1 }}>
                <label>Display Order</label>
                <input type="number" value={formData.order_no} onChange={e => setFormData({...formData, order_no: e.target.value})} />
              </div>
            </div>

            <div className="form-row" style={{ gap: '20px', marginBottom: '20px' }}>
              <div className="form-group" style={{ flex: 1 }}>
                <label>Achievement Summary</label>
                <input type="text" value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} placeholder="e.g. GPA 4.0 in SEE 2079" />
              </div>
            </div>

            <div className="form-row" style={{ gap: '30px', marginBottom: '20px', alignItems: 'flex-start' }}>
              <div style={{ flex: 1 }}>
                <label>Student Photo / Award Image</label>
                <div style={{ width: '100%', height: '300px', border: '1px dashed var(--gray-border)', borderRadius: '4px', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', cursor: 'pointer' }} onClick={() => document.getElementById('photo-input').click()}>
                  {previewUrl ? <img src={previewUrl} alt="Preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <Upload color="#94a3b8" />}
                </div>
                <input id="photo-input" type="file" onChange={e => { const f = e.target.files[0]; if(f){setImageFile(f); setPreviewUrl(URL.createObjectURL(f));}}} style={{ display: 'none' }} />
              </div>
              <div style={{ flex: 2, padding: '20px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                 <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '15px' }}>
                    <Medal color="#faa61a" />
                    <span style={{ fontWeight: '800', color: '#1e293b' }}>Merit Details</span>
                 </div>
                 <p style={{ fontSize: '13px', color: '#64748b', lineHeight: '1.6' }}>
                   Use this section to highlight individual student achievements, such as board toppers, sports winners, or scholarship recipients.
                 </p>
                 <div style={{ marginTop: '20px' }}>
                    <label className="premium-toggle">
                      <input 
                        type="checkbox" 
                        checked={formData.is_active} 
                        onChange={e => setFormData({...formData, is_active: e.target.checked})} 
                      />
                      <span className="slider"></span>
                      <span className="toggle-label">Published & Visible on Website</span>
                    </label>
                 </div>
              </div>
            </div>

            <div className="form-btn-row">
              <button type="button" className="btn btn-success" onClick={() => setIsListView(true)}>Back To List</button>
              <Button type="button" variant="outline" onClick={resetForm}>Reset</Button>
              <Button type="submit" variant="primary" disabled={saving}>{saving ? 'Saving...' : 'Save Record'}</Button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="module-container" style={{ padding: 0 }}>
      <div>
        <TableControls
          addButtonLabel="+ Add Merit Achiever"
          onAddClick={() => { resetForm(); setIsListView(false); }}
          searchValue={search}
          onSearchChange={setSearch}
          title="Merit_Achievers"
        />
        <DataTable columns={columns} rows={filtered} onEdit={editItem} onDelete={deleteItem} totalCount={filtered.length} />
      </div>
      <AlertModal show={modal.show} onClose={() => setModal({ ...modal, show: false })} title={modal.title} message={modal.message} type={modal.type} />
    </div>
  );
};

export default MeritAchieversSetup;
