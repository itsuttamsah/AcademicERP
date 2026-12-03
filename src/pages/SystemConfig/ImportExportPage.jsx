import React, { useState, useRef, useEffect } from 'react';
import * as XLSX from '@e965/xlsx';
import { 
  Upload, FileSpreadsheet, X, CheckCircle, AlertCircle, 
  Loader, Plus, Trash2, Download, FileCode, ChevronDown, 
  BookOpen, Info, Check, Copy, FileText, Sparkles 
} from 'lucide-react';
import API_URL from '../../config/api';
import SearchableSelect from '../../components/SearchableSelect';
import { useSchedule } from '../../context/ScheduleContext';
import Button from '../../components/ui/Button';

// ── Entity config ──────────────────────────────────────────────────────────
const ENTITIES = [
  { value: 'CLASS',                    label: 'Class' },
  { value: 'SECTION',                  label: 'Section' },
  { value: 'CATEGORY',                 label: 'Category' },
  { value: 'STUDENT',                  label: 'Student' },
  { value: 'EMPLOYEE',                 label: 'Employee' },
  { value: 'UPDATE_STUDENT',           label: 'Update Student' },
  { value: 'UPDATE_EMPLOYEE',          label: 'Update Employee' },
  { value: 'BOOK_LIST',                label: 'Book List' },
  { value: 'IMPORT_STUDENT_DOB',       label: 'Import Student DOB' },
  { value: 'IMPORT_EMPLOYEE_DOB',      label: 'Import Employee DOB' },
  { value: 'IMPORT_STUDENT_ADMIT_DATE',label: 'Import Student Admit Date' },
  { value: 'IMPORT_STUDENT_PHOTO',     label: 'Import Student Photo' },
  { value: 'IMPORT_EMPLOYEE_PHOTO',    label: 'Import Employee Photo' },
];

// Entities that need "Update By" selector
const NEEDS_UPDATE_BY = [
  'UPDATE_STUDENT','UPDATE_EMPLOYEE',
  'IMPORT_STUDENT_DOB','IMPORT_EMPLOYEE_DOB',
  'IMPORT_STUDENT_ADMIT_DATE',
  'IMPORT_STUDENT_PHOTO','IMPORT_EMPLOYEE_PHOTO',
];

// Entities that use ZIP photo upload instead of Excel
const PHOTO_ENTITIES = ['IMPORT_STUDENT_PHOTO','IMPORT_EMPLOYEE_PHOTO'];

// Update-By options per entity
const UPDATE_BY_OPTIONS = {
  UPDATE_STUDENT:            ['Id'],
  UPDATE_EMPLOYEE:           ['EmployeeCode'],
  IMPORT_STUDENT_DOB:        ['Id'],
  IMPORT_EMPLOYEE_DOB:       ['EmployeeCode'],
  IMPORT_STUDENT_ADMIT_DATE: ['Id'],
  IMPORT_STUDENT_PHOTO:      ['Id'],
  IMPORT_EMPLOYEE_PHOTO:     ['EmployeeCode'],
};

