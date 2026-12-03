import React, { useEffect } from 'react';
import { Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import TabNavigation from '../../../../components/TabNavigation';
import ClassSectionWiseTab from './ClassSectionWiseTab';
import ClassTeacherTab from './ClassTeacherTab';

const TABS = [
  { label: 'CLASS-SECTION WISE', path: '/teacher-portal/exams-results/marks-entry/subject-wise' },
  { label: 'CLASS TEACHER', path: '/teacher-portal/exams-results/marks-entry/class-teacher' },
];

const MarksEntryPage: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const path = location.pathname;

  useEffect(() => {
    if (path === '/teacher-portal/exams-results/marks-entry' || path === '/teacher-portal/exams-results/marks-entry/') {
      navigate('/teacher-portal/exams-results/marks-entry/subject-wise', { replace: true });
    }
  }, [path, navigate]);

  return (
    <div className="module-container animate-fadeIn" style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <TabNavigation tabs={TABS} />
      <div className="sub-tab-content" style={{ padding: 0, flex: 1, overflow: 'hidden' }}>
        <Routes>
          <Route path="subject-wise" element={<ClassSectionWiseTab />} />
          <Route path="class-teacher" element={<ClassTeacherTab />} />
          <Route path="*" element={<Navigate to="subject-wise" replace />} />
        </Routes>
      </div>
    </div>
  );
};

export default MarksEntryPage;
