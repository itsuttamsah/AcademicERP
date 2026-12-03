import React, { useState, useEffect } from 'react';
import API_URL from '../../../config/api';
import AlertModal from '../../../components/AlertModal';
import { Upload, Phone, Mail, Globe, Save } from 'lucide-react';
import Button from '../../../components/ui/Button';

const ContactSetup = () => {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [modal, setModal] = useState({ show: false, type: 'success', title: '', message: '' });

  const [formData, setFormData] = useState({
    phone: '', email: '', map_iframe: ''
  });

  // Hero Banner state
  const [pageInfo, setPageInfo] = useState({ title: '', hero_image: '' });
  const [heroFile, setHeroFile] = useState(null);
  const [heroPreview, setHeroPreview] = useState(null);
  const [updatingHero, setUpdatingHero] = useState(false);

  const fetchData = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('erp_token') || localStorage.getItem('token');
      const res = await fetch(`${API_URL}/api/website/settings`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      if (res.ok) {
        const data = await res.json();
        setFormData({
          phone: data.phone || '', 
          email: data.email || '', 
          map_iframe: data.map_iframe || ''
        });
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchPageInfo = async () => {
    try {
      const res = await fetch(`${API_URL}/api/website/pages/contact`, { headers: (localStorage.getItem('erp_token') || localStorage.getItem('token')) ? { Authorization: `Bearer ${localStorage.getItem('erp_token') || localStorage.getItem('token')}` } : {} });
      if (res.ok) {
        const data = await res.json();
        setPageInfo({ title: data.title || '', hero_image: data.hero_image || '' });
        setHeroPreview(data.hero_image ? `${API_URL}${data.hero_image}` : null);
      }
    } catch (err) {}
  };

  useEffect(() => { 
    fetchData(); 
    fetchPageInfo();
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const token = localStorage.getItem('erp_token');
      const res = await fetch(`${API_URL}/api/website/settings`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      if (res.ok) {
        setModal({ show: true, type: 'success', title: 'Success', message: 'Contact information updated successfully!' });
      }
    } catch (err) {} finally { setSaving(false); }
  };

  const handleUpdateHero = async () => {
    if (!pageInfo.title.trim()) {
      setModal({ show: true, type: 'warning', title: 'Banner Title Required', message: 'Please enter a title for the banner.' });
      return;
    }
    setUpdatingHero(true);
    const data = new FormData();
    data.append('title', pageInfo.title);
    if (heroFile) data.append('hero_image', heroFile);

    try {
      const token = localStorage.getItem('erp_token');
      const res = await fetch(`${API_URL}/api/website/pages/contact`, {
        method: 'PUT',
        headers: { 'Authorization': `Bearer ${token}` },
        body: data
      });
      if (res.ok) {
        setModal({ show: true, type: 'success', title: 'Success', message: 'Banner updated successfully!' });
        fetchPageInfo();
        setHeroFile(null);
      }
    } catch (err) {} finally { setUpdatingHero(false); }
  };

  return (
    <div className="module-container" style={{ padding: 0 }}>
      <div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 350px', gap: '30px' }}>
          <div>
            <form onSubmit={handleSave}>
              <div className="form-row" style={{ gap: '20px', marginBottom: '20px' }}>
                <div className="form-group" style={{ flex: 1 }}>
                  <label>Primary Phone</label>
                  <div style={{ position: 'relative' }}>
                    <Phone size={18} style={{ position: 'absolute', left: '12px', top: '12px', color: '#94a3b8' }} />
                    <input type="text" value={formData.phone} onChange={e => setFormData({...formData, phone: e.target.value})} style={{ paddingLeft: '40px' }} placeholder="+977-01-XXXXXXX" />
                  </div>
                </div>
                <div className="form-group" style={{ flex: 1 }}>
                  <label>Primary Email</label>
                  <div style={{ position: 'relative' }}>
                    <Mail size={18} style={{ position: 'absolute', left: '12px', top: '12px', color: '#94a3b8' }} />
                    <input type="email" value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} style={{ paddingLeft: '40px' }} placeholder="info@school.edu.np" />
                  </div>
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: '25px' }}>
                <label>Google Map Embed Link (iframe src URL)</label>
                <textarea value={formData.map_iframe} onChange={e => setFormData({...formData, map_iframe: e.target.value})} placeholder="https://www.google.com/maps/embed?..." rows="3" />
                <p style={{ fontSize: '12px', color: '#64748b', marginTop: '5px' }}>Only paste the 'src' attribute value from the Google Maps embed code.</p>
              </div>

              <div style={{ marginTop: '30px' }}>
                <Button type="submit" variant="primary" style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '12px 30px' }} disabled={saving}>
                  <Save size={18} /> {saving ? 'Updating...' : 'Update Contact Information'}
                </Button>
              </div>
            </form>
          </div>

          <div style={{ background: '#fff', border: '1px solid var(--gray-border)', borderRadius: '8px', overflow: 'hidden' }}>
             <div style={{ padding: '15px', borderBottom: '1px solid var(--gray-border)', background: '#f8fafc' }}>
                <h4 style={{ margin: 0, fontSize: '12px', fontWeight: '800', color: '#1e293b' }}>CONTACT PAGE BANNER</h4>
             </div>
             <div style={{ padding: '20px' }}>
                <div className="form-group" style={{ marginBottom: '15px' }}>
                  <label>Banner Title</label>
                  <input type="text" value={pageInfo.title} onChange={e => setPageInfo({...pageInfo, title: e.target.value})} />
                </div>
                <div className="form-group">
                  <label>Banner Image</label>
                  <div style={{ width: '100%', height: '180px', border: '1px dashed var(--gray-border)', borderRadius: '4px', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', background: '#f1f5f9' }} onClick={() => document.getElementById('hero-input').click()}>
                    {heroPreview ? <img src={heroPreview} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <Upload color="#94a3b8" />}
                  </div>
                  <input id="hero-input" type="file" onChange={e => { const f = e.target.files[0]; if(f){setHeroFile(f); setHeroPreview(URL.createObjectURL(f));}}} style={{ display: 'none' }} />
                </div>
                <Button onClick={handleUpdateHero} disabled={updatingHero} variant="outline" style={{ width: '100%', marginTop: '15px' }}>
                  {updatingHero ? 'Updating...' : 'Update Banner'}
                </Button>
             </div>
          </div>
        </div>
      </div>
      <AlertModal show={modal.show} onClose={() => setModal({ ...modal, show: false })} title={modal.title} message={modal.message} type={modal.type} />
    </div>
  );
};

export default ContactSetup;
