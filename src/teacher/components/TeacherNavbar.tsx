import React, { useState, useEffect } from 'react';
import Navbar from '../../components/Navbar';
import TeacherProfileSidebar from './TeacherProfileSidebar';
import { useTeacher } from '../context/TeacherContext';
import API_URL from '../../config/api';

interface TeacherNavbarProps {
  onToggleSidebar: () => void;
  onLogout?: () => void;
  onSiteRefresh?: () => void;
}

/**
 * Teacher Portal's navbar — delegates entirely to the shared admin Navbar
 * (same year switcher, notifications, refresh button, styling). Only the
 * avatar-photo fetch and role badge / profile panel are portal-specific.
 */
const TeacherNavbar: React.FC<TeacherNavbarProps> = ({ onToggleSidebar, onLogout, onSiteRefresh }) => {
  const { user, token } = useTeacher();
  const [photo, setPhoto] = useState('');

  useEffect(() => {
    if (!token) return;
    fetch(`${API_URL}/api/teacher-portal/me`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(r => (r.ok ? r.json() : null))
      .then(data => {
        if (data?.photo) {
          const p = data.photo;
          const src = p.startsWith('http') ? p : p.startsWith('/') ? `${API_URL}${p}` : `${API_URL}/uploads/teachers/${p}`;
          setPhoto(src);
        }
      })
      .catch(err => console.error('Error fetching navbar profile photo:', err));
  }, [token]);

  const roleBadge =
    user?.role === 'coordinator' ? 'Coordinator' :
    user?.role === 'accountant' ? 'Accountant' :
    'Teacher';

  return (
    <Navbar
      onToggleSidebar={onToggleSidebar}
      onLogout={onLogout}
      onSiteRefresh={onSiteRefresh}
      roleBadge={roleBadge}
      yearSelectorMode="page"
      avatarSrc={photo || undefined}
      renderProfilePanel={(isOpen, onClose) => (
        <TeacherProfileSidebar isOpen={isOpen} onClose={onClose} />
      )}
      // The bell now pulls from a per-user-scoped feed (GET /api/panels/notifications
      // filters by target_teacher_id server-side, and the socket only joins this
      // user's own room), so it's safe to show here — each teacher only ever sees
      // notifications addressed to them (e.g. Admin's message to them), never
      // another teacher's.
    />
  );
};

export default TeacherNavbar;
