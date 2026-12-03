import React, { useEffect } from 'react';
import { Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import TabNavigation from '../../../components/TabNavigation';
import StudentRemarksPage from './StudentRemarksPage';
import StudentRecordsHistoryPage from './StudentRecordsHistoryPage';

const TABS = [
  { label: 'REMARKS', path: '/teacher-portal/student/records/remarks' },
  { label: 'RECORDS', path: '/teacher-portal/student/records/list' },
];

const RecordsPage = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const path = location.pathname;

  useEffect(() => {
    if (path === '/teacher-portal/student/records' || path === '/teacher-portal/student/records/') {
      navigate('/teacher-portal/student/records/remarks', { replace: true });
    }
  }, [path, navigate]);

  return (
    <div className="module-container animate-fadeIn">
      <TabNavigation tabs={TABS} />
      <div className="sub-tab-content" style={{ padding: 0 }}>
        <Routes>
          <Route path="remarks" element={<StudentRemarksPage />} />
          <Route path="list" element={<StudentRecordsHistoryPage />} />
          <Route path="*" element={<Navigate to="remarks" replace />} />
        </Routes>
      </div>
    </div>
  );
};

export default RecordsPage;
