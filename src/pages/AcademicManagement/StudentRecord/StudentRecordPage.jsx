/**
 * StudentRecordPage.jsx
 * 
 * Thin router component that delegates rendering to the appropriate
 * modular tab component based on the current URL path.
 * 
 * All grid logic, filters, column definitions, and preferences
 * now live in their respective files under ./StudentReport/
 * 
 * File structure:
 *   StudentReport/
 *   ├── SharedGrid.jsx          — Reusable grid engine (table, pagination, prefs)
 *   ├── StudentSummaryList.jsx   — Tab 1: All active/draft students (full columns)
 *   ├── NewAdmissionList.jsx     — Tab 2: Newly admitted students
 *   ├── LeftStudentList.jsx      — Tab 3: Dropout/suspended/withdrawn/transferred
 *   └── SiblingList.jsx          — Tab 4: Family-centric sibling view
 */

import React from 'react';
import { useLocation } from 'react-router-dom';
import StudentSummaryList from './StudentReport/StudentSummaryList';
import NewAdmissionList from './StudentReport/NewAdmissionList';
import LeftStudentList from './StudentReport/LeftStudentList';
import SiblingList from './StudentReport/SiblingList';

const StudentRecordPage = () => {
  const location = useLocation();
  const path = location.pathname;

  if (path.includes('record-new-admission')) return <NewAdmissionList />;
  if (path.includes('record-left'))          return <LeftStudentList />;
  if (path.includes('record-sibling'))       return <SiblingList />;

  // Default: Student Summary List
  return <StudentSummaryList />;
};

export default StudentRecordPage;
