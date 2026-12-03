import React, { useState } from 'react';
import ExaminerSetupTab from './ExaminerSetupTab';
import ReExaminerSetupTab from './ReExaminerSetupTab';

const ExaminerSchedulePage = () => {
  const [activeTab, setActiveTab] = useState('setup');

  const tabs = [
    { id: 'setup', label: 'EXAMINER SETUP' },
    { id: 're-setup', label: 'RE-EXAMINER SETUP' }
  ];

  return (
    <div className="module-container animate-fadeIn">
      {/* System Standard Tab Navigation */}
      <div className="tab-nav">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`tab-nav-link ${activeTab === tab.id ? 'active' : ''}`}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content Area */}
      <div className="sub-tab-content" style={{ padding: 0 }}>
        {activeTab === 'setup' && <ExaminerSetupTab />}
        {activeTab === 're-setup' && <ReExaminerSetupTab />}
      </div>
    </div>
  );
};

export default ExaminerSchedulePage;