// Target field definitions per entity
const TARGET_FIELDS = {
  CLASS: [
    { key:'name', label:'Class Name' },
    { key:'description', label:'Description' },
    { key:'order_no', label:'Order No' },
    { key:'is_active', label:'Is Active (1/0)' },
    { key:'academic_year_id', label:'Academic Year ID' },
    { key:'board_id', label:'Board ID' },
    { key:'start_month', label:'Start Month' },
    { key:'end_month', label:'End Month' },
    { key:'is_passout', label:'Is Passout (1/0)' },
    { key:'active_fee_mapping', label:'Active Fee Mapping (1/0)' }
  ],
  SECTION: [
    { key:'name',        label:'Section Name' },
    { key:'description', label:'Description' },
    { key:'order_no',    label:'Order No' },
    { key:'is_active',   label:'Is Active (1/0)' },
  ],
  CATEGORY: [
    { key:'category_group', label:'Category Group (STUDENT/TEACHER/OTHER)' },
    { key:'category_type',  label:'Category Type' },
    { key:'name',           label:'Name' },
    { key:'description',    label:'Description' },
    { key:'order_no',       label:'Order No' },
  ],
  STUDENT: [
    { key:'registration_no',      label:'RegNo' },
    { key:'first_name',           label:'FirstName' },
    { key:'middle_name',          label:'MiddleName' },
    { key:'last_name',            label:'LastName' },
    { key:'full_name',            label:'Name' },
    { key:'gender',               label:'Gender' },
    { key:'dob_ad',               label:'DOBAD' },
    { key:'dob_ad_str',           label:'DOBAD_Str' },
    { key:'dob_bs',               label:'DOB_BS' },
    { key:'caste',                label:'Caste' },
    { key:'blood_group',          label:'BloodGroup' },
    { key:'contact_no',           label:'ContactNo' },
    { key:'email',                label:'EmailId' },
    { key:'class_name',           label:'ClassName' },
    { key:'section_name',         label:'SectionName' },
    { key:'roll_no',              label:'RollNo' },
    { key:'student_type',         label:'StudentType' },
    { key:'medium',               label:'Medium' },
    { key:'board_reg_no',         label:'BoardRegdNo' },
    { key:'enroll_no',            label:'EnrollNo' },
    { key:'rfid_card_no',         label:'CardNo' },
    { key:'father_name',          label:'FatherName' },
    { key:'father_contact',       label:'FatherContactNo' },
    { key:'father_profession',    label:'F_Profession' },
    { key:'father_email',         label:'F_Email' },
    { key:'father_income',        label:'F_AnnualIncome' },
    { key:'mother_name',          label:'MotherName' },
    { key:'mother_contact',       label:'MotherContactNo' },
    { key:'mother_profession',    label:'M_Profession' },
    { key:'mother_email',         label:'M_Email' },
    { key:'mother_income',        label:'M_AnnualIncome' },
    { key:'guardian_name',        label:'GuardianName' },
    { key:'guardian_relation',    label:'GuardianRelation' },
    { key:'guardian_contact',     label:'GuardianContactNo' },
    { key:'guardian_address',     label:'GuardianAddress' },
    { key:'guardian_profession',  label:'G_Profesion' },
    { key:'guardian_email',       label:'G_Email' },
    { key:'perm_address',         label:'P_Address' },
    { key:'curr_address',         label:'T_Address' },
    { key:'pa_local_level',       label:'PA_LocalLevel' },
    { key:'pa_district',          label:'PA_District' },
    { key:'pa_province',          label:'PA_Province' },
    { key:'pa_ward_no',           label:'PA_WardNo' },
    { key:'ca_local_level',       label:'CA_LocalLevel' },
    { key:'ca_district',          label:'CA_District' },
    { key:'ca_province',          label:'CA_Province' },
    { key:'ca_ward_no',           label:'CA_WardNo' },
    { key:'house_name',           label:'HouseName' },
    { key:'house_dress',          label:'HouseDress' },
    { key:'academic_year',        label:'AcademicYear' },
    { key:'admit_date',           label:'AdmitDate' },
    { key:'admit_date_str',       label:'AdmitDateAD_Str' },
    { key:'nationality',          label:'Nationality' },
    { key:'religion',             label:'Religion' },
    { key:'mother_tongue',        label:'MotherTongue' },
    { key:'citizenship_no',       label:'CitizenshipNo' },
    { key:'birth_cert_no',        label:'BirthCertificateNo' },
    { key:'ledger_pana_no',       label:'LedgerPanaNo' },
    { key:'semester',             label:'Semester' },
    { key:'class_year',           label:'ClassYear' },
    { key:'batch',                label:'Batch' },
    { key:'board_name',           label:'Board' },
    { key:'branch',               label:'Branch' },
    { key:'is_new_student',       label:'IsNewStudent' },
    { key:'is_ecd',               label:'IsECD' },
    { key:'physical_disability',  label:'PhysicalDisability' },
    { key:'is_physical_disability',label:'IsPhysicalDisability' },
    { key:'height',               label:'Height' },
    { key:'weight',               label:'Weigth' },
    { key:'aim',                  label:'Aim' },
    { key:'enquiry_no',           label:'EnquiryNo' },
    { key:'transport_point',      label:'TransportPoint' },
    { key:'boarders_type',        label:'BoardersType' },
    { key:'passout_class',        label:'PassOutClass' },
    { key:'passout_symbol_no',    label:'PassOutSymbolNo' },
    { key:'passout_gpa',          label:'PassOutGPA' },
    { key:'passout_grade',        label:'PassOutGrade' },
    { key:'passout_remarks',      label:'PassOutRemarks' },
    { key:'left_date',            label:'LeftDate' },
    { key:'left_reason',          label:'LeftReason' },
    { key:'national_id_no',       label:'NIDNo' },
    { key:'first_name_nep',       label:'FirstNameNP' },
    { key:'middle_name_nep',      label:'MiddleNameNP' },
    { key:'last_name_nep',        label:'LastNameNP' },
    { key:'id',                   label:'StudentId' },
    { key:'ems_id',               label:'EMSId' },
    { key:'first_admission_class',label:'ClassId_First' },
    { key:'remarks',              label:'Remarks' },
  ],

  EMPLOYEE: [
    { key:'employee_code',        label:'EmployeeCode' },
    { key:'employee_id',          label:'EmployeeID' },
    { key:'first_name',           label:'FirstName' },
    { key:'middle_name',          label:'MiddleName' },
    { key:'last_name',            label:'LastName' },
    { key:'gender',               label:'Gender' },
    { key:'dob_bs',               label:'DOB_BS' },
    { key:'dob_ad',               label:'DOB_AD' },
    { key:'contact_no',           label:'ContactNo' },
    { key:'personal_email',       label:'PersonalEmail' },
    { key:'office_email',         label:'OfficeEmail' },
    { key:'office_phone',         label:'OfficePhone' },
    { key:'blood_group',          label:'BloodGroup' },
    { key:'caste',                label:'Caste' },
    { key:'religion',             label:'Religion' },
    { key:'nationality',          label:'Nationality' },
    { key:'marital_status',       label:'MaritalStatus' },
    { key:'spouse_name',          label:'SpouseName' },
    { key:'spouse_phone',         label:'SpousePhone' },
    { key:'anniversary',          label:'Anniversary' },
    { key:'father_name',          label:'FatherName' },
    { key:'father_phone',         label:'FatherPhone' },
    { key:'mother_name',          label:'MotherName' },
    { key:'mother_phone',         label:'MotherPhone' },
    { key:'grand_father_name',    label:'GrandFatherName' },
    { key:'qualification',        label:'Qualification' },
    { key:'citizenship_no',       label:'CitizenshipNo' },
    { key:'pan_no',               label:'PAN_No' },
    { key:'pan_id',               label:'PAN_ID' },
    { key:'emis_id',              label:'EMIS_ID' },
    { key:'card_no',              label:'CardNo' },
    { key:'category',             label:'Category' },
    { key:'level',                label:'Level' },
    { key:'service_type',         label:'ServiceType' },
    { key:'designation',          label:'Designation' },
    { key:'department',           label:'Department' },
    { key:'subject_teacher',      label:'SubjectTeacher' },
    { key:'is_teaching',          label:'IsTeaching' },
    { key:'joining_date',         label:'JoiningDate' },
    { key:'join_date',            label:'JoinDate' },
    { key:'perm_country',         label:'P_Country' },
    { key:'perm_province',        label:'P_Province' },
    { key:'perm_district',        label:'P_District' },
    { key:'perm_municipality',    label:'P_Municipality' },
    { key:'perm_address',         label:'P_Address' },
    { key:'perm_ward',            label:'P_Ward' },
    { key:'address',              label:'CurrentAddress' },
    { key:'temp_country',         label:'T_Country' },
    { key:'temp_province',        label:'T_Province' },
    { key:'temp_district',        label:'T_District' },
    { key:'temp_municipality',    label:'T_Municipality' },
    { key:'emerg_name',           label:'EmergencyName' },
    { key:'emerg_rel',            label:'EmergencyRelation' },
    { key:'emerg_addr',           label:'EmergencyAddress' },
    { key:'bank_name',            label:'BankName' },
    { key:'bank_branch',          label:'BankBranch' },
    { key:'bank_acc_no',          label:'BankAccNo' },
    { key:'bank_acc_name',        label:'BankAccName' },
    { key:'salary_app_year',      label:'SalaryYear' },
    { key:'salary_app_month',     label:'SalaryMonth' },
    { key:'tax_rule',             label:'TaxRule' },
    { key:'status',               label:'Status' },
    { key:'left_date',            label:'LeftDate' },
    { key:'left_remarks',         label:'LeftRemarks' },
  ],
  UPDATE_STUDENT: [
    { key:'id',                   label:'StudentId (Key)' },
    { key:'registration_no',      label:'RegNo (Key)' },
    { key:'first_name',           label:'FirstName' },
    { key:'middle_name',          label:'MiddleName' },
    { key:'last_name',            label:'LastName' },
    { key:'full_name',            label:'Name' },
    { key:'gender',               label:'Gender' },
    { key:'dob_ad',               label:'DOBAD' },
    { key:'dob_ad_str',           label:'DOBAD_Str' },
    { key:'dob_bs',               label:'DOB_BS' },
    { key:'caste',                label:'Caste' },
    { key:'blood_group',          label:'BloodGroup' },
    { key:'contact_no',           label:'ContactNo' },
    { key:'email',                label:'EmailId' },
    { key:'class_name',           label:'ClassName' },
    { key:'section_name',         label:'SectionName' },
    { key:'roll_no',              label:'RollNo' },
    { key:'student_type',         label:'StudentType' },
    { key:'medium',               label:'Medium' },
    { key:'board_reg_no',         label:'BoardRegdNo' },
    { key:'enroll_no',            label:'EnrollNo' },
    { key:'rfid_card_no',         label:'CardNo' },
    { key:'father_name',          label:'FatherName' },
    { key:'father_contact',       label:'FatherContactNo' },
    { key:'father_profession',    label:'F_Profession' },
    { key:'father_email',         label:'F_Email' },
    { key:'father_income',        label:'F_AnnualIncome' },
    { key:'mother_name',          label:'MotherName' },
    { key:'mother_contact',       label:'MotherContactNo' },
    { key:'mother_profession',    label:'M_Profession' },
    { key:'mother_email',         label:'M_Email' },
    { key:'mother_income',        label:'M_AnnualIncome' },
    { key:'guardian_name',        label:'GuardianName' },
    { key:'guardian_relation',    label:'GuardianRelation' },
    { key:'guardian_contact',     label:'GuardianContactNo' },
    { key:'guardian_address',     label:'GuardianAddress' },
    { key:'guardian_profession',  label:'G_Profesion' },
    { key:'guardian_email',       label:'G_Email' },
    { key:'perm_address',         label:'P_Address' },
    { key:'curr_address',         label:'T_Address' },
    { key:'pa_local_level',       label:'PA_LocalLevel' },
    { key:'pa_district',          label:'PA_District' },
    { key:'pa_province',          label:'PA_Province' },
    { key:'pa_ward_no',           label:'PA_WardNo' },
    { key:'ca_local_level',       label:'CA_LocalLevel' },
    { key:'ca_district',          label:'CA_District' },
    { key:'ca_province',          label:'CA_Province' },
    { key:'ca_ward_no',           label:'CA_WardNo' },
    { key:'house_name',           label:'HouseName' },
    { key:'house_dress',          label:'HouseDress' },
    { key:'academic_year',        label:'AcademicYear' },
    { key:'admit_date',           label:'AdmitDate' },
    { key:'admit_date_str',       label:'AdmitDateAD_Str' },
    { key:'nationality',          label:'Nationality' },
    { key:'religion',             label:'Religion' },
    { key:'mother_tongue',        label:'MotherTongue' },
    { key:'citizenship_no',       label:'CitizenshipNo' },
    { key:'birth_cert_no',        label:'BirthCertificateNo' },
    { key:'ledger_pana_no',       label:'LedgerPanaNo' },
    { key:'semester',             label:'Semester' },
    { key:'class_year',           label:'ClassYear' },
    { key:'batch',                label:'Batch' },
    { key:'board_name',           label:'Board' },
    { key:'branch',               label:'Branch' },
    { key:'is_new_student',       label:'IsNewStudent' },
    { key:'is_ecd',               label:'IsECD' },
    { key:'physical_disability',  label:'PhysicalDisability' },
    { key:'is_physical_disability',label:'IsPhysicalDisability' },
    { key:'height',               label:'Height' },
    { key:'weight',               label:'Weigth' },
    { key:'aim',                  label:'Aim' },
    { key:'enquiry_no',           label:'EnquiryNo' },
    { key:'transport_point',      label:'TransportPoint' },
    { key:'boarders_type',        label:'BoardersType' },
    { key:'passout_class',        label:'PassOutClass' },
    { key:'passout_symbol_no',    label:'PassOutSymbolNo' },
    { key:'passout_gpa',          label:'PassOutGPA' },
    { key:'passout_grade',        label:'PassOutGrade' },
    { key:'passout_remarks',      label:'PassOutRemarks' },
    { key:'left_date',            label:'LeftDate' },
    { key:'left_reason',          label:'LeftReason' },
    { key:'national_id_no',       label:'NIDNo' },
    { key:'first_name_nep',       label:'FirstNameNP' },
    { key:'middle_name_nep',      label:'MiddleNameNP' },
    { key:'last_name_nep',        label:'LastNameNP' },
    { key:'id',                   label:'StudentId' },
    { key:'ems_id',               label:'EMSId' },
    { key:'first_admission_class',label:'ClassId_First' },
    { key:'remarks',              label:'Remarks' },
  ],
  UPDATE_EMPLOYEE: [
    { key:'employee_code',        label:'EmployeeCode (Key)' },
    { key:'employee_id',          label:'EmployeeID' },
    { key:'first_name',           label:'FirstName' },
    { key:'middle_name',          label:'MiddleName' },
    { key:'last_name',            label:'LastName' },
    { key:'gender',               label:'Gender' },
    { key:'dob_bs',               label:'DOB_BS' },
    { key:'dob_ad',               label:'DOB_AD' },
    { key:'contact_no',           label:'ContactNo' },
    { key:'personal_email',       label:'PersonalEmail' },
    { key:'office_email',         label:'OfficeEmail' },
    { key:'office_phone',         label:'OfficePhone' },
    { key:'blood_group',          label:'BloodGroup' },
    { key:'caste',                label:'Caste' },
    { key:'religion',             label:'Religion' },
    { key:'nationality',          label:'Nationality' },
    { key:'marital_status',       label:'MaritalStatus' },
    { key:'spouse_name',          label:'SpouseName' },
    { key:'spouse_phone',         label:'SpousePhone' },
    { key:'anniversary',          label:'Anniversary' },
    { key:'father_name',          label:'FatherName' },
    { key:'father_phone',         label:'FatherPhone' },
    { key:'mother_name',          label:'MotherName' },
    { key:'mother_phone',         label:'MotherPhone' },
    { key:'grand_father_name',    label:'GrandFatherName' },
    { key:'qualification',        label:'Qualification' },
    { key:'citizenship_no',       label:'CitizenshipNo' },
    { key:'pan_no',               label:'PAN_No' },
    { key:'pan_id',               label:'PAN_ID' },
    { key:'emis_id',              label:'EMIS_ID' },
    { key:'card_no',              label:'CardNo' },
    { key:'category',             label:'Category' },
    { key:'level',                label:'Level' },
    { key:'service_type',         label:'ServiceType' },
    { key:'designation',          label:'Designation' },
    { key:'department',           label:'Department' },
    { key:'subject_teacher',      label:'SubjectTeacher' },
    { key:'is_teaching',          label:'IsTeaching' },
    { key:'joining_date',         label:'JoiningDate' },
    { key:'join_date',            label:'JoinDate' },
    { key:'perm_country',         label:'P_Country' },
    { key:'perm_province',        label:'P_Province' },
    { key:'perm_district',        label:'P_District' },
    { key:'perm_municipality',    label:'P_Municipality' },
    { key:'perm_address',         label:'P_Address' },
    { key:'perm_ward',            label:'P_Ward' },
    { key:'address',              label:'CurrentAddress' },
    { key:'temp_country',         label:'T_Country' },
    { key:'temp_province',        label:'T_Province' },
    { key:'temp_district',        label:'T_District' },
    { key:'temp_municipality',    label:'T_Municipality' },
    { key:'emerg_name',           label:'EmergencyName' },
    { key:'emerg_rel',            label:'EmergencyRelation' },
    { key:'emerg_addr',           label:'EmergencyAddress' },
    { key:'bank_name',            label:'BankName' },
    { key:'bank_branch',          label:'BankBranch' },
    { key:'bank_acc_no',          label:'BankAccNo' },
    { key:'bank_acc_name',        label:'BankAccName' },
    { key:'salary_app_year',      label:'SalaryYear' },
    { key:'salary_app_month',     label:'SalaryMonth' },
    { key:'tax_rule',             label:'TaxRule' },
    { key:'status',               label:'Status' },
    { key:'left_date',            label:'LeftDate' },
    { key:'left_remarks',         label:'LeftRemarks' },
  ],
  BOOK_LIST: [
    { key:'class_name',  label:'ClassName' },
    { key:'book_name',   label:'BookName' },
    { key:'book_no',     label:'BookNo' },
    { key:'publisher',   label:'Publisher' },
  ],
  IMPORT_STUDENT_DOB: [
    { key:'id',             label:'StudentId (Key)' },
    { key:'dob_bs',          label:'DOB_BS' },
    { key:'dob_ad',          label:'DOB_AD' },
  ],
  IMPORT_EMPLOYEE_DOB: [
    { key:'employee_code',   label:'EmployeeCode (Key)' },
    { key:'dob_bs',          label:'DOB_BS' },
    { key:'dob_ad',          label:'DOB_AD' },
  ],
  IMPORT_STUDENT_ADMIT_DATE: [
    { key:'id',             label:'StudentId (Key)' },
    { key:'admit_date',      label:'AdmitDate' },
  ],
};

