import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';
import TabNavigation from '../../../components/TabNavigation';
import ClassWiseMarksTab from './ClassWiseMarksTab';
import SubjectWiseMarksTab from './SubjectWiseMarksTab';
import StudentWiseMarksTab from './StudentWiseMarksTab';
import TeacherWiseMarksTab from './TeacherWiseMarksTab';
import MarkSubmittedStatusTab from './MarkSubmittedStatusTab';
import ImportMarksTab from './ImportMarksTab'; // [NEW]

const MarksEntryPage = () => {
  const location = useLocation();
  const path = location.pathname;

  const tabs = [
    { label: 'CLASS WISE', path: '/exam/marks-entry' },
    { label: 'SUBJECT WISE', path: '/exam/marks-entry/subject' },
    { label: 'STUDENT WISE', path: '/exam/marks-entry/student' },
    { label: 'TEACHER WISE', path: '/exam/marks-entry/teacher' },
    { label: 'MARK SUBMITTED STATUS', path: '/exam/marks-entry/status' },
    { label: 'IMPORT MARKS', path: '/exam/marks-entry/import' },
  ];

  // Determine which tab key is active
  const getActiveKey = () => {
    if (path.includes('/status')) return 'status';
    if (path.includes('/subject')) return 'subject';
    if (path.includes('/student')) return 'student';
    if (path.includes('/teacher')) return 'teacher';
    if (path.includes('/import')) return 'import';
    return 'class';
  };

  const activeKey = getActiveKey();

  // Track which tabs have been visited so we only mount them on first visit
  const [visited, setVisited] = useState({ [activeKey]: true });

  if (!visited[activeKey]) {
    setVisited(prev => ({ ...prev, [activeKey]: true }));
  }

  const tabStyle = (key) => ({
    display: activeKey === key ? 'block' : 'none',
    height: '100%',
  });

  return (
    <div className="module-container animate-fadeIn">
      <TabNavigation tabs={tabs} />
      <div className="sub-tab-content sub-tab-content--flush">
        <div style={tabStyle('class')}>
          {visited.class && <ClassWiseMarksTab />}
        </div>
        <div style={tabStyle('subject')}>
          {visited.subject && <SubjectWiseMarksTab />}
        </div>
        <div style={tabStyle('student')}>
          {visited.student && <StudentWiseMarksTab />}
        </div>
        <div style={tabStyle('teacher')}>
          {visited.teacher && <TeacherWiseMarksTab />}
        </div>
        <div style={tabStyle('status')}>
          {visited.status && <MarkSubmittedStatusTab />}
        </div>
        <div style={tabStyle('import')}>
          {visited.import && <ImportMarksTab />}
        </div>
      </div>
    </div>
  );
};

export default MarksEntryPage;
