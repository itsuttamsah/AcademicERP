import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import TabNavigation from '../../../components/TabNavigation';
import Shift from './Shift';
import ExamDateTab from './ExamDateTab';
import Schedule from './Schedule';
import ScheduleStatus from './ScheduleStatus';
import AdmitCard from './AdmitCard';
import PrintSchedule from './PrintSchedule';

const TABS = [
  { label: 'SHIFT', path: '/exam/schedule/shift' },
  { label: 'EXAM DATE', path: '/exam/schedule/date' },
  { label: 'SCHEDULE', path: '/exam/schedule/main' },
  { label: 'SCHEDULE STATUS', path: '/exam/schedule/status' },
  { label: 'ADMITCARD', path: '/exam/schedule/admitcard' },
  { label: 'PRINT SCHEDULE', path: '/exam/schedule/print' },
];

const ExamSchedulePage = () => {
  return (
    <div className="module-container">
      <TabNavigation tabs={TABS} />
      <div className="sub-tab-content" style={{ padding: '5px 20px 0 20px' }}>
        <Routes>
          <Route index element={<Navigate to="shift" replace />} />
          <Route path="shift" element={<Shift />} />
          <Route path="date" element={<ExamDateTab />} />
          <Route path="main" element={<Schedule />} />
          <Route path="status" element={<ScheduleStatus />} />
          <Route path="admitcard" element={<AdmitCard />} />
          <Route path="print" element={<PrintSchedule />} />
        </Routes>
      </div>
    </div>
  );
};

export default ExamSchedulePage;
