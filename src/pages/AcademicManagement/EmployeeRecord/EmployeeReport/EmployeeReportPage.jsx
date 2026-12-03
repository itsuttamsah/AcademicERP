import React from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import TabNavigation from '../../../../components/TabNavigation';
import EmployeeSummary from './EmployeeSummary';
import LeftEmployeeList from './LeftEmployeeList';
import BankDetailsList from './BankDetailsList';

const TABS = [
  { label: 'EMPLOYEE SUMMARY', path: '/teacher/report/summary' },
  { label: 'LEFT EMPLOYEE', path: '/teacher/report/left' },
  { label: 'BANK DETAILS', path: '/teacher/report/bank' },
];

const EmployeeReportPage = () => {
  const location = useLocation();
  const path = location.pathname;

  const isLegacyReportLeft = path === '/teacher/report-left';
  const isLegacyReportBank = path === '/teacher/report-bank';
  const isLegacyReportRoot = path === '/teacher/report';

  return (
    <div className="module-container">
      <TabNavigation tabs={TABS} />
      <div className="page-content" style={{ paddingTop: 0 }}>
        {isLegacyReportLeft ? (
          <LeftEmployeeList />
        ) : isLegacyReportBank ? (
          <BankDetailsList />
        ) : isLegacyReportRoot ? (
          <EmployeeSummary />
        ) : (
          <Routes>
            <Route index element={<Navigate to="summary" replace />} />
            <Route path="summary" element={<EmployeeSummary />} />
            <Route path="left" element={<LeftEmployeeList />} />
            <Route path="bank" element={<BankDetailsList />} />
          </Routes>
        )}
      </div>
    </div>
  );
};

export default EmployeeReportPage;
