import React from 'react';
import SharedGrid from './SharedGrid';

const COLUMNS = [
  { key: 'employee_code', label: 'Code', width: 100 },
  { key: 'name', label: 'Name', width: 220 },
  { key: 'gender', label: 'Gender', width: 90 },
  { key: 'contact_no', label: 'Contact No.', width: 130 },
  { key: 'department', label: 'Department', width: 150 },
  { key: 'designation', label: 'Designation', width: 150 },
  { key: 'category', label: 'Category', width: 120 },
  { key: 'dob_ad', label: 'DOB (A.D)', width: 110 },
  { key: 'dob_bs', label: 'DOB (B.S)', width: 110 },
  { key: 'joining_date', label: 'Date of Joining', width: 120 },
  { key: 'father_name', label: 'Father Name', width: 180 },
  { key: 'caste', label: 'Caste', width: 120 },
  { key: 'left_date', label: 'Left Date', width: 110 },
  { key: 'left_remarks', label: 'Left Remarks', width: 250 },
  { key: 'name_nepali', label: 'नाम', width: 180 },
];

const LeftEmployeeList = () => {
  return (
    <div className="module-container">
      <div className="page-content" style={{ background: '#f8fafc', paddingTop: 0 }}>
        <SharedGrid
          columns={COLUMNS}
          prefKey="employee_report_left_grid"
          rowFilter={(t) => t.status !== 'active' || !!t.left_date}
          showPagination={false}
        />
        
      </div>
    </div>
  );
};

export default LeftEmployeeList;
