import React, { useState, useEffect, useRef } from 'react';
import JoditEditor from 'jodit-react';
import API_URL from '../../../config/api';
import TableControls from '../../../components/TableControls';
import DataTable from '../../../components/DataTable';
import AlertModal from '../../../components/AlertModal';
import { useEditorConfig } from '../../../utils/editorConfig';
import '../../../index.css';
import Button from '../../../components/ui/Button';

const emptyForm = { 
  category: '', 
  rule_description: '', 
  order_no: 1 
};

const RulesSetup = () => {
  const slug = 'rules';
  const [showForm, setShowForm] = useState(false);
  const [rulesList, setRulesList] = useState([]);
  const [pageInfo, setPageInfo] = useState({ title: '', hero_image: '' });
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState('');
  const editor = useRef(null);

  const editorConfig = useEditorConfig('Explain the rule in detail...', 300);


  // Hero Upload
  const [heroFile, setHeroFile] = useState(null);
  const [heroPreview, setHeroPreview] = useState(null);
  const [updatingPage, setUpdatingPage] = useState(false);

  const [modal, setModal] = useState({ show: false, type: 'success', title: '', message: '' });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      // Fetch Page Info
      const infoRes = await fetch(`${API_URL}/api/website/pages/${slug}`, { headers: (localStorage.getItem('erp_token') || localStorage.getItem('token')) ? { Authorization: `Bearer ${localStorage.getItem('erp_token') || localStorage.getItem('token')}` } : {} });
      if (infoRes.ok) {
        const data = await infoRes.json();
        setPageInfo({ title: data.title || '', hero_image: data.hero_image || '' });
        setHeroPreview(data.hero_image ? `${API_URL}${data.hero_image}` : null);
      }
    } catch (err) {
      console.error("Fetch Page Info failed", err);
    }

    try {
      // Fetch Rules List
      const listRes = await fetch(`${API_URL}/api/website/pages/rules-list`, { headers: (localStorage.getItem('erp_token') || localStorage.getItem('token')) ? { Authorization: `Bearer ${localStorage.getItem('erp_token') || localStorage.getItem('token')}` } : {} });
      if (listRes.ok) {
        const data = await listRes.json();
        setRulesList(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error("Fetch Rules List failed", err);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdatePageInfo = async () => {
    if (!pageInfo.title.trim()) {
      setModal({ show: true, type: 'danger', title: 'Missing Info', message: 'Please enter a Banner Title' });
      return;
    }
    
    setUpdatingPage(true);
    const data = new FormData();
    data.append('title', pageInfo.title);
    if (heroFile) data.append('hero_image', heroFile);

    try {
      const res = await fetch(`${API_URL}/api/website/pages/${slug}`, {
        method: 'PUT',
        headers: { 'Authorization': `Bearer ${localStorage.getItem('erp_token')}` },
        body: data
      });
      
      if (res.ok) {
        setModal({ show: true, type: 'success', title: 'Success', message: 'Hero Section updated successfully' });
        fetchData(); 
      } else {
        const errData = await res.json();
        setModal({ 
          show: true, 
          type: 'danger', 
          title: 'Error', 
          message: `${errData.error}${errData.detail ? ': ' + errData.detail : ''}` || 'Failed to update hero' 
        });
      }
    } catch (err) {
      setModal({ show: true, type: 'danger', title: 'Error', message: 'Network error occurred.' });
    } finally { setUpdatingPage(false); }
  };

  const handleSave = async (e) => {
    if (e) e.preventDefault();
    
    if (!form.category.trim()) {
      setModal({ show: true, type: 'danger', title: 'Missing Info', message: 'Category is required' });
      return;
    }


    setSaving(true);
    try {
      const url = editingId ? `${API_URL}/api/website/pages/rules-list/${editingId}` : `${API_URL}/api/website/pages/rules-list`;
      const res = await fetch(url, {
        method: editingId ? 'PUT' : 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('erp_token')}`
        },
        body: JSON.stringify(form)
      });

      if (res.ok) {
        setModal({ show: true, type: 'success', title: 'Success', message: editingId ? 'Rule updated successfully' : 'New rule added successfully' });
        setShowForm(false);
        setEditingId(null);
        setForm(emptyForm);
        fetchData();
      } else {
        const errData = await res.json();
        setModal({ 
          show: true, 
          type: 'danger', 
          title: 'Error', 
          message: `${errData.error}${errData.detail ? ': ' + errData.detail : ''}` || 'Failed to save rule' 
        });
      }
    } catch (err) {
      setModal({ show: true, type: 'danger', title: 'Error', message: 'Network error occurred.' });
    } finally { setSaving(false); }
  };

  const handleDelete = (row) => {
    setModal({
      show: true, type: 'danger', title: 'Delete Rule',
      message: `Are you sure you want to delete the rules section for "${row.category}"?`,
      showCancel: true,
      onConfirm: async () => {
        try {
          await fetch(`${API_URL}/api/website/pages/rules-list/${row.id}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${localStorage.getItem('erp_token')}` }
          });
          fetchData();
        } catch (err) { console.error(err); }
      }
    });
  };

  const columns = [
    { key: 'category', label: 'HEADING', width: 250 },
    { key: 'id', label: 'ID', width: 80, align: 'center' },
  ];

  const filtered = rulesList.filter(r => {
    const cat = r.category || '';
    return cat.toLowerCase().includes((search || '').toLowerCase());
  });

  if (showForm) {
    return (
      <div className="module-container" style={{ padding: 0 }}>
        <div className="form-section animate-fadeIn" style={{ padding: 0 }}>
          <form onSubmit={handleSave}>
            <div className="form-group" style={{ marginBottom: '20px' }}>
              <label>Heading (e.g. CLASSROOM) <span className="req">*</span></label>
              <input 
                type="text" 
                list="categories" 
                value={form.category} 
                onChange={e => setForm({...form, category: e.target.value})} 
                placeholder="Enter the section heading..." 
              />
              <datalist id="categories">
                <option value="CLASSROOM" />
                <option value="SCHOOL CIRCUMFERENCE" />
                <option value="ATTENDANCE" />
                <option value="UNIFORM & GROOMING" />
              </datalist>
            </div>

            <div className="form-group" style={{ marginBottom: '25px' }}>
              <label>Rules Content <span className="req">*</span> <small>(Use the list tool in the editor for numbered rules)</small></label>
              <div style={{ border: '1px solid var(--gray-border)', borderRadius: '4px', overflow: 'hidden' }}>
                <JoditEditor
                  ref={editor}
                  value={form.rule_description}
                  config={editorConfig}
                  onBlur={newContent => setForm({ ...form, rule_description: newContent })}
                />
              </div>
            </div>

            <div className="form-btn-row">
              <button type="button" className="btn btn-success" onClick={() => { setShowForm(false); setEditingId(null); setForm(emptyForm); }}>
                Back To List
              </button>
              <Button type="button" variant="outline" onClick={() => setForm(emptyForm)}>Reset</Button>
              <Button type="submit" variant="primary" disabled={saving}>
                {saving ? 'Saving...' : editingId ? 'Update' : 'Save'}
              </Button>
            </div>
          </form>
        </div>
        <AlertModal {...modal} onClose={() => setModal({ ...modal, show: false })} />
      </div>
    );
  }

  return (
    <div className="module-container" style={{ padding: 0 }}>
      <div>
        
        <div style={{ background: '#fff', border: '1px solid var(--gray-border, #dce6eb)', borderRadius: '4px', padding: '16px 20px', marginBottom: '20px' }}>
          <h4 style={{ margin: '0 0 12px', fontSize: '12px', fontWeight: '700', color: 'var(--secondary, #0a2f4b)', textTransform: 'uppercase' }}>PAGE HERO BANNER SETUP</h4>
          <div style={{ display: 'flex', gap: '15px', alignItems: 'center' }}>
            <input 
              type="text" 
              value={pageInfo.title} 
              onChange={e => setPageInfo({...pageInfo, title: e.target.value})} 
              placeholder="Banner Title (e.g. Rules & Regulations)"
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
          addButtonLabel="+ Add Rules Section"
          onAddClick={() => { setShowForm(true); setEditingId(null); setForm(emptyForm); }}
          searchValue={search}
          onSearchChange={setSearch}
          data={filtered}
          columns={columns}
          title="Rules_List"
        />
        <DataTable
          columns={columns}
          rows={filtered}
          onEdit={(row) => { setEditingId(row.id); setForm({...row}); setShowForm(true); }}
          onDelete={handleDelete}
          totalCount={filtered.length}
        />
      </div>

      <AlertModal
        {...modal}
        onClose={() => setModal({ ...modal, show: false })}
      />
    </div>
  );
};

export default RulesSetup;
