import React, { useState, useEffect, useRef } from 'react';
import API_URL from '../../../config/api';
import AlertModal from '../../../components/AlertModal';
import TableControls from '../../../components/TableControls';
import DataTable from '../../../components/DataTable';
import { Upload, Trash2, UserCheck, GraduationCap } from 'lucide-react';
import Button from '../../../components/ui/Button';

const AlumniRecordSetup = () => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isListView, setIsListView] = useState(true);
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState({ show: false, type: 'success', title: '', message: '' });

  const [formData, setFormData] = useState({
    name: '', batch: '', passing_year: '', profession: '', 
    achievement: '', is_proud: false, order_no: 0
  });
  const [imageFile, setImageFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [editingId, setEditingId] = useState(null);

  const fetchItems = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_URL}/api/website/alumni`, { headers: (localStorage.getItem('erp_token') || localStorage.getItem('token')) ? { Authorization: `Bearer ${localStorage.getItem('erp_token') || localStorage.getItem('token')}` } : {} });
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
    if (!formData.name) {
      setModal({ show: true, type: 'warning', title: 'Required', message: 'Name is required.' });
      return;
    }

    setSaving(true);
    const data = new FormData();
    Object.keys(formData).forEach(key => data.append(key, formData[key]));
    if (imageFile) data.append('photo', imageFile);

    try {
      const token = localStorage.getItem('erp_token');
      const url = editingId ? `${API_URL}/api/website/alumni/${editingId}` : `${API_URL}/api/website/alumni`;
      const method = editingId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Authorization': `Bearer ${token}` },
        body: data
      });

      if (res.ok) {
        setModal({ show: true, type: 'success', title: 'Success', message: 'Alumni record saved successfully!' });
        setIsListView(true);
        fetchItems();
        resetForm();
      }
    } catch (err) {} finally { setSaving(false); }
  };

  const resetForm = () => {
    setEditingId(null);
    setFormData({ name: '', batch: '', passing_year: '', profession: '', achievement: '', is_proud: false, order_no: items.length + 1 });
    setImageFile(null);
    setPreviewUrl(null);
  };

  const editItem = (item) => {
    setEditingId(item.id);
    setFormData({
      name: item.name, batch: item.batch || '', 
      passing_year: item.passing_year || '', 
      profession: item.profession || '', 
      achievement: item.achievement || '',
      is_proud: !!item.is_proud, 
      order_no: item.order_no
    });
    setPreviewUrl(item.photo_url ? `${API_URL}${item.photo_url}` : null);
    setIsListView(false);
  };

  const deleteItem = async (item) => {
    setModal({
      show: true, type: 'danger', title: 'Delete Record',
      message: `Are you sure you want to delete ${item.name}?`,
      onConfirm: async () => {
        try {
          const token = localStorage.getItem('erp_token');
          const res = await fetch(`${API_URL}/api/website/alumni/${item.id}`, {
            method: 'DELETE', headers: { 'Authorization': `Bearer ${token}` }
          });
          if (res.ok) fetchItems();
        } catch (err) {}
      }
    });
  };

  const columns = [
    { key: 'order_no', label: 'ORDER', align: 'center', width: 80 },
    { key: 'name', label: 'NAME', align: 'left' },
    { key: 'batch', label: 'BATCH', width: 100 },
    { key: 'profession', label: 'PROFESSION', align: 'left' },
    { 
      key: 'is_proud', 
      label: 'PROUD ALUMNI', 
      width: 120, 
      align: 'center',
      render: row => row.is_proud ? <span style={{ color: '#10b981' }}>Yes</span> : '-'
    }
  ];

  const filtered = items.filter(i => i.name.toLowerCase().includes(search.toLowerCase()));

  if (!isListView) {
    return (
      <div className="module-container" style={{ padding: 0 }}>
        <div className="form-section animate-fadeIn" style={{ padding: 0 }}>
          <form onSubmit={handleSave}>
            <div className="form-row" style={{ gap: '20px', marginBottom: '20px' }}>
              <div className="form-group" style={{ flex: 2 }}>
                <label>Alumni Name<span className="req">*</span></label>
                <input type="text" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} placeholder="e.g. John Doe" />
              </div>
              <div className="form-group" style={{ flex: 1 }}>
                <label>Batch / Class</label>
                <input type="text" value={formData.batch} onChange={e => setFormData({...formData, batch: e.target.value})} placeholder="e.g. SLC 2075" />
              </div>
            </div>

            <div className="form-row" style={{ gap: '20px', marginBottom: '20px' }}>
              <div className="form-group" style={{ flex: 1 }}>
                <label>Profession / Position</label>
                <input type="text" value={formData.profession} onChange={e => setFormData({...formData, profession: e.target.value})} placeholder="e.g. Software Engineer" />
              </div>
              <div className="form-group" style={{ flex: 1 }}>
                <label>Achievement</label>
                <input type="text" value={formData.achievement} onChange={e => setFormData({...formData, achievement: e.target.value})} placeholder="e.g. Top 10 in University" />
              </div>
              <div className="form-group" style={{ flex: 0.5 }}>
                <label>Order No</label>
                <input type="number" value={formData.order_no} onChange={e => setFormData({...formData, order_no: e.target.value})} />
              </div>
            </div>

            <div className="form-row" style={{ gap: '30px', marginBottom: '20px', alignItems: 'flex-start' }}>
              <div style={{ flex: 1 }}>
                <label>Photo</label>
                <div style={{ width: '200px', height: '240px', border: '1px dashed var(--gray-border)', borderRadius: '4px', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', cursor: 'pointer' }} onClick={() => document.getElementById('photo-input').click()}>
                  {previewUrl ? <img src={previewUrl} alt="Preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <Upload color="#94a3b8" />}
                </div>
                <input id="photo-input" type="file" onChange={e => { const f = e.target.files[0]; if(f){setImageFile(f); setPreviewUrl(URL.createObjectURL(f));}}} style={{ display: 'none' }} />
              </div>
              <div style={{ flex: 2, paddingTop: '30px' }}>
                <label className="premium-toggle" style={{ fontSize: '15px' }}>
                  <input 
                    type="checkbox" 
                    checked={formData.is_proud} 
                    onChange={e => setFormData({...formData, is_proud: e.target.checked})} 
                  />
                  <span className="slider"></span>
                  <span className="toggle-label">Mark as "Proud Alumni" (Visible on Home Page Gallery)</span>
                </label>
              </div>
            </div>

            <div className="form-btn-row">
              <button type="button" className="btn btn-success" onClick={() => setIsListView(true)}>Back To List</button>
              <Button type="button" variant="outline" onClick={resetForm}>Reset</Button>
              <Button type="submit" variant="primary" disabled={saving}>{saving ? 'Saving...' : 'Save Alumni'}</Button>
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
          addButtonLabel="+ Add Alumni"
          onAddClick={() => { resetForm(); setIsListView(false); }}
          searchValue={search}
          onSearchChange={setSearch}
          title="Alumni_Directory"
        />
        <DataTable columns={columns} rows={filtered} onEdit={editItem} onDelete={deleteItem} totalCount={filtered.length} />
      </div>
      <AlertModal show={modal.show} onClose={() => setModal({ ...modal, show: false })} title={modal.title} message={modal.message} type={modal.type} />
    </div>
  );
};

export default AlumniRecordSetup;
