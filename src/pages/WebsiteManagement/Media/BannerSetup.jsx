import React, { useState, useEffect, useRef } from 'react';
import { Eye } from 'lucide-react';
import NepaliDate from 'nepali-date-converter';
import API_URL from '../../../config/api';
import AlertModal from '../../../components/AlertModal';
import TableControls from '../../../components/TableControls';
import DataTable from '../../../components/DataTable';
import NepaliDatePicker from '../../../components/NepaliDatePicker';
import '../../../index.css';
import { TableSpinner } from '../../../components/ui/Spinner';
import Button, { TableEditButton, TableDeleteButton } from '../../../components/ui/Button';

const MAX_BANNER_SIZE_BYTES = 25 * 1024 * 1024;

const EMPTY_FORM = {
  title: '',
  description: '',
  link_url: '',
  button_text: 'Learn More',
  start_date: '',
  end_date: '',
  sort_order: 0,
  is_active: true,
  display_each_time: true,
  for_online_registration: false,
};

const BannerSetup = () => {
  const [isListView, setIsListView] = useState(true);
  const [banners, setBanners] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [showEntries, setShowEntries] = useState(10);
  const [formData, setFormData] = useState({ ...EMPTY_FORM });
  const [imageFile, setImageFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [modal, setModal] = useState({ show: false, type: 'success', title: '', message: '' });
  const [previewModal, setPreviewModal] = useState({ show: false, banner: null });
  const fileInputRef = useRef(null);

  // ---------- helpers ----------
  const getTodayBS = () => {
    try {
      const nd = new NepaliDate();
      return `${nd.getYear()}-${String(nd.getMonth() + 1).padStart(2, '0')}-${String(nd.getDate()).padStart(2, '0')}`;
    } catch { return ''; }
  };

  const showAlert = (type, title, message) =>
    setModal({ show: true, type, title, message });

  const resetForm = () => {
    setEditingId(null);
    setFormData({ ...EMPTY_FORM });
    setImageFile(null);
    setPreviewUrl(null);
  };

  // ---------- fetch ----------
  const fetchBanners = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('erp_token') || localStorage.getItem('token');
      const res = await fetch(`${API_URL}/api/website/banners`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });

      if (!res.ok) {
        const text = await res.text();
        console.error('Failed to fetch banners:', text.slice(0, 200));
        return;
      }

      const data = await res.json();
      setBanners(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Banner fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchBanners(); }, []);

  // ---------- filter ----------
  const filtered = banners.filter(b => {
    const q = search.toLowerCase();
    return (
      `${b.title || ''}${b.link_url || ''}`.toLowerCase().includes(q)
    );
  }).slice(0, showEntries === 999999 ? undefined : showEntries);

  // ---------- submit ----------
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      showAlert('danger', 'Validation Error', 'Title is required.');
      return;
    }
    setSaving(true);
    const data = new FormData();
    Object.keys(formData).forEach(key => {
      if (key === 'is_active' || key === 'display_each_time' || key === 'for_online_registration') {
        data.append(key, formData[key] ? '1' : 'false');
      } else {
        data.append(key, formData[key] ?? '');
      }
    });
    if (imageFile) data.append('image', imageFile);

    try {
      const token = localStorage.getItem('erp_token');
      const method = editingId ? 'PUT' : 'POST';
      const url = editingId
        ? `${API_URL}/api/website/banners/${editingId}`
        : `${API_URL}/api/website/banners`;

      const res = await fetch(url, {
        method,
        headers: { Authorization: `Bearer ${token}` },
        body: data,
      });

      if (res.ok) {
        showAlert('success', 'Success', `Banner ${editingId ? 'updated' : 'added'} successfully!`);
        setIsListView(true);
        resetForm();
        fetchBanners();
      } else {
        let message = 'Something went wrong.';
        try {
          const err = await res.json();
          message = err.error || message;
        } catch {
          const text = await res.text();
          if (text) message = text;
        }

        if (res.status === 413 || /25 MB|too large|file size/i.test(message)) {
          showAlert('danger', 'Validation Error', 'Please upload an image with a file size of less than 25 MB.');
        } else {
          showAlert('danger', 'Error', message);
        }
      }
    } catch (err) {
      console.error(err);
      showAlert('danger', 'Error', 'Network error. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  // ---------- edit ----------
  const handleEdit = (row) => {
    setEditingId(row.id);
    setFormData({
      title: row.title || '',
      description: row.description || '',
      link_url: row.link_url || '',
      button_text: row.button_text || 'Learn More',
      start_date: row.start_date || '',
      end_date: row.end_date || '',
      sort_order: row.sort_order || 0,
      is_active: row.is_active === 1,
      display_each_time: row.display_each_time === 1,
      for_online_registration: row.for_online_registration === 1,
    });
    setPreviewUrl(row.image_url || null);
    setImageFile(null);
    setIsListView(false);
  };

  // ---------- delete ----------
  const handleDelete = async (row) => {
    setModal({
      show: true, type: 'danger',
      title: 'Delete Banner',
      message: `Are you sure you want to delete "${row.title}"? This cannot be undone.`,
      onConfirm: async () => {
        try {
          const token = localStorage.getItem('erp_token');
          await fetch(`${API_URL}/api/website/banners/${row.id}`, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${token}` },
          });
          fetchBanners();
        } catch (err) { console.error(err); }
      },
    });
  };

  // ---------- image ----------
  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (file.size > MAX_BANNER_SIZE_BYTES) {
      showAlert('danger', 'Validation Error', 'Please upload an image with a file size of less than 25 MB.');
      setImageFile(null);
      setPreviewUrl(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    setImageFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const removeImage = () => {
    setImageFile(null);
    setPreviewUrl(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // ---------- status badge ----------
  const StatusBadge = ({ banner }) => {
    const today = getTodayBS();
    const start = banner.start_date || '';
    const end = banner.end_date || '';
    const isInactive = banner.is_active !== 1;
    const isExpired = end && end < today;
    const isFuture = start && start > today;

    let label = 'Live';
    let cls = 'badge-success';
    if (isInactive)      { label = 'Inactive'; cls = 'badge-secondary'; }
    else if (isExpired)  { label = 'Expired';  cls = 'badge-danger'; }
    else if (isFuture)   { label = 'Scheduled'; cls = 'badge-warning'; }

    return <span className={`status-badge ${cls}`}>{label}</span>;
  };

  // ---------- table columns ----------
  const columns = [
    { key: 'sort_order', label: 'ORDER NO', width: 90, align: 'center', render: r => r.sort_order },
    { key: 'title', label: 'TITLE', render: r => (
      <div>
        <div style={{ fontWeight: 600, color: '#1e293b' }}>{r.title}</div>
        {r.description && <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: 2 }}>{r.description.substring(0, 60)}{r.description.length > 60 ? '…' : ''}</div>}
      </div>
    )},
    { key: 'display_each_time', label: 'DISPLAY EACH TIME', align: 'center', render: r =>
      <span style={{ color: r.display_each_time ? '#16a34a' : '#94a3b8', fontWeight: 600 }}>
        {r.display_each_time ? 'True' : 'False'}
      </span>
    },
    { key: 'validupto', label: 'VALIDUPTO', render: r => {
      const start = r.start_date ? r.start_date.split('T')[0] : '—';
      const end = r.end_date ? r.end_date.split('T')[0] : '—';
      return (
        <span style={{ fontSize: '12px', color: '#475569' }}>
          {start} TO {end}
        </span>
      );
    }},
    { key: 'for_online_registration', label: 'ONLINE REGISTRATION', align: 'center', render: r =>
      <span style={{ color: r.for_online_registration ? '#16a34a' : '#94a3b8', fontWeight: 600 }}>
        {r.for_online_registration ? 'True' : 'False'}
      </span>
    },
    { key: 'link_url', label: 'LINK', render: r => r.link_url
      ? <a href={r.link_url} target="_blank" rel="noreferrer" style={{ color: 'var(--primary)', fontSize: '12px', wordBreak: 'break-all' }}>{r.link_url}</a>
      : <span style={{ color: '#cbd5e1' }}>—</span>
    },
  ];

  // Custom action column with preview eye icon
  const renderActions = (row) => (
    <div className="tbl-action-btns" style={{ justifyContent: 'center' }}>
      <Button
        type="button"
        variant="edit"
        size="icon"
        icon={Eye}
        title="Preview"
        onClick={() => setPreviewModal({ show: true, banner: row })}
        style={{ color: '#0583ad' }}
      />
      <TableEditButton
        title="Edit"
        onClick={() => handleEdit(row)}
      />
      <TableDeleteButton
        title="Delete"
        onClick={() => handleDelete(row)}
      />
    </div>
  );

  return (
    <div className="animate-fadeIn" >

      {/* ─── LIST VIEW ─── */}
      {isListView && (
        <>
          <TableControls
            addButtonLabel="+ Add Banner"
            onAddClick={() => { resetForm(); setIsListView(false); }}
            searchValue={search}
            onSearchChange={setSearch}
            showEntries={showEntries}
            onEntriesChange={setShowEntries}
            data={filtered}
            columns={columns}
            title="Popup_Banners"
          />

          {/* Custom table with eye+edit+delete */}
          <div className="data-table-wrap">
            <div className="data-table-container">
              <table className="data-table">
                <thead>
                  <tr>
                    {columns.map((col, i) => (
                      <th key={i} style={{ textAlign: col.align || 'left', width: col.width }}>
                        {col.label}
                      </th>
                    ))}
                    <th style={{ textAlign: 'center', width: 110 }}>ACTION</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <TableSpinner colSpan={columns.length + 1} text="Loading banners..." />
                  ) : filtered.length === 0 ? (
                    <tr><td colSpan={columns.length + 1} style={{ textAlign: 'center', padding: 28, color: '#999' }}>No entries found</td></tr>
                  ) : filtered.map((row, idx) => (
                    <tr key={idx}>
                      {columns.map((col, ci) => (
                        <td key={ci} style={{ textAlign: col.align || 'left' }}>
                          {col.render ? col.render(row, idx) : row[col.key]}
                        </td>
                      ))}
                      <td style={{ textAlign: 'center' }}>{renderActions(row)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div className="data-table-footer">
            <span>Showing {Math.min(filtered.length, banners.length)} of {banners.length} entries</span>
          </div>
        </>
      )}

      {/* ─── FORM VIEW ─── */}
      {!isListView && (
        <div className="animate-fadeIn">
          <form onSubmit={handleSubmit}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: '24px', alignItems: 'start' }}>

              {/* Left: Form Fields */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>

                {/* Row 1: Title + Order No */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 160px', gap: '16px' }}>
                  <div className="form-group">
                    <label>Title <span className="req">*</span></label>
                    <input
                      type="text"
                      value={formData.title}
                      onChange={e => setFormData({ ...formData, title: e.target.value })}
                      placeholder="Banner title..."
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>Order No.</label>
                    <input
                      type="number"
                      value={formData.sort_order}
                      onChange={e => setFormData({ ...formData, sort_order: Number(e.target.value) })}
                    />
                  </div>
                </div>

                {/* Row 2: Description */}
                <div className="form-group">
                  <label>Description</label>
                  <input
                    type="text"
                    value={formData.description}
                    onChange={e => setFormData({ ...formData, description: e.target.value })}
                    placeholder="Short description (optional)..."
                  />
                </div>

                {/* Row 3: Link + Published On */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                  <div className="form-group">
                    <label>Link</label>
                    <input
                      type="text"
                      value={formData.link_url}
                      onChange={e => setFormData({ ...formData, link_url: e.target.value })}
                      placeholder="https://..."
                    />
                  </div>
                  <div className="form-group">
                    <label>Button Text</label>
                    <input
                      type="text"
                      value={formData.button_text}
                      onChange={e => setFormData({ ...formData, button_text: e.target.value })}
                      placeholder="Learn More"
                    />
                  </div>
                </div>

                {/* Row 4: Published On (start) + Valid Upto (end) */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                  <div className="form-group">
                    <label>Published On (BS) <span className="req">*</span></label>
                    <NepaliDatePicker
                      mode="bs"
                      value={formData.start_date}
                      onChange={val => setFormData({ ...formData, start_date: val })}
                    />
                  </div>
                  <div className="form-group">
                    <label>Valid Upto (BS) <span className="req">*</span></label>
                    <NepaliDatePicker
                      mode="bs"
                      value={formData.end_date}
                      onChange={val => setFormData({ ...formData, end_date: val })}
                    />
                  </div>
                </div>

                {/* Row 5: Checkboxes */}
                <div style={{ display: 'flex', gap: '28px', alignItems: 'center', padding: '10px 0' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '13px', color: '#475569', fontWeight: 500 }}>
                    <input
                      type="checkbox"
                      checked={formData.display_each_time}
                      onChange={e => setFormData({ ...formData, display_each_time: e.target.checked })}
                      style={{ width: '15px', height: '15px', accentColor: 'var(--primary)' }}
                    />
                    Display Each Time
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '13px', color: '#475569', fontWeight: 500 }}>
                    <input
                      type="checkbox"
                      checked={formData.for_online_registration}
                      onChange={e => setFormData({ ...formData, for_online_registration: e.target.checked })}
                      style={{ width: '15px', height: '15px', accentColor: 'var(--primary)' }}
                    />
                    For Online Registration
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '13px', color: '#475569', fontWeight: 500 }}>
                    <input
                      type="checkbox"
                      checked={formData.is_active}
                      onChange={e => setFormData({ ...formData, is_active: e.target.checked })}
                      style={{ width: '15px', height: '15px', accentColor: 'var(--primary)' }}
                    />
                    Active
                  </label>
                </div>

                {/* Action Buttons Row */}
                <div style={{ display: 'flex', gap: '10px', paddingTop: '10px', marginTop: '10px', justifyContent: 'center' }}>
                  <button
                    type="button"
                    className="btn btn-success"
                    onClick={() => { resetForm(); setIsListView(true); }}
                  >
                    Back To List
                  </button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={resetForm}
                  >
                    Reset
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    disabled={saving}
                    style={{ minWidth: 100 }}
                  >
                    {saving ? 'Saving...' : (editingId ? 'Update' : 'Save')}
                  </Button>
                </div>
              </div>

              {/* Right: Image Upload */}
              <div style={{ width: '200px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {/* Image Preview Box */}
                <div
                  style={{
                    width: '200px', height: '160px',
                    border: '1px solid var(--gray-border)', borderRadius: '4px',
                    background: '#f8fafc', overflow: 'hidden',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    position: 'relative',
                  }}
                >
                  {previewUrl ? (
                    <img
                      src={previewUrl.startsWith('blob:') ? previewUrl : `${API_URL}${previewUrl}`}
                      style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                      alt="Banner Preview"
                    />
                  ) : (
                    <div style={{ textAlign: 'center', color: '#cbd5e1' }}>
                      <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
                    </div>
                  )}
                </div>

                {/* Upload Button */}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  style={{
                    border: '1px solid var(--primary)', color: 'var(--primary)',
                    background: '#fff', borderRadius: '4px', padding: '7px 12px',
                    fontSize: '13px', fontWeight: 600, cursor: 'pointer', textAlign: 'center',
                    transition: '0.2s',
                  }}
                  onMouseOver={e => { e.currentTarget.style.background = 'var(--primary)'; e.currentTarget.style.color = '#fff'; }}
                  onMouseOut={e => { e.currentTarget.style.background = '#fff'; e.currentTarget.style.color = 'var(--primary)'; }}
                >
                  Upload Image*
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={handleImageChange}
                />

                {previewUrl && (
                  <button
                    type="button"
                    onClick={removeImage}
                    style={{ background: 'none', border: 'none', color: '#ef4444', fontSize: '12px', cursor: 'pointer', padding: 0, textAlign: 'center' }}
                  >
                    remove current image
                  </button>
                )}
              </div>
            </div>
          </form>
        </div>
      )}

      {/* ─── PREVIEW MODAL ─── */}
      {previewModal.show && previewModal.banner && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)', zIndex: 99998, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}
          onClick={() => setPreviewModal({ show: false, banner: null })}
        >
          <div
            style={{ background: '#fff', borderRadius: '12px', maxWidth: '480px', width: '100%', overflow: 'hidden', boxShadow: '0 25px 50px rgba(0,0,0,0.4)', animation: 'modalScaleUp 0.3s ease' }}
            onClick={e => e.stopPropagation()}
          >
            {previewModal.banner.image_url && (
              <img src={`${API_URL}${previewModal.banner.image_url}`} alt="Banner" style={{ width: '100%', display: 'block' }} />
            )}
            <div style={{ padding: '24px', textAlign: 'center' }}>
              <h3 style={{ margin: '0 0 8px', fontSize: '20px', fontWeight: 800, color: '#1e293b' }}>{previewModal.banner.title}</h3>
              {previewModal.banner.description && <p style={{ margin: '0 0 16px', color: '#64748b', fontSize: '14px' }}>{previewModal.banner.description}</p>}
              {previewModal.banner.link_url && (
                <a
                  href={previewModal.banner.link_url}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-primary"
                  style={{ display: 'inline-block', textDecoration: 'none' }}
                >
                  {previewModal.banner.button_text || 'Learn More'}
                </a>
              )}
            </div>
            <div style={{ padding: '12px 24px 20px', textAlign: 'center' }}>
              <button
                onClick={() => setPreviewModal({ show: false, banner: null })}
                style={{ background: 'none', border: '1px solid #e2e8f0', color: '#64748b', padding: '8px 24px', borderRadius: '6px', cursor: 'pointer', fontSize: '13px' }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── ALERT MODAL ─── */}
      <AlertModal
        show={modal.show}
        type={modal.type}
        title={modal.title}
        message={modal.message}
        onClose={() => setModal({ ...modal, show: false })}
        onConfirm={modal.onConfirm}
        confirmText={modal.onConfirm ? 'Delete' : 'Okay'}
        cancelText="Cancel"
        showCancel={!!modal.onConfirm}
      />

      <style>{`
        .data-table-footer {
          padding: 12px 16px; font-size: 13px; color: #64748b;
          border-top: 1px solid #f1f5f9;
        }
        @keyframes modalScaleUp { from { opacity:0; transform:scale(0.9); } to { opacity:1; transform:scale(1); } }
      `}</style>
    </div>
  );
};

export default BannerSetup;
