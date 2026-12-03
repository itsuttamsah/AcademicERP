import React, { useState } from 'react';
import NormalTabulationTab from './NormalTabulationTab';

const TabulationChartPage = () => {
  const [activeTab, setActiveTab] = useState('NORMAL TABULATION');

  const tabs = [
    'NORMAL TABULATION',
    'AGGREGATE TABULATION',
    'PARENT AGGREGATE TABULATION',
    'RE-EXAM TABULATION'
  ];

  return (
    <div className="module-container animate-fadeIn">
      {/* Tab Navigation — project standard */}
      <div className="tab-nav">
        {tabs.map(tab => (
          <button
            key={tab}
            className={`tab-nav-link${activeTab === tab ? ' active' : ''}`}
            onClick={() => setActiveTab(tab)}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Tab Content Area */}
      <div className="sub-tab-content">
        {activeTab === 'NORMAL TABULATION' && <NormalTabulationTab />}
        {activeTab === 'AGGREGATE TABULATION' && <div style={{ padding: '40px', textAlign: 'center', color: '#64748b' }}>Aggregate Tabulation Module Under Construction</div>}
        {activeTab === 'PARENT AGGREGATE TABULATION' && <div style={{ padding: '40px', textAlign: 'center', color: '#64748b' }}>Parent Aggregate Tabulation Module Under Construction</div>}
        {activeTab === 'RE-EXAM TABULATION' && <div style={{ padding: '40px', textAlign: 'center', color: '#64748b' }}>Re-Exam Tabulation Module Under Construction</div>}
      </div>
    </div>
  );
};

export default TabulationChartPage;
