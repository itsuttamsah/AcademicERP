import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import TabNavigation from '../../../../components/TabNavigation';
import { useSchedule } from '../../../../context/ScheduleContext';
import API_URL from '../../../../config/api';
import NepaliTransliterationInput from '../../../../components/NepaliTransliterationInput';
import NepaliDate from 'nepali-date-converter';
import NepaliDatePicker from '../../../../components/NepaliDatePicker';
import AlertModal from '../../../../components/AlertModal';
import { NEPAL_PROVINCES, NEPAL_DATA } from '../../../../data/nepalProvinceData';

import {
  Camera, Upload, X, Plus, Trash2, FileText, User,
  Image as ImageIcon, Eye, Edit3, Info, Download, Printer, Search, ChevronDown, Check, Save, RotateCcw
} from 'lucide-react';
import SearchableSelect from '../../../../components/SearchableSelect';
import Button from '../../../../components/ui/Button';

const TABS = [
  { label: 'ADMISSION', path: '/student/add' },
  { label: 'QUICK ADMISSION', path: '/student/quick-add' },
  { label: 'STUDENT LIST', path: '/student/list' },
  { label: 'FAMILY', path: '/student/family' },
];

const DOCUMENT_TYPES = ['Birth Certificate', 'Transfer Certificate', 'Character Certificate', 'Mark Sheet', 'Other'];

const provinceOptions = NEPAL_PROVINCES.map(province => ({ value: province, label: province }));

const getDistrictOptions = (province) => {
  const provinceData = province && NEPAL_DATA[province];
  if (!provinceData || typeof provinceData !== 'object') return [];
  return Object.keys(provinceData).map(district => ({ value: district, label: district }));
};

const getLocalLevelOptions = (province, district) => {
  const provinceData = province && NEPAL_DATA[province];
  if (!provinceData || typeof provinceData !== 'object') return [];
  if (!district) return [];

  const localLevelMap = provinceData[district];
  if (!localLevelMap || typeof localLevelMap !== 'object') return [];

  return Object.keys(localLevelMap)
    .map(name => name.trim())
    .filter(Boolean)
    .map(level => ({ value: level, label: level }));
};

const getWardOptions = (province, district, municipality) => {
  const provinceData = province && NEPAL_DATA[province];
  if (!provinceData || typeof provinceData !== 'object') return [];
  if (!district || !municipality) return [];

  const municipalityData = provinceData[district];
  if (!municipalityData || typeof municipalityData !== 'object') return [];

  const wardList = municipalityData[municipality];
  if (!Array.isArray(wardList)) return [];

  return wardList
    .map(ward => String(ward).trim())
    .filter(Boolean)
    .map(ward => ({ value: ward, label: ward }));
};