// ── Sample Data per Entity for templates ────────────────────────────────────
const SAMPLE_DATA = {
  CLASS: [
    {
      'Class Name': 'Class 1',
      'Description': 'Grade 1 - Primary Level',
      'Order No': 1,
      'Is Active (1/0)': 1,
      'Academic Year ID': 1,
      'Board ID': 1,
      'Start Month': 1,
      'End Month': 12,
      'Is Passout (1/0)': 0,
      'Active Fee Mapping (1/0)': 1
    },
    {
      'Class Name': 'Class 2',
      'Description': 'Grade 2 - Primary Level',
      'Order No': 2,
      'Is Active (1/0)': 1,
      'Academic Year ID': 1,
      'Board ID': 1,
      'Start Month': 1,
      'End Month': 12,
      'Is Passout (1/0)': 0,
      'Active Fee Mapping (1/0)': 1
    }
  ],
  SECTION: [
    {
      'Section Name': 'A',
      'Description': 'Section A',
      'Order No': 1,
      'Is Active (1/0)': 1
    },
    {
      'Section Name': 'B',
      'Description': 'Section B',
      'Order No': 2,
      'Is Active (1/0)': 1
    }
  ],
  CATEGORY: [
    {
      'Category Group (STUDENT/TEACHER/OTHER)': 'STUDENT',
      'Category Type': 'General',
      'Name': 'Scholarship',
      'Description': 'Academic merit scholarship',
      'Order No': 1
    },
    {
      'Category Group (STUDENT/TEACHER/OTHER)': 'TEACHER',
      'Category Type': 'Teaching',
      'Name': 'Senior Teacher',
      'Description': 'Permanent teaching faculty',
      'Order No': 2
    }
  ],
  STUDENT: [
    {
      'RegNo': 'REG2026001',
      'FirstName': 'Aarav',
      'MiddleName': '',
      'LastName': 'Sharma',
      'Name': 'Aarav Sharma',
      'Gender': 'Male',
      'DOBAD': '2014-05-12',
      'DOBAD_Str': '2014-05-12',
      'DOB_BS': '2071-01-29',
      'Caste': 'Brahmin',
      'BloodGroup': 'B+',
      'ContactNo': '9841000001',
      'EmailId': 'aarav.sharma@example.com',
      'ClassName': 'Class 1',
      'SectionName': 'A',
      'RollNo': '1',
      'StudentType': 'Regular',
      'Medium': 'English',
      'BoardRegdNo': '',
      'EnrollNo': 'ENR-001',
      'CardNo': 'RF-1001',
      'FatherName': 'Ramesh Sharma',
      'FatherContactNo': '9841000002',
      'F_Profession': 'Engineer',
      'F_Email': 'ramesh@example.com',
      'F_AnnualIncome': '850000',
      'MotherName': 'Sita Sharma',
      'MotherContactNo': '9841000003',
      'M_Profession': 'Teacher',
      'M_Email': 'sita@example.com',
      'M_AnnualIncome': '600000',
      'GuardianName': 'Ramesh Sharma',
      'GuardianRelation': 'Father',
      'GuardianContactNo': '9841000002',
      'GuardianAddress': 'Kathmandu-32, Bagmati',
      'G_Profesion': 'Engineer',
      'G_Email': 'ramesh@example.com',
      'P_Address': 'Ward 4, Koteshwor',
      'T_Address': 'Ward 4, Koteshwor',
      'PA_LocalLevel': 'Kathmandu Metro',
      'PA_District': 'Kathmandu',
      'PA_Province': 'Bagmati',
      'PA_WardNo': '32',
      'CA_LocalLevel': 'Kathmandu Metro',
      'CA_District': 'Kathmandu',
      'CA_Province': 'Bagmati',
      'CA_WardNo': '32',
      'HouseName': 'Red House',
      'HouseDress': 'Red',
      'AcademicYear': '2081/82',
      'AdmitDate': '2024-04-15',
      'AdmitDateAD_Str': '2024-04-15',
      'Nationality': 'Nepali',
      'Religion': 'Hindu',
      'MotherTongue': 'Nepali',
      'CitizenshipNo': '',
      'BirthCertificateNo': 'BC-78901',
      'LedgerPanaNo': '12',
      'Semester': '',
      'ClassYear': '2026',
      'Batch': '2026',
      'Board': 'National Board',
      'Branch': 'Main Branch',
      'IsNewStudent': 1,
      'IsECD': 0,
      'PhysicalDisability': 'None',
      'IsPhysicalDisability': 0,
      'Height': '128',
      'Weigth': '27',
      'Aim': 'Scientist',
      'EnquiryNo': 'ENQ-2024-01',
      'TransportPoint': 'Koteshwor Chowk',
      'BoardersType': 'Day Scholar',
      'PassOutClass': '',
      'PassOutSymbolNo': '',
      'PassOutGPA': '',
      'PassOutGrade': '',
      'PassOutRemarks': '',
      'LeftDate': '',
      'LeftReason': '',
      'NIDNo': '',
      'FirstNameNP': 'आरभ',
      'MiddleNameNP': '',
      'LastNameNP': 'शर्मा',
      'StudentId': '',
      'EMSId': '',
      'ClassId_First': '',
      'Remarks': 'Standard Admission'
    }
  ],
  EMPLOYEE: [
    {
      'EmployeeCode': 'EMP001',
      'EmployeeID': 'EMP001',
      'FirstName': 'Kiran',
      'MiddleName': 'Kumar',
      'LastName': 'Adhikari',
      'Gender': 'Male',
      'DOB_BS': '2045-03-10',
      'DOB_AD': '1988-06-24',
      'ContactNo': '9851000001',
      'PersonalEmail': 'kiran@example.com',
      'OfficeEmail': 'kiran@school.edu.np',
      'OfficePhone': '01-4444444',
      'BloodGroup': 'O+',
      'Caste': 'Chhetri',
      'Religion': 'Hindu',
      'Nationality': 'Nepali',
      'MaritalStatus': 'Married',
      'SpouseName': 'Sarita Adhikari',
      'SpousePhone': '9851000002',
      'Anniversary': '2015-02-14',
      'FatherName': 'Hari Adhikari',
      'FatherPhone': '9851000003',
      'MotherName': 'Maya Adhikari',
      'MotherPhone': '9851000004',
      'GrandFatherName': 'Ram Adhikari',
      'Qualification': 'Master in Mathematics',
      'CitizenshipNo': '27-01-72-12345',
      'PAN_No': '123456789',
      'PAN_ID': '123456789',
      'EMIS_ID': 'EMIS-101',
      'CardNo': 'CRD-001',
      'Category': 'Teaching',
      'Level': 'Secondary',
      'ServiceType': 'Permanent',
      'Designation': 'Senior Teacher',
      'Department': 'Mathematics',
      'SubjectTeacher': 'Mathematics',
      'IsTeaching': 1,
      'JoiningDate': '2018-04-15',
      'JoinDate': '2018-04-15',
      'P_Country': 'Nepal',
      'P_Province': 'Bagmati',
      'P_District': 'Lalitpur',
      'P_Municipality': 'Lalitpur Metro',
      'P_Address': 'Pulchowk',
      'P_Ward': '3',
      'CurrentAddress': 'Pulchowk, Lalitpur',
      'T_Country': 'Nepal',
      'T_Province': 'Bagmati',
      'T_District': 'Lalitpur',
      'T_Municipality': 'Lalitpur Metro',
      'EmergencyName': 'Sarita Adhikari',
      'EmergencyRelation': 'Spouse',
      'EmergencyAddress': 'Pulchowk, Lalitpur',
      'BankName': 'Nepal Bank Limited',
      'BankBranch': 'Lalitpur Branch',
      'BankAccNo': '01234567890123',
      'BankAccName': 'Kiran Kumar Adhikari',
      'SalaryYear': '2081',
      'SalaryMonth': 'Baishakh',
      'TaxRule': 'Married',
      'Status': 'Active',
      'LeftDate': '',
      'LeftRemarks': ''
    }
  ],
  UPDATE_STUDENT: [
    {
      'StudentId (Key)': '101',
      'RegNo (Key)': 'REG2026001',
      'FirstName': 'Aarav',
      'MiddleName': '',
      'LastName': 'Sharma',
      'Name': 'Aarav Sharma',
      'Gender': 'Male',
      'DOBAD': '2014-05-12',
      'ContactNo': '9841000001',
      'EmailId': 'aarav.sharma@example.com',
      'ClassName': 'Class 1',
      'SectionName': 'A',
      'RollNo': '1',
      'BloodGroup': 'B+'
    }
  ],
  UPDATE_EMPLOYEE: [
    {
      'EmployeeCode (Key)': 'EMP001',
      'EmployeeID': 'EMP001',
      'FirstName': 'Kiran',
      'MiddleName': 'Kumar',
      'LastName': 'Adhikari',
      'Gender': 'Male',
      'ContactNo': '9851000001',
      'PersonalEmail': 'kiran@example.com',
      'OfficeEmail': 'kiran@school.edu.np',
      'Designation': 'Senior Teacher',
      'Department': 'Mathematics',
      'Status': 'Active'
    }
  ],
  BOOK_LIST: [
    {
      'ClassName': 'Class 1',
      'BookName': 'Mathematics Explorer 1',
      'BookNo': 'BK-101',
      'Publisher': 'Ekta Books'
    },
    {
      'ClassName': 'Class 1',
      'BookName': 'English Reader 1',
      'BookNo': 'BK-102',
      'Publisher': 'ReadMore Books'
    }
  ],
  IMPORT_STUDENT_DOB: [
    {
      'StudentId (Key)': '101',
      'DOB_BS': '2071-01-29',
      'DOB_AD': '2014-05-12'
    },
    {
      'StudentId (Key)': '102',
      'DOB_BS': '2071-04-15',
      'DOB_AD': '2014-07-31'
    }
  ],
  IMPORT_EMPLOYEE_DOB: [
    {
      'EmployeeCode (Key)': 'EMP001',
      'DOB_BS': '2045-03-10',
      'DOB_AD': '1988-06-24'
    },
    {
      'EmployeeCode (Key)': 'EMP002',
      'DOB_BS': '2048-07-22',
      'DOB_AD': '1991-11-08'
    }
  ],
  IMPORT_STUDENT_ADMIT_DATE: [
    {
      'StudentId (Key)': '101',
      'AdmitDate': '2024-04-15'
    },
    {
      'StudentId (Key)': '102',
      'AdmitDate': '2024-04-16'
    }
  ]
};

