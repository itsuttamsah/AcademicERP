import React, { useState } from 'react';
import ManualAttendance from './ManualAttendance';
import BiometricAttendance from './BiometricAttendance';
import MonthlyAttendance from './MonthlyAttendance';
import BulkClassAttendance from './BulkClassAttendance';

const TABS = [
  { key: 'manual',    label: 'Manual Attendance' },
  { key: 'biometric', label: 'Biometric Attendance' },
  { key: 'monthly',   label: 'Monthly Attendance' },
  { key: 'bulk',      label: 'Bulk Class Attendance' },
];

const StudentAttendancePage = () => {
  const [activeTab, setActiveTab] = useState('manual');

  const renderContent = () => {
    switch (activeTab) {
      case 'manual':    return <ManualAttendance />;
      case 'biometric': return <BiometricAttendance />;
      case 'monthly':   return <MonthlyAttendance />;
      case 'bulk':      return <BulkClassAttendance />;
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

export default StudentAttendancePage;
