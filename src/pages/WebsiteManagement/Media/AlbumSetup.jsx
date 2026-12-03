import React, { useState, useEffect, useRef } from 'react';
import DOMPurify from 'dompurify';
import { Plus, Edit, Trash2, Folder, Image as ImageIcon, Save, ArrowLeft, X } from 'lucide-react';
import JoditEditor from 'jodit-react';
import API_URL, { resolveAssetUrl } from '../../../config/api';
import ConfirmModal from '../../../components/ConfirmModal';
import Button, { TableEditButton, TableDeleteButton } from '../../../components/ui/Button';
import { useMinimalEditorConfig } from '../../../utils/editorConfig';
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

const AlbumSetup = () => {
  const [albums, setAlbums] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedAlbum, setSelectedAlbum] = useState(null); // When null, show album list. When set, show photos in album.
  const [photos, setPhotos] = useState([]);
  const [showForm, setShowForm] = useState(false); // For Album Form
  const [showPhotoForm, setShowPhotoForm] = useState(false); // For Photo Form
  
  const [albumData, setAlbumData] = useState({ title: '', description: '', sort_order: 0, is_active: true });
  const [photoData, setPhotoData] = useState({ title: '', sort_order: 0, is_active: true });
  
  const [editingId, setEditingId] = useState(null);
  const [imageFile, setImageFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  
  // Hero Banner State
  const [heroData, setHeroData] = useState({ title: '', hero_image: null });
  const [heroFile, setHeroFile] = useState(null);
  const [heroPreview, setHeroPreview] = useState(null);
  const [savingHero, setSavingHero] = useState(false);

  const editor = useRef(null);
  const editorConfig = useMinimalEditorConfig('Short description...', 100);
  
  const [modal, setModal] = useState({ show: false, type: 'success', title: '', message: '' });
  const [confirmModal, setConfirmModal] = useState({ show: false, title: '', message: '', onConfirm: null });

  const fetchAlbums = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('erp_token');
      const res = await fetch(`${API_URL}/api/website/albums`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      if (res.ok) setAlbums(await res.json());
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  const fetchPhotos = async (albumId) => {
    try {
      const token = localStorage.getItem('erp_token');
      const res = await fetch(`${API_URL}/api/website/gallery/${albumId}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      if (res.ok) setPhotos(await res.json());
    } catch (err) { console.error(err); }
  };

  const fetchHeroData = async () => {
    try {
      const token = localStorage.getItem('erp_token');
      const res = await fetch(`${API_URL}/api/website/pages/gallery`, {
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
    fetchAlbums(); 
    fetchHeroData();
  }, []);

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setImageFile(file);
      setPreviewUrl(URL.createObjectURL(file));
    }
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
      const res = await fetch(`${API_URL}/api/website/pages/gallery`, {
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

  const handleAlbumSubmit = async (e) => {
    e.preventDefault();
    const data = new FormData();
    Object.keys(albumData).forEach(key => data.append(key, albumData[key]));
    if (imageFile) data.append('cover', imageFile);

    try {
      const token = localStorage.getItem('erp_token');
      const method = editingId ? 'PUT' : 'POST';
      const url = editingId ? `${API_URL}/api/website/albums/${editingId}` : `${API_URL}/api/website/albums`;
      
      const res = await fetch(url, { method, headers: { 'Authorization': `Bearer ${token}` }, body: data });
      if (res.ok) {
        setModal({ show: true, type: 'success', title: 'Success', message: `Album ${editingId ? 'updated' : 'created'} successfully!` });
        setShowForm(false);
        resetForm();
        fetchAlbums();
      } else {
        const errData = await res.json().catch(() => ({}));
        setModal({ show: true, type: 'danger', title: 'Error', message: errData.error || 'Failed to save album' });
      }
    } catch (err) {
      console.error(err);
      setModal({ show: true, type: 'danger', title: 'Error', message: 'Connection error while saving album' });
    }
  };

  const handlePhotoSubmit = async (e) => {
    e.preventDefault();
    if (!imageFile) return;
    const data = new FormData();
    data.append('title', photoData.title || imageFile.name);
    data.append('sort_order', photoData.sort_order);
    data.append('is_active', photoData.is_active);
    data.append('photos', imageFile);
    data.append('album_id', selectedAlbum.id);

    try {
      const token = localStorage.getItem('erp_token');
      const res = await fetch(`${API_URL}/api/website/gallery/${selectedAlbum.id}`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
        body: data
      });
      if (res.ok) {
        setModal({ show: true, type: 'success', title: 'Success', message: 'Photo uploaded successfully!' });
        setShowPhotoForm(false);
        setImageFile(null);
        setPreviewUrl(null);
        setPhotoData({ title: '', sort_order: 0, is_active: true });
        fetchPhotos(selectedAlbum.id);
      } else {
        const errData = await res.json().catch(() => ({}));
        setModal({ show: true, type: 'danger', title: 'Error', message: errData.error || 'Failed to upload photo' });
      }
    } catch (err) {
      console.error(err);
      setModal({ show: true, type: 'danger', title: 'Error', message: 'Connection error while uploading photo' });
    }
  };

  const deleteAlbum = (id) => {
    setConfirmModal({
      show: true,
      title: 'Delete Album',
      message: 'Are you sure? This will delete all photos in this album too.',
      onConfirm: async () => {
        try {
          const token = localStorage.getItem('erp_token');
          await fetch(`${API_URL}/api/website/albums/${id}`, { method: 'DELETE', headers: { 'Authorization': `Bearer ${token}` } });
          fetchAlbums();
        } catch (err) { console.error(err); }
        setConfirmModal({ show: false, title: '', message: '', onConfirm: null });
      }
    });
  };

  const deletePhoto = (id) => {
    setConfirmModal({
      show: true,
      title: 'Delete Photo',
      message: 'Are you sure you want to remove this photo from the album?',
      onConfirm: async () => {
        try {
          const token = localStorage.getItem('erp_token');
          await fetch(`${API_URL}/api/website/gallery/photo/${id}`, { method: 'DELETE', headers: { 'Authorization': `Bearer ${token}` } });
          fetchPhotos(selectedAlbum.id);
        } catch (err) { console.error(err); }
        setConfirmModal({ show: false, title: '', message: '', onConfirm: null });
      }
    });
  };

  const resetForm = () => {
    setEditingId(null);
    setAlbumData({ title: '', description: '', sort_order: 0, is_active: true });
    setImageFile(null);
    setPreviewUrl(null);
  };

  if (selectedAlbum) {
    return (
      <div className="animate-fadeIn" >
        <div style={{ display: 'flex', alignItems: 'center', gap: '15px', marginBottom: '20px' }}>
          <Button variant="secondary" size="sm" icon={ArrowLeft} onClick={() => setSelectedAlbum(null)}>Back</Button>
          <div>
            <h3 style={{ fontSize: '18px', fontWeight: '800', color: '#1e293b', margin: 0 }}>Album: {selectedAlbum.title}</h3>
            <p style={{ margin: 0, fontSize: '12px', color: '#64748b' }}>Manage photos in this album</p>
          </div>
          <Button variant="primary" size="sm" icon={Plus} onClick={() => setShowPhotoForm(true)} style={{ marginLeft: 'auto' }}>Add Photo</Button>
        </div>

        {showPhotoForm && (
          <div style={{ marginBottom: '30px' }}>
            <ConfigCard title="Add New Photo to Album" action={<button onClick={() => setShowPhotoForm(false)} style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer' }}><X size={18} /></button>}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '20px' }}>
                <div style={{ border: '1.5px solid #dce8e8', height: '150px', borderRadius: '4px', position: 'relative', overflow: 'hidden', background: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {previewUrl ? <img src={previewUrl} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <ImageIcon size={40} color="#cbd5e1" />}
                  <input type="file" onChange={handleImageChange} style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer' }} />
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                   <label style={labelStyle}>PHOTO TITLE</label>
                   <input type="text" value={photoData.title} onChange={e => setPhotoData({...photoData, title: e.target.value})} style={inputStyle} placeholder="Optional title..." />
                   <div style={{ display: 'flex', gap: '15px' }}>
                      <div>
                        <label style={labelStyle}>SORT ORDER</label>
                        <input type="number" value={photoData.sort_order} onChange={e => setPhotoData({...photoData, sort_order: e.target.value})} style={{ ...inputStyle, width: '80px' }} />
                      </div>
                      <Button variant="primary" size="sm" onClick={handlePhotoSubmit} style={{ marginTop: 'auto' }}>Upload Photo</Button>
                   </div>
                </div>
              </div>
            </ConfigCard>
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '20px' }}>
          {photos.map(photo => (
            <div key={photo.id} style={{ border: '1.5px solid #dce8e8', borderRadius: '4px', overflow: 'hidden', background: '#fff', position: 'relative' }}>
              <img 
                src={resolveAssetUrl(photo.image_url)} 
                alt={photo.title || 'Photo'}
                style={{ width: '100%', height: '150px', objectFit: 'cover' }} 
                onError={(e) => { e.currentTarget.style.display = 'none'; }}
              />
              <div style={{ padding: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '12px', fontWeight: '600', color: '#1e293b' }}>{photo.title || 'Untitled'}</span>
                <TableDeleteButton icon={Trash2} onClick={() => deletePhoto(photo.id)} />
              </div>
            </div>
          ))}
          {photos.length === 0 && <div style={{ gridColumn: '1/-1', textAlign: 'center', padding: '60px', color: '#94a3b8' }}>This album is empty.</div>}
        </div>

        <ConfirmModal 
          isOpen={modal.show} 
          onClose={() => setModal({ ...modal, show: false })} 
          onConfirm={() => setModal({ ...modal, show: false })} 
          title={modal.title} message={modal.message} type={modal.type} confirmLabel="Okay" 
        />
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
  }

  return (
    <div className="animate-fadeIn" >
      <div style={{ marginBottom: '20px' }}>
        <h3 style={{ fontSize: '18px', fontWeight: '800', color: '#1e293b', margin: 0 }}>Photo Albums</h3>
        <p style={{ margin: 0, fontSize: '12px', color: '#64748b' }}>Create and manage photo collections</p>
      </div>

      {/* Hero Setup Section */}
      <div style={{ marginBottom: '30px' }}>
        <ConfigCard title="Gallery Hero Banner Setup">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
             <label style={labelStyle}>BANNER TITLE</label>
             <div style={{ display: 'flex', gap: '15px', alignItems: 'center' }}>
                <input 
                  type="text" 
                  className="form-control" 
                  value={heroData.title} 
                  onChange={e => setHeroData({...heroData, title: e.target.value})} 
                  placeholder="e.g. PHOTO GALLERY" 
                  style={{ ...inputStyle, flex: 1 }}
                />
                <div style={{ width: '120px', height: '36px', border: '1px solid var(--gray-border)', borderRadius: '4px', position: 'relative', overflow: 'hidden', background: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {heroPreview ? (
                    <img 
                      src={heroPreview.startsWith('blob:') ? heroPreview : resolveAssetUrl(heroPreview)} 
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
          <Button variant="primary" size="md" icon={Plus} onClick={() => { resetForm(); setShowForm(true); }}>Create New Album</Button>
        </div>
      )}

      {showForm && (
        <div style={{ marginBottom: '30px' }}>
          <ConfigCard title={editingId ? "Edit Album" : "Create New Album"} action={<button onClick={() => setShowForm(false)} style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer' }}><X size={18} /></button>}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '24px' }}>
               <div style={{ border: '1.5px solid #dce8e8', height: '180px', borderRadius: '4px', position: 'relative', overflow: 'hidden', background: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {previewUrl ? <img src={previewUrl} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <div><ImageIcon size={40} color="#cbd5e1" /><p style={{ fontSize: '10px', color: '#94a3b8', margin: '5px 0' }}>COVER IMAGE</p></div>}
                  <input type="file" onChange={handleImageChange} style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer' }} />
               </div>
               <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                  <div>
                    <label style={labelStyle}>ALBUM TITLE</label>
                    <input type="text" value={albumData.title} onChange={e => setAlbumData({...albumData, title: e.target.value})} style={inputStyle} placeholder="Album name..." />
                  </div>
                  <div>
                    <label style={labelStyle}>DESCRIPTION</label>
                    <div style={{ border: '1px solid var(--gray-border)', borderRadius: '2px', overflow: 'hidden' }}>
                      <JoditEditor
                        ref={editor}
                        value={albumData.description}
                        config={editorConfig}
                        onBlur={newContent => setAlbumData({ ...albumData, description: newContent })}
                      />
                    </div>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                     <div style={{ display: 'flex', gap: '15px', alignItems: 'center' }}>
                        <label style={{ ...labelStyle, marginBottom: 0 }}>SORT ORDER</label>
                        <input type="number" value={albumData.sort_order} onChange={e => setAlbumData({...albumData, sort_order: e.target.value})} style={{ ...inputStyle, width: '70px' }} />
                     </div>
                     <Button variant="primary" size="sm" onClick={handleAlbumSubmit}>{editingId ? 'Update Album' : 'Create Album'}</Button>
                  </div>
               </div>
            </div>
          </ConfigCard>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '20px' }}>
        {albums.map(album => (
          <div key={album.id} style={{ border: '1.5px solid #dce8e8', borderRadius: '4px', background: '#fff', overflow: 'hidden', cursor: 'default' }}>
            <div style={{ height: '160px', background: '#0f172a', position: 'relative' }}>
              {album.cover_image ? (
                <img 
                  src={resolveAssetUrl(album.cover_image)} 
                  alt={album.title}
                  style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: 0.85 }} 
                  onError={(e) => { e.currentTarget.style.display = 'none'; }}
                />
              ) : (
                <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b' }}>
                  <Folder size={44} />
                </div>
              )}
              <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top, rgba(0,0,0,0.7), transparent)', display: 'flex', alignItems: 'flex-end', padding: '15px', pointerEvents: 'none' }}>
                <h4 style={{ color: '#fff', margin: 0, fontSize: '16px', fontWeight: '700' }}>{album.title}</h4>
              </div>
              <div style={{ position: 'absolute', top: '10px', right: '10px', display: 'flex', gap: '5px', zIndex: 2 }}>
                <TableEditButton icon={Edit} onClick={() => { setEditingId(album.id); setAlbumData({ title: album.title, description: album.description, sort_order: album.sort_order, is_active: album.is_active }); setPreviewUrl(resolveAssetUrl(album.cover_image)); setShowForm(true); }} />
                <TableDeleteButton icon={Trash2} onClick={() => deleteAlbum(album.id)} />
              </div>
            </div>
            <div style={{ padding: '15px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
               <div style={{ fontSize: '12px', color: '#64748b' }} dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(album.description || 'No description') }} />
               <Button variant="secondary" size="sm" icon={ImageIcon} onClick={() => { setSelectedAlbum(album); fetchPhotos(album.id); }}>Open Album</Button>
            </div>
          </div>
        ))}
        {albums.length === 0 && <div style={{ gridColumn: '1/-1', textAlign: 'center', padding: '60px', color: '#94a3b8' }}>No albums created yet.</div>}
      </div>

      <ConfirmModal 
        isOpen={modal.show} 
        onClose={() => setModal({ ...modal, show: false })} 
        onConfirm={() => setModal({ ...modal, show: false })} 
        title={modal.title} message={modal.message} type={modal.type} confirmLabel="Okay" 
      />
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

export default AlbumSetup;

