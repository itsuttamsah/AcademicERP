import React from 'react';
import SharedGrid from './SharedGrid';

const COLUMNS = [
  { key: 'employee_code', label: 'Code', width: 90 },
  { key: 'employee_id', label: 'Id', width: 70 },
  { key: 'name', label: 'Name', width: 220 },
  { key: 'is_teaching', label: 'IsTeaching', width: 100 },
  { key: 'gender', label: 'Gender', width: 80 },
  { key: 'office_address', label: 'Office Address', width: 200 },
  { key: 'contact_no', label: 'ContactNo', width: 120 },
  { key: 'department', label: 'Department', width: 150 },
  { key: 'designation', label: 'Designation', width: 150 },
  { key: 'category', label: 'Category', width: 120 },
  { key: 'dob_bs', label: 'DOB(B.S)', width: 100 },
  { key: 'dob_ad', label: 'DOB(A.D)', width: 100 },
  { key: 'age', label: 'Age', width: 60 },
  { key: 'father_name', label: 'FatherName', width: 180 },
  { key: 'mother_name', label: 'MotherName', width: 180 },
  { key: 'grand_father_name', label: 'GrandFatherName', width: 180 },
  { key: 'caste', label: 'Caste', width: 100 },
  { key: 'perm_address', label: 'PA_FullAddress', width: 200 },
  { key: 'temp_address', label: 'TA_FullAddress', width: 200 },
  { key: 'nationality', label: 'Nationality', width: 100 },
  { key: 'office_phone', label: 'OfficeContactNo', width: 130 },
  { key: 'office_email', label: 'OfficeEmail', width: 180 },
  { key: 'personal_contact_no', label: 'PersonalContactNo', width: 130 },
  { key: 'personal_email', label: 'PersonalEmail', width: 180 },
  { key: 'pan_no', label: 'PANNo', width: 110 },
  { key: 'citizenship_no', label: 'CitizenshipNo', width: 120 },
  { key: 'blood_group', label: 'BloodGroup', width: 90 },
  { key: 'level', label: 'Level', width: 90 },
  { key: 'marital_status', label: 'MaritalStatus', width: 100 },
  { key: 'qualification', label: 'Qualification', width: 180 },
  { key: 'joining_date', label: 'DateOfJoining', width: 110 },
  { key: 'perm_local_level', label: 'LocalLevel', width: 140 },
  { key: 'father_phone', label: 'FatherContactNo', width: 120 },
  { key: 'mother_phone', label: 'MotherContactNo', width: 120 },
  { key: 'bank_name', label: 'Bank Name', width: 180 },
  { key: 'bank_branch', label: 'Bank Branch', width: 150 },
  { key: 'bank_acc_name', label: 'BankAccountName', width: 180 },
  { key: 'bank_acc_no', label: 'Bank AccountNo', width: 150 },
  { key: 'name_nepali', label: 'नाम', width: 180 },
];

const EmployeeSummary = () => {
  return (
    <SharedGrid 
      columns={COLUMNS}
      prefKey="emp_report_summary_grid"
      isSummary={true}
      showReportFilters={true}
    />
  );
};

export default EmployeeSummary;