const AddStudentPage = () => {
  const { classes, sections: allSections, assignedSections, academicYears, boards, studentCategories, otherCategories } = useSchedule();

  const studentTypes = (studentCategories || []).filter(c => c.category_type === 'STUDENT_TYPE').map(c => c.name);
  const mediums = (studentCategories || []).filter(c => c.category_type === 'MEDIUM').map(c => c.name);
  const houseNames = (studentCategories || []).filter(c => c.category_type === 'HOUSE_NAME').map(c => c.name);
  const houseDresses = (studentCategories || []).filter(c => c.category_type === 'HOUSE_DRESS').map(c => c.name);
  const boardNames = (boards || []).map(b => b.board_name);
  const years = (academicYears || []).map(y => y.year_name);
  const activeYear = (academicYears || []).find(y => y.is_running || y.is_active)?.year_name || years[years.length - 1] || '';

  // Other category dropdowns (sorted by order_no)
  const castOptions = (otherCategories || [])
    .filter(c => c.category_type === 'CASTE')
    .sort((a, b) => (parseInt(a.order_no) || 99) - (parseInt(b.order_no) || 99))
    .map(c => c.name);
  const religionOptions = (otherCategories || [])
    .filter(c => c.category_type === 'RELIGION')
    .sort((a, b) => (parseInt(a.order_no) || 99) - (parseInt(b.order_no) || 99))
    .map(c => c.name);
  const nationalityOptions = (otherCategories || [])
    .filter(c => c.category_type === 'NATIONALITY')
    .sort((a, b) => (parseInt(a.order_no) || 99) - (parseInt(b.order_no) || 99))
    .map(c => c.name);
  const motherTongueOptions = (otherCategories || [])
    .filter(c => c.category_type === 'MOTHER_TONGUE')
    .sort((a, b) => (parseInt(a.order_no) || 99) - (parseInt(b.order_no) || 99))
    .map(c => c.name);
  const defaultNationality = nationalityOptions[0] || 'Nepali';

  const location = useLocation();
  const navigate = useNavigate();
  const currentPath = location.pathname;

  // Global State
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(false);

  const editStudentId = location.state?.editStudentId;
  const [isEditing, setIsEditing] = useState(!!editStudentId);

  // Form State
  const emptyForm = {
    id: '',
    registration_no: '',
    first_name: '',
    middle_name: '',
    last_name: '',
    first_name_nep: '',
    middle_name_nep: '',
    last_name_nep: '',
    gender: 'Male',
    contact_no: '',
    email: '',
    class_id: '',
    section_id: '',
    roll_no: '',
    admit_date: new NepaliDate().format('YYYY-MM-DD'),
    dob_bs: '',
    dob_ad: '',
    religion: '',
    janajati_status: false,
    caste: '',
    nationality: defaultNationality,
    blood_group: '',
    mother_tongue: '',
    height: '',
    weight: '',
    aim: '',
    physical_disability: false,
    birth_cert_no: '',
    citizenship_no: '',
    national_id_no: '',
    enquiry_no: '',
    referral_code: '',
    remarks: '',
    academic_year: activeYear,
    is_new_student: true,
    student_type: '',
    medium: '',
    house_name: '',
    house_dress: '',
    transport_point: '',
    boarders_type: '',
    board_name: '',
    board_reg_no: '',
    enroll_no: '0',
    rfid_card_no: '0',
    ems_id: '',
    ledger_pana_no: '',
    first_admission_class: '',
    father_name: '',
    father_profession: '',
    father_contact: '',
    father_email: '',
    father_income: '0',
    mother_name: '',
    mother_profession: '',
    mother_contact: '',
    mother_email: '',
    mother_income: '0',
    family_type: 'Nuclear',
    guardian_type: 'Other',
    guardian_name: '',
    guardian_relation: '',
    guardian_profession: '',
    guardian_contact: '',
    guardian_email: '',
    guardian_address: '',
    donor_name: '',
    perm_address: '',
    perm_province: '',
    perm_district: '',
    perm_local_level: '',
    perm_ward: '0',
    perm_street: '',
    perm_house_no: '',
    curr_address: '',
    curr_province: '',
    curr_district: '',
    curr_local_level: '',
    curr_ward: '0',
    curr_street: '',
    curr_house_no: '',
    curr_country: 'Nepal',
    passout_class: '',
    passout_symbol_no: '',
    passout_gpa: '',
    passout_grade: '',
    passout_remarks: '',
    status: 'active'
  };

  const [form, setForm] = useState(emptyForm);
  const [siblings, setSiblings] = useState([]);
  const [academicHistory, setAcademicHistory] = useState([]);
  const [attachments, setAttachments] = useState([]);
  const [docPhotos, setDocPhotos] = useState({ citizenshipFront: null, citizenshipBack: null, nationalId: null });
  const [sameAsPerm, setSameAsPerm] = useState(false);

  // Temporary states for table top-row inputs
  const [tempSiblingClassId, setTempSiblingClassId] = useState('');
  const [tempSibling, setTempSibling] = useState({ class_sec: '', name: '', relation: '', remarks: '' });
  const [tempAcademic, setTempAcademic] = useState({
    class_name: '', level: '', university: '', exam: '', passout_year: '',
    symbol_no: '', marks_obtained: '0', percentage: '0', division: '',
    gpa: '0', school_college: ''
  });
  const [tempDoc, setTempDoc] = useState({ type: '', file: null, fileName: '', description: '' });

  // File Previews
  const [previews, setPreviews] = useState({ photo: null, signature: null, guardian_photo: null });
  const [files, setFiles] = useState({ photo: null, signature: null, guardian_photo: null });
  const [formConfig, setFormConfig] = useState({});
  const [photoModal, setPhotoModal] = useState(false);
  const [alertConfig, setAlertConfig] = useState({
    show: false, title: '', message: '', type: 'info',
    onConfirm: null, confirmText: 'Okay', showCancel: false
  });
  const photoInputRef = useRef(null);

  // Guardian Details Synchronization
  useEffect(() => {
    if (form.guardian_type === 'Father') {
      setForm(prev => ({
        ...prev,
        guardian_name: prev.father_name || '',
        guardian_profession: prev.father_profession || '',
        guardian_contact: prev.father_contact || '',
        guardian_email: prev.father_email || '',
        guardian_relation: 'Father'
      }));
    } else if (form.guardian_type === 'Mother') {
      setForm(prev => ({
        ...prev,
        guardian_name: prev.mother_name || '',
        guardian_profession: prev.mother_profession || '',
        guardian_contact: prev.mother_contact || '',
        guardian_email: prev.mother_email || '',
        guardian_relation: 'Mother'
      }));
    }
  }, [
    form.guardian_type,
    form.father_name, form.father_profession, form.father_contact, form.father_email,
    form.mother_name, form.mother_profession, form.mother_contact, form.mother_email
  ]);

  // Address Synchronization
  useEffect(() => {
    if (sameAsPerm) {
      setForm(prev => ({
        ...prev,
        curr_country: 'Nepal',
        curr_address: prev.perm_address,
        curr_province: prev.perm_province,
        curr_district: prev.perm_district,
        curr_local_level: prev.perm_local_level,
        curr_ward: prev.perm_ward,
        curr_street: prev.perm_street,
        curr_house_no: prev.perm_house_no,
      }));
    }
  }, [
    sameAsPerm, form.perm_address, form.perm_province, form.perm_district,
    form.perm_local_level, form.perm_ward, form.perm_street, form.perm_house_no
  ]);

  // Fetch Data
  useEffect(() => {
    // Fetch next IDs only if we're not editing
    if (!editStudentId) {
      // 1. Try to get Last ID from localStorage for immediate visibility
      const lastId = localStorage.getItem('last_student_system_id');
      if (!form.id) {
        const nextId = lastId ? parseInt(lastId) + 1 : 1;
        setForm(prev => ({ ...prev, id: nextId, registration_no: String(nextId) }));
      }

      const syncIds = async () => {
        const res = await fetchNextIds();
        if (res) {
          setForm(prev => ({
            ...prev,
            id: res.nextSystemId,
            registration_no: res.nextAdmissionNo
          }));
          localStorage.setItem('last_student_system_id', res.nextSystemId - 1);
        }
      };
      syncIds();
    } else {
      // Edit mode logic
      const loadStudent = async () => {
        setLoading(true);
        try {
          const token = localStorage.getItem('erp_token');
          const res = await fetch(`${API_URL}/api/students/${editStudentId}`, {
            headers: { 'Authorization': `Bearer ${token}` }
          });
          if (res.ok) {
        window.dispatchEvent(new Event('erp_data_changed'));
            const data = await res.json();
            setIsEditing(true);

            // Populate form with normalized data types (ID strings)
            setForm({
              ...data,
              class_id: data.class_id?.toString() || '',
              section_id: data.section_id?.toString() || '',
              academic_year: data.academic_year?.toString() || '',
              // Use raw filenames for saving back, but set previews
              photo: data.photo_raw,
              signature: data.signature_raw,
              guardian_photo: data.guardian_photo_raw
            });

            setPreviews({
              photo: data.photo,
              signature: data.signature,
              guardian_photo: data.guardian_photo
            });

            // Ensure tables are cleared and filtered to prevent duplication
            const validSiblings = (data.siblings || []).filter(s => s.sibling_name || s.name);
            const validHistory = (data.academicHistory || []).filter(h => h.class_name);

            setSiblings(validSiblings);
            setAcademicHistory(validHistory);
          }
        } catch (err) {
          console.error("Failed to load student for edit", err);
        } finally {
          setLoading(false);
        }
      };
      loadStudent();
    }

    const fetchAllStudents = async () => {
      try {
        const token = localStorage.getItem('erp_token');
        const res = await fetch(`${API_URL}/api/students`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) {
        window.dispatchEvent(new Event('erp_data_changed'));
          const data = await res.json();
          setStudents(data);
        }
      } catch (err) {
        console.error("Failed to fetch all students for linking", err);
      }
    };
    fetchAllStudents();

    fetchFormConfig();
  }, [editStudentId]);

  // Sync Roll No when class/section changes
  useEffect(() => {
    // Only fetch next roll no if NOT editing OR if we explicitly want to reset it
    if (!editStudentId && !isEditing && form.class_id && form.section_id) {
      fetchNextRollNo(form.class_id, form.section_id);
    }
  }, [form.class_id, form.section_id, isEditing, editStudentId]);

  const fetchFormConfig = async () => {
    try {
      const token = localStorage.getItem('erp_token');
      const res = await fetch(`${API_URL}/api/config/form/student_admission`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setFormConfig(data.fields || {});
      }
    } catch (err) {
      console.error("Failed to fetch form configuration:", err);
    }
  };

  // Removed local fetchStudents as responsibility moved to ViewStudentList


  const handleInputChange = (field, value) => {
    setForm(prev => {
      const updated = { ...prev, [field]: value };

      if (field === 'perm_province') {
        updated.perm_district = '';
        updated.perm_local_level = '';
        updated.perm_ward = '';
      }
      if (field === 'perm_district') {
        updated.perm_local_level = '';
        updated.perm_ward = '';
      }
      if (field === 'perm_local_level') {
        updated.perm_ward = '';
      }
      if (field === 'curr_province') {
        updated.curr_district = '';
        updated.curr_local_level = '';
        updated.curr_ward = '';
      }
      if (field === 'curr_district') {
        updated.curr_local_level = '';
        updated.curr_ward = '';
      }
      if (field === 'curr_local_level') {
        updated.curr_ward = '';
      }

      // Auto BS<->AD conversion for DOB
      try {
        if (field === 'dob_bs' && value && value.length >= 8) {
          const parts = value.split(/[-/]/).filter(Boolean);
          if (parts.length === 3) {
            const nd = new NepaliDate(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
            const ad = nd.toJsDate();
            if (!isNaN(ad.getTime())) {
              const pad = (n) => n.toString().padStart(2, '0');
              updated.dob_ad = `${ad.getFullYear()}-${pad(ad.getMonth() + 1)}-${pad(ad.getDate())}`;
            }
          }
        } else if (field === 'dob_ad' && value) {
          const [adY, adM, adD] = value.split('-').map(Number);
          const ad = new Date(adY, adM - 1, adD);
          if (!isNaN(ad.getTime())) {
            const nd = NepaliDate.fromAD(ad);
            const mm = String(nd.getMonth() + 1).padStart(2, '0');
            const dd = String(nd.getDate()).padStart(2, '0');
            updated.dob_bs = `${nd.getYear()}-${mm}-${dd}`;
          }
        }
      } catch (e) { /* conversion failed */ }
      return updated;
    });
  };

  const handleFileChange = (field, e) => {
    const file = e.target.files[0];
    if (file) {
      setFiles(prev => ({ ...prev, [field]: file }));
      setPreviews(prev => ({ ...prev, [field]: URL.createObjectURL(file) }));
    }
  };

  const handleReset = () => {
    setAlertConfig({
      show: true,
      title: 'Confirm Reset',
      message: 'Are you sure you want to clear all form data? This action cannot be undone.',
      type: 'danger',
      confirmText: 'Yes, Reset',
      showCancel: true,
      onConfirm: () => {
        setForm(emptyForm);
        setSiblings([]);
        setAcademicHistory([]);
        setPreviews({ photo: null, signature: null, guardian_photo: null });
        setFiles({ photo: null, signature: null, guardian_photo: null });
        setPhotoModal(false);

        // Refresh IDs
        const refresh = async () => {
          const res = await fetchNextIds();
          if (res) {
            setForm(prev => ({
              ...prev,
              id: res.nextSystemId,
              registration_no: res.nextAdmissionNo
            }));
          }
        };
        refresh();
      }
    });
  };

  const removePhoto = () => {
    setAlertConfig({
      show: true,
      title: 'Remove Photo?',
      message: 'Are you sure you want to remove the student photo?',
      type: 'warning',
      confirmText: 'Yes, Remove',
      showCancel: true,
      onConfirm: () => {
        setPreviews(prev => ({ ...prev, photo: null }));
        setFiles(prev => ({ ...prev, photo: null }));
        setPhotoModal(false);
      }
    });
  };

  const fetchNextIds = async () => {
    try {
      const token = localStorage.getItem('erp_token');
      const res = await fetch(`${API_URL}/api/students/next-ids`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        window.dispatchEvent(new Event('erp_data_changed'));
        return await res.json();
      }
    } catch (err) {
      console.error("Failed to fetch next IDs:", err);
    }
    return null;
  };

  const fetchNextRollNo = async (classId, sectionId) => {
    if (!classId || !sectionId) return;
    try {
      const token = localStorage.getItem('erp_token');
      const res = await fetch(`${API_URL}/api/students/next-roll-no?classId=${classId}&sectionId=${sectionId}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        window.dispatchEvent(new Event('erp_data_changed'));
        const data = await res.json();
        setForm(prev => ({ ...prev, roll_no: data.nextRollNo }));
      }
    } catch (err) {
      console.error("Failed to fetch next roll number:", err);
    }
  };

  const handleSave = async (status) => {
    // 1. Dynamic Mandatory Field Validation
    const requiredFields = Object.keys(formConfig)
      .filter(key => formConfig[key] && formConfig[key].is_mandatory && formConfig[key].is_visible)
      .map(key => ({
        key,
        label: formConfig[key].label_en || key
      }));

    // Fallback/Force-required fields if not in config
    if (requiredFields.length === 0) {
      requiredFields.push({ key: 'first_name', label: 'First Name' });
      requiredFields.push({ key: 'last_name', label: 'Last Name' });
    }

    const missing = requiredFields.filter(f => !form[f.key]);
    if (missing.length > 0) {
      setAlertConfig({
        show: true,
        title: 'Validation Error',
        message: `The following mandatory fields are required:\n${missing.map(m => `• ${m.label}`).join('\n')}`,
        type: 'warning',
        confirmText: 'Okay',
        showCancel: false
      });
      return;
    }

    try {
      setLoading(true);
      let updatedForm = { ...form, status };

      // If saving as active (and not editing an existing active student), assign IDs
      if (status === 'active' && !form.registration_no) {
        const ids = await fetchNextIds();
        if (ids) {
          updatedForm.registration_no = ids.nextAdmissionNo;
          // We'll let the backend use insertId for id, or if it's a draft, we send updatedForm.id
        }
      }

      // Keys that should NOT be appended from the form object:
      // - siblings/academicHistory: handled below via JSON.stringify
      // - photo/signature/guardian_photo URL keys: handled via files above
      // - photo_raw/signature_raw/guardian_photo_raw: internal tracking only
      // - section_name/class_name: display-only fields from the API join
      const SKIP_FORM_KEYS = new Set([
        'siblings', 'academicHistory',
        'photo_raw', 'signature_raw', 'guardian_photo_raw',
        'section_name', 'class_name'
      ]);

      const formData = new FormData();
      Object.keys(updatedForm).forEach(key => {
        if (SKIP_FORM_KEYS.has(key)) return;
        const val = updatedForm[key];
        // Skip arrays and objects – they must be serialized explicitly
        if (Array.isArray(val) || (val !== null && typeof val === 'object')) return;
        if (val !== null && val !== undefined) {
          formData.append(key, val);
        }
      });

      // Filter out completely empty rows before stringifying
      const filteredSiblings = siblings.filter(s => s && s.name && s.name.trim() !== '');
      const filteredHistory = academicHistory.filter(h => h && h.class_name && h.class_name.trim() !== '');

      formData.append('siblings', JSON.stringify(filteredSiblings));
      formData.append('academicHistory', JSON.stringify(filteredHistory));

      if (files.photo) formData.append('photo', files.photo);
      if (files.signature) formData.append('signature', files.signature);
      if (files.guardian_photo) formData.append('guardian_photo', files.guardian_photo);

      formData.append('isEdit', isEditing ? 'true' : 'false');

      const token = localStorage.getItem('erp_token');
      const res = await fetch(`${API_URL}/api/students`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
        body: formData
      });

      if (res.ok) {
        window.dispatchEvent(new Event('erp_data_changed'));
        setAlertConfig({
          title: isEditing ? 'Updated!' : 'Success!',
          message: isEditing
            ? "Student details updated successfully."
            : (status === 'active' ? "Student registration completed successfully." : "Student saved as Draft."),
          type: 'success',
          confirmText: 'Okay',
          showCancel: false
        });

        if (!isEditing) {
          const currentId = parseInt(form.id);
          // Record successful ID locally
          if (currentId) localStorage.setItem('last_student_system_id', currentId);

          const nextLocalId = (currentId || 0) + 1;

          setForm({
            ...initialForm,
            id: nextLocalId,
            registration_no: String(nextLocalId),
            admit_date: '2083-01-06',
            academic_year: '2083',
            roll_no: ''
          });

          setSiblings([]);
          setAcademicHistory([]);
          setPreviews({ photo: null, signature: null, guardian_photo: null });
          setFiles({ photo: null, signature: null, guardian_photo: null });

          // Refresh IDs from server for absolute certainty
          const refreshIds = async () => {
            const res = await fetchNextIds();
            if (res) {
              setForm(prev => ({
                ...prev,
                id: res.nextSystemId,
                registration_no: res.nextAdmissionNo
              }));
              localStorage.setItem('last_student_system_id', res.nextSystemId - 1);
            }
          };
          refreshIds();
        }

        navigate(status === 'active' ? '/student/list' : '/student/draft');
      } else {
        const errData = await res.json();
        setAlertConfig({ show: true, title: 'Error', message: errData.error || 'Failed to save student', type: 'warning' });
      }
    } catch (err) {
      setAlertConfig({ show: true, title: 'Error', message: 'Failed to connect to cloud server', type: 'warning' });
    } finally {
      setLoading(false);
    }
  };

  const handleEditDraft = async (draft) => {
    // Navigate to admission tab and populate form
    setForm({ ...draft, status: 'active' });
    // Fetch IDs for active admission
    const ids = await fetchNextIds();
    if (ids) {
      setForm(prev => ({
        ...prev,
        registration_no: ids.nextAdmissionNo,
        id: draft.id // Keep the same DB ID but move to active
      }));
    }
    // Populate file previews if URLs exist
    setPreviews({
      photo: draft.photo,
      signature: draft.signature,
      guardian_photo: draft.guardian_photo
    });
    // For siblings/history, we'd ideally fetch them too, 
    // but for now setting them empty or if they are in the draft object
    setSiblings(draft.siblings || []);
    setAcademicHistory(draft.academicHistory || []);

    navigate('/student/add');
  };

  const addSibling = () => {
    if (!tempSibling.name) {
      setAlertConfig({
        show: true, title: 'Missing Info', message: 'Please enter a name for the sibling.', type: 'warning'
      });
      return;
    }
    setSiblings([...siblings, { ...tempSibling }]);
    setTempSibling({ class_sec: '', name: '', relation: '', remarks: '', sibling_student_id: null });
    setTempSiblingClassId('');
  };

  const removeSibling = (idx) => {
    setAlertConfig({
      show: true,
      title: 'Remove Sibling?',
      message: 'Are you sure you want to remove this sibling record?',
      type: 'danger',
      confirmText: 'Yes, Remove',
      showCancel: true,
      onConfirm: () => setSiblings(siblings.filter((_, i) => i !== idx))
    });
  };

  const updateSibling = (idx, field, val) => {
    const fresh = [...siblings];
    fresh[idx][field] = val;
    setSiblings(fresh);
  };

  const addAcademic = () => {
    if (!tempAcademic.class_name || !tempAcademic.school_college) {
      setAlertConfig({
        show: true, title: 'Incomplete Entry', message: 'Class/Name and School/College are mandatory for academic history.', type: 'warning'
      });
      return;
    }
    setAcademicHistory([...academicHistory, { ...tempAcademic }]);
    setTempAcademic({
      class_name: '', level: '', university: '', exam: '', passout_year: '',
      symbol_no: '', marks_obtained: '0', percentage: '0', division: '',
      gpa: '0', school_college: ''
    });
  };

  const removeAcademic = (idx) => {
    setAlertConfig({
      show: true,
      title: 'Remove Record?',
      message: 'Are you sure you want to remove this academic history entry?',
      type: 'danger',
      confirmText: 'Remove',
      showCancel: true,
      onConfirm: () => setAcademicHistory(academicHistory.filter((_, i) => i !== idx))
    });
  };

  const updateAcademic = (idx, field, val) => {
    const fresh = [...academicHistory];
    fresh[idx][field] = val;
    setAcademicHistory(fresh);
  };

  const addAttachment = () => {
    if (!tempDoc.type || !tempDoc.file) {
      setAlertConfig({ show: true, title: 'Missing File', message: 'Please select document type and file', type: 'warning' });
      return;
    }
    setAttachments([...attachments, { ...tempDoc, id: Date.now() }]);
    setTempDoc({ type: '', file: null, fileName: '', description: '' });
  };

  const removeAttachment = (id) => {
    setAlertConfig({
      show: true,
      title: 'Delete Attachment?',
      message: 'Are you sure you want to delete this document?',
      type: 'danger',
      confirmText: 'Yes, Delete',
      showCancel: true,
      onConfirm: () => setAttachments(attachments.filter(a => a.id !== id))
    });
  };

  const handleDocFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setTempDoc(prev => ({ ...prev, file, fileName: file.name }));
    }
  };

  const handleSameAsPerm = (checked) => {
    setSameAsPerm(checked);
  };



  // Dynamic Field Helper
  const getFieldLabel = (key, defaultText) => {
    const cfg = formConfig[key];
    if (!cfg) return defaultText;

    // If both labels exist, show them combined for clarity
    if (cfg.label_en && cfg.label_nep) {
      return (
        <>
          {cfg.label_en} <span className="nepali-sub">({cfg.label_nep})</span>
          {cfg.is_mandatory && <span className="req">*</span>}
        </>
      );
    }
    return (
      <>
        {cfg.label_en || cfg.label_nep || defaultText}
        {cfg.is_mandatory && <span className="req">*</span>}
      </>
    );
  };

  const isVisible = (key) => {
    if (!formConfig[key]) return true; // Default to visible
    return formConfig[key].is_visible;
  };

  // UI RENDERING
  return (
    <div className="module-container">
      <TabNavigation tabs={TABS} />

      <div className="form-section">

        <div className="form-photo-wrap" style={{ padding: '0 16px' }}>
          {/* ── Main Form Content (LEFT) ── */}
          <div className="form-main-content">

            {/* ═══════════════ STUDENT INFORMATION ═══════════════ */}
            <div className="sec-div">Student Information</div>
            <div className="form-section-container">
              {/* Row: SystemId, AdmissionNo, AdmitDate */}
              <div className="grid-3">
                <div className="form-group">
                  <label>System ID (Student ID)</label>
                  <input
                    type="text"
                    value={form.id || ''}
                    onChange={e => !isEditing && handleInputChange('id', e.target.value)}
                    readOnly={isEditing}
                    className={isEditing ? 'readonly-input' : ''}
                    title={!isEditing ? "Click to manually change if needed" : "System ID cannot be changed in edit mode"}
                  />
                </div>
                <div className="form-group">
                  <label>Admission No / Regd. No <span className="req">*</span></label>
                  <input
                    type="text"
                    value={form.registration_no || ''}
                    onChange={e => !isEditing && handleInputChange('registration_no', e.target.value)}
                    readOnly={isEditing}
                    className={isEditing ? 'readonly-input' : ''}
                    title={!isEditing ? "Click to manually change if needed" : "Admission No cannot be changed in edit mode"}
                  />
                </div>
                <div className="form-group"><label>Admit Date</label><NepaliDatePicker value={form.admit_date} onChange={v => handleInputChange('admit_date', v)} /></div>
              </div>

              {/* Row: First, Middle, Last Name (English) */}
              <div className="grid-3" style={{ marginTop: '12px' }}>
                {isVisible('first_name') && <div className="form-group"><label>{getFieldLabel('first_name', 'First Name')}</label><input type="text" placeholder="First name" value={form.first_name} onChange={e => handleInputChange('first_name', e.target.value)} /></div>}
                {isVisible('middle_name') && <div className="form-group"><label>{getFieldLabel('middle_name', 'Middle Name')}</label><input type="text" placeholder="Middle name" value={form.middle_name} onChange={e => handleInputChange('middle_name', e.target.value)} /></div>}
                {isVisible('last_name') && <div className="form-group"><label>{getFieldLabel('last_name', 'Last Name')}</label><input type="text" placeholder="Last name" value={form.last_name} onChange={e => handleInputChange('last_name', e.target.value)} /></div>}
              </div>

              {/* Row: Nepali Names */}
              <div className="grid-3" style={{ marginTop: '12px' }}>
                {isVisible('first_name_nep') && <div className="form-group"><label>{getFieldLabel('first_name_nep', 'पहिलो नाम')}</label><NepaliTransliterationInput value={form.first_name_nep} onChange={v => handleInputChange('first_name_nep', v)} placeholder="पहिलो नाम" className="ne-font" /></div>}
                {isVisible('middle_name_nep') && <div className="form-group"><label>{getFieldLabel('middle_name_nep', 'बीचको नाम')}</label><NepaliTransliterationInput value={form.middle_name_nep} onChange={v => handleInputChange('middle_name_nep', v)} placeholder="बीचको नाम" className="ne-font" /></div>}
                {isVisible('last_name_nep') && <div className="form-group"><label>{getFieldLabel('last_name_nep', 'थर')}</label><NepaliTransliterationInput value={form.last_name_nep} onChange={v => handleInputChange('last_name_nep', v)} placeholder="थर" className="ne-font" /></div>}
              </div>

              {/* Row: Gender, DOB BS, DOB AD, Religion */}
              <div className="grid-4" style={{ marginTop: '12px' }}>
                {isVisible('gender') && (
                  <div className="form-group"><label>{getFieldLabel('gender', 'Gender')}</label>
                    <SearchableSelect
                      options={['Male', 'Female', 'Other']}
                      value={form.gender}
                      onChange={v => handleInputChange('gender', v)}
                    />
                  </div>
                )}
                {isVisible('dob_bs') && <div className="form-group"><label>{getFieldLabel('dob_bs', 'DOB (BS)')}</label><NepaliDatePicker value={form.dob_bs} onChange={v => handleInputChange('dob_bs', v)} /></div>}
                {isVisible('dob_ad') && <div className="form-group"><label>{getFieldLabel('dob_ad', 'DOB (AD)')}</label><input type="date" value={form.dob_ad} onChange={e => handleInputChange('dob_ad', e.target.value)} /></div>}
                {isVisible('religion') && <div className="form-group"><label>{getFieldLabel('religion', 'Religion')}</label><SearchableSelect options={religionOptions} value={form.religion} onChange={v => handleInputChange('religion', v)} placeholder="Select Religion" /></div>}
              </div>

              {/* Janajati Checkbox */}
              {isVisible('janajati_status') && (
                <label className="form-check" style={{ marginTop: '8px', marginBottom: '8px' }}>
                  <input type="checkbox" checked={form.janajati_status} onChange={e => handleInputChange('janajati_status', e.target.checked)} />
                  <span style={{ fontSize: '12px' }}>{getFieldLabel('janajati_status', 'Is Educationally Disadvantaged Janajati ?')}</span>
                </label>
              )}

              {/* Row: Caste, Nationality, Blood Group */}
              <div className="grid-3">
                {isVisible('caste') && (
                  <div className="form-group"><label>{getFieldLabel('caste', 'Caste / Ethnicity')}</label>
                    <SearchableSelect
                      options={castOptions}
                      value={form.caste}
                      onChange={v => handleInputChange('caste', v)}
                      placeholder="Select Caste"

                    />
                  </div>
                )}
                {isVisible('nationality') && <div className="form-group"><label>{getFieldLabel('nationality', 'Nationality')}</label><SearchableSelect options={nationalityOptions} value={form.nationality || defaultNationality} onChange={v => handleInputChange('nationality', v)} placeholder="Select Nationality" /></div>}
                {isVisible('blood_group') && <div className="form-group"><label>{getFieldLabel('blood_group', 'Blood Group')}</label><input type="text" placeholder="A+, B-, etc" value={form.blood_group} onChange={e => handleInputChange('blood_group', e.target.value)} /></div>}
              </div>

              {/* Row: Contact, Email, Mother Tongue */}
              <div className="grid-3" style={{ marginTop: '12px' }}>
                {isVisible('contact_no') && <div className="form-group"><label>{getFieldLabel('contact_no', 'Contact No.')}</label><input type="text" value={form.contact_no} onChange={e => handleInputChange('contact_no', e.target.value)} /></div>}
                {isVisible('email') && <div className="form-group"><label>{getFieldLabel('email', 'Email')}</label><input type="email" placeholder="email@example.com" value={form.email} onChange={e => handleInputChange('email', e.target.value)} /></div>}
                {isVisible('mother_tongue') && <div className="form-group"><label>{getFieldLabel('mother_tongue', 'Mother Tongue')}</label><SearchableSelect options={motherTongueOptions} value={form.mother_tongue} onChange={v => handleInputChange('mother_tongue', v)} placeholder="Select Mother Tongue" /></div>}
              </div>

              {/* Row: Height, Weight, Aim */}
              <div className="grid-3" style={{ marginTop: '12px' }}>
                {isVisible('height') && <div className="form-group"><label>{getFieldLabel('height', 'Height (Feet/Inch)')}</label><input type="text" placeholder="5'10&quot;" value={form.height} onChange={e => handleInputChange('height', e.target.value)} /></div>}
                {isVisible('weight') && <div className="form-group"><label>{getFieldLabel('weight', 'Weight (Kg)')}</label><input type="text" placeholder="Weight" value={form.weight} onChange={e => handleInputChange('weight', e.target.value)} /></div>}
                {isVisible('aim') && <div className="form-group"><label>{getFieldLabel('aim', 'Aim')}</label><input type="text" placeholder="Career aim" value={form.aim} onChange={e => handleInputChange('aim', e.target.value)} /></div>}
              </div>

              {/* Physical Disability Checkbox */}
              {isVisible('physical_disability') && (
                <label className="form-check" style={{ marginTop: '8px', marginBottom: '8px' }}>
                  <input type="checkbox" checked={form.physical_disability} onChange={e => handleInputChange('physical_disability', e.target.checked)} />
                  <span style={{ fontSize: '12px' }}>{getFieldLabel('physical_disability', 'Is Physical Disability ?')}</span>
                </label>
              )}

              {/* Row: Birth Cert, Citizenship, National ID */}
              <div className="grid-3">
                {isVisible('birth_cert_no') && <div className="form-group"><label>{getFieldLabel('birth_cert_no', 'Birth Certificate No.')}</label><input type="text" value={form.birth_cert_no} onChange={e => handleInputChange('birth_cert_no', e.target.value)} /></div>}
                {isVisible('citizenship_no') && <div className="form-group"><label>{getFieldLabel('citizenship_no', 'Citizenship No.')}</label><input type="text" value={form.citizenship_no} onChange={e => handleInputChange('citizenship_no', e.target.value)} /></div>}
                {isVisible('national_id_no') && <div className="form-group"><label>{getFieldLabel('national_id_no', 'National Id No.')}</label><input type="text" value={form.national_id_no} onChange={e => handleInputChange('national_id_no', e.target.value)} /></div>}
              </div>

              {/* Row: Enquiry No, Referral Code */}
              <div className="grid-2" style={{ marginTop: '12px' }}>
                {isVisible('enquiry_no') && <div className="form-group"><label>{getFieldLabel('enquiry_no', 'Enquiry/Registration No.')}</label><input type="text" value={form.enquiry_no} onChange={e => handleInputChange('enquiry_no', e.target.value)} /></div>}
                {isVisible('referral_code') && <div className="form-group"><label>{getFieldLabel('referral_code', 'Referral Code')}</label><input type="text" value={form.referral_code} onChange={e => handleInputChange('referral_code', e.target.value)} /></div>}
              </div>

              {/* Remarks */}
              {isVisible('remarks') && (
                <div className="form-group" style={{ marginTop: '12px' }}>
                  <label>{getFieldLabel('remarks', 'Remarks')}</label>
                  <textarea rows="2" value={form.remarks} onChange={e => handleInputChange('remarks', e.target.value)} />
                </div>
              )}
            </div>

            {/* ═══════════════ ACADEMIC DETAILS ═══════════════ */}
            <div className="sec-div">Academic Details</div>
            <div className="form-section-container">
              {/* Row: Class, Section, Roll No, Academic Year */}
              <div className="grid-4">
                {isVisible('class_id') && (
                  <div className="form-group"><label>{getFieldLabel('class_id', 'Class/Program')}</label>
                    <SearchableSelect
                      options={classes.map(c => ({ value: c.id?.toString() || c.name, label: c.name }))}
                      value={form.class_id}
                      onChange={v => handleInputChange('class_id', v)}
                      placeholder="Search Class"
                    />
                  </div>
                )}
                {isVisible('section_id') && (
                  <div className="form-group"><label>{getFieldLabel('section_id', 'Section')}</label>
                    <SearchableSelect
                      options={allSections.map(s => ({ value: s.id.toString(), label: s.name || s.section_name }))}
                      value={form.section_id}
                      onChange={v => handleInputChange('section_id', v)}
                      placeholder="Search Section"
                    />
                  </div>
                )}
                {isVisible('roll_no') && <div className="form-group"><label>{getFieldLabel('roll_no', 'Roll No.')}</label><input type="text" value={form.roll_no} onChange={e => handleInputChange('roll_no', e.target.value)} /></div>}
                {isVisible('academic_year') && (
                  <div className="form-group"><label>{getFieldLabel('academic_year', 'Academic Year')}</label>
                    <SearchableSelect
                      options={years}
                      value={form.academic_year}
                      onChange={v => handleInputChange('academic_year', v)}
                    />
                  </div>
                )}
              </div>

              {/* New Student Checkbox */}
              {isVisible('is_new_student') && (
                <label className="form-check" style={{ marginTop: '8px', marginBottom: '8px' }}>
                  <input type="checkbox" checked={form.is_new_student} onChange={e => handleInputChange('is_new_student', e.target.checked)} />
                  <span style={{ fontSize: '12px' }}>{getFieldLabel('is_new_student', 'Is New Student?')}</span>
                </label>
              )}

              {/* Row: Student Type, Medium, House Name, House Dress */}
              <div className="grid-4">
                {isVisible('student_type') && (
                  <div className="form-group"><label>{getFieldLabel('student_type', 'Student Type')}</label>
                    <SearchableSelect
                      options={studentTypes}
                      value={form.student_type}
                      onChange={v => handleInputChange('student_type', v)}
                    />
                  </div>
                )}
                {isVisible('medium') && (
                  <div className="form-group"><label>{getFieldLabel('medium', 'Medium')}</label>
                    <SearchableSelect
                      options={mediums}
                      value={form.medium}
                      onChange={v => handleInputChange('medium', v)}
                    />
                  </div>
                )}
                {isVisible('house_name') && (
                  <div className="form-group"><label>{getFieldLabel('house_name', 'House Name')}</label>
                    <SearchableSelect
                      options={houseNames}
                      value={form.house_name}
                      onChange={v => handleInputChange('house_name', v)}
                      placeholder="Search House"
                    />
                  </div>
                )}
                {isVisible('house_dress') && (
                  <div className="form-group"><label>{getFieldLabel('house_dress', 'House Dress')}</label>
                    <SearchableSelect
                      options={houseDresses.filter(d => {
                        const raw = (studentCategories || []).find(c => c.category_type === 'HOUSE_DRESS' && c.name === d);
                        if (!form.house_name) return true;
                        return raw?.parent_name === form.house_name;
                      })}
                      value={form.house_dress}
                      onChange={v => handleInputChange('house_dress', v)}
                      placeholder="Search Dress"
                    />
                  </div>
                )}
              </div>

              {/* Row: Transport, Boarders, Board, Board Reg */}
              <div className="grid-4" style={{ marginTop: '12px' }}>
                {isVisible('transport_point') && <div className="form-group"><label>{getFieldLabel('transport_point', 'Transport Point')}</label><input type="text" value={form.transport_point} onChange={e => handleInputChange('transport_point', e.target.value)} /></div>}
                {isVisible('boarders_type') && <div className="form-group"><label>{getFieldLabel('boarders_type', 'Boarders Type')}</label><input type="text" value={form.boarders_type} onChange={e => handleInputChange('boarders_type', e.target.value)} /></div>}
                {isVisible('board_name') && (
                  <div className="form-group"><label>{getFieldLabel('board_name', 'Select Board')}</label>
                    <SearchableSelect
                      options={boardNames}
                      value={form.board_name}
                      onChange={v => handleInputChange('board_name', v)}
                    />
                  </div>
                )}
                {isVisible('board_reg_no') && <div className="form-group"><label>{getFieldLabel('board_reg_no', 'Board Regd. No.')}</label><input type="text" value={form.board_reg_no} onChange={e => handleInputChange('board_reg_no', e.target.value)} /></div>}
              </div>

              {/* Row: Enroll, RFID, EMS, Ledger */}
              <div className="grid-4" style={{ marginTop: '12px' }}>
                {isVisible('enroll_no') && <div className="form-group"><label>{getFieldLabel('enroll_no', 'Enroll No.')}</label><input type="text" value={form.enroll_no} onChange={e => handleInputChange('enroll_no', e.target.value)} /></div>}
                {isVisible('rfid_card_no') && <div className="form-group"><label>{getFieldLabel('rfid_card_no', 'RFID Card No.')}</label><input type="text" value={form.rfid_card_no} onChange={e => handleInputChange('rfid_card_no', e.target.value)} /></div>}
                {isVisible('ems_id') && <div className="form-group"><label>{getFieldLabel('ems_id', 'EMS Id')}</label><input type="text" value={form.ems_id} onChange={e => handleInputChange('ems_id', e.target.value)} /></div>}
                {isVisible('ledger_pana_no') && <div className="form-group"><label>{getFieldLabel('ledger_pana_no', 'Ledger Pana No.')}</label><input type="text" value={form.ledger_pana_no} onChange={e => handleInputChange('ledger_pana_no', e.target.value)} /></div>}
              </div>

              {/* Row: Class of 1st Admission */}
              {isVisible('first_admission_class') && (
                <div className="grid-2" style={{ marginTop: '12px' }}>
                  <div className="form-group"><label>{getFieldLabel('first_admission_class', 'Class Of 1st Admission')}</label>
                    <SearchableSelect
                      options={classes.map(c => ({ value: c.id?.toString() || c.name, label: c.name }))}
                      value={form.first_admission_class}
                      onChange={v => handleInputChange('first_admission_class', v)}
                      placeholder="Search Class"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* ═══════════════ PARENT DETAILS ═══════════════ */}
            <div className="sec-div">Parent Details</div>
            <div className="form-section-container">
              {/* Father */}
              <div className="grid-2" style={{ marginBottom: '12px' }}>
                {isVisible('father_name') && <div className="form-group"><label>{getFieldLabel('father_name', 'Father Name')}</label><input type="text" value={form.father_name} onChange={e => handleInputChange('father_name', e.target.value)} /></div>}
                {isVisible('father_profession') && <div className="form-group"><label>{getFieldLabel('father_profession', 'Profession')}</label><input type="text" value={form.father_profession} onChange={e => handleInputChange('father_profession', e.target.value)} /></div>}
              </div>
              <div className="grid-3">
                {isVisible('father_contact') && <div className="form-group"><label>{getFieldLabel('father_contact', 'Contact')}</label><input type="text" value={form.father_contact} onChange={e => handleInputChange('father_contact', e.target.value)} /></div>}
                {isVisible('father_email') && <div className="form-group"><label>{getFieldLabel('father_email', 'Email')}</label><input type="text" value={form.father_email} onChange={e => handleInputChange('father_email', e.target.value)} /></div>}
                {isVisible('father_income') && <div className="form-group"><label>{getFieldLabel('father_income', 'Annual Income')}</label><input type="text" value={form.father_income} onChange={e => handleInputChange('father_income', e.target.value)} /></div>}
              </div>

              {/* Mother */}
              <div className="grid-2" style={{ marginTop: '16px', marginBottom: '12px' }}>
                {isVisible('mother_name') && <div className="form-group"><label>{getFieldLabel('mother_name', 'Mother Name')}</label><input type="text" value={form.mother_name} onChange={e => handleInputChange('mother_name', e.target.value)} /></div>}
                {isVisible('mother_profession') && <div className="form-group"><label>{getFieldLabel('mother_profession', 'Profession')}</label><input type="text" value={form.mother_profession} onChange={e => handleInputChange('mother_profession', e.target.value)} /></div>}
              </div>
              <div className="grid-3">
                {isVisible('mother_contact') && <div className="form-group"><label>{getFieldLabel('mother_contact', 'Contact')}</label><input type="text" value={form.mother_contact} onChange={e => handleInputChange('mother_contact', e.target.value)} /></div>}
                {isVisible('mother_email') && <div className="form-group"><label>{getFieldLabel('mother_email', 'Email')}</label><input type="text" value={form.mother_email} onChange={e => handleInputChange('mother_email', e.target.value)} /></div>}
                {isVisible('mother_income') && <div className="form-group"><label>{getFieldLabel('mother_income', 'Annual Income')}</label><input type="text" value={form.mother_income} onChange={e => handleInputChange('mother_income', e.target.value)} /></div>}
              </div>

              {/* Family Type */}
              {isVisible('family_type') && (
                <div className="form-group" style={{ marginTop: '12px', marginBottom: '0' }}>
                  <label>{getFieldLabel('family_type', 'Family Type')}</label>
                  <div style={{ display: 'flex', gap: '20px', marginTop: '6px' }}>
                    <label className="form-check" style={{ marginBottom: 0 }}><input type="radio" name="family" checked={form.family_type === 'Nuclear'} onChange={() => handleInputChange('family_type', 'Nuclear')} /> <span style={{ fontSize: '12px' }}>Nuclear Family</span></label>
                    <label className="form-check" style={{ marginBottom: 0 }}><input type="radio" name="family" checked={form.family_type === 'Joint'} onChange={() => handleInputChange('family_type', 'Joint')} /> <span style={{ fontSize: '12px' }}>Joint Family</span></label>
                  </div>
                </div>
              )}
            </div>

            {/* ═══════════════ GUARDIAN DETAILS ═══════════════ */}
            <div className="sec-div">Guardian Details</div>
            <div className="form-section-container">
              <div className="form-photo-wrap" style={{ padding: 0 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  {/* Guardian Is */}
                  <div className="form-group" style={{ marginBottom: '12px' }}>
                    <label>If Guardian Is</label>
                    <div style={{ display: 'flex', gap: '20px', marginTop: '6px' }}>
                      <label className="form-check" style={{ marginBottom: 0 }}>
                        <input type="radio" name="guardian" checked={form.guardian_type === 'Father'} onChange={() => handleInputChange('guardian_type', 'Father')} />
                        <span style={{ fontSize: '12px' }}>Father</span>
                      </label>
                      <label className="form-check" style={{ marginBottom: 0 }}>
                        <input type="radio" name="guardian" checked={form.guardian_type === 'Mother'} onChange={() => handleInputChange('guardian_type', 'Mother')} />
                        <span style={{ fontSize: '12px' }}>Mother</span>
                      </label>
                      <label className="form-check" style={{ marginBottom: 0 }}>
                        <input type="radio" name="guardian" checked={form.guardian_type === 'Other'} onChange={() => handleInputChange('guardian_type', 'Other')} />
                        <span style={{ fontSize: '12px' }}>Other</span>
                      </label>
                    </div>
                  </div>
                  <div className="grid-3">
                    {isVisible('guardian_name') && <div className="form-group"><label>{getFieldLabel('guardian_name', 'Guardian Name')}</label><input type="text" value={form.guardian_name} onChange={e => handleInputChange('guardian_name', e.target.value)} /></div>}
                    {isVisible('guardian_relation') && <div className="form-group"><label>{getFieldLabel('guardian_relation', 'Relation')}</label><input type="text" value={form.guardian_relation} onChange={e => handleInputChange('guardian_relation', e.target.value)} /></div>}
                    {isVisible('guardian_profession') && <div className="form-group"><label>{getFieldLabel('guardian_profession', 'Profession')}</label><input type="text" value={form.guardian_profession} onChange={e => handleInputChange('guardian_profession', e.target.value)} /></div>}
                  </div>
                  <div className="grid-3" style={{ marginTop: '12px' }}>
                    {isVisible('guardian_contact') && <div className="form-group"><label>{getFieldLabel('guardian_contact', 'Contact')}</label><input type="text" value={form.guardian_contact} onChange={e => handleInputChange('guardian_contact', e.target.value)} /></div>}
                    {isVisible('guardian_email') && <div className="form-group"><label>{getFieldLabel('guardian_email', 'Email')}</label><input type="text" value={form.guardian_email} onChange={e => handleInputChange('guardian_email', e.target.value)} /></div>}
                    {isVisible('guardian_address') && <div className="form-group"><label>{getFieldLabel('guardian_address', 'Address')}</label><input type="text" value={form.guardian_address} onChange={e => handleInputChange('guardian_address', e.target.value)} /></div>}
                  </div>
                  {isVisible('donor_name') && (
                    <div className="form-group" style={{ marginTop: '12px' }}>
                      <label>{getFieldLabel('donor_name', 'Donor')}</label>
                      <SearchableSelect
                        options={[]} // Cleaned hardcoded donor data
                        value={form.donor_name}
                        onChange={v => handleInputChange('donor_name', v)}
                        placeholder="Search Donor"
                      />
                    </div>
                  )}
                </div>
                {/* Guardian Photo */}
                <div style={{ width: '110px', flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', paddingTop: '4px' }}>
                  <div className="photo-upload-box" style={{ width: '100px', height: '120px', position: 'relative' }}>
                    {previews.guardian_photo ? <img src={previews.guardian_photo} style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '4px' }} alt="G" /> : <div style={{ textAlign: 'center' }}><User size={24} color="#9ca3af" /><br /><span style={{ fontSize: '9px', color: '#9ca3af' }}>Guardian Photo</span></div>}
                    <input type="file" accept="image/*" style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer' }} onChange={(e) => handleFileChange('guardian_photo', e)} />
                  </div>
                  <button className="btn-upload btn-teal" style={{ width: '100px', position: 'relative', overflow: 'hidden' }}>
                    Upload Photo
                    <input type="file" accept="image/*" style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer' }} onChange={(e) => handleFileChange('guardian_photo', e)} />
                  </button>
                </div>
              </div>
            </div>

            {/* ═══════════════ PERMANENT ADDRESS ═══════════════ */}
            <div className="sec-div">Permanent Address</div>
            <div className="form-section-container">
              <div className="grid-4">
                <div className="form-group"><label>Full Address <span className="req">*</span></label><input type="text" value={form.perm_address} onChange={e => handleInputChange('perm_address', e.target.value)} /></div>
                <div className="form-group">
                  <label>Province</label>
                  <SearchableSelect
                    options={provinceOptions}
                    value={form.perm_province}
                    onChange={v => handleInputChange('perm_province', v)}
                    placeholder="Select Province"
                  />
                </div>
                <div className="form-group">
                  <label>District</label>
                  <SearchableSelect
                    options={getDistrictOptions(form.perm_province)}
                    value={form.perm_district}
                    onChange={v => handleInputChange('perm_district', v)}
                    placeholder={form.perm_province ? 'Select District' : 'Select Province First'}
                    disabled={!form.perm_province}
                  />
                </div>
                <div className="form-group">
                  <label>Local Level / Municipality</label>
                  <SearchableSelect
                    options={getLocalLevelOptions(form.perm_province, form.perm_district)}
                    value={form.perm_local_level}
                    onChange={v => handleInputChange('perm_local_level', v)}
                    placeholder={form.perm_district ? 'Select Local Level' : 'Select District First'}
                    disabled={!form.perm_province || !form.perm_district}
                  />
                </div>
              </div>
              <div className="grid-3" style={{ marginTop: '12px' }}>
                <div className="form-group">
                  <label>Ward No.</label>
                  <SearchableSelect
                    options={getWardOptions(form.perm_province, form.perm_district, form.perm_local_level)}
                    value={form.perm_ward}
                    onChange={v => handleInputChange('perm_ward', v)}
                    placeholder={form.perm_local_level ? 'Select Ward No.' : 'Select Local Level First'}
                    disabled={!form.perm_province || !form.perm_district || !form.perm_local_level}
                  />
                </div>
                <div className="form-group"><label>Street</label><input type="text" value={form.perm_street} onChange={e => handleInputChange('perm_street', e.target.value)} /></div>
                <div className="form-group"><label>House No.</label><input type="text" value={form.perm_house_no} onChange={e => handleInputChange('perm_house_no', e.target.value)} /></div>
              </div>
            </div>

            {/* ═══════════════ CURRENT ADDRESS ═══════════════ */}
            <div className="sec-div">Current Address</div>
            <div className="form-section-container">
              <label className="form-check" style={{ marginBottom: '12px' }}>
                <input type="checkbox" checked={sameAsPerm} onChange={e => handleSameAsPerm(e.target.checked)} />
                <span style={{ fontSize: '12px' }}>Same as Permanent Address</span>
              </label>
              <div className="grid-4">
                <div className="form-group"><label>Country</label><input type="text" value={form.curr_country} onChange={e => handleInputChange('curr_country', e.target.value)} /></div>
                <div className="form-group"><label>Full Address</label><input type="text" value={form.curr_address} onChange={e => handleInputChange('curr_address', e.target.value)} readOnly={sameAsPerm} style={sameAsPerm ? { background: '#f9fafb' } : {}} /></div>
                <div className="form-group">
                  <label>Province</label>
                  <SearchableSelect
                    options={provinceOptions}
                    value={form.curr_province}
                    onChange={v => handleInputChange('curr_province', v)}
                    placeholder="Select Province"
                    disabled={sameAsPerm}
                  />
                </div>
                <div className="form-group">
                  <label>District</label>
                  <SearchableSelect
                    options={getDistrictOptions(form.curr_province)}
                    value={form.curr_district}
                    onChange={v => handleInputChange('curr_district', v)}
                    placeholder={form.curr_province ? 'Select District' : 'Select Province First'}
                    disabled={sameAsPerm || !form.curr_province}
                  />
                </div>
              </div>
              <div className="grid-4" style={{ marginTop: '12px' }}>
                <div className="form-group">
                  <label>Local Level / Municipality</label>
                  <SearchableSelect
                    options={getLocalLevelOptions(form.curr_province, form.curr_district)}
                    value={form.curr_local_level}
                    onChange={v => handleInputChange('curr_local_level', v)}
                    placeholder={form.curr_district ? 'Select Local Level' : 'Select District First'}
                    disabled={sameAsPerm || !form.curr_province || !form.curr_district}
                  />
                </div>
                <div className="form-group">
                  <label>Ward No.</label>
                  <SearchableSelect
                    options={getWardOptions(form.curr_province, form.curr_district, form.curr_local_level)}
                    value={form.curr_ward}
                    onChange={v => handleInputChange('curr_ward', v)}
                    placeholder={form.curr_local_level ? 'Select Ward No.' : 'Select Local Level First'}
                    disabled={sameAsPerm || !form.curr_province || !form.curr_district || !form.curr_local_level}
                    readOnly={sameAsPerm}
                    style={sameAsPerm ? { background: '#f9fafb' } : {}}
                  />
                </div>
                <div className="form-group"><label>Street</label><input type="text" value={form.curr_street} onChange={e => handleInputChange('curr_street', e.target.value)} readOnly={sameAsPerm} style={sameAsPerm ? { background: '#f9fafb' } : {}} /></div>
                <div className="form-group"><label>House No.</label><input type="text" value={form.curr_house_no} onChange={e => handleInputChange('curr_house_no', e.target.value)} readOnly={sameAsPerm} style={sameAsPerm ? { background: '#f9fafb' } : {}} /></div>
              </div>
            </div>

            {/* SIBLING DETAILS */}
            <div className="sec-div">Sibling Details</div>
            <div style={{ overflowX: 'auto', marginTop: '10px' }}>
              <table className="mini-tbl legacy-tbl">
                <thead>
                  <tr><th>Class/Sec</th><th>Student Name</th><th>Relation</th><th>Remarks</th><th style={{ width: '70px' }}>Action</th></tr>
                </thead>
                <tbody>
                  {/* Permanent input row */}
                  <tr className="input-row">
                    <td>
                      <SearchableSelect
                        options={classes.map(c => ({ value: c.id?.toString(), label: c.name }))}
                        value={tempSiblingClassId}
                        onChange={val => {
                          setTempSiblingClassId(val);
                          setTempSibling({ ...tempSibling, name: '', class_sec: '' });
                        }}
                        placeholder="Select Class"
                      />
                    </td>
                    <td>
                      <SearchableSelect
                        options={tempSiblingClassId
                          ? students
                            .filter(s => s.class_id?.toString() === tempSiblingClassId)
                            .map(s => ({ value: s.id, label: `${s.first_name} ${s.last_name} (${s.registration_no})` }))
                          : []
                        }
                        value={tempSibling.name}
                        onChange={val => {
                          const student = students.find(s => String(s.id) === String(val));
                          if (student) {
                            const targetClass = classes.find(c => String(c.id) === String(student.class_id));
                            const targetSection = (allSections || []).find(sec => String(sec.id) === String(student.section_id));
                            const cName = student.class_name || targetClass?.name || '';
                            const sName = student.section_name || targetSection?.name || '';
                            const resolvedClassSec = [cName, sName].filter(Boolean).join('-') || 'N/A';
                            setTempSibling({
                              ...tempSibling,
                              sibling_student_id: student.id,
                              name: `${student.first_name} ${student.last_name || ''}`.trim(),
                              class_sec: resolvedClassSec
                            });
                          }
                        }}
                        placeholder={tempSiblingClassId ? "Select Student" : "Select Class First"}
                        disabled={!tempSiblingClassId}
                      />
                    </td>
                    <td><input className="tbl-inp" placeholder="Relation" value={tempSibling.relation} onChange={e => setTempSibling({ ...tempSibling, relation: e.target.value })} /></td>
                    <td><input className="tbl-inp" placeholder="Remarks" value={tempSibling.remarks} onChange={e => setTempSibling({ ...tempSibling, remarks: e.target.value })} /></td>
                    <td style={{ textAlign: 'center' }}><button type="button" onClick={addSibling} className="tbl-add-btn">+</button></td>
                  </tr>
                  {/* Existing sibling rows */}
                  {siblings.map((s, i) => (
                    <tr key={i}>
                      <td><input className="tbl-inp" type="text" value={s.class_sec} onChange={e => updateSibling(i, 'class_sec', e.target.value)} /></td>
                      <td><input className="tbl-inp" type="text" value={s.name} onChange={e => updateSibling(i, 'name', e.target.value)} /></td>
                      <td><input className="tbl-inp" type="text" value={s.relation} onChange={e => updateSibling(i, 'relation', e.target.value)} /></td>
                      <td><input className="tbl-inp" type="text" value={s.remarks} onChange={e => updateSibling(i, 'remarks', e.target.value)} /></td>
                      <td style={{ textAlign: 'center' }}><button type="button" onClick={() => removeSibling(i)} className="tbl-del-btn">×</button></td>
                    </tr>
                  ))}
                  {/* Empty state message */}
                  {siblings.length === 0 && (
                    <tr><td colSpan="5" style={{ textAlign: 'center', color: '#9ca3af', padding: '16px', fontStyle: 'italic' }}>No siblings added yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* ═══════════════ PREVIOUS ACADEMIC DETAILS ═══════════════ */}
            <div className="sec-div">Previous Academic Details</div>
            <div style={{ overflowX: 'auto', marginTop: '10px' }}>
              <table className="mini-tbl legacy-tbl">
                <thead>
                  <tr>
                    <th>Class/Program <span className="req">*</span></th>
                    <th>Level</th><th>University</th><th>Exam</th>
                    <th>Passout Year</th><th>Symbol No.</th>
                    <th>Obtained Marks</th><th>Obtained (%)</th>
                    <th>Division</th><th>GPA</th>
                    <th>School/College <span className="req">*</span></th>
                    <th style={{ width: '60px' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {/* Permanent input row */}
                  <tr className="input-row">
                    <td>
                      <SearchableSelect
                        options={classes.map(c => c.name)}
                        value={tempAcademic.class_name}
                        onChange={v => setTempAcademic({ ...tempAcademic, class_name: v })}
                        placeholder="Class"
                      />
                    </td>
                    <td><input className="tbl-inp" value={tempAcademic.level} onChange={e => setTempAcademic({ ...tempAcademic, level: e.target.value })} style={{ minWidth: '60px' }} /></td>
                    <td><input className="tbl-inp" value={tempAcademic.university} onChange={e => setTempAcademic({ ...tempAcademic, university: e.target.value })} style={{ minWidth: '80px' }} /></td>
                    <td><input className="tbl-inp" value={tempAcademic.exam} onChange={e => setTempAcademic({ ...tempAcademic, exam: e.target.value })} style={{ minWidth: '60px' }} /></td>
                    <td><input className="tbl-inp" value={tempAcademic.passout_year} onChange={e => setTempAcademic({ ...tempAcademic, passout_year: e.target.value })} style={{ minWidth: '60px' }} /></td>
                    <td><input className="tbl-inp" value={tempAcademic.symbol_no} onChange={e => setTempAcademic({ ...tempAcademic, symbol_no: e.target.value })} style={{ minWidth: '60px' }} /></td>
                    <td><input className="tbl-inp" value={tempAcademic.marks_obtained} onChange={e => setTempAcademic({ ...tempAcademic, marks_obtained: e.target.value })} style={{ minWidth: '60px' }} /></td>
                    <td><input className="tbl-inp" value={tempAcademic.percentage} onChange={e => setTempAcademic({ ...tempAcademic, percentage: e.target.value })} style={{ minWidth: '60px' }} /></td>
                    <td><input className="tbl-inp" value={tempAcademic.division} onChange={e => setTempAcademic({ ...tempAcademic, division: e.target.value })} style={{ minWidth: '60px' }} /></td>
                    <td><input className="tbl-inp" value={tempAcademic.gpa} onChange={e => setTempAcademic({ ...tempAcademic, gpa: e.target.value })} style={{ minWidth: '50px' }} /></td>
                    <td><input className="tbl-inp" value={tempAcademic.school_college} onChange={e => setTempAcademic({ ...tempAcademic, school_college: e.target.value })} style={{ minWidth: '100px' }} /></td>
                    <td style={{ textAlign: 'center' }}><button type="button" onClick={addAcademic} className="tbl-add-btn">+</button></td>
                  </tr>
                  {/* Existing academic rows */}
                  {academicHistory.map((h, i) => (
                    <tr key={i}>
                      <td><input className="tbl-inp" type="text" value={h.class_name} onChange={e => updateAcademic(i, 'class_name', e.target.value)} style={{ minWidth: '80px' }} /></td>
                      <td><input className="tbl-inp" type="text" value={h.level} onChange={e => updateAcademic(i, 'level', e.target.value)} style={{ minWidth: '60px' }} /></td>
                      <td><input className="tbl-inp" type="text" value={h.university} onChange={e => updateAcademic(i, 'university', e.target.value)} style={{ minWidth: '80px' }} /></td>
                      <td><input className="tbl-inp" type="text" value={h.exam} onChange={e => updateAcademic(i, 'exam', e.target.value)} style={{ minWidth: '60px' }} /></td>
                      <td><input className="tbl-inp" type="text" value={h.passout_year} onChange={e => updateAcademic(i, 'passout_year', e.target.value)} style={{ minWidth: '60px' }} /></td>
                      <td><input className="tbl-inp" type="text" value={h.symbol_no} onChange={e => updateAcademic(i, 'symbol_no', e.target.value)} style={{ minWidth: '60px' }} /></td>
                      <td><input className="tbl-inp" type="text" value={h.marks_obtained} onChange={e => updateAcademic(i, 'marks_obtained', e.target.value)} style={{ minWidth: '60px' }} /></td>
                      <td><input className="tbl-inp" type="text" value={h.percentage} onChange={e => updateAcademic(i, 'percentage', e.target.value)} style={{ minWidth: '60px' }} /></td>
                      <td><input className="tbl-inp" type="text" value={h.division} onChange={e => updateAcademic(i, 'division', e.target.value)} style={{ minWidth: '60px' }} /></td>
                      <td><input className="tbl-inp" type="text" value={h.gpa} onChange={e => updateAcademic(i, 'gpa', e.target.value)} style={{ minWidth: '50px' }} /></td>
                      <td><input className="tbl-inp" type="text" value={h.school_college} onChange={e => updateAcademic(i, 'school_college', e.target.value)} style={{ minWidth: '100px' }} /></td>
                      <td style={{ textAlign: 'center' }}><button type="button" onClick={() => removeAcademic(i)} className="tbl-del-btn">×</button></td>
                    </tr>
                  ))}
                  {/* Empty state message */}
                  {academicHistory.length === 0 && (
                    <tr><td colSpan="12" style={{ textAlign: 'center', color: '#9ca3af', padding: '16px', fontStyle: 'italic' }}>No previous academic records added yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>


            {/* ═══════════════ PASSOUT DETAILS ═══════════════ */}
            <div className="sec-div">Passout Details</div>
            <div className="form-section-container">
              <div className="grid-4">
                <div className="form-group"><label>Class</label>
                  <SearchableSelect
                    options={classes.map(c => ({ value: c.id?.toString() || c.name, label: c.name }))}
                    value={form.passout_class}
                    onChange={v => handleInputChange('passout_class', v)}
                    placeholder="Select Class"
                  />
                </div>
                <div className="form-group"><label>Symbol No</label><input type="text" value={form.passout_symbol_no} onChange={e => handleInputChange('passout_symbol_no', e.target.value)} /></div>
                <div className="form-group"><label>GPA</label><input type="text" value={form.passout_gpa} onChange={e => handleInputChange('passout_gpa', e.target.value)} /></div>
                <div className="form-group"><label>Grade</label><input type="text" value={form.passout_grade} onChange={e => handleInputChange('passout_grade', e.target.value)} /></div>
              </div>
              <div className="form-group" style={{ marginTop: '12px' }}>
                <label>Remarks</label>
                <textarea rows="2" value={form.passout_remarks} onChange={e => handleInputChange('passout_remarks', e.target.value)} />
              </div>
            </div>

            {/* ═══════════════ ATTACH DOCUMENTS ═══════════════ */}
            <div className="sec-div">Attach Document(s)</div>
            <div className="form-section-container">
              <div className="doc-grid">
                {[
                  { key: 'citizenshipFront', label: 'Citizenship Front' },
                  { key: 'citizenshipBack', label: 'Citizenship Back' },
                  { key: 'nationalId', label: 'National ID Photo' },
                ].map(({ key, label }) => (
                  <div className="doc-item" key={key}>
                    <div className="doc-box" style={{ position: 'relative', overflow: 'hidden', background: docPhotos[key] ? '#f0fdf4' : undefined }}>
                      {docPhotos[key] ? (
                        <>
                          <img src={docPhotos[key]} alt={label} style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '6px' }} />
                          <button type="button" onClick={() => setDocPhotos(p => ({ ...p, [key]: null }))}
                            style={{ position: 'absolute', top: 4, right: 4, background: '#ef4444', color: '#fff', border: 'none', borderRadius: '50%', width: 20, height: 20, cursor: 'pointer', fontSize: 12, lineHeight: '20px', textAlign: 'center' }}>×</button>
                        </>
                      ) : (
                        <>
                          <Upload size={20} />
                          <input type="file" accept="image/*" style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer' }}
                            onChange={e => {
                              const file = e.target.files[0];
                              if (!file) return;
                              const reader = new FileReader();
                              reader.onloadend = () => setDocPhotos(p => ({ ...p, [key]: reader.result }));
                              reader.readAsDataURL(file);
                            }} />
                        </>
                      )}
                    </div>
                    <span>{label}</span>
                  </div>
                ))}
              </div>

              <p style={{ fontSize: '11px', color: '#6b7280', fontStyle: 'italic', margin: '12px 0 10px' }}>"If you need to attach more documents, please add them below this section."</p>

              {/* Dynamic Document Add */}
              <div className="grid-4" style={{ alignItems: 'end', marginBottom: '8px' }}>
                <div className="form-group"><label>Type Of Document</label>
                  <SearchableSelect
                    options={DOCUMENT_TYPES}
                    value={tempDoc.type}
                    onChange={v => setTempDoc({ ...tempDoc, type: v })}
                  />
                </div>
                <div className="form-group">
                  <label>Attach Document</label>
                  <input type="file" style={{ padding: '4px', height: 'auto' }} onChange={handleDocFileChange} />
                  <span style={{ fontSize: '10px', color: '#16a34a' }}>{tempDoc.fileName}</span>
                </div>
                <div className="form-group"><label>Description</label>
                  <input type="text" value={tempDoc.description} onChange={e => setTempDoc({ ...tempDoc, description: e.target.value })} />
                </div>
                <Button variant="primary" onClick={addAttachment} style={{ height: '34px', padding: '0 14px', alignSelf: 'end', marginBottom: '4px' }}>+ Add More</Button>
              </div>

              {/* Document Table */}
              <table className="mini-tbl legacy-tbl" style={{ marginTop: '8px' }}>
                <thead>
                  <tr><th style={{ width: '50px' }}>SN.</th><th>Document Type</th><th>File Name</th><th>Description</th><th style={{ width: '70px' }}>Action</th></tr>
                </thead>
                <tbody>
                  {attachments.map((doc, i) => (
                    <tr key={doc.id}>
                      <td>{i + 1}</td>
                      <td>{doc.type}</td>
                      <td>{doc.fileName}</td>
                      <td>{doc.description}</td>
                      <td style={{ textAlign: 'center' }}><button type="button" onClick={() => removeAttachment(doc.id)} className="tbl-del-btn">×</button></td>
                    </tr>
                  ))}
                  {attachments.length === 0 && (
                    <tr><td colSpan="5" style={{ textAlign: 'center', color: '#9ca3af', padding: '16px', fontStyle: 'italic' }}>No documents attached.</td></tr>
                  )}
                </tbody>
              </table>
            </div>

          </div>

          {/* ── Photo Panel (RIGHT) ── */}
          <div className="form-photo-panel" style={{ width: '140px', marginTop: '20px', flexShrink: 0 }}>
            <div className="photo-upload-box" style={{ width: '130px', height: '160px', position: 'relative', cursor: 'pointer' }} onClick={() => setPhotoModal(true)}>
              {previews.photo ? (
                <img src={previews.photo} style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '4px' }} alt="P" />
              ) : (
                <div style={{ textAlign: 'center' }}>
                  <span style={{ fontSize: '9px', color: '#9ca3af' }}>Photo: 2×2 inch<br />JPG/PNG max 500KB</span>
                </div>
              )}
            </div>
            <div className="photo-actions">
              <button className="btn-upload btn-teal" onClick={() => setPhotoModal(true)}>
                Upload
              </button>
              <button className="btn-upload btn-dark">
                Camera
              </button>
            </div>
            <div className="sig-upload-box" style={{ width: '130px', height: '52px', position: 'relative', marginTop: '6px' }}>
              {previews.signature ? <img src={previews.signature} style={{ width: '100%', height: '100%', objectFit: 'contain' }} alt="S" /> : <span style={{ fontSize: '10px', color: '#9ca3af' }}>Signature</span>}
              <input type="file" accept="image/*" style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer' }} onChange={(e) => handleFileChange('signature', e)} />
            </div>
            <button className="btn-upload btn-outline" style={{ width: '130px', position: 'relative', overflow: 'hidden' }}>
              Upload Signature
              <input type="file" accept="image/*" style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer' }} onChange={(e) => handleFileChange('signature', e)} />
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', padding: '20px 0 8px', borderTop: '1px solid #e5e7eb', marginTop: '16px' }}>
          {isEditing && (
            <button
              className="btn btn-success"
              onClick={() => navigate('/student/list')}
            >
              Back To List
            </button>
          )}
          <Button variant="outline" onClick={handleReset}>Reset</Button>
          <Button variant="primary" onClick={() => handleSave('active')}>
            {isEditing ? 'Update' : 'Save'}
          </Button>
        </div>
      </div>


      {/* ═══════════════ PHOTO UPLOAD MODAL ═══════════════ */}
      {photoModal && (
        <div className="photo-modal-overlay" onClick={() => setPhotoModal(false)}>
          <div className="photo-modal" onClick={e => e.stopPropagation()}>
            <div className="photo-modal-header">
              <h3>Student Photo</h3>
              <button className="photo-modal-close" onClick={() => setPhotoModal(false)}>Close</button>
            </div>
            <div className="photo-modal-body">
              <div className="photo-circle-frame">
                {previews.photo ? (
                  <img src={previews.photo} alt="Student" />
                ) : (
                  <div className="photo-circle-placeholder">
                    <span>No Photo</span>
                  </div>
                )}
              </div>
              <p style={{ fontSize: '11px', color: '#6b7280', textAlign: 'center', margin: '12px 0' }}>Recommended: 2×2 inch, JPG/PNG, max 500KB</p>
            </div>
            <div className="photo-modal-actions">
              <Button variant="primary" onClick={() => photoInputRef.current?.click()}>
                Upload
              </Button>
              {previews.photo && (
                <Button variant="danger" onClick={() => { removePhoto(); }}>
                  Remove
                </Button>
              )}
              <Button variant="outline" onClick={() => setPhotoModal(false)}>Cancel</Button>
            </div>
            <input ref={photoInputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={(e) => { handleFileChange('photo', e); }} />
          </div>
        </div>
      )}
      {/* ═══════════════ CUSTOM ALERT MODAL ═══════════════ */}
      <AlertModal
        show={alertConfig.show}
        title={alertConfig.title}
        message={alertConfig.message}
        type={alertConfig.type}
        showCancel={alertConfig.showCancel}
        confirmText={alertConfig.confirmText}
        onClose={() => setAlertConfig({ ...alertConfig, show: false })}
        onConfirm={alertConfig.onConfirm}
      />

      <style>{`
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes scaleUp { from { opacity: 0; transform: scale(0.95); } to { opacity: 1; transform: scale(1); } }
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes scaleUp { from { transform: scale(0.9); opacity: 0; } to { transform: scale(1); opacity: 1; } }

        /* Toggle Styles */
        .status-toggle-wrap {
          display: flex; background: #f1f5f9; padding: 4px; border-radius: 8px; gap: 4px; border: 1px solid #e2e8f0;
        }
        .toggle-btn {
          padding: 6px 14px; border: none; background: transparent; border-radius: 6px; font-size: 13px; font-weight: 600;
          color: #64748b; cursor: pointer; transition: all 0.2s;
        }
        .toggle-btn.active {
          background: white; color: var(--primary); box-shadow: 0 1px 3px rgba(0,0,0,0.1);
        }
        .toggle-btn:hover:not(.active) {
          color: var(--primary); background: rgba(255,255,255,0.5);
        }
      `}</style>
      <style>{`
        .nepali-sub { font-size: 11px; color: #64748b; margin-left: 4px; font-weight: 500; font-family: 'Mukta', sans-serif; }
      `}</style>
    </div>
  );
};

export default AddStudentPage;