// ── Template Generators ─────────────────────────────────────────────────────
const downloadEntityTemplate = (entityKey, format = 'xlsx', includeSample = true) => {
  const fields = TARGET_FIELDS[entityKey];
  if (!fields || fields.length === 0) return;

  const entityMeta = ENTITIES.find(e => e.value === entityKey);
  const entityLabel = entityMeta?.label || entityKey;
  const fileName = `${entityLabel.replace(/\s+/g, '_')}_Import_Template`;

  // Headers: use label (matches backend auto-matching directly)
  const headers = fields.map(f => f.label);

  // Rows: sample data mapped to headers if requested
  const rows = [];
  if (includeSample && SAMPLE_DATA[entityKey]) {
    SAMPLE_DATA[entityKey].forEach(item => {
      const row = headers.map(h => (item[h] !== undefined ? item[h] : ''));
      rows.push(row);
    });
  }

  const aoa = [headers, ...rows];
  const ws = XLSX.utils.aoa_to_sheet(aoa);

  // Auto-calculate column widths
  ws['!cols'] = headers.map((h, i) => {
    let maxLen = h.length;
    rows.forEach(r => {
      const cellVal = String(r[i] ?? '');
      if (cellVal.length > maxLen) maxLen = cellVal.length;
    });
    return { wch: Math.min(Math.max(maxLen + 3, 14), 45) };
  });

  const wb = XLSX.utils.book_new();
  const safeSheetName = (entityLabel || 'Template').substring(0, 31).replace(/[:\\\/?*\[\]]/g, '');
  XLSX.utils.book_append_sheet(wb, ws, safeSheetName);

  if (format === 'csv') {
    XLSX.writeFile(wb, `${fileName}.csv`, { bookType: 'csv' });
  } else {
    XLSX.writeFile(wb, `${fileName}.xlsx`, { bookType: 'xlsx' });
  }
};

