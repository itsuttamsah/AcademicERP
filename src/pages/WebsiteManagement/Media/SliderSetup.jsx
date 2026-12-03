import React, { useState, useEffect } from 'react';
import { Edit, Trash2 } from 'lucide-react';
import API_URL from '../../../config/api';
import ConfirmModal from '../../../components/ConfirmModal';
import Button, { TableEditButton, TableDeleteButton } from '../../../components/ui/Button';
import { Spinner } from '../../../components/ui/Spinner';
import '../../../index.css';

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

const SliderSetup = () => {
  const [sliders, setSliders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({
    title: '', subtitle: '', button_text: '', button_link: '', sort_order: 0, is_active: true
  });
  const [imageFile, setImageFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [modal, setModal] = useState({ show: false, type: 'success', title: '', message: '' });

  const fetchSliders = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('erp_token');
      const res = await fetch(`${API_URL}/api/website/sliders`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      if (res.ok) {
        const data = await res.json();
        setSliders(data);
      } else {
        // Mock data fallback
        setSliders([{ id: 1, title: 'Welcome to Our School', subtitle: 'Where learning meets innovation', button_text: 'Learn More', image_url: '/website/image/banner.jpg', is_active: 1 }]);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSliders();
  }, []);

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setImageFile(file);
      setPreviewUrl(URL.createObjectURL(file));
    }
  };

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    if (!editingId && !imageFile) {
      setModal({ show: true, type: 'warning', title: 'Image Required', message: 'Please select a banner image.' });
      return;
    }

    setSaving(true);
    const data = new FormData();
    Object.keys(formData).forEach(key => data.append(key, formData[key]));
    if (imageFile) data.append('image', imageFile);

    try {
      const token = localStorage.getItem('erp_token');
      const headers = { 'Authorization': `Bearer ${token}` };
      
      let res;
      if (editingId) {
        res = await fetch(`${API_URL}/api/website/sliders/${editingId}`, { method: 'PUT', headers, body: data });
      } else {
        res = await fetch(`${API_URL}/api/website/sliders`, { method: 'POST', headers, body: data });
      }
      
      if (res.ok) {
        setModal({ show: true, type: 'success', title: 'Success', message: 'Slider published successfully!' });
        resetForm();
        fetchSliders();
      }
    } catch (err) {
      setModal({ show: true, type: 'danger', title: 'Error', message: 'Network error.' });
    } finally {
      setSaving(false);
    }
  };

  const editSlider = (slider) => {
    setEditingId(slider.id);
    setFormData({
      title: slider.title, subtitle: slider.subtitle, 
      button_text: slider.button_text, button_link: slider.button_link,
      sort_order: slider.sort_order, is_active: slider.is_active === 1
    });
    setPreviewUrl(slider.image_url);
    setImageFile(null);
  };

  const deleteSlider = async (id) => {
    try {
      const token = localStorage.getItem('erp_token');
      const res = await fetch(`${API_URL}/api/website/sliders/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) fetchSliders();
    } catch (err) {
      console.error(err);
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setFormData({ title: '', subtitle: '', button_text: '', button_link: '', sort_order: 0, is_active: true });
    setImageFile(null);
    setPreviewUrl(null);
  };

  if (loading) return <Spinner text="Loading sliders..." container />;

  return (
    <div className="module-container animate-fadeIn" >
      <div style={{ marginBottom: '20px' }}>
        <h3 style={{ fontSize: '18px', fontWeight: '800', color: '#1e293b', margin: 0 }}>Home Slider Management</h3>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginBottom: '20px' }}>
        
        <ConfigCard title={editingId ? "Edit Slider Banner" : "Add New Slider Banner"}>
          <div style={{ 
            border: '1.5px solid #dce8e8', 
            padding: '20px', 
            textAlign: 'center', 
            borderRadius: '4px', 
            position: 'relative', 
            height: '220px', 
            background: '#f8fafc',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden'
          }}>
            {previewUrl ? (
              <img src={previewUrl} alt="Preview" style={{ maxHeight: '100%', maxWidth: '100%', objectFit: 'contain' }} />
            ) : (
              <div style={{ color: '#94a3b8' }}>
                <p style={{ fontSize: '12px', fontWeight: '700' }}>CLICK TO UPLOAD BANNER</p>
                <p style={{ fontSize: '10px' }}>Recommended: 1920x800 px</p>
              </div>
            )}
            <input type="file" onChange={handleImageChange} accept="image/*" style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', opacity: 0, cursor: 'pointer' }} />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div>
              <label style={labelStyle}>SLIDER TITLE</label>
              <input type="text" value={formData.title} onChange={e => setFormData({...formData, title: e.target.value})} style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>SUBTITLE / SLOGAN</label>
              <input type="text" value={formData.subtitle} onChange={e => setFormData({...formData, subtitle: e.target.value})} style={inputStyle} />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div>
              <label style={labelStyle}>BUTTON TEXT</label>
              <input type="text" value={formData.button_text} onChange={e => setFormData({...formData, button_text: e.target.value})} style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>BUTTON LINK</label>
              <input type="text" value={formData.button_link} onChange={e => setFormData({...formData, button_link: e.target.value})} style={inputStyle} />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '10px' }}>
             <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <label style={{ ...labelStyle, marginBottom: 0 }}>SORT ORDER</label>
                <input type="number" value={formData.sort_order} onChange={e => setFormData({...formData, sort_order: parseInt(e.target.value)})} style={{ ...inputStyle, width: '60px' }} />
             </div>
             <div onClick={() => setFormData({...formData, is_active: !formData.is_active})} style={{ ...toggleContainerStyle, background: formData.is_active ? '#0583ad' : '#cbd5e1' }}>
                <div style={{ ...toggleHandleStyle, left: formData.is_active ? '36px' : '4px' }} />
                <span style={{ ...toggleTextStyle, color: formData.is_active ? '#fff' : '#64748b', left: formData.is_active ? '8px' : '32px' }}>{formData.is_active ? "YES" : "NO"}</span>
             </div>
          </div>
        </ConfigCard>

        <ConfigCard title="Active Sliders List">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxHeight: '450px', overflowY: 'auto' }}>
            {sliders.map(slider => (
              <div key={slider.id} style={{ display: 'flex', gap: '12px', padding: '10px', border: '1.5px solid #dce8e8', borderRadius: '4px', background: slider.is_active ? '#fff' : '#f8fafc' }}>
                <div style={{ width: '100px', height: '60px', borderRadius: '2px', overflow: 'hidden', background: '#000', flexShrink: 0 }}>
                  <img src={slider.image_url?.startsWith('http') ? slider.image_url : `${API_URL}${slider.image_url}`} alt="Slider" style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: slider.is_active ? 1 : 0.5 }} />
                </div>
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                  <h4 style={{ margin: 0, fontSize: '13px', fontWeight: '700', color: '#1e293b' }}>{slider.title || 'Untitled'}</h4>
                  <p style={{ margin: '2px 0 0', fontSize: '11px', color: '#64748b' }}>Order: {slider.sort_order} • {slider.is_active ? 'Active' : 'Hidden'}</p>
                </div>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <TableEditButton icon={Edit} onClick={() => editSlider(slider)} />
                  <TableDeleteButton icon={Trash2} onClick={() => deleteSlider(slider.id)} />
                </div>
              </div>
            ))}
            {sliders.length === 0 && <div style={{ textAlign: 'center', padding: '40px', color: '#94a3b8', fontStyle: 'italic' }}>No sliders found.</div>}
          </div>
        </ConfigCard>

      </div>

      {/* Global Actions */}
      <div style={{ display: 'flex', justifyContent: 'center', gap: '15px', marginTop: '20px', paddingBottom: '30px' }}>
        <Button variant="secondary" size="md" onClick={resetForm}>Reset / Cancel</Button>
        <Button variant="primary" size="md" onClick={handleSubmit} disabled={saving}>
          {saving ? 'Saving...' : (editingId ? 'Update Slider' : 'Save Slider')}
        </Button>
      </div>

      <ConfirmModal isOpen={modal.show} onClose={() => setModal({ ...modal, show: false })} onConfirm={() => setModal({ ...modal, show: false })} title={modal.title} message={modal.message} type={modal.type} confirmLabel="Okay" />
    </div>
  );
};

const labelStyle = { fontSize: '11px', color: '#475569', fontWeight: '800', display: 'block', marginBottom: '6px', textTransform: 'uppercase' };
const inputStyle = { width: '100%', height: '32px', border: '1px solid var(--gray-border)', borderRadius: '2px', padding: '0 10px', fontSize: '13px', color: '#334155', outline: 'none', background: '#fff' };
const toggleContainerStyle = { display: 'inline-flex', alignItems: 'center', borderRadius: '20px', width: '62px', height: '28px', position: 'relative', flexShrink: 0, cursor: 'pointer', transition: 'background 0.3s' };
const toggleHandleStyle = { position: 'absolute', width: '22px', height: '22px', background: '#fff', borderRadius: '50%', boxShadow: '0 1px 3px rgba(0,0,0,0.2)', transition: 'left 0.3s' };
const toggleTextStyle = { fontSize: '10px', fontWeight: '900', position: 'absolute', userSelect: 'none', letterSpacing: '0.5px' };

export default SliderSetup;
