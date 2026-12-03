import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import TabNavigation from '@/components/TabNavigation';
import StudentWiseTab from './StudentWiseTab';
import ClassWiseTab from './ClassWiseTab';
import ReportTab from './ReportTab';
import './ManualBilling.css';

const MANUAL_BILLING_TABS = [
  { label: 'STUDENT WISE', path: '/fee-management/manual-billing/student-wise' },
  { label: 'CLASS WISE', path: '/fee-management/manual-billing/class-wise' },
  { label: 'REPORT', path: '/fee-management/manual-billing/report' },
];

const ManualBillingPage = () => {
  return (
    <div className="module-container manual-billing-page">
      <TabNavigation tabs={MANUAL_BILLING_TABS} />
      <Routes>
        <Route index element={<Navigate to="student-wise" replace />} />
        <Route path="student-wise" element={<StudentWiseTab />} />
        <Route path="class-wise" element={<ClassWiseTab />} />
        <Route path="report" element={<ReportTab />} />
      </Routes>
    </div>
  );
};

export default ManualBillingPage;
