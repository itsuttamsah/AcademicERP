import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import StudentLoginPage from './pages/Auth/StudentLoginPage';
import NotFoundPage from '../components/NotFoundPage';

const DummyDashboard: React.FC = () => {
  const handleLogout = () => {
    fetch('/api/auth/logout', { method: 'POST', credentials: 'include' }).catch(() => {});
    localStorage.removeItem('studentToken');
    window.location.href = '/student-portal/login';
  };

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      height: '100vh',
      background: '#f8fafc',
      fontFamily: 'Outfit, Inter, sans-serif',
      padding: '20px',
      textAlign: 'center'
    }}>
      <div style={{ fontSize: '4rem', marginBottom: '20px' }}>🎓</div>
      <h1 style={{ color: '#0f172a', margin: '0 0 10px 0', fontSize: '24px', fontWeight: 800 }}>Student Portal Dashboard</h1>
      <p style={{ color: '#64748b', fontSize: '15px', maxWidth: '400px', margin: '0 0 30px 0', lineHeight: 1.6 }}>
        Welcome to your workspace! The Student Portal is under active development. More features will be available soon.
      </p>
      <button 
        onClick={handleLogout}
        style={{
          background: '#ef4444',
          color: '#ffffff',
          border: 'none',
          padding: '10px 24px',
          borderRadius: '8px',
          fontSize: '14px',
          fontWeight: 600,
          cursor: 'pointer',
          boxShadow: '0 2px 8px rgba(239, 68, 68, 0.2)',
          transition: 'all 0.2s'
        }}
      >
        Sign Out
      </button>
    </div>
  );
};

const StudentApp: React.FC = () => {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="login" replace />} />
      <Route path="login" element={<StudentLoginPage />} />
      <Route path="dashboard" element={<DummyDashboard />} />
      <Route path="*" element={<NotFoundPage portal="student" />} />
    </Routes>
  );
};

export default StudentApp;
