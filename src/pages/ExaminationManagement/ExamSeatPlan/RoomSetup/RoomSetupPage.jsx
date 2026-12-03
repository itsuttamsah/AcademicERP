import React, { useState } from 'react';
import RoomSetupTab from './RoomSetupTab';
import ReRoomSetupTab from './ReRoomSetupTab';
import TransferRoomSetupTab from './TransferRoomSetupTab';

const RoomSetupPage = () => {
  const [activeTab, setActiveTab] = useState('ROOM SETUP');

  const tabs = ['ROOM SETUP', 'RE-ROOM SETUP', 'TRANSFER ROOM SETUP'];

  const renderContent = () => {
    switch (activeTab) {
      case 'ROOM SETUP':           return <RoomSetupTab />;
      case 'RE-ROOM SETUP':        return <ReRoomSetupTab />;
      case 'TRANSFER ROOM SETUP':  return <TransferRoomSetupTab />;
      default:                     return <RoomSetupTab />;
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
              outline: 'none',
              cursor: 'pointer'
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

export default RoomSetupPage;
