import React, { useState } from 'react';
import { FileText, Download } from 'lucide-react';
import OralSheetTab from './OralSheetTab';
import ReExamOralSheetTab from './ReExamOralSheetTab';

const OralSheetPage = () => {
  const [activeTab, setActiveTab] = useState('oral');

  const tabs = [
    { id: 'oral', label: 'ORAL SHEET' },
    { id: 're-exam', label: 'RE-EXAM ORAL SHEET' }
  ];

  return (
    <div className="module-container animate-fadeIn">
      {/* System Standard Tab Navigation */}
      <div className="tab-nav">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            className={`tab-nav-link ${activeTab === tab.id ? 'active' : ''}`}
            onClick={() => setActiveTab(tab.id)}
            style={{ 
              background: 'none', 
              border: 'none', 
              height: '100%', 
              outline: 'none',
              cursor: 'pointer'
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content Area */}
      <div className="sub-tab-content" style={{ padding: 0 }}>
        {activeTab === 'oral' && <OralSheetTab />}
        {activeTab === 're-exam' && <ReExamOralSheetTab />}
      </div>
    </div>
  );
};

export default OralSheetPage;
