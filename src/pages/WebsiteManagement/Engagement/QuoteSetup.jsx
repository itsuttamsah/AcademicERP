import React, { useState, useEffect, useRef } from 'react';
import API_URL from '../../../config/api';
import { Upload } from 'lucide-react';
import TableControls from '../../../components/TableControls';
import DataTable from '../../../components/DataTable';
import ConfirmModal from '../../../components/ConfirmModal';
import { alertDialog } from '../../../components/ConfirmDialog';
import '../../../index.css';
import Button from '../../../components/ui/Button';

const emptyForm = {
  quote_text: '',
  author_name: '',
  author_designation: '',
  order_no: 0,
  is_active: true
};

const QuoteSetup = () => {
  const [quotes, setQuotes] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editIndex, setEditIndex] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [search, setSearch] = useState('');
  const [entries, setEntries] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [modal, setModal] = useState({ show: false, type: 'warning', title: '', message: '', action: null });
  
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const fileInputRef = useRef(null);

  const fetchQuotes = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('erp_token');
      const res = await fetch(`${API_URL}/api/website/quotes`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      if (res.ok) {
        const data = await res.json();
        setQuotes(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchQuotes();
  }, []);

  const handleImageChange = async (e) => {
    const file = e.target.files[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        await alertDialog('Image size should be less than 2MB', { type: "warning" });
        return;
      }
      setImageFile(file);
      setImagePreview(URL.createObjectURL(file));
    }
  };

  const filtered = quotes.filter(q => {
    const searchString = search.toLowerCase();
    return (
      (q.quote_text || '').toLowerCase().includes(searchString) ||
      (q.author_name || '').toLowerCase().includes(searchString)
    );
  });

  const totalPages = Math.ceil(filtered.length / entries);
  const displayedRows = filtered.slice((currentPage - 1) * entries, currentPage * entries);

  const handleEdit = (row, idx) => {
    setForm({
      id: row.id,
      quote_text: row.quote_text || '',
      author_name: row.author_name || '',
      author_designation: row.author_designation || '',
      order_no: row.order_no || 0,
      is_active: !!row.is_active
    });
    setEditIndex(idx);
    setImageFile(null);
    setImagePreview(row.image_url ? `${API_URL}${row.image_url}` : null);
    setShowForm(true);
  };

  const handleDelete = (row, idx) => {
    setModal({
      show: true,
      type: 'danger',
      title: 'Delete Quote',
      message: `Are you sure you want to delete this quote by "${row.author_name}"?`,
      confirmLabel: 'Delete Now',
      onConfirm: async () => {
        try {
          const token = localStorage.getItem('erp_token') || localStorage.getItem('token');
          const res = await fetch(`${API_URL}/api/website/quotes/${row.id}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` }
          });
          if (res.ok) fetchQuotes();
        } catch (err) {
          console.error("Failed to delete quote", err);
        }
        setModal({ ...modal, show: false });
      }
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.quote_text.trim() || !form.author_name.trim()) {
      await alertDialog("Quote Text and Author Name are required", { type: "warning" });
      return;
    }

    try {
      const token = localStorage.getItem('erp_token') || localStorage.getItem('token');
      
      const data = new FormData();
      Object.keys(form).forEach(key => data.append(key, form[key]));
      if (imageFile) data.append('image', imageFile);
      
      const url = form.id ? `${API_URL}/api/website/quotes/${form.id}` : `${API_URL}/api/website/quotes`;
      const method = form.id ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Authorization': `Bearer ${token}` },
        body: data
      });
      
      if (res.ok) {
        setShowForm(false);
        setEditIndex(null);
        setForm(emptyForm);
        setImageFile(null);
        setImagePreview(null);
        setCurrentPage(1);
        fetchQuotes();
      } else {
        await alertDialog("Failed to save quote.", { type: "danger" });
      }
    } catch (err) {
      console.error("Failed to save quote", err);
      await alertDialog("Network error: Could not reach the server.", { type: "danger" });
    }
  };

  const columns = [
    { 
      key: 'image', 
      label: 'PHOTO', 
      align: 'center', 
      width: 80,
      render: row => (
        <div style={{ width: '40px', height: '40px', borderRadius: '50%', overflow: 'hidden', background: '#e2e8f0', margin: '0 auto', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          {row.image_url ? (
            <img src={`${API_URL}${row.image_url}`} alt={row.author_name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          ) : (
            <span style={{ fontSize: '16px', fontWeight: 'bold', color: '#64748b' }}>{row.author_name?.charAt(0)}</span>
          )}
        </div>
      )
    },
    { key: 'order_no', label: 'ORDER NO.', align: 'center', width: 90 },
    { key: 'quote_text', label: 'QUOTE TEXT', align: 'left', render: row => row.quote_text.length > 80 ? row.quote_text.substring(0, 80) + '...' : row.quote_text },
    { key: 'author_name', label: 'AUTHOR NAME', width: 200 },
    { key: 'author_designation', label: 'DESIGNATION', width: 180 },
    { 
      key: 'is_active', 
      label: 'STATUS', 
      align: 'center', 
      width: 100,
      render: row => (
        <span className={`status-badge ${row.is_active ? 'active' : 'inactive'}`}>
          {row.is_active ? 'Active' : 'Inactive'}
        </span>
      )
    }
  ];

  if (showForm) {
    return (
      <div className="module-container" style={{ padding: 0 }}>
        <div className="form-section animate-fadeIn" style={{ padding: 0 }}>
          <form onSubmit={handleSave}>
            <div className="form-row" style={{ gap: '20px', marginBottom: '15px' }}>
              
              {/* Image Upload Area */}
              <div style={{ flex: '0 0 120px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <label style={{ marginBottom: '8px' }}>Author Photo</label>
                <div 
                  style={{
                    width: '100px', height: '100px', borderRadius: '50%', border: '2px dashed #cbd5e1', 
                    background: '#f8fafc', display: 'flex', flexDirection: 'column', alignItems: 'center', 
                    justifyContent: 'center', cursor: 'pointer', overflow: 'hidden', position: 'relative'
                  }}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {imagePreview ? (
                    <img src={imagePreview} alt="Preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (
                    <>
                      <Upload size={20} color="#94a3b8" style={{ marginBottom: '4px' }} />
                      <span style={{ fontSize: '10px', color: '#94a3b8', fontWeight: '600' }}>UPLOAD</span>
                    </>
                  )}
                  <input type="file" ref={fileInputRef} onChange={handleImageChange} accept="image/*" style={{ display: 'none' }} />
                </div>
              </div>

              {/* Form Fields Area */}
              <div style={{ flex: '1', display: 'flex', flexDirection: 'column', gap: '15px' }}>
                <div className="form-row" style={{ gap: '15px' }}>
                  <div className="form-group" style={{ flex: '1' }}>
                    <label>Author Name<span className="req">*</span></label>
                    <input type="text" required value={form.author_name}
                      onChange={e => setForm({ ...form, author_name: e.target.value })} 
                      placeholder="e.g. Albert Einstein" />
                  </div>
                  <div className="form-group" style={{ flex: '1' }}>
                    <label>Designation</label>
                    <input type="text" value={form.author_designation}
                      onChange={e => setForm({ ...form, author_designation: e.target.value })} 
                      placeholder="e.g. Scientist" />
                  </div>
                  <div className="form-group" style={{ flex: '0.5' }}>
                    <label>Order No.</label>
                    <input type="number" value={form.order_no}
                      onChange={e => setForm({ ...form, order_no: parseInt(e.target.value) || 0 })} />
                  </div>
                  <div className="form-group" style={{ flex: '0.5', paddingTop: '25px' }}>
                    <label className="premium-toggle">
                      <input 
                        type="checkbox" 
                        checked={form.is_active} 
                        onChange={e => setForm({ ...form, is_active: e.target.checked })} 
                      />
                      <span className="slider"></span>
                      <span className="toggle-label">Active</span>
                    </label>
                  </div>
                </div>

                <div className="form-row" style={{ gap: '15px' }}>
                  <div className="form-group" style={{ flex: '1' }}>
                    <label>Quote Text<span className="req">*</span></label>
                    <textarea 
                      required
                      value={form.quote_text} 
                      rows="3"
                      style={{ minHeight: '60px', resize: 'vertical' }}
                      onChange={e => setForm({ ...form, quote_text: e.target.value })} 
                      placeholder="Enter inspirational quote..."
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="form-btn-row">
              <button type="button" className="btn btn-success"
                onClick={() => { setShowForm(false); setEditIndex(null); setForm(emptyForm); setImageFile(null); setImagePreview(null); }}>
                Back To List
              </button>
              <Button type="button" variant="outline"
                onClick={() => { setForm(emptyForm); setImageFile(null); setImagePreview(null); }}>
                Reset
              </Button>
              <Button type="submit" variant="primary">Save Quote</Button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="module-container" style={{ padding: 0 }}>
      <TableControls
          addButtonLabel="+ Add Quote"
          onAddClick={() => {
            const nextOrder = quotes.length > 0 ? Math.max(...quotes.map(q => q.order_no || 0)) + 1 : 1;
            setForm({ ...emptyForm, order_no: nextOrder });
            setImageFile(null);
            setImagePreview(null);
            setEditIndex(null);
            setShowForm(true);
          }}
          searchValue={search}
          onSearchChange={(val) => { setSearch(val); setCurrentPage(1); }}
          showEntries={entries}
          onEntriesChange={(val) => { setEntries(val); setCurrentPage(1); }}
          data={filtered}
          columns={columns}
          title="Quotes_List"
        />
        <DataTable
          columns={columns}
          rows={displayedRows}
          onEdit={handleEdit}
          onDelete={handleDelete}
          totalCount={filtered.length}
          pagination={{
            current: currentPage,
            total: totalPages,
            perPage: entries,
            onChange: setCurrentPage
          }}
        />
      <ConfirmModal
        isOpen={modal.show}
        onClose={() => setModal({ ...modal, show: false })}
        onConfirm={modal.onConfirm}
        title={modal.title}
        message={modal.message}
        type={modal.type}
        confirmLabel={modal.confirmLabel}
        cancelLabel="Cancel"
      />
    </div>
  );
};

export default QuoteSetup;
