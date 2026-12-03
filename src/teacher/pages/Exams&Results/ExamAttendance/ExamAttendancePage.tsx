import React, { useState } from 'react';
import BulkExamAttendanceTab from './BulkExamAttendanceTab';
import IndividualExamAttendanceTab from './IndividualExamAttendanceTab';

const TABS = [
  { label: 'INDIVIDUAL ATTENDANCE', id: 'individual' },
  { label: 'BULK ATTENDANCE', id: 'bulk' },
];

const ExamAttendancePage: React.FC = () => {
  const [activeTab, setActiveTab] = useState('individual');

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
        <div style={{ display: activeTab === 'individual' ? 'block' : 'none', flex: 1, height: '100%' }}>
          <IndividualExamAttendanceTab />
        </div>
        <div style={{ display: activeTab === 'bulk' ? 'block' : 'none', flex: 1, height: '100%' }}>
          <BulkExamAttendanceTab />
        </div>
      </div>
    </div>
  );
};

export default ExamAttendancePage;
