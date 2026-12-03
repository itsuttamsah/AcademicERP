import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import TabNavigation from '../../../components/TabNavigation';
import Division from './Division';
import Grade from './Grade';

const TABS = [
  { label: 'DIVISION', path: '/exam/division/main' },
  { label: 'GRADE', path: '/exam/division/grade' },
];

const DivisionGradePage = () => {
  return (
    <div className="module-container">
      <TabNavigation tabs={TABS} />
      <Routes>
        <Route index element={<Navigate to="main" replace />} />
        <Route path="main" element={<Division />} />
        <Route path="grade" element={<Grade />} />
      </Routes>
    </div>
  );
};

export default DivisionGradePage;
