import React, { useEffect, useState } from 'react';
import { X, Phone, Mail, Calendar, LogOut, User } from 'lucide-react';
import { useTeacher } from '../context/TeacherContext';
import API_URL from '../../config/api';
import '../../teacher/TeacherPortal.css';

interface TeacherProfileSidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

interface TeacherDetails {
  first_name?: string;
  middle_name?: string;
  last_name?: string;
  contact_no?: string;
  personal_email?: string;
  office_email?: string;
  join_date?: string;
  photo?: string;
  gender?: string;
}

const TeacherProfileSidebar: React.FC<TeacherProfileSidebarProps> = ({ isOpen, onClose }) => {
  const { user, token, logout } = useTeacher();
  const [profileData, setProfileData] = useState<TeacherDetails | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen || !token) return;
    setLoading(true);
    fetch(`${API_URL}/api/teacher-portal/me`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (data) setProfileData(data);
      })
      .catch(err => console.error('Error fetching teacher profile:', err))
      .finally(() => setLoading(false));
  }, [isOpen, token]);

  const handleLogoutClick = () => {
    logout();
    onClose();
    window.location.href = '/teacher-portal';
  };

  const initials = (user?.displayName || 'T')
    .trim()
    .split(/\s+/)
    .map((n: string) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return '—';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
    } catch {
      return dateStr;
    }
  };

  const getTeacherPhotoSrc = () => {
    if (!profileData?.photo) return '';
    const p = profileData.photo;
    if (p.startsWith('http')) return p;
    if (p.startsWith('/')) return `${API_URL}${p}`;
    return `${API_URL}/uploads/teachers/${p}`;
  };

  const getTeacherPlaceholderPhoto = () => {
    const key = (profileData?.gender || '').toLowerCase().trim();
    return ['female', 'f', 'girl', 'woman', 'women'].includes(key)
      ? '/assets/Employee-Female-Icon.png'
      : '/assets/Employee-Male-Icon.png';
  };

  const photoSrc = getTeacherPhotoSrc();

  return (
    <>
      {/* Backdrop overlay */}
      <div 
        className={`tp-profile-overlay${isOpen ? ' open' : ''}`}
        onClick={onClose}
      />

      {/* Profile Sidebar Panel */}
      <div className={`tp-profile-panel${isOpen ? ' open' : ''}`}>
        <div className="tp-profile-panel-content">
          
          {/* Header */}
          <div className="tp-profile-panel-header">
            <h5 className="tp-profile-panel-title">Profile Details</h5>
            <button className="tp-profile-panel-close" onClick={onClose}>
              <X size={20} />
            </button>
          </div>

          {/* User Hero Section */}
          <div className="tp-profile-panel-hero">
            <div className="tp-profile-panel-avatar-box">
              {photoSrc ? (
                <img 
                  src={photoSrc} 
                  alt={user?.displayName || 'Profile'} 
                  onError={(e) => {
                    const target = e.currentTarget as HTMLImageElement;
                    target.onerror = null;
                    target.src = getTeacherPlaceholderPhoto();
                  }}
                />
              ) : (
                <img 
                  src={getTeacherPlaceholderPhoto()} 
                  alt="Teacher placeholder"
                  style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: 0.9 }}
                />
              )}
            </div>
            <h6 className="tp-profile-panel-name">{user?.displayName}</h6>
            <span className="tp-profile-panel-role-badge">
              {user?.role === 'coordinator' ? 'Academic Coordinator' : 'Teacher'}
            </span>
          </div>

          {/* Details list */}
          <div className="tp-profile-panel-body">
            {loading ? (
              <div className="tp-profile-loading">
                <span className="tp-profile-loading-spinner" />
                Loading details...
              </div>
            ) : (
              <div className="tp-profile-details-list">

                <div className="tp-profile-detail-item" style={{ animationDelay: '0.02s' }}>
                  <div className="tp-profile-detail-icon"><Phone size={18} /></div>
                  <div className="tp-profile-detail-info">
                    <p className="tp-profile-detail-label">Phone Number</p>
                    <p className="tp-profile-detail-val">{profileData?.contact_no || '—'}</p>
                  </div>
                </div>

                <div className="tp-profile-detail-item" style={{ animationDelay: '0.08s' }}>
                  <div className="tp-profile-detail-icon"><Mail size={18} /></div>
                  <div className="tp-profile-detail-info">
                    <p className="tp-profile-detail-label">Email Address</p>
                    <p className="tp-profile-detail-val">
                      {profileData?.personal_email || profileData?.office_email || '—'}
                    </p>
                  </div>
                </div>

                <div className="tp-profile-detail-item" style={{ animationDelay: '0.14s' }}>
                  <div className="tp-profile-detail-icon"><Calendar size={18} /></div>
                  <div className="tp-profile-detail-info">
                    <p className="tp-profile-detail-label">Join Date</p>
                    <p className="tp-profile-detail-val">{formatDate(profileData?.join_date)}</p>
                  </div>
                </div>

              </div>
            )}
          </div>

          {/* Footer with logout */}
          <div className="tp-profile-panel-footer">
            <button className="tp-profile-logout-btn" onClick={handleLogoutClick}>
              <LogOut size={16} />
              <span>Logout</span>
            </button>
          </div>

        </div>
      </div>
    </>
  );
};

export default TeacherProfileSidebar;
