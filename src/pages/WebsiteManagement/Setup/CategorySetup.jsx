import React, { useState, useEffect, useRef } from 'react';
import DOMPurify from 'dompurify';
import { Save, RefreshCw, Plus } from 'lucide-react';
import JoditEditor from 'jodit-react';
import API_URL from '../../../config/api';
import ConfirmModal from '../../../components/ConfirmModal';
import { useMinimalEditorConfig } from '../../../utils/editorConfig';
import '../../../index.css';
import { Spinner } from '../../../components/ui/Spinner';
import Button, { TableEditButton, TableDeleteButton } from '../../../components/ui/Button';

// Exact Card Design from Exam Setup's General Configuration
const ConfigCard = ({ title, children }) => (
  <div style={{ border: '1.5px solid #dce8e8', borderRadius: '4px', background: '#fff', height: '100%', display: 'flex', flexDirection: 'column', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
    <div style={{ background: '#eef6f6', padding: '12px 16px', borderBottom: '1.5px solid #dce8e8', display: 'flex', alignItems: 'center' }}>
      <h3 style={{ fontSize: '14px', fontWeight: '700', color: '#0583ad', margin: 0, textTransform: 'uppercase' }}>{title}</h3>
    </div>
    <div style={{ padding: '20px', flex: 1, display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {children}
    </div>
  </div>
);

const CategorySetup = () => {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({ name: '', description: '', is_active: true });
  const [editingId, setEditingId] = useState(null);
  const [modal, setModal] = useState({ show: false, type: 'success', title: '', message: '' });
  const editor = useRef(null);
  const editorConfig = useMinimalEditorConfig('Brief description...', 150);

  const fetchCategories = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('erp_token');
      const res = await fetch(`${API_URL}/api/website/categories`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      if (res.ok) {
        const data = await res.json();
        setCategories(data);
      } else {
        // Mock data for initial setup
        setCategories([
          { id: 1, name: 'Notice', description: 'General institutional notices', is_active: 1 },
          { id: 2, name: 'Events', description: 'Upcoming school events', is_active: 1 },
          { id: 3, name: 'Admission', description: 'Admission related news', is_active: 1 }
        ]);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCategories();
  }, []);

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    if (!formData.name) {
      setModal({ show: true, type: 'warning', title: 'Required', message: 'Please enter a category name.' });
      return;
    }

    setSaving(true);
    try {
      const token = localStorage.getItem('erp_token');
      const method = editingId ? 'PUT' : 'POST';
      const url = editingId ? `${API_URL}/api/website/categories/${editingId}` : `${API_URL}/api/website/categories`;
      
      const res = await fetch(url, {
        method,
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      
      if (res.ok) {
        setModal({ show: true, type: 'success', title: 'Success', message: 'Category published successfully!' });
        resetForm();
        fetchCategories();
      }
    } catch (err) {
      setModal({ show: true, type: 'danger', title: 'Error', message: 'Network error.' });
    } finally {
      setSaving(false);
    }
  };

  const editCategory = (cat) => {
    setEditingId(cat.id);
    setFormData({ name: cat.name, description: cat.description || '', is_active: cat.is_active === 1 });
  };

  const deleteCategory = async (id) => {
    try {
      const token = localStorage.getItem('erp_token');
      const res = await fetch(`${API_URL}/api/website/categories/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) fetchCategories();
    } catch (err) {
      console.error(err);
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setFormData({ name: '', description: '', is_active: true });
  };

  if (loading) return <Spinner text="Loading categories..." container />;

  return (
    <div className="module-container animate-fadeIn" style={{ padding: 0 }}>
      <div style={{ marginBottom: '20px' }}>
        <h3 style={{ fontSize: '18px', fontWeight: '800', color: '#1e293b', margin: 0 }}>Category Setup</h3>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.5fr', gap: '20px' }}>
        
        <ConfigCard title={editingId ? "Modify Category" : "New Category Entry"}>
          <div className="form-group">
            <label style={{ fontSize: '11px', color: '#475569', fontWeight: '800', display: 'block', marginBottom: '6px' }}>CATEGORY NAME <span className="req">*</span></label>
            <input type="text" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} placeholder="e.g. Latest News" />
          </div>
          <div className="form-group" style={{ marginTop: '12px' }}>
            <label style={{ fontSize: '11px', color: '#475569', fontWeight: '800', display: 'block', marginBottom: '6px' }}>DESCRIPTION</label>
            <div style={{ border: '1px solid var(--gray-border)', borderRadius: '2px', overflow: 'hidden' }}>
              <JoditEditor
                ref={editor}
                value={formData.description}
                config={editorConfig}
                onBlur={newContent => setFormData({ ...formData, description: newContent })}
              />
            </div>
          </div>
          <div className="form-group" style={{ marginTop: '12px' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
              <input type="checkbox" checked={formData.is_active} onChange={e => setFormData({...formData, is_active: e.target.checked})} style={{ width: '18px', height: '18px' }} />
              <span style={{ fontSize: '13px', fontWeight: '700', color: '#1e293b' }}>Active Status</span>
            </label>
          </div>
        </ConfigCard>

        <ConfigCard title="Managed Categories">
          <div className="data-table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th style={{ width: '60px', textAlign: 'center' }}>S.NO</th>
                  <th>CATEGORY NAME</th>
                  <th style={{ textAlign: 'center' }}>STATUS</th>
                  <th style={{ textAlign: 'center', width: '100px' }}>ACTION</th>
                </tr>
              </thead>
              <tbody>
                {categories.map((cat, index) => (
                  <tr key={cat.id}>
                    <td style={{ textAlign: 'center', fontWeight: '700' }}>{index + 1}</td>
                    <td>
                      <div style={{ fontWeight: '700', color: '#1e293b' }}>{cat.name}</div>
                      <div style={{ fontSize: '11px', color: '#64748b' }} dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(cat.description || 'No description') }} />
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <span className={`status-badge ${cat.is_active ? 'active' : 'inactive'}`}>
                        {cat.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td>
                      <div className="tbl-action-btns" style={{ justifyContent: 'center' }}>
                        <TableEditButton onClick={() => editCategory(cat)} title="Edit category" />
                        <TableDeleteButton onClick={() => deleteCategory(cat.id)} title="Delete category" />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ConfigCard>

      </div>

      <div className="form-btn-row" style={{ justifyContent: 'center', gap: '15px', marginTop: '30px', paddingBottom: '30px' }}>
        <Button variant="outline" onClick={resetForm}>
          Reset
        </Button>
        <Button variant="primary" onClick={handleSubmit} disabled={saving}>
          {saving ? 'Saving...' : (editingId ? 'Modify' : 'Save')}
        </Button>
      </div>

      <ConfirmModal isOpen={modal.show} onClose={() => setModal({ ...modal, show: false })} onConfirm={() => setModal({ ...modal, show: false })} title={modal.title} message={modal.message} type={modal.type} confirmLabel="Okay" />
    </div>
  );
};

export default CategorySetup;

