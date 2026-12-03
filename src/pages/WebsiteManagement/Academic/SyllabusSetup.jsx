import React, { useState, useEffect } from 'react';
import API_URL from '../../../config/api';
import ConfirmModal from '../../../components/ConfirmModal';
import TableControls from '../../../components/TableControls';
import DataTable from '../../../components/DataTable';
import { Spinner } from '../../../components/ui/Spinner';
import '../../../index.css';
import Button from '../../../components/ui/Button';

const SyllabusSetup = () => {
  const [isListView, setIsListView] = useState(true);
  const [syllabusList, setSyllabusList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [formData, setFormData] = useState({
    class_name: '', subject_code: '', subject_name: '', book_name: '', publisher: '', order_no: 1
  });
  const [editingId, setEditingId] = useState(null);

  // Page Info (Hero Section)
  const pageSlug = 'syllabus';
  const [pageInfo, setPageInfo] = useState({ title: '', hero_image: '' });
  const [heroFile, setHeroFile] = useState(null);
  const [heroPreview, setHeroPreview] = useState(null);
  const [updatingPage, setUpdatingPage] = useState(false);

  const [search, setSearch] = useState('');
  const [modal, setModal] = useState({ show: false, type: 'success', title: '', message: '' });

  const fetchSyllabus = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_URL}/api/website/pages/syllabus-list`, { headers: (localStorage.getItem('erp_token') || localStorage.getItem('token')) ? { Authorization: `Bearer ${localStorage.getItem('erp_token') || localStorage.getItem('token')}` } : {} });
      if (res.ok) {
        const data = await res.json();
        setSyllabusList(Array.isArray(data) ? data : []);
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

  useEffect(() => { fetchSyllabus(); loadPageInfo(); }, []);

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
    if (!formData.class_name || !formData.book_name) {
      setModal({ show: true, type: 'warning', title: 'Required', message: 'Class and Book Name are required.' });
      return;
    }

    setSaving(true);
    try {
      const token = localStorage.getItem('erp_token');
      const url = editingId ? `${API_URL}/api/website/pages/syllabus-list/${editingId}` : `${API_URL}/api/website/pages/syllabus-list`;
      const method = editingId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(formData)
      });

      if (res.ok) {
        setModal({ show: true, type: 'success', title: 'Success', message: 'Syllabus item saved!' });
        setIsListView(true);
        fetchSyllabus();
        resetForm();
      } else {
        const errorData = await res.json();
        setModal({ show: true, type: 'danger', title: 'Error', message: errorData.error || 'Failed to save syllabus.' });
      }
    } catch (err) {
      console.error('Save error:', err);
      setModal({ show: true, type: 'danger', title: 'Error', message: 'Network error. Please check your connection.' });
    } finally {
      setSaving(false);
    }
  };

  const editSyllabus = (s) => {
    setEditingId(s.id);
    setFormData({
      class_name: s.class_name, 
      subject_code: s.subject_code || '',
      subject_name: s.subject_name || '',
      book_name: s.book_name || '', 
      publisher: s.publisher || '', 
      order_no: s.order_no
    });
    setIsListView(false);
  };

  const deleteSyllabus = async (s) => {
    setModal({
      show: true, type: 'danger', title: 'Delete Entry',
      message: `Are you sure you want to delete this book for "${s.class_name}"?`,
      confirmLabel: 'Delete Now',
      onConfirm: async () => {
        try {
          const token = localStorage.getItem('erp_token');
          await fetch(`${API_URL}/api/website/pages/syllabus-list/${s.id}`, {
            method: 'DELETE', headers: { 'Authorization': `Bearer ${token}` }
          });
          fetchSyllabus();
        } catch (err) { console.error(err); }
        setModal({ ...modal, show: false });
      }
    });
  };

  const resetForm = () => {
    setEditingId(null);
    setFormData({
      class_name: '', subject_code: '', subject_name: '', book_name: '', publisher: '',
      order_no: syllabusList.length + 1
    });
  };

  const columns = [
    { key: 'class_name', label: 'CLASS', align: 'left', width: 100 },
    { key: 'subject_code', label: 'CODE', align: 'left', width: 100 },
    { key: 'subject_name', label: 'SUBJECT', align: 'left' },
    { key: 'book_name', label: 'BOOK NAME', align: 'left' },
    { key: 'publisher', label: 'PUBLISHER', align: 'left' },
    { key: 'order_no', label: 'ORDER', align: 'center', width: 80 },
  ];

  const filteredSyllabus = syllabusList.filter(s =>
    `${s.class_name || ''} ${s.book_name || ''} ${s.subject_name || ''}`.toLowerCase().includes((search || '').toLowerCase())
  );

  if (loading && syllabusList.length === 0) return <Spinner text="Loading syllabus..." container />;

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
                placeholder="Banner Title (e.g. Program & Syllabus)"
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
            addButtonLabel="+ Add Book/Syllabus"
            onAddClick={() => { resetForm(); setIsListView(false); }}
            searchValue={search}
            onSearchChange={setSearch}
            showEntries={10}
            onEntriesChange={() => {}}
            data={filteredSyllabus}
            columns={columns}
            title="Syllabus_List"
          />
          <DataTable
            columns={columns}
            rows={filteredSyllabus}
            onEdit={editSyllabus}
            onDelete={deleteSyllabus}
            totalCount={filteredSyllabus.length}
          />
        </div>
      ) : (
        <div className="form-section animate-fadeIn" style={{ padding: 0 }}>
          <h3 style={{ borderBottom: '1px solid var(--gray-border)', paddingBottom: '10px', marginBottom: '20px', color: 'var(--text-dark)', fontSize: '18px' }}>
            {editingId ? 'Edit Syllabus Entry' : 'Add New Syllabus Entry'}
          </h3>
          
          <form onSubmit={handleSave}>
            <div className="form-row" style={{ gap: '20px', marginBottom: '20px' }}>
              <div className="form-group" style={{ flex: 1 }}>
                <label>Class <span className="req">*</span></label>
                <input type="text" value={formData.class_name} onChange={e => setFormData({...formData, class_name: e.target.value})} placeholder="e.g. Class 1, Nursery, etc." />
              </div>
              <div className="form-group" style={{ width: '150px' }}>
                <label>Subject Code</label>
                <input type="text" value={formData.subject_code} onChange={e => setFormData({...formData, subject_code: e.target.value})} placeholder="e.g. ENG001" />
              </div>
              <div className="form-group" style={{ flex: 1 }}>
                <label>Subject Name</label>
                <input type="text" value={formData.subject_name} onChange={e => setFormData({...formData, subject_name: e.target.value})} placeholder="e.g. English, Mathematics" />
              </div>
            </div>

            <div className="form-row" style={{ gap: '20px', marginBottom: '20px' }}>
              <div className="form-group" style={{ flex: 1 }}>
                <label>Book Name <span className="req">*</span></label>
                <input type="text" value={formData.book_name} onChange={e => setFormData({...formData, book_name: e.target.value})} placeholder="e.g. New World English" />
              </div>
              <div className="form-group" style={{ flex: 1 }}>
                <label>Publisher</label>
                <input type="text" value={formData.publisher} onChange={e => setFormData({...formData, publisher: e.target.value})} placeholder="e.g. Oxford Press" />
              </div>
              <div className="form-group" style={{ width: '120px' }}>
                <label>Order No.</label>
                <input type="number" value={formData.order_no} onChange={e => setFormData({...formData, order_no: e.target.value})} />
              </div>
            </div>

            <div className="form-btn-row">
              <button type="button" onClick={() => setIsListView(true)} className="btn btn-success">Back To List</button>
              <Button type="button" onClick={resetForm} variant="outline">Reset</Button>
              <Button type="submit" variant="primary" disabled={saving}>
                {saving ? 'Saving...' : editingId ? 'Update' : 'Save'}
              </Button>
            </div>
          </form>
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

export default SyllabusSetup;
