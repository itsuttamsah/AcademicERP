import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut, Mail, Phone, Lock, X, Camera } from 'lucide-react';
import { useSchedule } from '../context/ScheduleContext';
import API_URL, { resolveAssetUrl } from '../config/api';
import './ProfileSidebar.css';

interface ProfileSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  onLogout?: () => void;
}

const ProfileSidebar: React.FC<ProfileSidebarProps> = ({ isOpen, onClose, onLogout }) => {
  const navigate = useNavigate();
  const { schoolInfo, updateSchoolInfo } = useSchedule() as any;
  const bannerInputRef = useRef<HTMLInputElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);

  // Inline Editing State
  const [editingField, setEditingField] = useState<string | null>(null); // 'email' or 'phone'
  const [tempValue, setTempValue] = useState('');

  const startEditing = (field: string, value: string) => {
    setEditingField(field);
    setTempValue(value || '');
  };

  const handleSave = async () => {
    if (!editingField) return;
    const updatedInfo = { ...schoolInfo, [editingField]: tempValue };
    const success = await updateSchoolInfo(updatedInfo);
    if (success) setEditingField(null);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') handleSave();
    if (e.key === 'Escape') setEditingField(null);
  };

  const handleLogout = async () => {
    onClose();
    if (onLogout) {
      onLogout();
      return;
    }
    try {
      const token = localStorage.getItem('erp_token');
      if (token) {
        await fetch(`${API_URL}/api/auth/logout`, {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${token}` }
        });
      }
    } catch (err) {
      console.error('Logout API error:', err);
    }
    localStorage.removeItem('erp_token');
    localStorage.setItem('erp_logout_event', Date.now().toString());
    localStorage.setItem('erp_tab_count', '0');
    sessionStorage.clear();
    navigate('/login');
  };

  const handleChangePassword = () => {
    onClose();
    navigate('/system-config/security/setup');
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>, type: string) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const token = localStorage.getItem('erp_token');
      const formData = new FormData();
      formData.append('image', file);
      formData.append('type', type);
      const res = await fetch(`${API_URL}/api/config/upload-image`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
        body: formData
      });
      if (res.ok) {
        const data = await res.json();
        const updatedInfo = { ...schoolInfo, [type]: data.url };
        updateSchoolInfo(updatedInfo);
      }
    } catch (err) {
      console.error('Image upload failed:', err);
    }
  };

  return (
    <>
      <div
        className={`profile-overlay ${isOpen ? 'show' : ''}`}
        onClick={onClose}
      />
      <div className={`profile-slideout ${isOpen ? 'open' : ''}`}>
        <button className="profile-close-btn" onClick={onClose} title="Close">
          <X size={18} />
        </button>

        {/* Banner Area */}
        <div
          className="profile-cover"
          style={{ backgroundImage: schoolInfo?.banner ? `url(${resolveAssetUrl(schoolInfo.banner)})` : 'none' }}
          onClick={() => bannerInputRef.current?.click()}
        >
          <input
            type="file"
            ref={bannerInputRef}
            style={{ display: 'none' }}
            accept="image/*"
            onChange={(e) => handleImageUpload(e, 'banner')}
          />
          {!schoolInfo?.banner && <Camera size={24} color="rgba(255,255,255,0.5)" />}

          <div className="profile-avatar-wrap-left" onClick={(e) => { e.stopPropagation(); logoInputRef.current?.click(); }}>
            <input
              type="file"
              ref={logoInputRef}
              style={{ display: 'none' }}
              accept="image/*"
              onChange={(e) => handleImageUpload(e, 'logo')}
            />
            <div className="profile-avatar">
              {schoolInfo?.logo ? (
                <img src={resolveAssetUrl(schoolInfo.logo)} alt="Logo" style={{ width: '100%', height: '100%', borderRadius: '4px', objectFit: 'cover' }} />
              ) : (
                <div className="profile-avatar-placeholder">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                    <circle cx="12" cy="7" r="4" />
                  </svg>
                </div>
              )}
            </div>
            <div className="avatar-upload-overlay">
              <Camera size={14} color="white" />
            </div>
          </div>

          <div className="profile-name-left">Admin</div>
        </div>

        <div className="profile-menu-container">
          <div className="profile-list-menu">
            <button className="profile-list-item" onClick={handleLogout}>
              <LogOut size={18} className="icon-blue" />
              <span>Logout</span>
            </button>

            <div className="profile-list-item editable" onClick={() => startEditing('email', schoolInfo?.email)}>
              <Mail size={18} className="icon-blue" />
              {editingField === 'email' ? (
                <input
                  autoFocus
                  className="profile-inline-input"
                  value={tempValue}
                  onChange={(e) => setTempValue(e.target.value)}
                  onBlur={handleSave}
                  onKeyDown={handleKeyDown}
                />
              ) : (
                <span>{schoolInfo?.email || 'Set Email'}</span>
              )}
            </div>

            <div className="profile-list-item editable" onClick={() => startEditing('phone', schoolInfo?.phone)}>
              <Phone size={18} className="icon-blue" />
              {editingField === 'phone' ? (
                <input
                  autoFocus
                  className="profile-inline-input"
                  value={tempValue}
                  onChange={(e) => setTempValue(e.target.value)}
                  onBlur={handleSave}
                  onKeyDown={handleKeyDown}
                />
              ) : (
                <span>{schoolInfo?.phone || 'Set Phone'}</span>
              )}
            </div>

            <button className="profile-list-item" onClick={handleChangePassword}>
              <Lock size={18} className="icon-blue" />
              <span>Change Password</span>
            </button>
          </div>
        </div>
      </div>
    </>
  );
};

export default ProfileSidebar;