const downloadPhotoGuide = (entityKey) => {
  const isStudent = entityKey === 'IMPORT_STUDENT_PHOTO';
  const label = isStudent ? 'Student' : 'Employee';
  const keyName = isStudent ? 'StudentId or Registration No' : 'EmployeeCode';
  const example1 = isStudent ? '2024001.jpg' : 'EMP001.jpg';
  const example2 = isStudent ? '2024002.png' : 'EMP002.png';

  const content = `=====================================================
${label.toUpperCase()} PHOTO BULK UPLOAD INSTRUCTIONS
=====================================================

1. FILE FORMAT:
   - Must be a compressed ZIP archive (.zip)
   - Do not use RAR, 7z, or tar

2. FILE NAMING CONVENTION:
   - Each photo inside the zip must be named exactly by the ${keyName}:
     Example:
       ${example1}
       ${example2}

3. IMAGE SPECIFICATIONS:
   - Supported image formats: JPG, JPEG, PNG
   - Recommended resolution: 300x300 px to 600x600 px (Passport size)
   - Maximum individual file size: 2MB

4. ZIP STRUCTURE:
   - Place image files directly inside the root of the ZIP file.
   - Example ZIP contents:
       ${example1}
       ${example2}
       ...

5. HOW TO UPLOAD:
   - Go to System Config > Import & Export Data
   - Select Entity: "Import ${label} Photo"
   - Select Update By: "${isStudent ? 'Id' : 'EmployeeCode'}"
   - Click "Select ZIP File" and choose your .zip archive
=====================================================`;

  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${label}_Photo_Upload_Guide.txt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

// ── Component ──────────────────────────────────────────────────────────────
const ImportExportPage = () => {
  const { refreshData } = useSchedule();
  const [entity, setEntity]         = useState('');
  const isUpdateEntity = entity.startsWith('UPDATE_') || entity.includes('_DOB') || entity.includes('_ADMIT_DATE');
  const [updateBy, setUpdateBy]     = useState('');
  const [step, setStep]             = useState('idle'); // idle | mapping | importing | done
  const [sheetNames, setSheetNames] = useState([]);
  const [selectedSheet, setSelectedSheet] = useState('');
  const [columns, setColumns]       = useState([]); // excel column headers
  const [allColumns, setAllColumns] = useState({}); // all sheets columns
  const [mapping, setMapping]       = useState([]);  // [{ targetField, sourceField, defaultValue }]
  const [filePath, setFilePath]     = useState('');  // server temp path
  const [result, setResult]         = useState(null);
  const [loading, setLoading]       = useState(false);
  const [error, setError]           = useState('');
  const fileInputRef = useRef(null);
  const photoInputRef = useRef(null);
  const isPhotoEntity  = PHOTO_ENTITIES.includes(entity);
  const needsUpdateBy  = NEEDS_UPDATE_BY.includes(entity);
  const updateByOpts   = UPDATE_BY_OPTIONS[entity] || [];
  const targetFields   = TARGET_FIELDS[entity] || [];

  // ── Template feature state ──
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [templateModalEntity, setTemplateModalEntity] = useState('STUDENT');
  const [includeSampleInModal, setIncludeSampleInModal] = useState(true);
  const [showTemplateDropdown, setShowTemplateDropdown] = useState(false);
  const [copiedHeaders, setCopiedHeaders] = useState(false);
  const templateDropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (templateDropdownRef.current && !templateDropdownRef.current.contains(e.target)) {
        setShowTemplateDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleCopyHeaders = (entityKey) => {
    const fields = TARGET_FIELDS[entityKey] || [];
    const headersText = fields.map(f => f.label).join('\t');
    navigator.clipboard.writeText(headersText).then(() => {
      setCopiedHeaders(true);
      setTimeout(() => setCopiedHeaders(false), 2000);
    });
  };

  // ── Reset when entity changes ──────────────────────────────────────────
  const handleEntityChange = (val) => {
    setEntity(val);
    setUpdateBy(UPDATE_BY_OPTIONS[val]?.[0] || '');
    setStep('idle');
    setSheetNames([]); setSelectedSheet(''); setColumns([]);
    setMapping([]); setFilePath(''); setResult(null); setError('');
  };

  // ── Handle Excel file selection ────────────────────────────────────────
  const handleFileSelect = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setLoading(true); setError('');
    try {
      const formData = new FormData();
      formData.append('file', file);
      const token = localStorage.getItem('erp_token');
      const res = await fetch(`${API_URL}/api/import/preview`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      if (!res.ok) { const d = await res.json(); throw new Error(d.error); }
      const data = await res.json();
      setSheetNames(data.sheetNames);
      setAllColumns(data.columns);
      setFilePath(data.filePath);

      // Auto-select first sheet
      const firstSheet = data.sheetNames[0] || '';
      setSelectedSheet(firstSheet);
      const cols = data.columns[firstSheet] || [];
      setColumns(cols);

      // Auto-initialise mapping
      const fields = TARGET_FIELDS[entity] || [];
      if (!isUpdateEntity) {
        // For new imports, auto-list ALL fields
        const initialMapping = fields.map(f => {
          const matched = cols.find(c =>
            c.toLowerCase().replace(/[^a-z0-9]/g,'') ===
            f.label.toLowerCase().replace(/[^a-z0-9]/g,'')
            || c.toLowerCase().replace(/[^a-z0-9]/g,'') ===
            f.key.toLowerCase().replace(/[^a-z0-9]/g,'')
          ) || '';
          return { targetField: f.key, targetLabel: f.label, sourceField: matched, defaultValue: '' };
        });
        setMapping(initialMapping);
      } else {
        // For updates, start with an empty row for user selection
        setMapping([{ targetField: '', targetLabel: '', sourceField: '', defaultValue: '' }]);
      }
      setStep('mapping');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
      e.target.value = '';
    }
  };

  // ── Handle sheet change ────────────────────────────────────────────────
  const handleSheetChange = (sheetName) => {
    setSelectedSheet(sheetName);
    const cols = allColumns[sheetName] || [];
    setColumns(cols);
    setMapping(prev => prev.map(m => ({ ...m, sourceField: '' })));
  };

  // ── Update one mapping row ─────────────────────────────────────────────
  const updateMapping = (idx, key, val) => {
    setMapping(prev => prev.map((m, i) => i === idx ? { ...m, [key]: val } : m));
  };

  // ── Execute import ─────────────────────────────────────────────────────
  const handleImport = async () => {
    setLoading(true); setError(''); setStep('importing');
    try {
      const token = localStorage.getItem('erp_token');
      const res = await fetch(`${API_URL}/api/import/execute`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ entity, updateBy, filePath, sheetName: selectedSheet, mapping }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setResult(data);
      setStep('done');
      refreshData();
    } catch (err) {
      setError(err.message);
      setStep('mapping');
    } finally {
      setLoading(false);
    }
  };

  // ── Handle photo ZIP upload ────────────────────────────────────────────
  const handlePhotoUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setLoading(true); setError('');
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('entity', entity);
      formData.append('updateBy', updateBy);
      const token = localStorage.getItem('erp_token');
      const res = await fetch(`${API_URL}/api/import/photo`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setResult(data);
      setStep('done');
      refreshData();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
      e.target.value = '';
    }
  };

  const handleReset = () => {
    setStep('idle'); setResult(null); setError('');
    setSheetNames([]); setSelectedSheet(''); setColumns([]);
    setMapping([]); setFilePath('');
  };

  const addMappingRow    = () => setMapping(prev => [...prev, { targetField: '', targetLabel: 'Custom Field', sourceField: '', defaultValue: '' }]);
  const deleteMappingRow = (idx) => setMapping(prev => prev.filter((_, i) => i !== idx));

  // Searchable options for source (excel) columns
  const columnOptions = columns.map(c => ({ value: c, label: c }));

  return (
    <div className="module-container">
      <div className="sub-tab-content" style={{ padding: '16px 20px 0 20px' }}>

        {/* ── Controls Row — matches ClassPage tbl-controls pattern ── */}
        <div className="tbl-controls" style={{ marginBottom: 16 }}>
          <div className="tbl-controls-left" style={{ gap: 16, flexWrap: 'wrap', alignItems: 'flex-end' }}>

            {/* Entity */}
            <div className="form-group" style={{ flex: '0 0 260px', marginBottom: 0 }}>
              <label>Entity</label>
              <SearchableSelect
                options={ENTITIES.map(e => ({ value: e.value, label: e.label }))}
                value={entity}
                onChange={handleEntityChange}
                placeholder="Select Entity..."
              />
            </div>

            {/* Update By (conditional) */}
            {needsUpdateBy && (
              <div className="form-group" style={{ flex: '0 0 200px', marginBottom: 0 }}>
                <label>Update By</label>
                <SearchableSelect
                  options={updateByOpts}
                  value={updateBy}
                  onChange={setUpdateBy}
                  placeholder="Select key..."
                />
              </div>
            )}

            {/* File button */}
            {entity && (
              <div style={{ paddingTop: 18 }}>
                <Button
                  type="button"
                  variant="primary"
                  icon={Upload}
                  disabled={loading || (needsUpdateBy && !updateBy)}
                  onClick={() => isPhotoEntity ? photoInputRef.current?.click() : fileInputRef.current?.click()}
                  style={{ opacity: (loading || (needsUpdateBy && !updateBy)) ? 0.5 : 1 }}
                >
                  {isPhotoEntity ? 'Select ZIP File' : 'Select Excel File'}
                </Button>
                <input ref={fileInputRef} type="file" accept=".xlsx,.xls,.csv" style={{ display: 'none' }} onChange={handleFileSelect} />
                <input ref={photoInputRef} type="file" accept=".zip" style={{ display: 'none' }} onChange={handlePhotoUpload} />
              </div>
            )}

            {/* Get Template button & dropdown */}
            {entity && (
              <div style={{ paddingTop: 18, position: 'relative' }} ref={templateDropdownRef}>
                {isPhotoEntity ? (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setTemplateModalEntity(entity);
                      setShowTemplateModal(true);
                    }}
                    style={{ display: 'flex', alignItems: 'center', gap: 7, height: 32, fontSize: 13, borderColor: '#cbd5e1' }}
                    title="View Photo ZIP instructions and specifications"
                  >
                    <BookOpen size={14} style={{ color: 'var(--primary)' }} /> Photo Guidelines
                  </Button>
                ) : (
                  <div style={{ display: 'inline-flex', borderRadius: 4, boxShadow: '0 1px 2px rgba(0,0,0,0.05)' }}>
                    <button
                      type="button"
                      onClick={() => downloadEntityTemplate(entity, 'xlsx', true)}
                      title="Download Excel template (.xlsx) with sample data"
                      className="ie-split-btn-main"
                      onMouseEnter={e => { e.currentTarget.style.background = '#f1f5f9'; e.currentTarget.style.color = 'var(--primary)'; }}
                      onMouseLeave={e => { e.currentTarget.style.background = '#f8fafc'; e.currentTarget.style.color = '#334155'; }}
                    >
                      <Download size={14} style={{ flexShrink: 0, verticalAlign: 'middle', color: 'var(--primary)' }} />
                      <span style={{ lineHeight: 1 }}>Get Template</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowTemplateDropdown(prev => !prev)}
                      title="More template formats & options"
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        width: 26,
                        height: 32,
                        padding: 0,
                        background: '#f8fafc',
                        border: '1px solid #cbd5e1',
                        borderTopRightRadius: 4,
                        borderBottomRightRadius: 4,
                        color: '#64748b',
                        cursor: 'pointer',
                        transition: 'all 0.15s'
                      }}
                      onMouseEnter={e => { e.currentTarget.style.background = '#f1f5f9'; }}
                      onMouseLeave={e => { e.currentTarget.style.background = '#f8fafc'; }}
                    >
                      <ChevronDown size={13} style={{ transform: showTemplateDropdown ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s' }} />
                    </button>

                    {showTemplateDropdown && (
                      <div style={{
                        position: 'absolute',
                        top: '100%',
                        left: 0,
                        marginTop: 6,
                        minWidth: 230,
                        background: '#fff',
                        border: '1px solid #e2e8f0',
                        borderRadius: 6,
                        boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1), 0 4px 6px -2px rgba(0,0,0,0.05)',
                        zIndex: 1000,
                        padding: 4
                      }}>
                        <div style={{ padding: '6px 10px', fontSize: 11, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                          {ENTITIES.find(e => e.value === entity)?.label} Template
                        </div>

                        <button
                          type="button"
                          onClick={() => { downloadEntityTemplate(entity, 'xlsx', true); setShowTemplateDropdown(false); }}
                          className="template-menu-item"
                        >
                          <div style={{ width: 24, height: 24, borderRadius: '50%', background: '#ecfdf5', color: '#10b981', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                            <FileSpreadsheet size={13} />
                          </div>
                          <div style={{ textAlign: 'left' }}>
                            <div style={{ fontSize: 12, fontWeight: 600, color: '#1e293b' }}>Excel Template (.xlsx)</div>
                            <div style={{ fontSize: 10, color: '#64748b' }}>With sample data</div>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => { downloadEntityTemplate(entity, 'xlsx', false); setShowTemplateDropdown(false); }}
                          className="template-menu-item"
                        >
                          <div style={{ width: 24, height: 24, borderRadius: '50%', background: '#f8fafc', color: '#64748b', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                            <FileSpreadsheet size={13} />
                          </div>
                          <div style={{ textAlign: 'left' }}>
                            <div style={{ fontSize: 12, fontWeight: 600, color: '#1e293b' }}>Blank Excel (.xlsx)</div>
                            <div style={{ fontSize: 10, color: '#64748b' }}>Headers only (empty rows)</div>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => { downloadEntityTemplate(entity, 'csv', true); setShowTemplateDropdown(false); }}
                          className="template-menu-item"
                        >
                          <div style={{ width: 24, height: 24, borderRadius: '50%', background: '#eff6ff', color: '#3b82f6', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                            <FileCode size={13} />
                          </div>
                          <div style={{ textAlign: 'left' }}>
                            <div style={{ fontSize: 12, fontWeight: 600, color: '#1e293b' }}>CSV Template (.csv)</div>
                            <div style={{ fontSize: 10, color: '#64748b' }}>Standard comma-separated</div>
                          </div>
                        </button>

                        <div style={{ margin: '4px 0', borderTop: '1px solid #f1f5f9' }} />

                        <button
                          type="button"
                          onClick={() => {
                            setTemplateModalEntity(entity);
                            setShowTemplateModal(true);
                            setShowTemplateDropdown(false);
                          }}
                          className="template-menu-item"
                        >
                          <div style={{ width: 24, height: 24, borderRadius: '50%', background: '#f5f3ff', color: '#8b5cf6', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                            <BookOpen size={13} />
                          </div>
                          <div style={{ textAlign: 'left' }}>
                            <div style={{ fontSize: 12, fontWeight: 600, color: '#1e293b' }}>Preview Columns & Guide</div>
                            <div style={{ fontSize: 10, color: '#64748b' }}>View all {TARGET_FIELDS[entity]?.length || 0} fields</div>
                          </div>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {loading && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--primary)', fontSize: 13, paddingTop: 18 }}>
                <Loader size={16} className="spin" /> Processing...
              </div>
            )}
          </div>

          {/* Right actions */}
          <div className="tbl-controls-right" style={{ marginLeft: 'auto', display: 'flex', alignItems: 'flex-end', paddingTop: 18 }}>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                if (entity) setTemplateModalEntity(entity);
                setShowTemplateModal(true);
              }}
              style={{ display: 'flex', alignItems: 'center', gap: 7, height: 32, fontSize: 13, borderColor: '#cbd5e1' }}
              title="Browse, preview and download all import templates"
            >
              <FileSpreadsheet size={15} style={{ color: 'var(--primary)' }} />
              <span>Template Library</span>
            </Button>
          </div>
        </div>

        {/* Error strip */}
        {error && (
          <div style={{ marginBottom: 12, padding: '10px 14px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 4, color: '#dc2626', fontSize: 13, display: 'flex', gap: 8, alignItems: 'center' }}>
            <AlertCircle size={15} /> {error}
          </div>
        )}

        {/* ── Mapping section ── */}
        {step === 'mapping' && (
          <>
            {/* Sheet selector row */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
              <label style={{ fontSize: 13, fontWeight: 600, color: '#475569', whiteSpace: 'nowrap' }}>Select Sheet</label>
              <div style={{ width: 280 }}>
                <SearchableSelect
                  options={sheetNames.map(s => ({ value: s, label: s }))}
                  value={selectedSheet}
                  onChange={handleSheetChange}
                  hideSearch={sheetNames.length <= 5}
                />
              </div>
              <div style={{ marginLeft: 'auto', display: 'flex', gap: 8, alignItems: 'center' }}>
                {!isPhotoEntity && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => downloadEntityTemplate(entity, 'xlsx', true)}
                    title="Download template with expected headers"
                    style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, borderColor: '#cbd5e1' }}
                  >
                    <Download size={13} style={{ color: 'var(--primary)' }} />
                    <span>Get Template</span>
                  </Button>
                )}
                <Button variant="outline" onClick={handleReset}>Cancel</Button>
                <Button variant="primary" onClick={handleImport} disabled={loading}>
                  {loading ? 'Importing...' : 'Import Data'}
                </Button>
              </div>
            </div>

            {/* Mapping table */}
            <div style={{ border: '1px solid #e2e8f0', borderRadius: 4, overflow: 'hidden', marginBottom: 16 }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ background: '#f8fafc', borderBottom: '2px solid #e2e8f0' }}>
                    <th style={{ padding: '10px 14px', textAlign: 'left', fontSize: 11, fontWeight: 700, color: '#475569', width: 48, textTransform: 'uppercase' }}>S.No.</th>
                    <th style={{ padding: '10px 14px', textAlign: 'left', fontSize: 11, fontWeight: 700, color: '#475569', textTransform: 'uppercase' }}>Target Fields Name</th>
                    <th style={{ padding: '10px 14px', textAlign: 'left', fontSize: 11, fontWeight: 700, color: '#475569', textTransform: 'uppercase' }}>Source Fields Name</th>
                    {!isUpdateEntity && <th style={{ padding: '10px 14px', textAlign: 'left', fontSize: 11, fontWeight: 700, color: '#475569', textTransform: 'uppercase' }}>Default Value</th>}
                    <th style={{ padding: '10px 14px', textAlign: 'center', fontSize: 11, fontWeight: 700, color: '#475569', width: 48, textTransform: 'uppercase' }}></th>
                  </tr>
                </thead>
                <tbody>
                  {mapping.map((m, i) => (
                    <tr key={i} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '8px 14px', fontSize: 13, color: '#94a3b8', textAlign: 'center' }}>{i + 1}</td>
                      <td style={{ padding: '6px 14px' }}>
                        {!isUpdateEntity ? (
                          <div style={{ fontSize: 13, fontWeight: 500, color: '#334155' }}>{m.targetLabel || m.targetField}</div>
                        ) : (
                          <SearchableSelect
                            options={(TARGET_FIELDS[entity] || []).map(f => ({ value: f.key, label: f.label }))}
                            value={m.targetField}
                            onChange={val => {
                              const label = TARGET_FIELDS[entity]?.find(f => f.key === val)?.label || val;
                              updateMapping(i, 'targetField', val);
                              updateMapping(i, 'targetLabel', label);
                            }}
                            placeholder="Select Target Field..."
                            menuPortalTarget={document.body}
                          />
                        )}
                      </td>
                      <td style={{ padding: '6px 14px' }}>
                        <SearchableSelect
                          options={columnOptions}
                          value={m.sourceField}
                          onChange={val => updateMapping(i, 'sourceField', val)}
                          placeholder="Select Source Column..."
                          menuPortalTarget={document.body}
                        />
                      </td>
                      {!isUpdateEntity && (
                        <td style={{ padding: '6px 14px' }}>
                          <input 
                            type="text"
                            className="standard-input"
                            style={{ width: '100%', height: 32, fontSize: 13 }}
                            value={m.defaultValue || ''}
                            onChange={e => updateMapping(i, 'defaultValue', e.target.value)}
                            placeholder="Default value..."
                          />
                        </td>
                      )}
                      <td style={{ padding: '6px 14px', textAlign: 'center' }}>
                        <button
                          onClick={() => deleteMappingRow(i)}
                          style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}
                          title="Remove from mapping"
                        >
                          <X size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {/* Add row footer */}
              <div style={{ padding: '8px 14px', borderTop: '1px solid #f1f5f9', background: '#fafafa' }}>
                <button
                  onClick={addMappingRow}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'none', border: '1px dashed var(--primary)', borderRadius: 4, padding: '5px 14px', cursor: 'pointer', color: 'var(--primary)', fontSize: 13, fontWeight: 600 }}
                >
                  <Plus size={14} /> Add Field
                </button>
              </div>
            </div>
          </>
        )}

        {/* ── Importing spinner ── */}
        {step === 'importing' && (
          <div style={{ padding: '60px 24px', textAlign: 'center' }}>
            <Loader size={36} style={{ color: 'var(--primary)', animation: 'spin 1s linear infinite', marginBottom: 12 }} />
            <div style={{ fontSize: 14, color: '#475569', fontWeight: 500 }}>Importing data, please wait…</div>
          </div>
        )}

        {/* ── Result ── */}
        {step === 'done' && result && (
          <>
            {/* Result header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: '#1e293b', display: 'flex', alignItems: 'center', gap: 8 }}>
                <CheckCircle size={18} color="var(--primary)" /> Import Complete
              </h3>
              <Button variant="primary" onClick={handleReset} style={{ fontSize: 12 }}>New Import</Button>
            </div>

            {/* Summary row — flat, no cards */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 16 }}>
              {[
                { label: 'Inserted', value: result.inserted ?? 0, color: '#10b981' },
                { label: 'Updated',  value: result.updated  ?? 0, color: 'var(--primary)' },
                { label: 'Skipped',  value: result.skipped  ?? 0, color: '#f59e0b' },
                { label: 'Errors',   value: result.errors?.length ?? 0, color: '#ef4444' },
              ].map(c => (
                <div key={c.label} style={{ border: `1px solid #e2e8f0`, borderLeft: `4px solid ${c.color}`, borderRadius: 4, padding: '14px 18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: '#fff' }}>
                  <span style={{ fontSize: 13, color: '#475569', fontWeight: 600 }}>{c.label}</span>
                  <span style={{ fontSize: 24, fontWeight: 700, color: c.color }}>{c.value}</span>
                </div>
              ))}
            </div>

            {/* Error list */}
            {result.errors?.length > 0 && (
              <div style={{ padding: '12px 16px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 4 }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: '#dc2626', marginBottom: 8 }}>
                  <AlertCircle size={14} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                  {result.errors.length} error{result.errors.length !== 1 ? 's' : ''}:
                </div>
                <div style={{ maxHeight: 200, overflowY: 'auto' }}>
                  {result.errors.map((e, i) => (
                    <div key={i} style={{ fontSize: 12, color: '#b91c1c', padding: '2px 0', borderBottom: '1px solid #fee2e2' }}>{e}</div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {/* Idle — no entity selected */}
        {step === 'idle' && !entity && (
          <div style={{ padding: '48px 24px', textAlign: 'center', color: '#64748b' }}>
            <FileSpreadsheet size={44} style={{ marginBottom: 12, opacity: 0.4, color: 'var(--primary)' }} />
            <div style={{ fontSize: 15, fontWeight: 600, color: '#334155' }}>Select an entity type above to begin importing data</div>
            <p style={{ fontSize: 13, color: '#94a3b8', maxWidth: 500, margin: '8px auto 20px auto' }}>
              Or download ready-to-use template spreadsheets with standardized column headers and sample records.
            </p>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap', maxWidth: 740, margin: '0 auto' }}>
              {['STUDENT', 'EMPLOYEE', 'CLASS', 'SECTION', 'BOOK_LIST'].map(ek => {
                const ent = ENTITIES.find(e => e.value === ek);
                return (
                  <button
                    key={ek}
                    type="button"
                    onClick={() => downloadEntityTemplate(ek, 'xlsx', true)}
                    className="quick-template-chip"
                    title={`Download ${ent?.label} Excel Template`}
                  >
                    <Download size={13} style={{ color: 'var(--primary)' }} />
                    <span>{ent?.label} Template (.xlsx)</span>
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => { setTemplateModalEntity('STUDENT'); setShowTemplateModal(true); }}
                className="quick-template-chip-library"
                title="Browse and preview all entity templates"
              >
                <BookOpen size={13} />
                <span>View All Templates & Guidelines</span>
              </button>
            </div>
          </div>
        )}

        {/* Idle — entity selected, awaiting file */}
        {step === 'idle' && entity && (
          <div style={{ border: '2px dashed var(--primary)', borderRadius: 6, padding: '36px 24px', textAlign: 'center', background: '#fcfdfe' }}>
            <Upload size={32} style={{ marginBottom: 10, color: 'var(--primary)' }} />
            <div style={{ fontSize: 14, fontWeight: 600, color: '#1e293b' }}>
              {isPhotoEntity
                ? <>Upload ZIP archive with photos named by <strong>{updateBy}</strong> (e.g. <em>2024001.jpg</em>)</>
                : <>Upload filled spreadsheet for <strong>{ENTITIES.find(e => e.value === entity)?.label}</strong></>
              }
            </div>
            <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
              {isPhotoEntity ? 'Supports .zip containing .jpg, .jpeg, .png (Max 2MB per photo)' : 'Supports .xlsx, .xls, .csv files with standard column headers'}
            </div>

            {/* Quick template prompt inside upload box */}
            {!isPhotoEntity ? (
              <div style={{ marginTop: 20, paddingTop: 16, borderTop: '1px dashed #e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 12, color: '#64748b', fontWeight: 500 }}>Don't have the template yet?</span>
                <button
                  type="button"
                  onClick={() => downloadEntityTemplate(entity, 'xlsx', true)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    background: '#ecfdf5',
                    border: '1px solid #a7f3d0',
                    borderRadius: 4,
                    padding: '5px 12px',
                    fontSize: 12,
                    fontWeight: 600,
                    color: '#065f46',
                    cursor: 'pointer',
                    transition: 'all 0.15s'
                  }}
                  onMouseEnter={e => { e.currentTarget.style.background = '#d1fae5'; }}
                  onMouseLeave={e => { e.currentTarget.style.background = '#ecfdf5'; }}
                >
                  <FileSpreadsheet size={13} />
                  <span>Download Excel (.xlsx)</span>
                </button>
                <button
                  type="button"
                  onClick={() => downloadEntityTemplate(entity, 'csv', true)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    background: '#eff6ff',
                    border: '1px solid #bfdbfe',
                    borderRadius: 4,
                    padding: '5px 12px',
                    fontSize: 12,
                    fontWeight: 600,
                    color: '#1e40af',
                    cursor: 'pointer',
                    transition: 'all 0.15s'
                  }}
                  onMouseEnter={e => { e.currentTarget.style.background = '#dbeafe'; }}
                  onMouseLeave={e => { e.currentTarget.style.background = '#eff6ff'; }}
                >
                  <FileCode size={13} />
                  <span>Download CSV (.csv)</span>
                </button>
                <button
                  type="button"
                  onClick={() => { setTemplateModalEntity(entity); setShowTemplateModal(true); }}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    background: 'transparent',
                    border: 'none',
                    fontSize: 12,
                    fontWeight: 600,
                    color: 'var(--primary)',
                    cursor: 'pointer',
                    padding: '5px 8px',
                    textDecoration: 'underline'
                  }}
                >
                  Preview Columns ({TARGET_FIELDS[entity]?.length || 0})
                </button>
              </div>
            ) : (
              <div style={{ marginTop: 20, paddingTop: 16, borderTop: '1px dashed #e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 12, color: '#64748b', fontWeight: 500 }}>Need photo ZIP naming guidelines?</span>
                <button
                  type="button"
                  onClick={() => { setTemplateModalEntity(entity); setShowTemplateModal(true); }}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    background: '#f5f3ff',
                    border: '1px solid #ddd6fe',
                    borderRadius: 4,
                    padding: '5px 12px',
                    fontSize: 12,
                    fontWeight: 600,
                    color: '#6d28d9',
                    cursor: 'pointer'
                  }}
                >
                  <BookOpen size={13} />
                  <span>View Guidelines & Rules</span>
                </button>
                <button
                  type="button"
                  onClick={() => downloadPhotoGuide(entity)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    background: '#f8fafc',
                    border: '1px solid #cbd5e1',
                    borderRadius: 4,
                    padding: '5px 12px',
                    fontSize: 12,
                    fontWeight: 500,
                    color: '#334155',
                    cursor: 'pointer'
                  }}
                >
                  <Download size={13} />
                  <span>Download Instructions (.txt)</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* ── Template Library Modal ── */}
        {showTemplateModal && (
          <div className="tmpl-modal-overlay" onClick={() => setShowTemplateModal(false)}>
            <div className="tmpl-modal" onClick={e => e.stopPropagation()}>
              {/* Modal Header */}
              <div className="tmpl-modal-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{ width: 34, height: 34, borderRadius: 8, background: '#ecfdf5', color: '#10b981', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <FileSpreadsheet size={18} />
                  </div>
                  <div>
                    <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: '#1e293b' }}>
                      Import Templates & Guidelines
                    </h3>
                    <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                      Download official spreadsheets with pre-mapped columns or view bulk photo upload specs
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowTemplateModal(false)}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8', padding: 4, display: 'flex' }}
                  title="Close"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Entity Selector Pills */}
              <div className="tmpl-modal-entities">
                {ENTITIES.map(e => {
                  const isSelected = templateModalEntity === e.value;
                  const isPhoto = PHOTO_ENTITIES.includes(e.value);
                  return (
                    <button
                      key={e.value}
                      type="button"
                      onClick={() => setTemplateModalEntity(e.value)}
                      className={`tmpl-pill ${isSelected ? 'tmpl-pill-active' : ''}`}
                    >
                      {isPhoto ? <Upload size={12} /> : <FileSpreadsheet size={12} />}
                      <span>{e.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Modal Body */}
              <div className="tmpl-modal-body">
                {PHOTO_ENTITIES.includes(templateModalEntity) ? (
                  /* Photo Entity Guide */
                  <div style={{ padding: '8px 0' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 10 }}>
                      <div>
                        <h4 style={{ margin: 0, fontSize: 14, fontWeight: 700, color: '#1e293b' }}>
                          {ENTITIES.find(e => e.value === templateModalEntity)?.label} Guide
                        </h4>
                        <span style={{ fontSize: 12, color: '#64748b' }}>
                          ZIP Archive containing image files named by identification key
                        </span>
                      </div>
                      <Button
                        type="button"
                        variant="primary"
                        onClick={() => downloadPhotoGuide(templateModalEntity)}
                        style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, height: 32 }}
                      >
                        <Download size={14} />
                        <span>Download Guide (.txt)</span>
                      </Button>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12, marginBottom: 16 }}>
                      <div className="guide-card">
                        <div className="guide-card-title">1. File Format</div>
                        <div className="guide-card-content">
                          Archive must be a compressed <strong>.ZIP</strong> file. <em>(Do not use RAR, 7z, or tar)</em>.
                        </div>
                      </div>

                      <div className="guide-card">
                        <div className="guide-card-title">2. Filename Convention</div>
                        <div className="guide-card-content">
                          Each photo filename must match the student/employee key:
                          <div style={{ marginTop: 6, fontFamily: 'monospace', fontSize: 11, background: '#f1f5f9', padding: '4px 6px', borderRadius: 3 }}>
                            {templateModalEntity === 'IMPORT_STUDENT_PHOTO' ? '2024001.jpg, 2024002.png' : 'EMP001.jpg, EMP002.png'}
                          </div>
                        </div>
                      </div>

                      <div className="guide-card">
                        <div className="guide-card-title">3. Image Specs</div>
                        <div className="guide-card-content">
                          Supported: <strong>JPG, JPEG, PNG</strong>.<br />
                          Recommended: 300x300 to 600x600 px.<br />
                          Max size: <strong>2 MB</strong> per image.
                        </div>
                      </div>

                      <div className="guide-card">
                        <div className="guide-card-title">4. Folder Structure</div>
                        <div className="guide-card-content">
                          Place photos directly inside the root of the ZIP file. Do not nest inside multiple subfolders.
                        </div>
                      </div>
                    </div>

                    {/* Step by step checklist */}
                    <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 6, padding: '14px 16px' }}>
                      <div style={{ fontSize: 13, fontWeight: 700, color: '#334155', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
                        <Info size={15} style={{ color: 'var(--primary)' }} />
                        How to prepare and upload:
                      </div>
                      <ol style={{ margin: 0, paddingLeft: 20, fontSize: 12, color: '#475569', lineHeight: 1.7 }}>
                        <li>Rename your image files to match each person's {templateModalEntity === 'IMPORT_STUDENT_PHOTO' ? 'Student ID' : 'Employee Code'}.</li>
                        <li>Select all image files, right-click, and choose <em>"Send to &gt; Compressed (zipped) folder"</em> (or Compress to .zip).</li>
                        <li>In the Import &amp; Export page, choose <strong>{ENTITIES.find(e => e.value === templateModalEntity)?.label}</strong>.</li>
                        <li>Click <strong>"Select ZIP File"</strong> and choose your zip archive to run the batch importer.</li>
                      </ol>
                    </div>
                  </div>
                ) : (
                  /* Non-photo Spreadsheet Entity */
                  <div>
                    {/* Action Bar */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <Button
                          type="button"
                          variant="primary"
                          icon={FileSpreadsheet}
                          onClick={() => downloadEntityTemplate(templateModalEntity, 'xlsx', includeSampleInModal)}
                          style={{ fontSize: 12, height: 32 }}
                        >
                          Download Excel (.xlsx)
                        </Button>

                        <Button
                          type="button"
                          variant="outline"
                          icon={FileCode}
                          onClick={() => downloadEntityTemplate(templateModalEntity, 'csv', includeSampleInModal)}
                          style={{ fontSize: 12, height: 32, borderColor: '#cbd5e1' }}
                        >
                          Download CSV (.csv)
                        </Button>

                        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#475569', cursor: 'pointer', marginLeft: 6 }}>
                          <input
                            type="checkbox"
                            checked={includeSampleInModal}
                            onChange={e => setIncludeSampleInModal(e.target.checked)}
                            style={{ cursor: 'pointer' }}
                          />
                          <span>Include sample rows</span>
                        </label>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span style={{ fontSize: 12, color: '#64748b' }}>
                          <strong>{TARGET_FIELDS[templateModalEntity]?.length || 0}</strong> columns
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyHeaders(templateModalEntity)}
                          className="copy-headers-btn"
                          title="Copy column header row to clipboard (tab-separated)"
                        >
                          {copiedHeaders ? <Check size={13} style={{ color: '#10b981' }} /> : <Copy size={13} />}
                          <span>{copiedHeaders ? 'Copied!' : 'Copy Headers'}</span>
                        </button>
                      </div>
                    </div>

                    {/* Columns Preview Table */}
                    <div style={{ border: '1px solid #e2e8f0', borderRadius: 6, overflow: 'hidden' }}>
                      <div style={{ maxHeight: 360, overflowY: 'auto' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                          <thead style={{ position: 'sticky', top: 0, zIndex: 1 }}>
                            <tr style={{ background: '#f8fafc', borderBottom: '2px solid #e2e8f0' }}>
                              <th style={{ padding: '8px 12px', textAlign: 'left', fontWeight: 700, color: '#475569', width: 44 }}>#</th>
                              <th style={{ padding: '8px 12px', textAlign: 'left', fontWeight: 700, color: '#475569', width: 220 }}>Column Header in Sheet</th>
                              <th style={{ padding: '8px 12px', textAlign: 'left', fontWeight: 700, color: '#475569', width: 170 }}>System Key</th>
                              <th style={{ padding: '8px 12px', textAlign: 'left', fontWeight: 700, color: '#475569' }}>Sample Value</th>
                            </tr>
                          </thead>
                          <tbody>
                            {(TARGET_FIELDS[templateModalEntity] || []).map((f, i) => {
                              const sampleObj = (SAMPLE_DATA[templateModalEntity] || [])[0] || {};
                              const sampleVal = sampleObj[f.label] !== undefined ? String(sampleObj[f.label]) : '';
                              const isKey = f.label.includes('(Key)');

                              return (
                                <tr key={f.key} style={{ borderBottom: '1px solid #f1f5f9', background: i % 2 === 0 ? '#fff' : '#fafafa' }}>
                                  <td style={{ padding: '7px 12px', color: '#94a3b8' }}>{i + 1}</td>
                                  <td style={{ padding: '7px 12px', fontWeight: 600, color: '#1e293b' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                      <span>{f.label}</span>
                                      {isKey && (
                                        <span style={{ fontSize: 10, padding: '1px 5px', background: '#fee2e2', color: '#b91c1c', borderRadius: 3, fontWeight: 700 }}>
                                          REQUIRED KEY
                                        </span>
                                      )}
                                    </div>
                                  </td>
                                  <td style={{ padding: '7px 12px', color: '#64748b', fontFamily: 'monospace', fontSize: 11 }}>
                                    {f.key}
                                  </td>
                                  <td style={{ padding: '7px 12px', color: sampleVal ? '#334155' : '#94a3b8', fontStyle: sampleVal ? 'normal' : 'italic' }}>
                                    {sampleVal || '(Optional / Blank)'}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Modal Footer */}
              <div className="tmpl-modal-footer">
                <span style={{ fontSize: 12, color: '#64748b' }}>
                  Tip: Columns in templates match the exact import headers, ensuring 100% automated mapping.
                </span>
                <Button variant="outline" onClick={() => setShowTemplateModal(false)} style={{ fontSize: 12, height: 30 }}>
                  Close
                </Button>
              </div>
            </div>
          </div>
        )}

      </div>

      <style>{`
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        .spin { animation: spin 1s linear infinite; }

        /* ── Global icon-text alignment fix for this page ── */
        .ie-split-btn-main {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          height: 32px;
          padding: 0 12px;
          font-size: 13px;
          font-weight: 500;
          background: #f8fafc;
          border: 1px solid #cbd5e1;
          border-right: none;
          border-top-left-radius: 4px;
          border-bottom-left-radius: 4px;
          color: #334155;
          cursor: pointer;
          transition: all 0.15s;
          line-height: 1;
        }
        .ie-split-btn-main svg {
          flex-shrink: 0;
          vertical-align: middle;
        }

        /* Pills in template modal — fix icon/text baseline */
        .tmpl-pill svg,
        .quick-template-chip svg,
        .quick-template-chip-library svg,
        .template-menu-item svg,
        .copy-headers-btn svg {
          flex-shrink: 0;
          vertical-align: middle;
        }

        .template-menu-item {
          width: 100%;
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 8px 10px;
          border: none;
          background: transparent;
          cursor: pointer;
          border-radius: 4px;
          transition: background 0.15s;
          text-align: left;
        }
        .template-menu-item:hover {
          background: #f1f5f9;
        }

        .quick-template-chip {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          background: #fff;
          border: 1px solid #e2e8f0;
          border-radius: 6px;
          padding: 6px 12px;
          font-size: 12px;
          font-weight: 500;
          color: #334155;
          cursor: pointer;
          transition: all 0.15s;
          box-shadow: 0 1px 2px rgba(0,0,0,0.03);
        }
        .quick-template-chip:hover {
          border-color: var(--primary);
          color: var(--primary);
          background: #f0fdfa;
        }

        .quick-template-chip-library {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          background: #f5f3ff;
          border: 1px solid #ddd6fe;
          border-radius: 6px;
          padding: 6px 12px;
          font-size: 12px;
          font-weight: 600;
          color: #7c3aed;
          cursor: pointer;
          transition: all 0.15s;
        }
        .quick-template-chip-library:hover {
          background: #ede9fe;
          border-color: #c4b5fd;
        }

        .copy-headers-btn {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          background: #f8fafc;
          border: 1px solid #cbd5e1;
          border-radius: 4px;
          padding: 4px 10px;
          font-size: 11px;
          font-weight: 600;
          color: #475569;
          cursor: pointer;
          transition: all 0.15s;
        }
        .copy-headers-btn:hover {
          background: #f1f5f9;
          color: #1e293b;
        }

        /* ── Template Modal ── */
        .tmpl-modal-overlay {
          position: fixed;
          inset: 0;
          background: rgba(15, 23, 42, 0.5);
          backdrop-filter: blur(2px);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 1200;
          padding: 20px;
          animation: tmplFadeIn 0.18s ease-out;
        }
        @keyframes tmplFadeIn {
          from { opacity: 0; transform: scale(0.98); }
          to { opacity: 1; transform: scale(1); }
        }
        .tmpl-modal {
          background: #fff;
          width: 860px;
          max-width: 96vw;
          max-height: 88vh;
          border-radius: 8px;
          box-shadow: 0 20px 25px -5px rgba(0,0,0,0.1), 0 10px 10px -5px rgba(0,0,0,0.04);
          display: flex;
          flex-direction: column;
          overflow: hidden;
          border: 1px solid #e2e8f0;
        }
        .tmpl-modal-header {
          padding: 14px 20px;
          border-bottom: 1px solid #e2e8f0;
          display: flex;
          align-items: center;
          justify-content: space-between;
          background: #fff;
        }
        .tmpl-modal-entities {
          display: flex;
          gap: 6px;
          padding: 10px 20px;
          background: #f8fafc;
          border-bottom: 1px solid #e2e8f0;
          overflow-x: auto;
          scrollbar-width: thin;
        }
        .tmpl-pill {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 5px 12px;
          border-radius: 20px;
          font-size: 12px;
          font-weight: 500;
          border: 1px solid #e2e8f0;
          background: #fff;
          color: #475569;
          cursor: pointer;
          white-space: nowrap;
          transition: all 0.15s;
        }
        .tmpl-pill:hover {
          background: #f1f5f9;
          border-color: #cbd5e1;
        }
        .tmpl-pill-active {
          background: var(--primary) !important;
          color: #fff !important;
          border-color: var(--primary) !important;
          font-weight: 600;
        }
        .tmpl-modal-body {
          padding: 16px 20px;
          overflow-y: auto;
          flex: 1;
        }
        .tmpl-modal-footer {
          padding: 10px 20px;
          border-top: 1px solid #e2e8f0;
          background: #f8fafc;
          display: flex;
          align-items: center;
          justify-content: space-between;
        }

        .guide-card {
          background: #fff;
          border: 1px solid #e2e8f0;
          border-radius: 6px;
          padding: 12px 14px;
        }
        .guide-card-title {
          font-size: 12px;
          font-weight: 700;
          color: #334155;
          margin-bottom: 4px;
        }
        .guide-card-content {
          font-size: 12px;
          color: #64748b;
          line-height: 1.45;
        }
      `}</style>
    </div>
  );
};

export default ImportExportPage;
