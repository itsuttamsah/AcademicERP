import React, { useState } from 'react';
import FineMasterTab from './FineMasterTab';
import StudentFineApplyTab from './StudentFineApplyTab';
import RangeFineSetupTab from './RangeFineSetupTab';
import FineReportTab from './FineReportTab';

const TABS = [
  { label: 'FINE MASTER', key: 'fine-master' },
  { label: 'STUDENT FINE APPLY', key: 'student-fine-apply' },
  { label: 'RANGE FINE SETUP', key: 'range-fine-setup' },
  { label: 'FINE REPORT', key: 'fine-report' }
];

const FineSetupPage = () => {
  const [activeTab, setActiveTab] = useState('fine-master');

  return (
    <div className="module-container">
      <div className="tab-nav" style={{ marginBottom: '0px' }}>
        {TABS.map(tab => (
          <button
            key={tab.key}
            type="button"
            className={`tab-nav-link${activeTab === tab.key ? ' active' : ''}`}
            onClick={() => setActiveTab(tab.key)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'fine-master' && <FineMasterTab />}
      {activeTab === 'student-fine-apply' && <StudentFineApplyTab />}
      {activeTab === 'range-fine-setup' && <RangeFineSetupTab />}
      {activeTab === 'fine-report' && <FineReportTab />}
    </div>
  );
};

export default FineSetupPage;
