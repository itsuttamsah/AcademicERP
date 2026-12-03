import React, { useState, useEffect, useRef } from 'react';
import { Image as ImageIcon, Link as LinkIcon, Info } from 'lucide-react';
import JoditEditor from 'jodit-react';
import API_URL from '../../../config/api';
import AlertModal from '../../../components/AlertModal';
import { useEditorConfig, useMinimalEditorConfig } from '../../../utils/editorConfig';
import { Spinner } from '../../../components/ui/Spinner';
import '../../../index.css';
import Button from '../../../components/ui/Button';

const AdmissionSetup = () => {
  const slug = 'admission';
  const pageName = 'Admission Procedures';
  const editor = useRef(null);
  const noticeEditor = useRef(null);
  
  const [formData, setFormData] = useState({ 
    title: '', content_heading: '', content: '',
    banner_btn_text: '', banner_btn_link: '',
    enroll_btn_text: '', enroll_btn_link: '',
    instruction_label: '', notice_content: '',
    support_address: '', support_email: '', support_phone: ''
  });
  
  const [heroImage, setHeroImage] = useState(null);
  const [sideImage, setSideImage] = useState(null);
  const [sideImage2, setSideImage2] = useState(null);
  const [previews, setPreviews] = useState({ hero: null, side: null, side2: null });
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [modal, setModal] = useState({ show: false, type: 'success', title: '', message: '', hideCancel: true });

  const editorConfig = useEditorConfig('Type admission steps here...', 400);
  const noticeConfig = useMinimalEditorConfig('Type important notices here...', 200);


  useEffect(() => {
    fetchPageData();
  }, [slug]);

  const fetchPageData = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_URL}/api/website/pages/${slug}`, { headers: (localStorage.getItem('erp_token') || localStorage.getItem('token')) ? { Authorization: `Bearer ${localStorage.getItem('erp_token') || localStorage.getItem('token')}` } : {} });
      if (res.ok) {
        const data = await res.json();
        setFormData({ 
          title: data.title || '', 
          content_heading: data.content_heading || '', 
          content: data.content || '',
          banner_btn_text: data.banner_btn_text || '',
          banner_btn_link: data.banner_btn_link || '',
          enroll_btn_text: data.enroll_btn_text || '',
          enroll_btn_link: data.enroll_btn_link || '',
          instruction_label: data.instruction_label || '',
          notice_content: data.notice_content || '',
          support_address: data.support_address || '',
          support_email: data.support_email || '',
          support_phone: data.support_phone || ''
        });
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
      if (type === 'hero') { setHeroImage(file); setPreviews(p => ({ ...p, hero: URL.createObjectURL(file) })); }
      else if (type === 'side') { setSideImage(file); setPreviews(p => ({ ...p, side: URL.createObjectURL(file) })); }
      else { setSideImage2(file); setPreviews(p => ({ ...p, side2: URL.createObjectURL(file) })); }
    }
  };

  const handleHeroSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    const data = new FormData();
    data.append('title', formData.title);
    if (heroImage) data.append('hero_image', heroImage);

    try {
      const token = localStorage.getItem('erp_token');
      const res = await fetch(`${API_URL}/api/website/pages/${slug}`, {
        method: 'PUT',
        headers: { 'Authorization': `Bearer ${token}` },
        body: data
      });
      if (res.ok) {
        setModal({ show: true, type: 'success', title: 'Success', message: 'Hero banner updated successfully.' });
        fetchPageData();
      } else {
        setModal({ show: true, type: 'danger', title: 'Error', message: 'Failed to update hero banner.' });
      }
    } catch (err) {
      setModal({ show: true, type: 'danger', title: 'Error', message: 'Network error occurred.' });
    } finally { setSaving(false); }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    const data = new FormData();
    Object.keys(formData).forEach(key => {
        if(key !== 'title') data.append(key, formData[key]);
    });
    if (sideImage) data.append('side_image', sideImage);
    if (sideImage2) data.append('side_image_2', sideImage2);

    try {
      const token = localStorage.getItem('erp_token');
      const res = await fetch(`${API_URL}/api/website/pages/${slug}`, {
        method: 'PUT',
        headers: { 'Authorization': `Bearer ${token}` },
        body: data
      });
      if (res.ok) setModal({ show: true, type: 'success', title: 'Success', message: 'Admission settings updated.' });
      else {
        const errData = await res.json();
        setModal({ 
          show: true, 
          type: 'danger', 
          title: 'Error', 
          message: `${errData.error}${errData.detail ? ': ' + errData.detail : ''}` || 'Failed to save.' 
        });
      }
    } catch (err) {
      setModal({ show: true, type: 'danger', title: 'Error', message: 'Network error occurred.' });
    } finally { setSaving(false); }
  };

  if (loading) return <Spinner text="Loading admission info..." container />;

  return (
    <div className="module-container" style={{ padding: 0 }}>
      <div className="form-section animate-fadeIn" style={{ padding: 0 }}>
        <h3 style={{ borderBottom: '1px solid var(--gray-border)', paddingBottom: '10px', marginBottom: '20px', color: 'var(--text-dark)', fontSize: '18px' }}>
          {pageName} Setup
        </h3>

        {/* PAGE HERO BANNER SETUP */}
        <div style={{ background: '#fff', border: '1px solid var(--gray-border, #dce6eb)', borderRadius: '4px', padding: '16px 20px', marginBottom: '20px' }}>
          <h4 style={{ margin: '0 0 12px', fontSize: '12px', fontWeight: '700', color: 'var(--secondary, #0a2f4b)', textTransform: 'uppercase' }}>PAGE HERO BANNER SETUP</h4>
          <div style={{ display: 'flex', gap: '15px', alignItems: 'center' }}>
            <input 
              type="text" 
              className="form-control" 
              value={formData.title} 
              onChange={e => setFormData({...formData, title: e.target.value})} 
              placeholder="Banner Title (e.g. Admission Procedures)" 
              style={{ flex: 1, height: '36px', border: '1px solid var(--gray-border)', borderRadius: '4px', padding: '0 12px' }}
            />
            <div style={{ width: '120px', height: '36px', border: '1px solid var(--gray-border)', borderRadius: '4px', position: 'relative', overflow: 'hidden', background: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              {previews.hero ? (
                <img 
                  src={previews.hero.startsWith('blob:') ? previews.hero : `${API_URL}${previews.hero}`} 
                  alt="Hero Preview" 
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }} 
                />
              ) : (
                <ImageIcon size={16} color="#94a3b8" />
              )}
              <input type="file" onChange={(e) => handleImageChange(e, 'hero')} accept="image/*" style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', opacity: 0, cursor: 'pointer' }} />
            </div>
            <Button onClick={handleHeroSave} disabled={saving} variant="primary" style={{ height: '36px', padding: '0 20px' }}>
              {saving ? 'Updating...' : 'Update Hero'}
            </Button>
          </div>
        </div>

        <form onSubmit={handleSave}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 350px', gap: '30px', marginBottom: '30px' }}>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
                <div className="form-group">
                  <label>Banner Button Text</label>
                  <input type="text" value={formData.banner_btn_text} onChange={e => setFormData({...formData, banner_btn_text: e.target.value})} placeholder="e.g. Explore Yourself" />
                </div>
                <div className="form-group">
                  <label>Banner Button Link</label>
                  <input type="text" value={formData.banner_btn_link} onChange={e => setFormData({...formData, banner_btn_link: e.target.value})} placeholder="#contact" />
                </div>
              </div>
              
              <div className="form-group">
                <label>Instruction Badge Label</label>
                <input type="text" value={formData.instruction_label} onChange={e => setFormData({...formData, instruction_label: e.target.value})} placeholder="e.g. Admission Instruction" />
              </div>

              <div className="form-group" style={{ flex: 1 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><Info size={16} /> Admission Steps / Instructions</label>
                <JoditEditor ref={editor} value={formData.content} config={editorConfig} onBlur={c => setFormData({...formData, content: c})} />
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <div className="form-group">
                <label>Side Photo 1</label>
                <div style={{ border: '2px dashed var(--gray-border)', borderRadius: '4px', position: 'relative', height: '180px', background: 'var(--gray-header)', overflow: 'hidden' }}>
                  {previews.side ? <img src={previews.side.startsWith('blob:') ? previews.side : `${API_URL}${previews.side}`} alt="Side 1" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <div style={{ color: 'var(--text-light)', textAlign: 'center', marginTop: '40px' }}><ImageIcon size={30} style={{ margin: '0 auto 8px' }} /><p style={{ fontSize: '11px' }}>Photo 1</p></div>}
                  <input type="file" onChange={(e) => handleImageChange(e, 'side')} accept="image/*" style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', opacity: 0, cursor: 'pointer' }} />
                </div>
              </div>
              <div className="form-group">
                <label>Side Photo 2</label>
                <div style={{ border: '2px dashed var(--gray-border)', borderRadius: '4px', position: 'relative', height: '180px', background: 'var(--gray-header)', overflow: 'hidden' }}>
                  {previews.side2 ? <img src={previews.side2.startsWith('blob:') ? previews.side2 : `${API_URL}${previews.side2}`} alt="Side 2" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <div style={{ color: 'var(--text-light)', textAlign: 'center', marginTop: '40px' }}><ImageIcon size={30} style={{ margin: '0 auto 8px' }} /><p style={{ fontSize: '11px' }}>Photo 2</p></div>}
                  <input type="file" onChange={(e) => handleImageChange(e, 'side2')} accept="image/*" style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', opacity: 0, cursor: 'pointer' }} />
                </div>
              </div>
            </div>
          </div>



          <div style={{ background: 'var(--gray-header)', padding: '20px', borderRadius: '8px', marginBottom: '30px' }}>
            <h4 style={{ marginBottom: '15px', color: 'var(--primary)', fontSize: '15px', fontWeight: '700' }}>Important Notice & Enroll Footer</h4>
            <div className="form-group" style={{ marginBottom: '20px' }}>
              <label>Notice Box Content</label>
              <JoditEditor ref={noticeEditor} value={formData.notice_content} config={noticeConfig} onBlur={c => setFormData({...formData, notice_content: c})} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
              <div className="form-group">
                <label>Enroll Button Text</label>
                <input type="text" value={formData.enroll_btn_text} onChange={e => setFormData({...formData, enroll_btn_text: e.target.value})} placeholder="ENROLL NOW" />
              </div>
              <div className="form-group">
                <label>Enroll Button Link</label>
                <input type="text" value={formData.enroll_btn_link} onChange={e => setFormData({...formData, enroll_btn_link: e.target.value})} placeholder="/contact" />
              </div>
            </div>
          </div>

          <div style={{ background: 'var(--gray-header)', padding: '20px', borderRadius: '8px', marginBottom: '30px' }}>
            <h4 style={{ marginBottom: '15px', color: 'var(--primary)', fontSize: '15px', fontWeight: '700' }}>Admission Support Details</h4>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '20px' }}>
              <div className="form-group">
                <label>Visit Campus Address</label>
                <input type="text" value={formData.support_address} onChange={e => setFormData({...formData, support_address: e.target.value})} placeholder="e.g. Kathmandu, Nepal" />
              </div>
              <div className="form-group">
                <label>Support Email Address</label>
                <input type="email" value={formData.support_email} onChange={e => setFormData({...formData, support_email: e.target.value})} placeholder="e.g. info@school.edu.np" />
              </div>
              <div className="form-group">
                <label>Support Phone Number</label>
                <input type="text" value={formData.support_phone} onChange={e => setFormData({...formData, support_phone: e.target.value})} placeholder="e.g. +977 1-4XXXXXX" />
              </div>
            </div>
          </div>

          <div className="form-btn-row">
            <Button type="button" variant="outline" onClick={fetchPageData}>Reset</Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save Settings'}
            </Button>
          </div>
        </form>
      </div>

      <AlertModal show={modal.show} onClose={() => setModal({ ...modal, show: false })} onConfirm={() => setModal({ ...modal, show: false })} title={modal.title} message={modal.message} type={modal.type} />
    </div>
  );
};

export default AdmissionSetup;
