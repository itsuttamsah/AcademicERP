import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import TabNavigation from '../../../components/TabNavigation';
import ExamTypeTab from './ExamTypeTab';
import ExamTypeGroupTab from './ExamTypeGroupTab';
import ReExamTypeTab from './ReExamTypeTab';
import ParentGroupTab from './ParentGroupTab';

const TABS = [
  { label: 'EXAM TYPE', path: '/exam/type/main' },
  { label: 'EXAM TYPE GROUP', path: '/exam/type/group' },
  { label: 'RE-EXAM TYPE', path: '/exam/type/re-exam' },
  { label: 'PARENT EXAM TYPE GROUP', path: '/exam/type/parent-group' },
];

const ExamTypePage = () => {
  return (
    <div className="module-container">
      <TabNavigation tabs={TABS} />
      <div className="sub-tab-content" style={{ padding: '5px 20px 0 20px' }}>
        <Routes>
          <Route index element={<Navigate to="main" replace />} />
          <Route path="main" element={<ExamTypeTab />} />
          <Route path="group" element={<ExamTypeGroupTab />} />
          <Route path="re-exam" element={<ReExamTypeTab />} />
          <Route path="parent-group" element={<ParentGroupTab />} />
        </Routes>
      </div>
    </div>
  );
};

export default ExamTypePage;
