import React, { useState } from 'react';
import WaiverCategoriesTab from './WaiverCategoriesTab';
import StudentWaiverApplyTab from './StudentWaiverApplyTab';
import WaiverApprovalTab from './WaiverApprovalTab';
import ConcessionReportTab from './ConcessionReportTab';
import './ConcessionWaivers.css';

const TABS = [
  { label: 'ADJUSTMENT TYPES', key: 'waiver-categories' },
  { label: 'APPLY ADJUSTMENT', key: 'student-apply' },
  { label: 'APPROVAL QUEUE', key: 'waiver-approval' },
  { label: 'ADJUSTMENT REPORT', key: 'concession-report' },
];

const ConcessionWaiversPage = () => {
  const [activeTab, setActiveTab] = useState('waiver-categories');
  const [visitedTabs, setVisitedTabs] = useState(() => new Set(['waiver-categories']));

  const openTab = (tabKey) => {
    setActiveTab(tabKey);
    setVisitedTabs(previous => previous.has(tabKey) ? previous : new Set([...previous, tabKey]));
  };

  return (
    <div className="module-container concession-waivers-page">
      <div className="tab-nav" style={{ marginBottom: '0px' }}>
        {TABS.map(tab => (
          <button
            key={tab.key}
            type="button"
            className={`tab-nav-link${activeTab === tab.key ? ' active' : ''}`}
            onClick={() => openTab(tab.key)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {visitedTabs.has('waiver-categories') && <div className="concession-tab-panel" style={{ display: activeTab === 'waiver-categories' ? 'block' : 'none' }}><WaiverCategoriesTab /></div>}
      {visitedTabs.has('student-apply') && <div className="concession-tab-panel" style={{ display: activeTab === 'student-apply' ? 'block' : 'none' }}><StudentWaiverApplyTab /></div>}
      {visitedTabs.has('waiver-approval') && <div className="concession-tab-panel" style={{ display: activeTab === 'waiver-approval' ? 'block' : 'none' }}><WaiverApprovalTab /></div>}
      {visitedTabs.has('concession-report') && <div className="concession-tab-panel" style={{ display: activeTab === 'concession-report' ? 'block' : 'none' }}><ConcessionReportTab /></div>}
    </div>
  );
};

export default ConcessionWaiversPage;
