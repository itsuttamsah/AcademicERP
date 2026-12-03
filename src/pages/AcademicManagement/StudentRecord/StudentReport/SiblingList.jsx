import React from 'react';
import TabNavigation from '../../../../components/TabNavigation';
import SharedGrid from './SharedGrid';

const TABS = [
  { label: 'STUDENT SUMMARY LIST', path: '/student/record' },
  { label: 'NEW ADMISSION LIST', path: '/student/record-new-admission' },
  { label: 'LEFT STUDENT LIST', path: '/student/record-left' },
  { label: 'SIBLING LIST', path: '/student/record-sibling' },
];

// Sibling view focuses on family-centric data — sibling_names & sibling_classes come from
// the backend's GROUP_CONCAT aggregation when status=sibling_list is requested.
const COLUMNS = [
  { key: 'id', label: 'Id No.', width: 50 },
  { key: 'registration_no', label: 'Regd No.', width: 100 },
  { key: 'name', label: 'Name', width: 200 },
  { key: 'class_sec', label: 'Class/Sec', width: 100 },
  { key: 'sibling_names', label: 'Sibling Name(s)', width: 240 },
  { key: 'sibling_classes', label: 'Sibling Class(es)', width: 160 },
  { key: 'father_name', label: "Father's Name", width: 160 },
  { key: 'father_contact', label: "Father's Contact No.", width: 150 },
  { key: 'mother_name', label: "Mother's Name", width: 160 },
  { key: 'mother_contact', label: "Mother's Contact No.", width: 150 },
  { key: 'perm_address', label: 'P_Address', width: 200 },
  { key: 'contact_no', label: 'Contact No.', width: 120 },
  { key: 'nepali_name', label: 'नाम', width: 150 },
];

const SiblingList = () => {
  return (
    <div className="module-container">
      <TabNavigation tabs={TABS} />
      <div className="page-content" style={{ background: '#f8fafc', paddingTop: 0 }}>
        <SharedGrid
          columns={COLUMNS}
          prefKey="student_record_grid_sibling"
          fetchStatus="sibling_list"
          // Only show students who actually have siblings (sibling_names will be non-null)
          rowFilter={s => s.sibling_names && s.sibling_names.trim() !== ''}
        />
      </div>
    </div>
  );
};

export default SiblingList;
