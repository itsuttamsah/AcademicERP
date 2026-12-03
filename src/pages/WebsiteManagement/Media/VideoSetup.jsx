import React, { useState, useEffect } from 'react';
import { Plus, Edit, Trash2, Video, X, ExternalLink, Image as ImageIcon } from 'lucide-react';
import API_URL from '../../../config/api';
import ConfirmModal from '../../../components/ConfirmModal';
import Button, { TableEditButton, TableDeleteButton } from '../../../components/ui/Button';
import '../../../index.css';

const ConfigCard = ({ title, children, action }) => (
  <div style={{ border: '1.5px solid #dce8e8', borderRadius: '4px', background: '#fff', height: '100%', display: 'flex', flexDirection: 'column', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
    <div style={{ background: '#eef6f6', padding: '12px 16px', borderBottom: '1.5px solid #dce8e8', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
      <h3 style={{ fontSize: '14px', fontWeight: '700', color: '#0583ad', margin: 0, textTransform: 'uppercase' }}>{title}</h3>
      {action}
    </div>
    <div style={{ padding: '20px', flex: 1, display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {children}
    </div>
  </div>
);

const VideoSetup = () => {
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({ title: '', video_url: '', thumbnail_url: '', sort_order: 0, is_active: true });
  const [editingId, setEditingId] = useState(null);
  const [modal, setModal] = useState({ show: false, type: 'success', title: '', message: '' });
  const [confirmModal, setConfirmModal] = useState({ show: false, title: '', message: '', onConfirm: null });

  // Hero Banner State
  const [heroData, setHeroData] = useState({ title: '', hero_image: null });
  const [heroFile, setHeroFile] = useState(null);
  const [heroPreview, setHeroPreview] = useState(null);
  const [savingHero, setSavingHero] = useState(false);

  const fetchVideos = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('erp_token');
      const res = await fetch(`${API_URL}/api/website/videos`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      if (res.ok) setVideos(await res.json());
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  const fetchHeroData = async () => {
    try {
      const token = localStorage.getItem('erp_token');
      const res = await fetch(`${API_URL}/api/website/pages/videos`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      if (res.ok) {
        const data = await res.json();
        setHeroData({ title: data.title || '', hero_image: data.hero_image });
        setHeroPreview(data.hero_image);
      }
    } catch (err) { console.error(err); }
  };

  useEffect(() => { 
    fetchVideos(); 
    fetchHeroData();
  }, []);

  const getYoutubeId = (url) => {
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
    const match = url.match(regExp);
    return (match && match[2].length === 11) ? match[2] : null;
  };

  const handleHeroImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setHeroFile(file);
      setHeroPreview(URL.createObjectURL(file));
    }
  };

  const handleHeroSave = async (e) => {
    e.preventDefault();
    setSavingHero(true);
    const data = new FormData();
    data.append('title', heroData.title);
    if (heroFile) data.append('hero_image', heroFile);

    try {
      const token = localStorage.getItem('erp_token');
      const res = await fetch(`${API_URL}/api/website/pages/videos`, {
        method: 'PUT',
        headers: { 'Authorization': `Bearer ${token}` },
        body: data
      });
      if (res.ok) {
        setModal({ show: true, type: 'success', title: 'Success', message: 'Hero banner updated successfully!' });
        fetchHeroData();
      } else {
        const errData = await res.json().catch(() => ({}));
        setModal({ show: true, type: 'danger', title: 'Error', message: errData.error || 'Failed to update hero banner' });
      }
    } catch (err) {
      console.error(err);
      setModal({ show: true, type: 'danger', title: 'Error', message: 'Connection error while updating hero banner' });
    } finally {
      setSavingHero(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.video_url) return;

    // Auto-generate thumbnail if YouTube
    let finalData = { ...formData };
    const ytId = getYoutubeId(formData.video_url);
    if (ytId && !formData.thumbnail_url) {
        finalData.thumbnail_url = `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`;
    }

    try {
      const token = localStorage.getItem('erp_token');
      const method = editingId ? 'PUT' : 'POST';
      const url = editingId ? `${API_URL}/api/website/videos/${editingId}` : `${API_URL}/api/website/videos`;
      
      const res = await fetch(url, {
        method,
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(finalData)
      });
      
      if (res.ok) {
        setModal({ show: true, type: 'success', title: 'Success', message: `Video ${editingId ? 'updated' : 'added'} successfully!` });
        setShowForm(false);
        resetForm();
        fetchVideos();
      } else {
        const errData = await res.json().catch(() => ({}));
        setModal({ show: true, type: 'danger', title: 'Error', message: errData.error || 'Failed to save video' });
      }
    } catch (err) {
      console.error(err);
      setModal({ show: true, type: 'danger', title: 'Error', message: 'Connection error while saving video' });
    }
  };

  const deleteVideo = (id) => {
    setConfirmModal({
      show: true,
      title: 'Delete Video',
      message: 'Are you sure you want to delete this video?',
      onConfirm: async () => {
        try {
          const token = localStorage.getItem('erp_token');
          await fetch(`${API_URL}/api/website/videos/${id}`, { method: 'DELETE', headers: { 'Authorization': `Bearer ${token}` } });
          fetchVideos();
        } catch (err) { console.error(err); }
        setConfirmModal({ show: false, title: '', message: '', onConfirm: null });
      }
    });
  };

  const resetForm = () => {
    setEditingId(null);
    setFormData({ title: '', video_url: '', thumbnail_url: '', sort_order: 0, is_active: true });
  };

  return (
    <div className="animate-fadeIn" >
      <div style={{ marginBottom: '20px' }}>
        <h3 style={{ fontSize: '18px', fontWeight: '800', color: '#1e293b', margin: 0 }}>Video Gallery</h3>
        <p style={{ margin: 0, fontSize: '12px', color: '#64748b' }}>Manage your YouTube/Vimeo video links</p>
      </div>

      {/* Hero Setup Section */}
      <div style={{ marginBottom: '30px' }}>
        <ConfigCard title="Video Page Hero Banner Setup">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
             <label style={labelStyle}>BANNER TITLE</label>
             <div style={{ display: 'flex', gap: '15px', alignItems: 'center' }}>
                <input 
                  type="text" 
                  className="form-control" 
                  value={heroData.title} 
                  onChange={e => setHeroData({...heroData, title: e.target.value})} 
                  placeholder="e.g. VIDEO GALLERY" 
                  style={{ ...inputStyle, flex: 1 }}
                />
                <div style={{ width: '120px', height: '36px', border: '1px solid var(--gray-border)', borderRadius: '4px', position: 'relative', overflow: 'hidden', background: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {heroPreview ? (
                    <img 
                      src={heroPreview.startsWith('blob:') ? heroPreview : `${API_URL}${heroPreview}`} 
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }} 
                    />
                  ) : (
                    <ImageIcon size={16} color="#94a3b8" />
                  )}
                  <input type="file" onChange={handleHeroImageChange} accept="image/*" style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer' }} title="Change Hero Image" />
                </div>
                <Button variant="primary" size="sm" onClick={handleHeroSave} disabled={savingHero} style={{ whiteSpace: 'nowrap' }}>
                  {savingHero ? 'Saving...' : 'Update Hero'}
                </Button>
             </div>
          </div>
        </ConfigCard>
      </div>

      {!showForm && (
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '25px' }}>
          <Button variant="primary" size="md" icon={Plus} onClick={() => { resetForm(); setShowForm(true); }}>Add New Video</Button>
        </div>
      )}

      {showForm && (
        <div style={{ marginBottom: '30px' }}>
          <ConfigCard title={editingId ? "Edit Video" : "Add New Video"} action={<button onClick={() => setShowForm(false)} style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer' }}><X size={18} /></button>}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '24px' }}>
               <div style={{ border: '1.5px solid #dce8e8', height: '180px', borderRadius: '4px', background: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                  {formData.video_url && getYoutubeId(formData.video_url) ? (
                    <img src={`https://img.youtube.com/vi/${getYoutubeId(formData.video_url)}/hqdefault.jpg`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : formData.thumbnail_url ? (
                    <img src={formData.thumbnail_url} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (
                    <Video size={48} color="#cbd5e1" />
                  )}
               </div>
               <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
                    <div>
                      <label style={labelStyle}>VIDEO TITLE</label>
                      <input type="text" value={formData.title} onChange={e => setFormData({...formData, title: e.target.value})} style={inputStyle} placeholder="Display title..." />
                    </div>
                    <div>
                      <label style={labelStyle}>VIDEO URL (YOUTUBE/VIMEO)</label>
                      <input type="text" value={formData.video_url} onChange={e => setFormData({...formData, video_url: e.target.value})} style={inputStyle} placeholder="https://youtube.com/watch?v=..." />
                    </div>
                  </div>
                  <div>
                    <label style={labelStyle}>CUSTOM THUMBNAIL URL (OPTIONAL)</label>
                    <input type="text" value={formData.thumbnail_url} onChange={e => setFormData({...formData, thumbnail_url: e.target.value})} style={inputStyle} placeholder="Auto-generated for YouTube if empty..." />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                     <div style={{ display: 'flex', gap: '15px', alignItems: 'center' }}>
                        <label style={{ ...labelStyle, marginBottom: 0 }}>SORT ORDER</label>
                        <input type="number" value={formData.sort_order} onChange={e => setFormData({...formData, sort_order: e.target.value})} style={{ ...inputStyle, width: '70px' }} />
                     </div>
                     <Button variant="primary" size="sm" onClick={handleSubmit}>{editingId ? 'Update Video' : 'Add Video'}</Button>
                  </div>
               </div>
            </div>
          </ConfigCard>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '20px' }}>
        {videos.map(video => (
          <div key={video.id} style={{ border: '1.5px solid #dce8e8', borderRadius: '4px', background: '#fff', overflow: 'hidden' }}>
            <div style={{ height: '180px', background: '#000', position: 'relative' }}>
              <img src={video.thumbnail_url || 'https://via.placeholder.com/400x225?text=No+Thumbnail'} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <a href={video.video_url} target="_blank" rel="noreferrer" style={{ background: 'rgba(255,255,255,0.9)', color: '#0583ad', padding: '10px', borderRadius: '50%', boxShadow: '0 4px 12px rgba(0,0,0,0.2)' }}>
                  <ExternalLink size={24} />
                </a>
              </div>
              <div style={{ position: 'absolute', top: '10px', right: '10px', display: 'flex', gap: '5px' }}>
                <TableEditButton icon={Edit} onClick={() => { setEditingId(video.id); setFormData({ ...video, is_active: video.is_active === 1 }); setShowForm(true); }} />
                <TableDeleteButton icon={Trash2} onClick={() => deleteVideo(video.id)} />
              </div>
            </div>
            <div style={{ padding: '15px' }}>
               <h4 style={{ margin: '0 0 5px 0', fontSize: '15px', fontWeight: '700', color: '#1e293b' }}>{video.title}</h4>
               <p style={{ margin: 0, fontSize: '11px', color: '#64748b' }}>Order: {video.sort_order} • {video.is_active ? 'Active' : 'Hidden'}</p>
            </div>
          </div>
        ))}
        {videos.length === 0 && <div style={{ gridColumn: '1/-1', textAlign: 'center', padding: '60px', color: '#94a3b8' }}>No videos in gallery.</div>}
      </div>

      <ConfirmModal isOpen={modal.show} onClose={() => setModal({ ...modal, show: false })} onConfirm={() => setModal({ ...modal, show: false })} title={modal.title} message={modal.message} type={modal.type} confirmLabel="Okay" />
      <ConfirmModal 
        isOpen={confirmModal.show} 
        onClose={() => setConfirmModal({ show: false, title: '', message: '', onConfirm: null })} 
        onConfirm={confirmModal.onConfirm || (() => {})} 
        title={confirmModal.title} 
        message={confirmModal.message} 
        type="danger" 
        confirmLabel="Yes, Delete" 
      />
    </div>
  );
};

const labelStyle = { fontSize: '11px', color: '#475569', fontWeight: '800', display: 'block', marginBottom: '6px', textTransform: 'uppercase' };
const inputStyle = { width: '100%', height: '32px', border: '1px solid var(--gray-border)', borderRadius: '2px', padding: '0 10px', fontSize: '13px', color: '#334155', outline: 'none', background: '#fff' };

export default VideoSetup;
