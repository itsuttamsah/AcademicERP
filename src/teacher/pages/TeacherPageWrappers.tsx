// Direct re-exports of existing admin pages.
// They work in the teacher portal because TeacherTokenBridge + ScheduleProvider
// are both active in TeacherLayout — so erp_token and ScheduleContext are available.

import SubjectPage from '../../pages/AcademicManagement/SubjectSetup/Subject/SubjectPage';
import SubjectMappingPage from '../../pages/AcademicManagement/SubjectSetup/Mapping/SubjectMappingPage';
import ManageSchedulePage from '../../pages/AcademicManagement/Schedule/Manage/ManageSchedulePage';
import BulkClassAttendance from '../../pages/Attendance/StudentAttendance/BulkClassAttendance';
import Schedule from '../../pages/ExaminationManagement/ExamSchedule/Schedule';
import React from 'react';

export const TeacherSubjectPage       = SubjectPage;
export const TeacherSubjectMapping    = SubjectMappingPage;
export const TeacherManageSchedule    = ManageSchedulePage;
export const TeacherStudentAttendance = BulkClassAttendance;
export const TeacherExamSchedule      = Schedule;

export const ComingSoon: React.FC<{ label?: string }> = ({ label }) => (
  <div style={{ padding: '3rem 2rem', textAlign: 'center', color: '#94a3b8', fontFamily: 'Outfit, Inter, sans-serif' }}>
    <div style={{ fontSize: '2.5rem', marginBottom: '1rem' }}>🚧</div>
    <p style={{ fontSize: '1rem', fontWeight: 500, margin: 0 }}>{label || 'Coming Soon'}</p>
    <p style={{ fontSize: '0.875rem', margin: '0.5rem 0 0' }}>This section will be available in a future update.</p>
  </div>
);
