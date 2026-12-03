import React, { useState } from 'react';
import { useSchedule } from '@/context/ScheduleContext';
import DiscountMasterTab from './DiscountMasterTab';
import DiscountMasterWiseTab from './DiscountMasterWiseTab';
import StudentWiseSetupTab from './StudentWiseSetupTab';
import DiscountReportTab from './DiscountReportTab';
import './DiscountSetup.css';

const TABS = [
  { label: 'DISCOUNT MASTER', key: 'discount-master' },
  { label: 'DISCOUNT MASTER WISE', key: 'discount-master-wise' },
  { label: 'STUDENT WISE SETUP', key: 'student-wise' },
  { label: 'DISCOUNT REPORT', key: 'discount-report' },
];

const DiscountSetupPage = () => {
  const [activeTab, setActiveTab] = useState('discount-master');
  const [visitedTabs, setVisitedTabs] = useState(() => new Set(['discount-master']));
  const { selectedYearObj } = useSchedule();

  const openTab = (tabKey) => {
    setActiveTab(tabKey);
    setVisitedTabs(previous => {
      if (previous.has(tabKey)) return previous;
      return new Set([...previous, tabKey]);
    });
  };

  return (
    <div className="module-container">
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

      {visitedTabs.has('discount-master') && <div style={{ display: activeTab === 'discount-master' ? 'block' : 'none' }}><DiscountMasterTab /></div>}
      {visitedTabs.has('discount-master-wise') && <div style={{ display: activeTab === 'discount-master-wise' ? 'block' : 'none' }}><DiscountMasterWiseTab academicYearId={selectedYearObj?.id} isReadOnly={false} /></div>}
      {visitedTabs.has('student-wise') && <div style={{ display: activeTab === 'student-wise' ? 'block' : 'none' }}><StudentWiseSetupTab academicYearId={selectedYearObj?.id} /></div>}
      {visitedTabs.has('discount-report') && <div style={{ display: activeTab === 'discount-report' ? 'block' : 'none' }}><DiscountReportTab academicYearId={selectedYearObj?.id} /></div>}
    </div>
  );
};

export default DiscountSetupPage;
