import React, { useState } from 'react';
import { 
  UserPlus, GraduationCap, ArrowLeftRight, Printer
} from 'lucide-react';
import AssignStudentTab from './AssignStudentTab';
import ReAssignStudentTab from './ReAssignStudentTab';
import TransferSeatPlanTab from './TransferSeatPlanTab';
import PrintTab from './PrintTab';

const AllocateStudentPage = () => {
  const [activeTab, setActiveTab] = useState('ASSIGN STUDENT');

  const tabs = [
    { id: 'ASSIGN STUDENT', icon: <UserPlus size={18} />, label: 'ASSIGN STUDENT' },
    { id: 'RE-EXAM ASSIGN', icon: <GraduationCap size={18} />, label: 'RE-EXAM ASSIGN' },
    { id: 'TRANSFER SEAT PLAN', icon: <ArrowLeftRight size={18} />, label: 'TRANSFER SEAT PLAN' },
    { id: 'PRINT', icon: <Printer size={18} />, label: 'PRINT' }
  ];

  const renderTabContent = () => {
    switch (activeTab) {
      case 'ASSIGN STUDENT': return <AssignStudentTab />;
      case 'RE-EXAM ASSIGN': return <ReAssignStudentTab />;
      case 'TRANSFER SEAT PLAN': return <TransferSeatPlanTab />;
      case 'PRINT': return <PrintTab />;
      default: return <AssignStudentTab />;
    }
  };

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
        {renderTabContent()}
      </div>
    </div>
  );
};

export default AllocateStudentPage;
