import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import StudentId from './StudentId';
import EmployeeId from './EmployeeId';

// The sidebar already has "Student" and "Employee" as sub-menu items that
// navigate directly to /academic/identity-card/student and /employee.
// No tab-bar is needed here — removing it prevents duplicated navigation.
const IdentityCard = () => (
  <div className="module-container">
    <div style={{ padding: '16px 20px 0' }}>
      <Routes>
        <Route index element={<Navigate to="student" replace />} />
        <Route path="student" element={<StudentId />} />
        <Route path="employee" element={<EmployeeId />} />
        <Route path="*" element={<Navigate to="student" replace />} />
      </Routes>
    </div>
  </div>
);

export default IdentityCard;