import React, { useState, useEffect, useRef } from 'react';
import API_URL from '../../../config/api';
import TableControls from '../../../components/TableControls';
import DataTable from '../../../components/DataTable';
import ConfirmModal from '../../../components/ConfirmModal';
import { alertDialog } from '../../../components/ConfirmDialog';
import { Star, Upload } from 'lucide-react';
import '../../../index.css';
import Button from '../../../components/ui/Button';

const emptyForm = {
  client_name: '',
  client_designation: '',
  message: '',
  rating: 5,
  order_no: 0,
  is_active: true
};

const TestimonialSetup = () => {
  const [testimonials, setTestimonials] = useState([]);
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

  const fetchTestimonials = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('erp_token');
      const res = await fetch(`${API_URL}/api/website/testimonials`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      if (res.ok) {
        const data = await res.json();
        setTestimonials(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTestimonials();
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

  const filtered = testimonials.filter(t => {
    const searchString = search.toLowerCase();
    return (
      (t.client_name || '').toLowerCase().includes(searchString) ||
      (t.message || '').toLowerCase().includes(searchString)
    );
  });

  const totalPages = Math.ceil(filtered.length / entries);
  const displayedRows = filtered.slice((currentPage - 1) * entries, currentPage * entries);

  const handleEdit = (row, idx) => {
    setForm({
      id: row.id,
      client_name: row.client_name || '',
      client_designation: row.client_designation || '',
      message: row.message || '',
      rating: row.rating || 5,
      order_no: row.order_no || 0,
      is_active: !!row.is_active
    });
    setImageFile(null);
    setImagePreview(row.image_url ? `${API_URL}${row.image_url}` : null);
    setEditIndex(idx);
    setShowForm(true);
  };

  const handleDelete = (row, idx) => {
    setModal({
      show: true,
      type: 'danger',
      title: 'Delete Testimonial',
      message: `Are you sure you want to delete the testimonial from "${row.client_name}"?`,
      confirmLabel: 'Delete Now',
      onConfirm: async () => {
        try {
          const token = localStorage.getItem('erp_token') || localStorage.getItem('token');
          const res = await fetch(`${API_URL}/api/website/testimonials/${row.id}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` }
          });
          if (res.ok) fetchTestimonials();
        } catch (err) {
          console.error("Failed to delete testimonial", err);
        }
        setModal({ ...modal, show: false });
      }
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.client_name.trim() || !form.message.trim()) {
      await alertDialog("Client Name and Message are required", { type: "warning" });
      return;
    }

    try {
      const token = localStorage.getItem('erp_token') || localStorage.getItem('token');
      
      const data = new FormData();
      Object.keys(form).forEach(key => data.append(key, form[key]));
      if (imageFile) data.append('image', imageFile);
      
      const url = form.id ? `${API_URL}/api/website/testimonials/${form.id}` : `${API_URL}/api/website/testimonials`;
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
        fetchTestimonials();
      } else {
        await alertDialog("Failed to save testimonial.", { type: "danger" });
      }
    } catch (err) {
      console.error("Failed to save testimonial", err);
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
            <img src={`${API_URL}${row.image_url}`} alt={row.client_name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          ) : (
            <span style={{ fontSize: '16px', fontWeight: 'bold', color: '#64748b' }}>{row.client_name?.charAt(0)}</span>
          )}
        </div>
      )
    },
    { key: 'client_name', label: 'CLIENT NAME', width: 200 },
    { key: 'client_designation', label: 'DESIGNATION', width: 180 },
    { key: 'message', label: 'MESSAGE', align: 'left', render: row => row.message.length > 50 ? row.message.substring(0, 50) + '...' : row.message },
    { 
      key: 'rating', 
      label: 'RATING', 
      align: 'center', 
      width: 120,
      render: row => (
        <div style={{ display: 'flex', gap: '2px', justifyContent: 'center' }}>
          {[...Array(5)].map((_, i) => (
            <Star key={i} size={12} fill={i < row.rating ? '#fbbf24' : 'none'} color={i < row.rating ? '#fbbf24' : '#cbd5e1'} />
          ))}
        </div>
      )
    },
    { key: 'order_no', label: 'ORDER', align: 'center', width: 80 },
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
                <label style={{ marginBottom: '8px' }}>Photo</label>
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
                    <label>Client Name<span className="req">*</span></label>
                    <input type="text" required value={form.client_name}
                      onChange={e => setForm({ ...form, client_name: e.target.value })} 
                      placeholder="e.g. John Doe" />
                  </div>
                  <div className="form-group" style={{ flex: '1' }}>
                    <label>Designation / Relation</label>
                    <input type="text" value={form.client_designation}
                      onChange={e => setForm({ ...form, client_designation: e.target.value })} 
                      placeholder="e.g. Parent of Grade 10" />
                  </div>
                  <div className="form-group" style={{ flex: '0.6' }}>
                    <label>Rating</label>
                    <select value={form.rating} onChange={e => setForm({ ...form, rating: parseInt(e.target.value) })}>
                      <option value="5">5 Stars</option>
                      <option value="4">4 Stars</option>
                      <option value="3">3 Stars</option>
                      <option value="2">2 Stars</option>
                      <option value="1">1 Star</option>
                    </select>
                  </div>
                </div>

                <div className="form-row" style={{ gap: '15px' }}>
                  <div className="form-group" style={{ flex: '1' }}>
                    <label>Testimonial Message<span className="req">*</span></label>
                    <textarea 
                      required
                      value={form.message} 
                      rows="3"
                      style={{ minHeight: '60px', resize: 'vertical' }}
                      onChange={e => setForm({ ...form, message: e.target.value })} 
                      placeholder="Enter the testimonial message here..."
                    />
                  </div>
                  <div className="form-group" style={{ flex: '0.4' }}>
                    <label>Order No.</label>
                    <input type="number" value={form.order_no}
                      onChange={e => setForm({ ...form, order_no: parseInt(e.target.value) || 0 })} />
                  </div>
                  <div className="form-group" style={{ flex: '0.4', paddingTop: '25px' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', margin: 0 }}>
                      <input type="checkbox" checked={form.is_active} style={{ width: '18px', height: '18px' }}
                        onChange={e => setForm({ ...form, is_active: e.target.checked })} />
                      <span style={{ fontSize: '13px', fontWeight: 'bold', color: '#111' }}>Is Active</span>
                    </label>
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
              <Button type="submit" variant="primary">Save Testimonial</Button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="module-container" style={{ padding: 0 }}>
      <TableControls
          addButtonLabel="+ Add Testimonial"
          onAddClick={() => {
            const nextOrder = testimonials.length > 0 ? Math.max(...testimonials.map(t => t.order_no || 0)) + 1 : 1;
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
          title="Testimonials_List"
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

export default TestimonialSetup;
