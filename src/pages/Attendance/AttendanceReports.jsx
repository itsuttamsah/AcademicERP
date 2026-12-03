import React, { useState } from 'react';
import { useSchedule } from '@/context/ScheduleContext';
import ClassSummaryTab from './Reports/ClassSummaryTab';
import SectionRegisterTab from './Reports/SectionRegisterTab';
import StudentStatementTab from './Reports/StudentStatementTab';
import EmployeeReportTab from './Reports/EmployeeReportTab';
import './AttendanceReports.css';

const REPORT_TABS = [
  { id: 'class-summary',     label: 'CLASS SUMMARY' },
  { id: 'section-register',  label: 'SECTION REGISTER' },
  { id: 'student-statement', label: 'STUDENT STATEMENT' },
  { id: 'employee-report',   label: 'EMPLOYEE REPORT' },
];

const AttendanceReports = () => {
  const { classes, assignedSections, students, activeYear, schoolInfo } = useSchedule();
  const [activeTab, setActiveTab] = useState('class-summary');

  return (
    <div className="attendance-reports-page">
      {/* ── Standard Medhavan Tab Navigation (screen only) ── */}
      <div className="tab-nav no-print">
        {REPORT_TABS.map(tab => (
          <button
            key={tab.id}
            type="button"
            className={`tab-nav-link${activeTab === tab.id ? ' active' : ''}`}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* ── Standard Tab Content Padding (no card wrapper) ── */}
      <div className="sub-tab-content" style={{ padding: '16px 20px 20px 20px', paddingTop: '10px' }}>
        {activeTab === 'class-summary' && (
          <ClassSummaryTab
            classes={classes}
            activeYear={activeYear}
            schoolInfo={schoolInfo}
          />
        )}
        {activeTab === 'section-register' && (
          <SectionRegisterTab
            classes={classes}
            assignedSections={assignedSections}
            activeYear={activeYear}
            schoolInfo={schoolInfo}
          />
        )}
        {activeTab === 'student-statement' && (
          <StudentStatementTab
            classes={classes}
            assignedSections={assignedSections}
            students={students}
            activeYear={activeYear}
            schoolInfo={schoolInfo}
          />
        )}
        {activeTab === 'employee-report' && (
          <EmployeeReportTab
            activeYear={activeYear}
            schoolInfo={schoolInfo}
          />
        )}
      </div>
    </div>
  );
};

export default AttendanceReports;
