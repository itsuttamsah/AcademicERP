import React from 'react';
import SharedGrid from './SharedGrid';

const COLUMNS = [
  { key: 'employee_code', label: 'Code', width: 100 },
  { key: 'employee_id', label: 'Id', width: 80 },
  { key: 'name', label: 'Name', width: 220 },
  { key: 'gender', label: 'Gender', width: 90 },
  { key: 'department', label: 'Department', width: 150 },
  { key: 'designation', label: 'Designation', width: 150 },
  { key: 'bank_name', label: 'Bank Name', width: 200 },
  { key: 'bank_acc_name', label: 'Account Name', width: 200 },
  { key: 'bank_acc_no', label: 'Account No.', width: 180 },
  { key: 'bank_branch', label: 'Branch', width: 150 },
  { key: 'pan_no', label: 'PAN No.', width: 110 },
  { key: 'for_payroll', label: 'For Payroll', width: 100 },
];

const BankDetailsList = () => {
  return (
    <div className="module-container">
      <div className="page-content" style={{ background: '#f8fafc', paddingTop: 0 }}>
        <SharedGrid
          columns={COLUMNS}
          prefKey="employee_report_bank_grid"
          showPagination={false}
        />
        
      </div>
    </div>
  );
};

export default BankDetailsList;
