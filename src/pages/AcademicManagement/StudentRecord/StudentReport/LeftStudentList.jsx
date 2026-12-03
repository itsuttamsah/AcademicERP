import React from 'react';
import TabNavigation from '../../../../components/TabNavigation';
import SharedGrid from './SharedGrid';

const TABS = [
  { label: 'STUDENT SUMMARY LIST', path: '/student/record' },
  { label: 'NEW ADMISSION LIST', path: '/student/record-new-admission' },
  { label: 'LEFT STUDENT LIST', path: '/student/record-left' },
  { label: 'SIBLING LIST', path: '/student/record-sibling' },
];

const COLUMNS = [
  { key: 'id', label: 'Id No.', width: 50 },
  { key: 'registration_no', label: 'Regd No.', width: 100 },
  { key: 'board_reg_no', label: 'BoardRegd No', width: 120 },
  { key: 'name', label: 'Name', width: 200 },
  { key: 'gender', label: 'Gender', width: 80 },
  { key: 'roll_no', label: 'Roll No', width: 80 },
  { key: 'class_sec', label: 'Class/Sec', width: 100 },
  { key: 'dob_bs', label: 'DOB (B.S)', width: 100 },
  { key: 'dob_ad', label: 'DOB (A.D)', width: 100 },
  { key: 'contact_no', label: 'Contact No.', width: 110 },
  { key: 'email', label: 'Email Id', width: 150 },
  { key: 'father_name', label: "Father's Name", width: 150 },
  { key: 'father_contact', label: "Father's Contact No.", width: 140 },
  { key: 'mother_name', label: "Mother's Name", width: 150 },
  { key: 'mother_contact', label: "Mother's Contact No.", width: 140 },
  { key: 'guardian_name', label: 'Guardian Name', width: 150 },
  { key: 'guardian_contact', label: 'G_Contact No', width: 120 },
  { key: 'perm_address', label: 'P_Address', width: 180 },
  { key: 'curr_address', label: 'Current Address', width: 180 },
  { key: 'admission_date_bs', label: 'Admission Date', width: 120 },
  { key: 'admission_date_ad', label: 'Admission Date (A.D)', width: 140 },
  { key: 'rfid_card_no', label: 'Card No', width: 100 },
  { key: 'age_range', label: 'Age Range', width: 100 },
  { key: 'f_email', label: 'F_Email', width: 140 },
  { key: 'm_email', label: 'M_Email', width: 140 },
  { key: 'g_email', label: 'G_Email', width: 140 },
  { key: 'ems_id', label: 'EMSId', width: 100 },
  { key: 'age_det', label: 'Age Det', width: 80 },
  { key: 'nepali_name', label: 'नाम', width: 150 },
];

const LEFT_STATUSES = ['dropout', 'suspended', 'withdrawn', 'transferred', 'passout'];

const LeftStudentList = () => {
  return (
    <div className="module-container">
      <TabNavigation tabs={TABS} />
      <div className="page-content" style={{ background: '#f8fafc', paddingTop: 0 }}>
        <SharedGrid
          columns={COLUMNS}
          prefKey="student_record_grid_secondary"
          fetchStatus="left_all"
          rowFilter={s => LEFT_STATUSES.includes((s.status || '').toLowerCase())}
        />
      </div>
    </div>
  );
};

export default LeftStudentList;
