import React, { useState } from 'react';
import ShiftSettingTab from './ShiftSettingTab';
import ReShiftSettingTab from './ReShiftSettingTab';

const ShiftPlanPage = () => {
  const [activeTab, setActiveTab] = useState('SHIFT SETTING');

  const tabs = ['SHIFT SETTING', 'RE-SHIFT SETTING'];

  const renderContent = () => {
    switch (activeTab) {
      case 'SHIFT SETTING':    return <ShiftSettingTab />;
      case 'RE-SHIFT SETTING': return <ReShiftSettingTab />;
      default:                 return <ShiftSettingTab />;
    }
  };

  return (
    <div className="module-container animate-fadeIn">
      <div className="tab-nav">
        {tabs.map(tab => (
          <button
            key={tab}
            className={`tab-nav-link ${activeTab === tab ? 'active' : ''}`}
            onClick={() => setActiveTab(tab)}
            style={{ 
              background: 'none', 
              border: 'none', 
              height: '100%', 
              outline: 'none' 
            }}
          >
            {tab}
          </button>
        ))}
      </div>
      
      <div className="sub-tab-content sub-tab-content--flush">
        {renderContent()}
      </div>
    </div>
  );
};

export default ShiftPlanPage;
