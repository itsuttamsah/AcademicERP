import React, { useState, useEffect } from 'react';
import { Quote, HeartHandshake, Globe, Smartphone, Upload } from 'lucide-react';
import DataTable from '../../../components/DataTable';
import TableControls from '../../../components/TableControls';
import AlertModal from '../../../components/AlertModal';
import ConfirmModal from '../../../components/ConfirmModal';
import API_URL from '../../../config/api';
import Button from '../../../components/ui/Button';

const WishesSetup = () => {
  const [isListView, setIsListView] = useState(true);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');

  const emptyForm = {
    id: null,
    quote_text: '',
    author_name: '',
    author_designation: '',
    category: 'Quote',
    order_no: 0,
    show_on_website: true,
    show_on_app: true,
    is_active: true
  };

  const [formData, setFormData] = useState(emptyForm);
  const [imageFile, setImageFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [modal, setModal] = useState({ show: false, type: 'success', title: '', message: '' });
  const [confirmModal, setConfirmModal] = useState({ show: false, title: '', message: '', onConfirm: null });

  const fetchItems = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('erp_token') || localStorage.getItem('token');
      const res = await fetch(`${API_URL}/api/website/wishes`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setItems(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error('Failed to fetch wishes:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchItems();
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!formData.quote_text.trim() || !formData.author_name.trim()) {
      setModal({ show: true, type: 'warning', title: 'Required Fields', message: 'Quote text and author name are required.' });
      return;
    }

    setSaving(true);
    const data = new FormData();
    Object.keys(formData).forEach(key => {
      if (formData[key] !== null && formData[key] !== undefined) {
        data.append(key, formData[key]);
      }
    });
    if (imageFile) data.append('image', imageFile);

    try {
      const token = localStorage.getItem('erp_token') || localStorage.getItem('token');
      const url = formData.id ? `${API_URL}/api/website/wishes/${formData.id}` : `${API_URL}/api/website/wishes`;
      const method = formData.id ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Authorization': `Bearer ${token}` },
        body: data
      });

      if (res.ok) {
        setModal({ show: true, type: 'success', title: 'Success', message: 'Wish/Quote saved successfully!' });
        setIsListView(true);
        fetchItems();
        resetForm();
      } else {
        setModal({ show: true, type: 'danger', title: 'Error', message: 'Failed to save wish/quote.' });
      }
    } catch (err) {
      setModal({ show: true, type: 'danger', title: 'Network Error', message: 'Could not connect to backend server.' });
    } finally {
      setSaving(false);
    }
  };

  const resetForm = () => {
    setFormData({ ...emptyForm, order_no: items.length + 1 });
    setImageFile(null);
    setPreviewUrl(null);
  };

  const handleEdit = (item) => {
    setFormData({
      id: item.id,
      quote_text: item.quote_text || '',
      author_name: item.author_name || '',
      author_designation: item.author_designation || '',
      category: item.category || 'Quote',
      order_no: item.order_no || 0,
      show_on_website: !!item.show_on_website,
      show_on_app: !!item.show_on_app,
      is_active: !!item.is_active
    });
    setPreviewUrl(item.image_url ? (item.image_url.startsWith('http') ? item.image_url : `${API_URL}${item.image_url}`) : null);
    setIsListView(false);
  };

  const handleDelete = (item) => {
    setConfirmModal({
      show: true,
      title: 'Delete Item',
      message: `Are you sure you want to delete quote/wish by "${item.author_name}"?`,
      onConfirm: async () => {
        try {
          const token = localStorage.getItem('erp_token') || localStorage.getItem('token');
          const res = await fetch(`${API_URL}/api/website/wishes/${item.id}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` }
          });
          if (res.ok) fetchItems();
        } catch (err) {
          console.error(err);
        }
        setConfirmModal({ ...confirmModal, show: false });
      }
    });
  };

  const columns = [
    { key: 'order_no', label: 'ORDER', align: 'center', width: 70 },
    { key: 'category', label: 'TYPE', width: 110 },
    { 
      key: 'quote_text', 
      label: 'QUOTE / WISH TEXT', 
      align: 'left',
      render: row => row.quote_text.length > 70 ? row.quote_text.substring(0, 70) + '...' : row.quote_text 
    },
    { key: 'author_name', label: 'AUTHOR / FROM', width: 140 },
    { key: 'author_designation', label: 'DESIGNATION', width: 130 },
    {
      key: 'channels',
      label: 'CHANNELS',
      width: 120,
      align: 'center',
      render: row => (
        <div style={{ display: 'flex', gap: '8px', justifyContent: 'center' }}>
          <span title="Website" style={{ opacity: row.show_on_website ? 1 : 0.25, color: '#2563eb' }}>
            <Globe size={16} />
          </span>
          <span title="Mobile App" style={{ opacity: row.show_on_app ? 1 : 0.25, color: '#16a34a' }}>
            <Smartphone size={16} />
          </span>
        </div>
      )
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
    }
  ];

  const filtered = items.filter(i => 
    (i.author_name || '').toLowerCase().includes(search.toLowerCase()) || 
    (i.quote_text || '').toLowerCase().includes(search.toLowerCase())
  );

  if (!isListView) {
    return (
      <div className="module-container" style={{ padding: 0 }}>
        <div className="form-section animate-fadeIn" style={{ padding: 0 }}>
        <form onSubmit={handleSave}>
          <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1.5fr 1fr 1fr', gap: '15px', marginBottom: '15px' }}>
            <div className="form-group">
              <label style={{ fontWeight: '600', fontSize: '13px', color: '#334155' }}>Author / Sender Name *</label>
              <input 
                type="text" 
                className="form-control" 
                value={formData.author_name} 
                onChange={e => setFormData({ ...formData, author_name: e.target.value })} 
                placeholder="e.g. Dr. A.P.J. Abdul Kalam"
                required 
              />
            </div>
            <div className="form-group">
              <label style={{ fontWeight: '600', fontSize: '13px', color: '#334155' }}>Designation / Title</label>
              <input 
                type="text" 
                className="form-control" 
                value={formData.author_designation} 
                onChange={e => setFormData({ ...formData, author_designation: e.target.value })} 
                placeholder="e.g. Former President of India"
              />
            </div>
            <div className="form-group">
              <label style={{ fontWeight: '600', fontSize: '13px', color: '#334155' }}>Category</label>
              <select 
                className="form-control" 
                value={formData.category} 
                onChange={e => setFormData({ ...formData, category: e.target.value })}
              >
                <option value="Quote">Daily Quote</option>
                <option value="Wish">Festival / Event Wish</option>
                <option value="Greeting">Birthday Greeting</option>
                <option value="Message">Management Message</option>
              </select>
            </div>
            <div className="form-group">
              <label style={{ fontWeight: '600', fontSize: '13px', color: '#334155' }}>Order</label>
              <input 
                type="number" 
                className="form-control" 
                value={formData.order_no} 
                onChange={e => setFormData({ ...formData, order_no: parseInt(e.target.value) || 0 })} 
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '3fr 1fr', gap: '15px', marginBottom: '20px' }}>
            <div className="form-group">
              <label style={{ fontWeight: '600', fontSize: '13px', color: '#334155' }}>Quote / Wish Message Text *</label>
              <textarea 
                className="form-control" 
                rows="4"
                value={formData.quote_text} 
                onChange={e => setFormData({ ...formData, quote_text: e.target.value })} 
                placeholder="Enter inspirational quote or festive greeting wish..."
                required 
              />
            </div>
            <div className="form-group">
              <label style={{ fontWeight: '600', fontSize: '13px', color: '#334155' }}>Author Photo</label>
              <input 
                type="file" 
                className="form-control" 
                onChange={e => {
                  if (e.target.files[0]) {
                    setImageFile(e.target.files[0]);
                    setPreviewUrl(URL.createObjectURL(e.target.files[0]));
                  }
                }} 
                accept="image/*"
              />
              {previewUrl && (
                <div style={{ marginTop: '8px', width: '50px', height: '50px', borderRadius: '50%', overflow: 'hidden' }}>
                  <img src={previewUrl} alt="Author" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                </div>
              )}
            </div>
          </div>

          <div style={{ background: '#f8fafc', border: '1px solid var(--gray-border)', borderRadius: '8px', padding: '16px', marginBottom: '20px' }}>
            <h4 style={{ margin: '0 0 12px', fontSize: '14px', fontWeight: '700', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <HeartHandshake size={16} color="#2563eb" /> Multi-Channel Target Distribution
            </h4>
            <div style={{ display: 'flex', gap: '30px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontWeight: '600', color: '#334155' }}>
                <input 
                  type="checkbox" 
                  checked={formData.show_on_website} 
                  onChange={e => setFormData({ ...formData, show_on_website: e.target.checked })} 
                />
                <Globe size={16} color="#2563eb" /> Show on Website Cards Carousel
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontWeight: '600', color: '#334155' }}>
                <input 
                  type="checkbox" 
                  checked={formData.show_on_app} 
                  onChange={e => setFormData({ ...formData, show_on_app: e.target.checked })} 
                />
                <Smartphone size={16} color="#16a34a" /> Show on Mobile App Daily Greeting
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontWeight: '600', color: '#334155' }}>
                <input 
                  type="checkbox" 
                  checked={formData.is_active} 
                  onChange={e => setFormData({ ...formData, is_active: e.target.checked })} 
                />
                Active Status
              </label>
            </div>
          </div>

          <div className="form-btn-row">
            <button type="button" className="btn btn-success" onClick={() => setIsListView(true)}>
              Back to List
            </button>
            <Button type="button" variant="outline" onClick={resetForm}>
              Reset
            </Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save Item'}
            </Button>
          </div>
        </form>
        </div>
      </div>
    );
  }

  return (
    <div className="module-container" style={{ padding: 0 }}>
      <TableControls
        addButtonLabel="+ Add Wish / Quote"
        onAddClick={() => { resetForm(); setIsListView(false); }}
        searchValue={search}
        onSearchChange={setSearch}
        title="Wishes_&_Quotes_Management"
      />
      <DataTable
        columns={columns}
        rows={filtered}
        onEdit={handleEdit}
        onDelete={handleDelete}
        totalCount={filtered.length}
      />
      <AlertModal show={modal.show} onClose={() => setModal({ ...modal, show: false })} title={modal.title} message={modal.message} type={modal.type} />
      <ConfirmModal isOpen={confirmModal.show} onClose={() => setConfirmModal({ ...confirmModal, show: false })} onConfirm={confirmModal.onConfirm} title={confirmModal.title} message={confirmModal.message} />
    </div>
  );
};

export default WishesSetup;
