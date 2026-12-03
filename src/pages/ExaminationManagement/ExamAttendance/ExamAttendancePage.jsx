// src/pages/ExaminationManagement/ExamAttendance/ExamAttendancePage.jsx
import React, { useState } from 'react';
import ExamAttendanceTab from './ExamAttendanceTab';
import BulkExamAttendanceTab from './BulkExamAttendanceTab';
import ReportExamAttendanceTab from './ReportExamAttendanceTab';
import './ExamAttendance.css';

const TABS = [
  { label: 'INDIVIDUAL ATTENDANCE', id: 'individual' },
  { label: 'BULK ATTENDANCE', id: 'bulk' },
  { label: 'REPORTS', id: 'reports' },
];

const ExamAttendancePage = () => {
  const [activeTab, setActiveTab] = useState('individual');

  return (
    <div className="module-container">
      {/* Navigation tabs manually rendered to prevent route transitions and preserve tab state */}
      <div className="tab-nav">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`tab-nav-link${activeTab === tab.id ? ' active' : ''}`}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>
      
      {/* Tab content area with padding, using visibility to keep components in DOM */}
      <div className="sub-tab-content" style={{ padding: '16px 20px 0 20px', flex: 1, display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: activeTab === 'individual' ? 'block' : 'none', flex: 1 }}>
          <ExamAttendanceTab />
        </div>
        <div style={{ display: activeTab === 'bulk' ? 'block' : 'none', flex: 1 }}>
          <BulkExamAttendanceTab />
        </div>
        <div style={{ display: activeTab === 'reports' ? 'block' : 'none', flex: 1 }}>
          <ReportExamAttendanceTab />
        </div>
      </div>
    </div>
  );
};

export default ExamAttendancePage;
