import React, { useState, useEffect, useRef } from 'react';
import { Image as ImageIcon } from 'lucide-react';
import JoditEditor from 'jodit-react';
import API_URL from '../../../config/api';
import ConfirmModal from '../../../components/ConfirmModal';
import { useEditorConfig } from '../../../utils/editorConfig';
import { Spinner } from '../../../components/ui/Spinner';
import Button from '../../../components/ui/Button';

const AboutUsSetup = () => {
  const slug = 'about-us';
  const pageName = 'About Us';
  const [formData, setFormData] = useState({ title: '', content_heading: '', content: '' });
  const [heroImage, setHeroImage] = useState(null);
  const [sideImage, setSideImage] = useState(null);
  const [sideImage2, setSideImage2] = useState(null);
  const [previews, setPreviews] = useState({ hero: null, side: null, side2: null });
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [modal, setModal] = useState({ show: false, type: 'success', title: '', message: '', hideCancel: true });
  const editorRef = useRef(null);
  const editorConfig = useEditorConfig('Write about your institution here...', 350);

  useEffect(() => {
    fetchPageData();
  }, [slug]);

  const fetchPageData = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_URL}/api/website/pages/${slug}`, { headers: (localStorage.getItem('erp_token') || localStorage.getItem('token')) ? { Authorization: `Bearer ${localStorage.getItem('erp_token') || localStorage.getItem('token')}` } : {} });
      if (res.ok) {
        const data = await res.json();
        setFormData({ title: data.title || '', content_heading: data.content_heading || '', content: data.content || '' });
        setPreviews({ hero: data.hero_image, side: data.side_image, side2: data.side_image_2 });
      }
    } catch (err) {
      console.error("Failed to fetch page data", err);
    } finally {
      setLoading(false);
    }
  };

  const handleImageChange = (e, type) => {
    const file = e.target.files[0];
    if (file) {
      if (type === 'hero') {
        setHeroImage(file);
        setPreviews(p => ({ ...p, hero: URL.createObjectURL(file) }));
      } else if (type === 'side') {
        setSideImage(file);
        setPreviews(p => ({ ...p, side: URL.createObjectURL(file) }));
      } else {
        setSideImage2(file);
        setPreviews(p => ({ ...p, side2: URL.createObjectURL(file) }));
      }
    }
  };

  const handleHeroSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    const data = new FormData();
    data.append('title', formData.title);
    if (heroImage) data.append('hero_image', heroImage);

    try {
      const token = localStorage.getItem('erp_token') || localStorage.getItem('token');
      const res = await fetch(`${API_URL}/api/website/pages/${slug}`, {
        method: 'PUT',
        headers: { 'Authorization': `Bearer ${token}` },
        body: data
      });
      
      if (res.ok) {
        setModal({ show: true, type: 'success', title: 'Success', message: 'Hero banner updated successfully.', hideCancel: true });
        fetchPageData();
      } else {
        setModal({ show: true, type: 'danger', title: 'Error', message: 'Failed to update hero banner.', hideCancel: true });
      }
    } catch (err) {
      setModal({ show: true, type: 'danger', title: 'Error', message: 'Network error occurred.', hideCancel: true });
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    const data = new FormData();
    data.append('content_heading', formData.content_heading);
    data.append('content', formData.content);
    if (sideImage) data.append('side_image', sideImage);
    if (sideImage2) data.append('side_image_2', sideImage2);

    try {
      const token = localStorage.getItem('erp_token') || localStorage.getItem('token');
      const res = await fetch(`${API_URL}/api/website/pages/${slug}`, {
        method: 'PUT',
        headers: { 'Authorization': `Bearer ${token}` },
        body: data
      });
      
      if (res.ok) {
        setModal({ show: true, type: 'success', title: 'Success', message: 'Page content saved successfully.', hideCancel: true });
      } else {
        setModal({ show: true, type: 'danger', title: 'Error', message: 'Failed to save page.', hideCancel: true });
      }
    } catch (err) {
      setModal({ show: true, type: 'danger', title: 'Error', message: 'Network error occurred.', hideCancel: true });
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Spinner text="Loading about us content..." container />;

  return (
    <div className="module-container" style={{ padding: 0 }}>

      {/* PAGE HERO BANNER SETUP */}
      <div style={{ background: '#fff', border: '1px solid var(--gray-border)', borderRadius: '4px', padding: '16px 20px', margin: '20px 20px 0' }}>
        <h4 style={{ margin: '0 0 12px', fontSize: '11px', fontWeight: '800', color: '#475569', textTransform: 'uppercase' }}>PAGE HERO BANNER SETUP</h4>
        <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
          <input
            type="text"
            className="form-control"
            value={formData.title}
            onChange={e => setFormData({...formData, title: e.target.value})}
            placeholder="Banner Title (e.g. ABOUT US)"
            style={{ flex: 1, height: '36px', border: '1px solid var(--gray-border)', borderRadius: '4px', padding: '0 12px' }}
          />
          <div style={{ width: '120px', height: '36px', border: '1px solid var(--gray-border)', borderRadius: '4px', position: 'relative', overflow: 'hidden', background: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {previews.hero ? (
              <img
                src={previews.hero.startsWith('blob:') || previews.hero.startsWith('http') ? previews.hero : `${API_URL}${previews.hero}`}
                alt="Hero Preview"
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            ) : (
              <ImageIcon size={16} color="#94a3b8" />
            )}
            <input type="file" onChange={(e) => handleImageChange(e, 'hero')} accept="image/*" style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', opacity: 0, cursor: 'pointer' }} />
          </div>
          <Button onClick={handleHeroSave} disabled={saving} variant="primary" style={{ height: '36px' }}>
            {saving ? 'Updating...' : 'Update Hero'}
          </Button>
        </div>
      </div>

      <form onSubmit={handleSave} style={{ padding: '20px' }}>
        <div className="form-row" style={{ display: 'flex', gap: '20px', marginBottom: '20px', alignItems: 'flex-start' }}>
          <div style={{ flex: '1', display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div className="form-group">
              <label style={{ fontWeight: '600', fontSize: '13px', color: '#334155' }}>Section Heading (shown below banner)</label>
              <input
                type="text"
                className="form-control"
                value={formData.content_heading}
                onChange={e => setFormData({...formData, content_heading: e.target.value})}
                placeholder="e.g. ABOUT US"
              />
            </div>

            <div className="form-group" style={{ flex: 1 }}>
              <label style={{ fontWeight: '600', fontSize: '13px', color: '#334155', marginBottom: '8px', display: 'block' }}>Page Content</label>
              <div style={{ border: '1px solid var(--gray-border)', borderRadius: '4px', overflow: 'hidden' }}>
                <JoditEditor
                  ref={editorRef}
                  value={formData.content || ''}
                  config={editorConfig}
                  onBlur={newContent => setFormData(prev => ({ ...prev, content: newContent }))}
                />
              </div>
            </div>
          </div>

          <div style={{ flex: '0 0 320px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div className="form-group">
              <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600', fontSize: '13px' }}>Side Image 1</label>
              <div style={{ border: '2px dashed var(--gray-border)', textAlign: 'center', borderRadius: '4px', position: 'relative', height: '170px', background: '#f8fafc', overflow: 'hidden' }}>
                {previews.side ? (
                  <img
                    src={previews.side.startsWith('blob:') || previews.side.startsWith('http') ? previews.side : `${API_URL}${previews.side}`}
                    alt="Side Preview"
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                ) : (
                  <div style={{ color: '#94a3b8', paddingTop: '36px' }}>
                    <ImageIcon size={40} style={{ margin: '0 auto 8px' }} />
                    <p style={{ fontSize: '12px', margin: 0 }}>Click to upload</p>
                  </div>
                )}
                <input type="file" onChange={(e) => handleImageChange(e, 'side')} accept="image/*" style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', opacity: 0, cursor: 'pointer' }} />
              </div>
            </div>

            <div className="form-group">
              <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600', fontSize: '13px' }}>Side Image 2</label>
              <div style={{ border: '2px dashed var(--gray-border)', textAlign: 'center', borderRadius: '4px', position: 'relative', height: '170px', background: '#f8fafc', overflow: 'hidden' }}>
                {previews.side2 ? (
                  <img
                    src={previews.side2.startsWith('blob:') || previews.side2.startsWith('http') ? previews.side2 : `${API_URL}${previews.side2}`}
                    alt="Side Preview 2"
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                ) : (
                  <div style={{ color: '#94a3b8', paddingTop: '36px' }}>
                    <ImageIcon size={40} style={{ margin: '0 auto 8px' }} />
                    <p style={{ fontSize: '12px', margin: 0 }}>Click to upload</p>
                  </div>
                )}
                <input type="file" onChange={(e) => handleImageChange(e, 'side2')} accept="image/*" style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', opacity: 0, cursor: 'pointer' }} />
              </div>
            </div>
          </div>
        </div>

        <div className="form-btn-row">
          <Button type="button" variant="outline" onClick={fetchPageData}>Reset</Button>
          <Button type="submit" variant="primary" disabled={saving}>
            {saving ? 'Saving...' : 'Save'}
          </Button>
        </div>
      </form>

      <ConfirmModal
        isOpen={modal.show}
        onClose={() => setModal({ ...modal, show: false })}
        onConfirm={() => setModal({ ...modal, show: false })}
        title={modal.title}
        message={modal.message}
        type={modal.type}
        confirmLabel="Okay"
        cancelLabel={modal.hideCancel ? '' : 'Cancel'}
      />
    </div>
  );
};

export default AboutUsSetup;
