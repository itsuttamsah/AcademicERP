import React, { useState } from 'react';
import TeacherBulkAttendanceTab from './TeacherBulkAttendanceTab';
import TeacherIndividualAttendanceTab from './TeacherIndividualAttendanceTab';

const TABS = [
  { label: 'BULK ATTENDANCE', id: 'bulk' },
  { label: 'INDIVIDUAL ATTENDANCE', id: 'individual' },
];

const TeacherExamAttendancePage: React.FC = () => {
  const [activeTab, setActiveTab] = useState('bulk');

  return (
    <div className="module-container">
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
      
      <div className="sub-tab-content" style={{ padding: '16px 20px 0 20px', flex: 1, display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: activeTab === 'bulk' ? 'block' : 'none', flex: 1, height: '100%' }}>
          <TeacherBulkAttendanceTab />
        </div>
        <div style={{ display: activeTab === 'individual' ? 'block' : 'none', flex: 1, height: '100%' }}>
          <TeacherIndividualAttendanceTab />
        </div>
      </div>
    </div>
  );
};

export default TeacherExamAttendancePage;
