import React, { useState, useEffect, useRef } from 'react';
import API_URL from '../../../config/api';
import AlertModal from '../../../components/AlertModal';
import TableControls from '../../../components/TableControls';
import DataTable from '../../../components/DataTable';
import { Upload, FileText, Download, FolderDown, X, File, FileImage, FileSpreadsheet, FileBadge } from 'lucide-react';
import Button from '../../../components/ui/Button';

const DownloadsSetup = () => {
  const activeType = 'general-download';
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isListView, setIsListView] = useState(true);
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState({ show: false, type: 'success', title: '', message: '' });
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef(null);

  const [formData, setFormData] = useState({ title: '', order_no: 0, is_active: true });
  const [docFile, setDocFile] = useState(null);
  const [editingId, setEditingId] = useState(null);

  const fetchItems = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_URL}/api/website/downloads?type=${activeType}`, { headers: (localStorage.getItem('erp_token') || localStorage.getItem('token')) ? { Authorization: `Bearer ${localStorage.getItem('erp_token') || localStorage.getItem('token')}` } : {} });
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
    if (!formData.title) {
      setModal({ show: true, type: 'warning', title: 'Required', message: 'Title is required.' });
      return;
    }

    setSaving(true);
    const data = new FormData();
    data.append('type', activeType);
    Object.keys(formData).forEach(key => data.append(key, formData[key]));
    if (docFile) data.append('file', docFile);

    try {
      const token = localStorage.getItem('erp_token');
      const url = editingId ? `${API_URL}/api/website/downloads/${editingId}` : `${API_URL}/api/website/downloads`;
      const method = editingId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Authorization': `Bearer ${token}` },
        body: data
      });

      if (res.ok) {
        setModal({ show: true, type: 'success', title: 'Success', message: 'Downloadable file saved successfully!' });
        setIsListView(true);
        fetchItems();
        resetForm();
      }
    } catch (err) {} finally { setSaving(false); }
  };

  const resetForm = () => {
    setEditingId(null);
    setFormData({ title: '', order_no: items.length + 1, is_active: true });
    setDocFile(null);
  };

  const editItem = (item) => {
    setEditingId(item.id);
    setFormData({ title: item.title, order_no: item.order_no, is_active: !!item.is_active });
    setIsListView(false);
  };

  const deleteItem = async (item) => {
    setModal({
      show: true, type: 'danger', title: 'Delete File',
      message: `Are you sure you want to delete "${item.title}"?`,
      onConfirm: async () => {
        try {
          const token = localStorage.getItem('erp_token');
          const res = await fetch(`${API_URL}/api/website/downloads/${item.id}`, {
            method: 'DELETE', headers: { 'Authorization': `Bearer ${token}` }
          });
          if (res.ok) fetchItems();
        } catch (err) {}
      }
    });
  };

  const columns = [
    { key: 'order_no', label: 'ORDER', align: 'center', width: 80 },
    { key: 'title', label: 'FILE NAME / DESCRIPTION', align: 'left' },
    { 
      key: 'file_url', 
      label: 'DOWNLOAD', 
      width: 150,
      render: row => (
        <a href={`${API_URL}${row.file_url}`} target="_blank" rel="noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', color: '#10b981', fontWeight: '700', fontSize: '12px' }}>
          <Download size={14} /> DOWNLOAD
        </a>
      )
    },
    { 
      key: 'is_active', 
      label: 'STATUS', 
      width: 100, 
      align: 'center',
      render: row => row.is_active ? <span className="status-badge active">Active</span> : <span className="status-badge inactive">Hidden</span>
    }
  ];

  const filtered = items.filter(i => i.title.toLowerCase().includes(search.toLowerCase()));

  if (!isListView) {
    return (
      <div className="module-container" style={{ padding: 0 }}>
        <div className="form-section animate-fadeIn" style={{ padding: 0 }}>
          <form onSubmit={handleSave}>
            <div className="form-row" style={{ gap: '20px', marginBottom: '20px' }}>
              <div className="form-group" style={{ flex: 3 }}>
                <label>File Title<span className="req">*</span></label>
                <input type="text" value={formData.title} onChange={e => setFormData({...formData, title: e.target.value})} placeholder="e.g. School Calendar 2080" />
              </div>
              <div className="form-group" style={{ flex: 1 }}>
                <label>Order</label>
                <input type="number" value={formData.order_no} onChange={e => setFormData({...formData, order_no: e.target.value})} />
              </div>
            </div>

            {/* === FILE UPLOAD ZONE === */}
            <div
              style={{
                border: `2px dashed ${isDragOver ? '#0583ad' : docFile ? '#10b981' : '#cbd5e1'}`,
                borderRadius: '10px',
                background: isDragOver ? '#f0f9ff' : docFile ? '#f0fdf4' : '#f8fafc',
                padding: '30px 20px',
                marginBottom: '20px',
                transition: 'all 0.2s ease',
                cursor: 'pointer',
              }}
              onClick={() => !docFile && fileInputRef.current?.click()}
              onDragOver={e => { e.preventDefault(); setIsDragOver(true); }}
              onDragLeave={() => setIsDragOver(false)}
              onDrop={e => {
                e.preventDefault();
                setIsDragOver(false);
                const file = e.dataTransfer.files[0];
                if (file) setDocFile(file);
              }}
            >
              {!docFile ? (
                /* Empty state */
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px' }}>
                  <div style={{
                    width: '56px', height: '56px', borderRadius: '12px',
                    background: isDragOver ? '#bfdbfe' : '#e2e8f0',
                    display: 'flex', alignItems: 'center', justifyContent: 'center'
                  }}>
                    <Upload size={24} color={isDragOver ? '#2563eb' : '#64748b'} />
                  </div>
                  <div style={{ textAlign: 'center' }}>
                    <p style={{ margin: '0 0 4px', fontWeight: '700', fontSize: '14px', color: '#1e293b' }}>
                      {isDragOver ? 'Drop your file here' : 'Drag & Drop your file here'}
                    </p>
                    <p style={{ margin: 0, fontSize: '12px', color: '#94a3b8' }}>
                      or <span style={{ color: '#0583ad', fontWeight: '700', cursor: 'pointer' }}
                        onClick={e => { e.stopPropagation(); fileInputRef.current?.click(); }}>browse to upload</span>
                    </p>
                    <p style={{ margin: '8px 0 0', fontSize: '11px', color: '#cbd5e1', fontWeight: '600' }}>
                      PDF, DOC, DOCX, XLS, XLSX, JPG, PNG — max 10MB
                    </p>
                  </div>
                </div>
              ) : (
                /* File selected state */
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                  <div style={{
                    width: '48px', height: '48px', borderRadius: '10px', flexShrink: 0,
                    background: docFile.type.includes('pdf') ? '#fee2e2'
                      : docFile.type.includes('sheet') || docFile.name.match(/\.xlsx?$/) ? '#dcfce7'
                      : docFile.type.includes('image') ? '#dbeafe'
                      : '#f3e8ff',
                    display: 'flex', alignItems: 'center', justifyContent: 'center'
                  }}>
                    {docFile.type.includes('pdf') ? <FileBadge size={22} color="#dc2626" />
                      : docFile.type.includes('sheet') || docFile.name.match(/\.xlsx?$/) ? <FileSpreadsheet size={22} color="#16a34a" />
                      : docFile.type.includes('image') ? <FileImage size={22} color="#2563eb" />
                      : <FileText size={22} color="#7c3aed" />}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ margin: '0 0 3px', fontWeight: '700', fontSize: '13px', color: '#1e293b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {docFile.name}
                    </p>
                    <p style={{ margin: 0, fontSize: '12px', color: '#64748b' }}>
                      {(docFile.size / 1024).toFixed(1)} KB
                      &nbsp;·&nbsp;
                      <span style={{ color: '#10b981', fontWeight: '700' }}>Ready to upload</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={e => { e.stopPropagation(); setDocFile(null); }}
                    style={{
                      border: 'none', background: '#fee2e2', borderRadius: '6px',
                      width: '32px', height: '32px', display: 'flex', alignItems: 'center',
                      justifyContent: 'center', cursor: 'pointer', flexShrink: 0
                    }}
                    title="Remove file"
                  >
                    <X size={16} color="#dc2626" />
                  </button>
                </div>
              )}
              <input
                ref={fileInputRef}
                id="file-input"
                type="file"
                onChange={e => { if (e.target.files[0]) setDocFile(e.target.files[0]); }}
                style={{ display: 'none' }}
              />
            </div>

            <div style={{ marginTop: '20px' }}>
              <label className="premium-toggle">
                <input 
                  type="checkbox" 
                  checked={formData.is_active} 
                  onChange={e => setFormData({...formData, is_active: e.target.checked})} 
                />
                <span className="slider"></span>
                <span className="toggle-label">Available for Public Download</span>
              </label>
            </div>

            <div className="form-btn-row">
              <button type="button" className="btn btn-success" onClick={() => setIsListView(true)}>Back To List</button>
              <Button type="button" variant="outline" onClick={resetForm}>Reset</Button>
              <Button type="submit" variant="primary" disabled={saving}>{saving ? 'Saving...' : 'Save File'}</Button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="module-container" style={{ padding: 0 }}>
      <div>
        <div style={{ background: '#f0fdfa', border: '1px solid #99f6e4', borderRadius: '8px', padding: '15px', marginBottom: '25px', display: 'flex', alignItems: 'center', gap: '15px' }}>
          <div style={{ background: '#fff', padding: '10px', borderRadius: '50%', color: '#0d9488' }}>
            <FolderDown size={24} />
          </div>
          <div>
            <h4 style={{ margin: '0 0 4px', color: '#0f766e', fontWeight: '800' }}>General Downloads</h4>
            <p style={{ margin: 0, color: '#0d9488', fontSize: '13px' }}>Manage files like Calendars, Prospectus, or Fee Structures that users can download from the website.</p>
          </div>
        </div>

        <TableControls
          addButtonLabel="+ Add File"
          onAddClick={() => { resetForm(); setIsListView(false); }}
          searchValue={search}
          onSearchChange={setSearch}
          title="Download_Center"
        />
        <DataTable columns={columns} rows={filtered} onEdit={editItem} onDelete={deleteItem} totalCount={filtered.length} />
      </div>
      <AlertModal show={modal.show} onClose={() => setModal({ ...modal, show: false })} title={modal.title} message={modal.message} type={modal.type} />
    </div>
  );
};

export default DownloadsSetup;
