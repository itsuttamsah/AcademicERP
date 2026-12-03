import React, { useState } from 'react';
import './FeeSummary.css';

// Import sub-tabs
import ClassWiseSummaryTab from './tabs/ClassWiseSummaryTab';
import FeeHeadSummaryTab from './tabs/FeeHeadSummaryTab';
import DailyCollectionTab from './tabs/DailyCollectionTab';
import DefaultersTab from './tabs/DefaultersTab';
import DiscountReportTab from './tabs/DiscountReportTab';

const FeeSummaryPage = () => {
  const [activeTab, setActiveTab] = useState('class-wise');

  const tabs = [
    { id: 'class-wise', label: 'CLASS-WISE SUMMARY' },
    { id: 'fee-head', label: 'FEE HEAD SUMMARY' },
    { id: 'daily-collection', label: 'DAILY COLLECTION' },
    { id: 'defaulters', label: 'DEFAULTERS LIST' },
    { id: 'discounts', label: 'CONCESSIONS/DISCOUNTS' }
  ];

  return (
    <div className="module-container fee-summary-page">
      {/* 100% FREEZED STICKY HEADER BLOCK */}
      <div className="all-header-sticky-wrapper">
        {/* GLOBAL TAB NAVIGATION */}
        <div className="tab-nav">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              className={`tab-nav-link${activeTab === tab.id ? ' active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* SCROLLABLE PAGE CONTENT AREA */}
      <div className="statement-page-content" style={{ padding: '16px 20px 20px 20px', flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        {activeTab === 'class-wise' && <ClassWiseSummaryTab />}
        {activeTab === 'fee-head' && <FeeHeadSummaryTab />}
        {activeTab === 'daily-collection' && <DailyCollectionTab />}
        {activeTab === 'defaulters' && <DefaultersTab />}
        {activeTab === 'discounts' && <DiscountReportTab />}
      </div>
    </div>
  );
};

export default FeeSummaryPage;
