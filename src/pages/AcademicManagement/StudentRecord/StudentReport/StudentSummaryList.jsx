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
  { key: 'roll_no', label: 'Roll No.', width: 80 },
  { key: 'class_sec', label: 'Class/Sec.', width: 100 },
  { key: 'dob_bs', label: 'DOB (B.S)', width: 100 },
  { key: 'dob_ad', label: 'DOB (A.D)', width: 100 },
  { key: 'contact_no', label: 'Contact No.', width: 110 },
  { key: 'email', label: 'Email Id', width: 150 },
  { key: 'father_name', label: 'Father\'s Name', width: 150 },
  { key: 'father_contact', label: 'Father\'s Contact No.', width: 140 },
  { key: 'mother_name', label: 'Mother\'s Name', width: 150 },
  { key: 'mother_contact', label: 'Mother\'s Contact No.', width: 140 },
  { key: 'guardian_name', label: 'Guardian Name', width: 150 },
  { key: 'guardian_contact', label: 'G_Contact No', width: 120 },
  { key: 'perm_address', label: 'P.Address', width: 180 },
  { key: 'admission_date_bs', label: 'Admission Date(B.S)', width: 130 },
  { key: 'admission_date_ad', label: 'AdmissionDate(A.D)', width: 130 },
  { key: 'rfid_card_no', label: 'Card No.', width: 100 },
  { key: 'enroll_no', label: 'Enroll No.', width: 100 },
  { key: 'caste', label: 'Caste', width: 100 },
  { key: 'house_name', label: 'House Name', width: 120 },
  { key: 'medium', label: 'Medium', width: 100 },
  { key: 'student_type', label: 'Student Type', width: 120 },
  { key: 'age_range', label: 'Age Range', width: 100 },
  { key: 'ledger_pana_no', label: 'Ledger PananNo', width: 120 },
  { key: 'ems_id', label: 'EMId', width: 100 },
  { key: 'is_new_student', label: 'Is New', width: 80 },
  { key: 'father_occupation', label: 'Father Occupation', width: 140 },
  { key: 'mother_occupation', label: 'Mother Occupation', width: 140 },
  { key: 'guardian_occupation', label: 'Guardian Occupation', width: 140 },
  { key: 'birth_cert_no', label: 'Birth Certificate No', width: 140 },
  { key: 'mother_tongue', label: 'Mother Tongue', width: 120 },
  { key: 'height', label: 'Height', width: 80 },
  { key: 'weight', label: 'Weight', width: 80 },
  { key: 'physical_disability', label: 'Physical Disability', width: 130 },
  { key: 'aim', label: 'Aim', width: 100 },
  { key: 'citizenship_no', label: 'Citizenship No', width: 120 },
  { key: 'remarks', label: 'Remarks', width: 150 },
  { key: 'province', label: 'Province/State', width: 120 },
  { key: 'district', label: 'District', width: 120 },
  { key: 'local_level', label: 'LocalLevel', width: 120 },
  { key: 'village', label: 'Village', width: 120 },
  { key: 'f_email', label: 'F_Email', width: 140 },
  { key: 'm_email', label: 'M_Email', width: 140 },
  { key: 'g_email', label: 'G_Email', width: 140 },
  { key: 'blood_group', label: 'Blood Group', width: 100 },
  { key: 'nepali_name', label: 'नाम', width: 150 },
];

const StudentSummaryList = () => {
  return (
    <div className="module-container">
      <TabNavigation tabs={TABS} />
      <div className="page-content" style={{ background: '#f8fafc', paddingTop: 0 }}>
        <SharedGrid
          columns={COLUMNS}
          prefKey="student_record_grid_main"
          fetchStatus="active"
          isSummary={true}
        />
      </div>
    </div>
  );
};

export default StudentSummaryList;



