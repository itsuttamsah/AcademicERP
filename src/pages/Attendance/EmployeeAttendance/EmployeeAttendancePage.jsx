import React, { useState } from 'react';
import ManualAttendance from './ManualAttendance';
import BiometricAttendance from './BiometricAttendance';

const TABS = [
  { key: 'manual',    label: 'Manual Attendance' },
  { key: 'biometric', label: 'Biometric Attendance' },
];

const EmployeeAttendancePage = () => {
  const [activeTab, setActiveTab] = useState('manual');

  const renderContent = () => {
    switch (activeTab) {
      case 'manual':    return <ManualAttendance />;
      case 'biometric': return <BiometricAttendance />;
      default:          return null;
    }
  };

  return (
    <div className="module-container">
      <div className="tab-nav">
        {TABS.map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`tab-nav-link${activeTab === tab.key ? ' active' : ''}`}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <div>
        {renderContent()}
      </div>
    </div>
  );
};

export default EmployeeAttendancePage;
