import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import AttendanceDashboard from './AttendanceDashboard';
import AttendanceAnalysis from './AttendanceAnalysis';
import StudentAttendancePage from './StudentAttendance/StudentAttendancePage';
import EmployeeAttendancePage from './EmployeeAttendance/EmployeeAttendancePage';
import AttendanceReports from './AttendanceReports';

const AttendancePage = () => {
  return (
    <div className="module-container">
      <Routes>
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<AttendanceDashboard />} />
        <Route path="analysis" element={<AttendanceAnalysis />} />
        <Route path="student" element={<StudentAttendancePage />} />
        <Route path="employee" element={<EmployeeAttendancePage />} />
        <Route path="reports" element={<AttendanceReports />} />
        <Route path="*" element={<div>Attendance Section Not Found</div>} />
      </Routes>
    </div>
  );
};

export default AttendancePage;
