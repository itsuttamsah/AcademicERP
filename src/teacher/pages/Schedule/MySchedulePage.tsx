import React, { useEffect } from 'react';
import { Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import TabNavigation from '../../../components/TabNavigation';
import RoutineTab from './RoutineTab';
import ScheduleTab from './ScheduleTab';

const TABS = [
  { label: 'ROUTINE', path: '/teacher-portal/my-schedule/routine' },
  { label: 'SCHEDULE', path: '/teacher-portal/my-schedule/schedule' },
];

const MySchedulePage: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const path = location.pathname;

  useEffect(() => {
    if (path === '/teacher-portal/my-schedule' || path === '/teacher-portal/my-schedule/') {
      navigate('/teacher-portal/my-schedule/routine', { replace: true });
    }
  }, [path, navigate]);

  return (
    <div className="module-container animate-fadeIn" style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <TabNavigation tabs={TABS} />
      <div className="sub-tab-content" style={{ padding: 0, flex: 1, overflow: 'hidden' }}>
        <Routes>
          <Route path="routine" element={<RoutineTab />} />
          <Route path="schedule" element={<ScheduleTab />} />
          <Route path="*" element={<Navigate to="routine" replace />} />
        </Routes>
      </div>
    </div>
  );
};

export default MySchedulePage;
