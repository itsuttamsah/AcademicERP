import React, { useState } from 'react';
import StudentWiseTab from './StudentWiseTab';
import FeeItemWiseTab from './FeeItemWiseTab';
import OpeningReportTab from './OpeningReportTab';
import { useSchedule } from '@/context/ScheduleContext';

const TABS = [
  { label: 'OPENING BALANCE ENTRY', key: 'student-wise' },
  { label: 'FEE ITEM WISE', key: 'fee-item-wise' },
  { label: 'OPENING REPORT', key: 'report' },
];

const StudentOpeningPage = () => {
  const [activeTab, setActiveTab] = useState('student-wise');
  const { selectedYearObj } = useSchedule();
  const academicYear = selectedYearObj?.year_name || '';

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

      {activeTab === 'student-wise' && <StudentWiseTab academicYear={academicYear} />}
      {activeTab === 'fee-item-wise' && <FeeItemWiseTab academicYear={academicYear} />}
      {activeTab === 'report' && <OpeningReportTab academicYear={academicYear} />}
    </div>
  );
};

export default StudentOpeningPage;
