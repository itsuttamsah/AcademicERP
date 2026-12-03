import React, { useState, useRef, useEffect } from 'react';
import TabNavigation from '../../../../components/TabNavigation';
import AlertModal from '../../../../components/AlertModal';
import NepaliDatePicker from '../../../../components/NepaliDatePicker';
import NepaliTransliterationInput from '../../../../components/NepaliTransliterationInput';
import SearchableSelect from '../../../../components/SearchableSelect';
import {
  Image, Camera, Pencil, X, Check, Trash2, User,
  RotateCcw, Save, Search, Upload, Eye, Download
} from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useSchedule } from '../../../../context/ScheduleContext';
import API_URL from '../../../../config/api';
import NepaliDate from 'nepali-date-converter';
import { NEPAL_PROVINCES, NEPAL_DATA } from '../../../../data/nepalProvinceData';
import Button from '../../../../components/ui/Button';

const TABS = [
  { label: 'ADD EMPLOYEE', path: '/teacher/add' },
  { label: 'QUICK REGISTRATION', path: '/teacher/quick-add' },
  { label: 'LIST OF EMPLOYEE', path: '/teacher/list' },
];

const provinceOptions = NEPAL_PROVINCES.map(province => ({ value: province, label: province }));

const getDistrictOptions = (province) => {
  const provinceData = province && NEPAL_DATA[province];
  if (!provinceData || typeof provinceData !== 'object') return [];
  return Object.keys(provinceData).map(district => ({ value: district, label: district }));
};

const getMunicipalityOptions = (province, district) => {
  const provinceData = province && NEPAL_DATA[province];
  if (!provinceData || typeof provinceData !== 'object') return [];
  if (!district) return [];

  const municipalityMap = provinceData[district];
  if (!municipalityMap || typeof municipalityMap !== 'object') return [];

  return Object.keys(municipalityMap)
    .map(name => name.trim())
    .filter(Boolean)
    .map(municipality => ({ value: municipality, label: municipality }));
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

const initialForm = {
  // Employee Info
  id: '3', code: '3', enrollNo: '0',
  firstName: '', middleName: '', lastName: '',
  firstNameNp: '', middleNameNp: '', lastNameNp: '',
  gender: 'Male', dobBS: '', dobAD: '', bloodGroup: '',
  religion: '', janajati: false, caste: '',
  nationality: '', phone: '', officePhone: '',
  personalEmail: '', officeEmail: '', maritalStatus: 'Single',
  spouseName: '', spousePhone: '', anniversary: '',
  fatherName: '', fatherPhone: '',
  motherName: '', motherPhone: '', grandFatherName: '',
  qualification: '',

  // Identification
  panId: '', citizenshipNo: '', citizenshipIssueDate: '', citizenshipIssuePlace: '',
  licenseNo: '', licenseIssueDate: '', licenseExpiryDate: '', licenseIssuePlace: '',
  passportNo: '', passportIssueDate: '', passportExpiryDate: '', passportIssuePlace: '',
  rfidCardNo: '0', nationalIdNo: '',

  // Official Detail
  department: '', designation: '', category: '', level: '',
  isTeaching: 'Yes', subjectTeacher: '', serviceType: '', joinDate: '',
  confirmDate: '', retirementDate: '', remoteArea: '', emsId: '',
  isPhysicalDisability: false, systemUser: '', taxRole: '',

  // Address
  pCountry: 'Nepal', pProvince: '', pDistrict: '', pMunicipality: '', pCity: '', pWard: '', pStreet: '', pHouseNo: '', pFullAddress: '',
  tSameAsP: false,
  tCountry: '', tProvince: '', tDistrict: '', tMunicipality: '', tCity: '', tWard: '', tStreet: '', tHouseNo: '', tFullAddress: '',

  // Emergency
  emergName: '', emergRel: '', emergAddr: '', emergPhone: '', emergMobile: '',

  // Financials
  ssfAccessionNo: '0', ssfNo: '',
  citCode: '', citAccNo: '', citAmount: '', citNominee: '',
  citNomineeRel: '', citIdType: '', citIdNo: '', citIdIssueDate: '',
  bankName: '', bankBranch: '', bankAccNo: '', bankAccName: '',
};

const AddEmployeePage = () => {
  const { teachers, setTeachers, teacherCategories, otherCategories } = useSchedule();

  const departments = (teacherCategories || []).filter(c => c.category_type === 'DEPARTMENT').map(c => c.name);
  const designations = (teacherCategories || []).filter(c => c.category_type === 'DESIGNATION').map(c => c.name);
  const categories = (teacherCategories || []).filter(c => c.category_type === 'CATEGORY').map(c => c.name);
  const levels = (teacherCategories || []).filter(c => c.category_type === 'LEVEL').map(c => c.name);
  const serviceTypes = (teacherCategories || []).filter(c => c.category_type === 'SERVICE_TYPE').map(c => c.name);
  const castes = (otherCategories || []).filter(c => c.category_type === 'CASTE').map(c => c.name);
  const religions = (otherCategories || []).filter(c => c.category_type === 'RELIGION').map(c => c.name);
  const nationalities = (otherCategories || [])
    .filter(c => c.category_type === 'NATIONALITY')
    .sort((a, b) => (parseInt(a.order_no) || 99) - (parseInt(b.order_no) || 99))
    .map(c => c.name);
  const defaultNationality = nationalities[0] || 'Nepali';
  const location = useLocation();
  const navigate = useNavigate();

  const editData = location.state?.editData;
  const editIndex = location.state?.index;
  const isEditMode = !!editData;

  const [form, setForm] = useState(initialForm);
  const [modal, setModal] = useState({ show: false, type: 'warning', title: '', message: '', onConfirm: null });
  const [photoModal, setPhotoModal] = useState(false);

  const [previews, setPreviews] = useState({ photo: null, signature: null });
  const [docPreviews, setDocPreviews] = useState({ pan: null, citizenship: null, nationalId: null, license: null });
  const [cameraActive, setCameraActive] = useState(false);
  const [mediaPreview, setMediaPreview] = useState({ show: false, url: '', title: '' });

  const handleDownload = (url, filename) => {
    if (!url) return;
    const link = document.createElement('a');
    link.href = url;
    link.download = filename || 'download';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Validates that a URL is safe to use as an <img src>.
  // Rejects truncated/invalid base64 data URLs from DB.
  const isValidDocUrl = (val) => {
    if (!val || typeof val !== 'string') return false;
    const trimmed = val.trim();
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) return true;
    if (trimmed.startsWith('data:')) {
      const commaIdx = trimmed.indexOf(',');
      // Need proper mime header AND at least 500 chars of base64 payload
      return commaIdx > 5 && trimmed.length - commaIdx > 500;
    }
    return false;
  };

  const photoInputRef = useRef(null);
  const sigInputRef = useRef(null);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);

  const [formConfig, setFormConfig] = useState(null);
  const [configLoading, setConfigLoading] = useState(true);

  const fetchFormConfig = async () => {
    try {
      const token = localStorage.getItem('erp_token');
      const res = await fetch(`${API_URL}/api/config/form/teacher_registration`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setFormConfig(data);
      }
    } catch (err) {
      console.error('Failed to fetch form config:', err);
    } finally {
      setConfigLoading(false);
    }
  };

  const getFieldInfo = (key) => {
    if (!formConfig || !formConfig.fields) return { is_visible: true, is_mandatory: false, label_en: '' };
    return formConfig.fields[key] || { is_visible: true, is_mandatory: false, label_en: '' };
  };

  const isSectionVisible = (sectionName) => {
    if (!formConfig || !formConfig.fields || Object.keys(formConfig.fields).length === 0) return true;
    return Object.values(formConfig.fields).some(f => f.section === sectionName && f.is_visible);
  };

  const fetchNextIds = async () => {
    try {
      const token = localStorage.getItem('erp_token');
      const res = await fetch(`${API_URL}/api/teachers/next-ids?t=${Date.now()}`, {
        headers: { 'Authorization': `Bearer ${token}`, 'Cache-Control': 'no-cache' }
      });
      if (res.ok) return await res.json();
    } catch (err) { console.error('Failed to fetch next IDs:', err); }
    return null;
  };

  useEffect(() => {
    if (isEditMode && editData) {
      // Map DB snake_case fields → form camelCase fields
      const d = editData;
      const mapped = {
        ...initialForm,
        dbId: d.id,
        id: d.employee_id || d.id || '',
        code: d.employee_code || d.code || '',
        enrollNo: d.enroll_no || d.enrollNo || '0',
        firstName: d.first_name || d.firstName || '',
        middleName: d.middle_name || d.middleName || '',
        lastName: d.last_name || d.lastName || '',
        firstNameNp: d.first_name_np || d.firstNameNp || '',
        middleNameNp: d.middle_name_np || d.middleNameNp || '',
        lastNameNp: d.last_name_np || d.lastNameNp || '',
        gender: d.gender || 'Male',
        dobBS: d.dob_bs || d.dobBS || '',
        dobAD: d.dob_ad || d.dobAD || d.dob || '',
        bloodGroup: d.blood_group || d.bloodGroup || '',
        nationality: d.nationality || '',
        religion: d.religion || '',
        caste: d.caste || '',
        janajati: d.janajati === true || d.janajati === 1 || d.janajati === 'true',
        phone: d.contact_no || d.phone || d.contactNo || '',
        officePhone: d.office_phone || d.officePhone || '',
        personalEmail: d.personal_email || d.personalEmail || d.email || '',
        officeEmail: d.office_email || d.officeEmail || '',
        maritalStatus: d.marital_status || d.maritalStatus || 'Single',
        spouseName: d.spouse_name || d.spouseName || '',
        spousePhone: d.spouse_phone || d.spousePhone || '',
        anniversary: d.anniversary || '',
        fatherName: d.father_name || d.fatherName || '',
        fatherPhone: d.father_phone || d.fatherPhone || '',
        motherName: d.mother_name || d.motherName || '',
        motherPhone: d.mother_phone || d.motherPhone || '',
        grandFatherName: d.grand_father_name || d.grandFatherName || '',
        qualification: d.qualification || '',
        panId: d.pan_id || d.panId || '',
        citizenshipNo: d.citizenship_no || d.citizenshipNo || '',
        citizenshipIssueDate: d.citizenship_issue_date || d.citizenshipIssueDate || '',
        citizenshipIssuePlace: d.citizenship_issue_place || d.citizenshipIssuePlace || '',
        department: d.department || '',
        designation: d.designation || '',
        category: d.category || '',
        level: d.level || '',
        isTeaching: d.is_teaching || d.isTeaching || 'Yes',
        subjectTeacher: d.subject_teacher || d.subjectTeacher || '',
        serviceType: d.service_type || d.serviceType || '',
        joinDate: d.join_date || d.joinDate || '',
        pCountry: d.perm_country || d.pCountry || 'Nepal',
        pProvince: d.perm_province || d.pProvince || '',
        pDistrict: d.perm_district || d.pDistrict || '',
        pMunicipality: d.perm_municipality || d.pMunicipality || '',
        pWard: d.perm_ward || d.pWard || '',
        pCity: d.perm_city || d.pCity || '',
        pStreet: d.perm_street || d.pStreet || '',
        pHouseNo: d.perm_house_no || d.pHouseNo || '',
        pFullAddress: d.perm_address || d.pFullAddress || d.address || '',
        tCountry: d.temp_country || d.tCountry || '',
        tProvince: d.temp_province || d.tProvince || '',
        tDistrict: d.temp_district || d.tDistrict || '',
        tMunicipality: d.temp_municipality || d.tMunicipality || '',
        tCity: d.temp_city || d.tCity || '',
        tWard: d.temp_ward || d.tWard || '',
        tStreet: d.temp_street || d.tStreet || '',
        tHouseNo: d.temp_house_no || d.tHouseNo || '',
        tFullAddress: d.temp_address || d.tFullAddress || '',
        licenseNo: d.license_no || d.licenseNo || '',
        licenseIssueDate: d.license_issue_date || d.licenseIssueDate || '',
        licenseExpiryDate: d.license_expiry_date || d.licenseExpiryDate || '',
        licenseIssuePlace: d.license_issue_place || d.licenseIssuePlace || '',
        passportNo: d.passport_no || d.passportNo || '',
        passportIssueDate: d.passport_issue_date || d.passportIssueDate || '',
        passportExpiryDate: d.passport_expiry_date || d.passportExpiryDate || '',
        passportIssuePlace: d.passport_issue_place || d.passportIssuePlace || '',
        rfidCardNo: d.rfid_card_no || d.rfidCardNo || '0',
        nationalIdNo: d.national_id_no || d.nationalIdNo || '',
        emergName: d.emerg_name || d.emergName || '',
        emergRel: d.emerg_rel || d.emergRel || '',
        emergAddr: d.emerg_addr || d.emergAddr || '',
        bankName: d.bank_name || d.bankName || '',
        bankBranch: d.bank_branch || d.bankBranch || '',
        bankAccNo: d.bank_acc_no || d.bankAccNo || '',
        bankAccName: d.bank_acc_name || d.bankAccName || '',
        confirmDate: d.confirm_date || d.confirmDate || '',
        retirementDate: d.retirement_date || d.retirementDate || '',
        remoteArea: d.remote_area || d.remoteArea || '',
        emsId: d.ems_id || d.emsId || '',
        isPhysicalDisability: d.is_physical_disability === true || d.is_physical_disability === 1 || d.is_physical_disability === 'true',
        systemUser: d.system_user || d.systemUser || '',
        taxRole: d.tax_role || d.taxRole || '',
        emergPhone: d.emerg_phone || d.emergPhone || '',
        emergMobile: d.emerg_mobile || d.emergMobile || '',
        ssfAccessionNo: d.ssf_accession_no || d.ssfAccessionNo || '0',
        ssfNo: d.ssf_no || d.ssfNo || '',
        citCode: d.cit_code || d.citCode || '',
        citAccNo: d.cit_acc_no || d.citAccNo || '',
        citAmount: d.cit_amount || d.citAmount || '',
        citNominee: d.cit_nominee || d.citNominee || '',
        citNomineeRel: d.cit_nominee_rel || d.citNomineeRel || '',
        citIdType: d.cit_id_type || d.citIdType || '',
        citIdNo: d.cit_id_no || d.citIdNo || '',
        citIdIssueDate: d.cit_id_issue_date || d.citIdIssueDate || '',
      };
      setForm(mapped);
      const getPhotoUrl = (val) => {
        if (!val || val === 'null' || val === 'undefined') return null;
        if (val.startsWith('http') || val.startsWith('data:')) return val;
        if (val.startsWith('/uploads')) return `${API_URL}${val}`;
        return `${API_URL}/uploads/teachers/${val}`;
      };

      const newPreviews = { ...previews };
      if (d.photo) newPreviews.photo = getPhotoUrl(d.photo);
      if (d.signature) newPreviews.signature = getPhotoUrl(d.signature);
      setPreviews(newPreviews);

      const newDocPreviews = {};
      if (d.pan_photo) newDocPreviews.pan = getPhotoUrl(d.pan_photo);
      if (d.citizenship_photo) newDocPreviews.citizenship = getPhotoUrl(d.citizenship_photo);
      if (d.national_id_photo) newDocPreviews.nationalId = getPhotoUrl(d.national_id_photo);
      if (d.license_photo) newDocPreviews.license = getPhotoUrl(d.license_photo);

      // Filter out nulls
      Object.keys(newDocPreviews).forEach(k => {
        if (!newDocPreviews[k]) delete newDocPreviews[k];
      });

      if (Object.keys(newDocPreviews).length > 0) {
        setDocPreviews(prev => ({ ...prev, ...newDocPreviews }));
      }
    } else if (!isEditMode) {
      const syncIds = async () => {
        const ids = await fetchNextIds();
        if (ids) {
          setForm(prev => ({ ...prev, id: ids.nextId, code: ids.nextCode }));
        }
      };
      syncIds();
    }
  }, [isEditMode, editData]);

  useEffect(() => {
    if (!isEditMode && nationalities.length > 0 && !form.nationality) {
      setForm(prev => ({ ...prev, nationality: nationalities[0] }));
    }
  }, [nationalities, isEditMode]);

  useEffect(() => {
    fetchFormConfig();
  }, []);

  const handleInputChange = (field, value) => {
    setForm(prev => {
      const updated = { ...prev, [field]: value };
      if (field === 'tSameAsP' && value === true) {
        updated.tCountry = prev.pCountry;
        updated.tProvince = prev.pProvince;
        updated.tDistrict = prev.pDistrict;
        updated.tMunicipality = prev.pMunicipality;
        updated.tCity = prev.pCity;
        updated.tWard = prev.pWard;
        updated.tStreet = prev.pStreet;
        updated.tHouseNo = prev.pHouseNo;
        updated.tFullAddress = prev.pFullAddress;
      }
      if (field === 'pProvince') {
        updated.pDistrict = '';
        updated.pMunicipality = '';
        updated.pWard = '';
      }
      if (field === 'pDistrict') {
        updated.pMunicipality = '';
        updated.pWard = '';
      }
      if (field === 'pMunicipality') {
        updated.pWard = '';
      }
      if (field === 'tProvince') {
        updated.tDistrict = '';
        updated.tMunicipality = '';
        updated.tWard = '';
      }
      if (field === 'tDistrict') {
        updated.tMunicipality = '';
        updated.tWard = '';
      }
      if (field === 'tMunicipality') {
        updated.tWard = '';
      }
      // Auto-convert DOB BS <-> AD (#17)
      try {
        if (field === 'dobBS' && value && value.length >= 8) {
          const parts = value.split(/[-/]/).filter(Boolean);
          if (parts.length === 3) {
            const nd = new NepaliDate(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
            const ad = nd.toJsDate();
            if (!isNaN(ad.getTime())) {
              const pad = (n) => n.toString().padStart(2, '0');
              updated.dobAD = `${ad.getFullYear()}-${pad(ad.getMonth() + 1)}-${pad(ad.getDate())}`;
            }
          }
        } else if (field === 'dobAD' && value) {
          // value is a plain "YYYY-MM-DD" string from <input type="date">.
          // `new Date(value)` parses date-only strings as UTC midnight, which
          // shifts a day in any browser timezone behind UTC once re-read with
          // local getters inside NepaliDate.fromAD(). Parse manually and build
          // a LOCAL date instead, matching how toJsDate() works in the BS→AD branch.
          const [adY, adM, adD] = value.split('-').map(Number);
          const ad = new Date(adY, adM - 1, adD);
          if (!isNaN(ad.getTime())) {
            const nd = NepaliDate.fromAD(ad);
            const mm = String(nd.getMonth() + 1).padStart(2, '0');
            const dd = String(nd.getDate()).padStart(2, '0');
            updated.dobBS = `${nd.getYear()}-${mm}-${dd}`;
          }
        }
      } catch (e) { /* conversion failed, ignore */ }
      return updated;
    });
  };

  const handleRemovePhoto = () => {
    setPreviews(prev => ({ ...prev, photo: null }));
    if (photoInputRef.current) photoInputRef.current.value = '';
  };

  const handleSave = async (e) => {
    e.preventDefault();
    // Validate required fields
    const required = [
      { field: form.firstName, label: 'First Name' },
      { field: form.lastName, label: 'Last Name' },
      { field: form.gender, label: 'Gender' },
    ];
    const missing = required.filter(r => !r.field || r.field.toString().trim() === '');
    if (missing.length > 0) {
      setModal({
        show: true, type: 'warning',
        title: 'Required Fields Missing',
        message: `Please fill in the following required fields: ${missing.map(r => r.label).join(', ')}`,
        confirmLabel: 'Okay', hideCancel: true,
        onConfirm: () => setModal(prev => ({ ...prev, show: false }))
      });
      return;
    }
    try {
      const formData = new FormData();
      // Exclude document photo fields — they are handled separately as file blobs below.
      // Sending them here as data-URL text would pollute FormData and prevent Multer from processing the blob.
      const DOC_PHOTO_FIELDS = ['panPhoto', 'citizenshipPhoto', 'nationalIdPhoto', 'licensePhoto'];
      Object.keys(form).forEach(key => {
        if (form[key] !== null && form[key] !== undefined && !DOC_PHOTO_FIELDS.includes(key)) {
          formData.append(key, form[key]);
        }
      });
      const dataURLtoBlob = (dataurl) => {
        try {
          if (dataurl.length < 500) return null; // Ignore truncated base64 strings from DB
          let arr = dataurl.split(','), mime = arr[0].match(/:(.*?);/)[1],
            bstr = atob(arr[1]), n = bstr.length, u8arr = new Uint8Array(n);
          while (n--) u8arr[n] = bstr.charCodeAt(n);
          return new Blob([u8arr], { type: mime });
        } catch (e) {
          console.warn("Skipped invalid or truncated base64 data.");
          return null;
        }
      };

      if (photoInputRef.current?.files[0]) {
        formData.append('photo', photoInputRef.current.files[0]);
      } else if (previews.photo && previews.photo.startsWith('data:image')) {
        const blob = dataURLtoBlob(previews.photo);
        if (blob) formData.append('photo', blob, 'capture.png');
      } else if (previews.photo === null) {
        formData.append('photo', '');
      }

      // Signature upload
      if (sigInputRef.current?.files[0]) {
        formData.append('signature', sigInputRef.current.files[0]);
      } else if (previews.signature && previews.signature.startsWith('data:image')) {
        const blob = dataURLtoBlob(previews.signature);
        if (blob) formData.append('signature', blob, 'signature.png');
      } else if (previews.signature === null) {
        formData.append('signature', '');
      }

      // Fix Document uploads (convert base64 previews to blobs)
      const docFields = [
        { key: 'pan', field: 'panPhoto' },
        { key: 'citizenship', field: 'citizenshipPhoto' },
        { key: 'nationalId', field: 'nationalIdPhoto' },
        { key: 'license', field: 'licensePhoto' }
      ];

      for (const doc of docFields) {
        if (docPreviews[doc.key] && docPreviews[doc.key].startsWith('data:image')) {
          const blob = dataURLtoBlob(docPreviews[doc.key]);
          if (blob) formData.append(doc.field, blob, `${doc.key}.png`);
        } else if (docPreviews[doc.key] === null) {
          formData.append(doc.field, '');
        }
      }
      const token = localStorage.getItem('erp_token');
      const recordId = editData?.id || form.dbId;
      const isUpdate = isEditMode && recordId;
      const apiRes = await fetch(
        isUpdate ? `${API_URL}/api/teachers/${recordId}` : `${API_URL}/api/teachers`,
        {
          method: isUpdate ? 'PUT' : 'POST',
          headers: { 'Authorization': `Bearer ${token}` },
          body: formData
        }
      );
      if (apiRes.ok) {
        const savedData = await apiRes.json();
        if (isUpdate) {
          setTeachers(prev => prev.map(t => t.id === savedData.id ? savedData : t));
        } else {
          setTeachers(prev => [...prev, savedData]);
        }
        const ids = isUpdate ? null : await fetchNextIds();
        setModal({
          show: true,
          type: 'success',
          title: 'Success!',
          message: isUpdate ? 'Employee Record has been updated successfully.' : 'Employee Record has been saved successfully.',
          confirmLabel: 'Okay',
          hideCancel: true,
          onConfirm: () => {
            setModal(prev => ({ ...prev, show: false }));
            if (isUpdate) {
              navigate('/teacher/list');
            } else {
              setForm({ ...initialForm, id: ids?.nextId || '', code: ids?.nextCode || '' });
              setPreviews({ photo: null, signature: null });
              setDocPreviews({ pan: null, citizenship: null, nationalId: null, license: null });
            }
          }
        });
      } else {
        const errData = await apiRes.json().catch(() => ({}));
        alert(`Error: ${errData.error || 'Failed to save record.'}`);
      }
    } catch (err) {
      console.error("Failed to save teacher:", err);
      alert("Error saving record to database.");
    }
  };

  const handleFileSelect = (e, type) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setPreviews(prev => ({ ...prev, [type]: reader.result }));
      };
      reader.readAsDataURL(file);
    }
  };

  const startCamera = async () => {
    try {
      setCameraActive(true);
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err) {
      console.error("Error accessing camera:", err);
      alert("Could not access camera. Please ensure you have given permission.");
      setCameraActive(false);
    }
  };

  const capturePhoto = () => {
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    if (video) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
      const data = canvas.toDataURL('image/png');
      setPreviews(prev => ({ ...prev, photo: data }));
      stopCamera();
    }
  };

  const stopCamera = () => {
    const stream = videoRef.current?.srcObject;
    const tracks = stream?.getTracks();
    tracks?.forEach(track => track.stop());
    setCameraActive(false);
  };

  return (
    <div className="module-container">
      <TabNavigation tabs={TABS} />

      <div className="form-section">
        <form onSubmit={handleSave}>

          <div className="form-photo-wrap" style={{ padding: '0 16px' }}>
            <div className="form-main-content">

              {isSectionVisible('EMPLOYEE INFORMATION') && (
                <>
                  <div className="sec-div">Employee Information</div>
                  <div className="form-section-container">
                    <div className="grid-3">
                      {getFieldInfo('id').is_visible && (
                        <div className="form-group" style={{ maxWidth: 120 }}>
                          <label>{getFieldInfo('id').label_en || 'Employee Id'}</label>
                          <input type="text" readOnly className="readonly-input" value={form.id || form.employeeId || ''} />
                        </div>
                      )}
                      {getFieldInfo('code').is_visible && (
                        <div className="form-group">
                          <label>{getFieldInfo('code').label_en || 'Employee Code'} <span className="req">*</span></label>
                          <input type="text" readOnly required className="readonly-input" value={form.code || form.employeeCode || ''} />
                        </div>
                      )}
                      {getFieldInfo('enrollNo').is_visible && (
                        <div className="form-group">
                          <label>{getFieldInfo('enrollNo').label_en || 'Enroll Number'}{getFieldInfo('enrollNo').is_mandatory && <span className="req">*</span>}</label>
                          <input type="text" required={getFieldInfo('enrollNo').is_mandatory} value={form.enrollNo} onChange={e => handleInputChange('enrollNo', e.target.value)} />
                        </div>
                      )}
                    </div>

                    <div className="grid-3" style={{ marginTop: '12px' }}>
                      {getFieldInfo('firstName').is_visible && (
                        <div className="form-group">
                          <label>{getFieldInfo('firstName').label_en || 'First Name'} {getFieldInfo('firstName').is_mandatory && <span className="req">*</span>}</label>
                          <input type="text" required={getFieldInfo('firstName').is_mandatory} placeholder="First Name" value={form.firstName} onChange={e => handleInputChange('firstName', e.target.value)} />
                        </div>
                      )}
                      {getFieldInfo('middleName').is_visible && (
                        <div className="form-group">
                          <label>{getFieldInfo('middleName').label_en || 'Middle Name'} {getFieldInfo('middleName').is_mandatory && <span className="req">*</span>}</label>
                          <input type="text" required={getFieldInfo('middleName').is_mandatory} placeholder="Middle Name" value={form.middleName} onChange={e => handleInputChange('middleName', e.target.value)} />
                        </div>
                      )}
                      {getFieldInfo('lastName').is_visible && (
                        <div className="form-group">
                          <label>{getFieldInfo('lastName').label_en || 'Last Name'} {getFieldInfo('lastName').is_mandatory && <span className="req">*</span>}</label>
                          <input type="text" required={getFieldInfo('lastName').is_mandatory} placeholder="Last Name" value={form.lastName} onChange={e => handleInputChange('lastName', e.target.value)} />
                        </div>
                      )}
                    </div>

                    <div className="grid-3" style={{ marginTop: '12px' }}>
                      {getFieldInfo('firstNameNp').is_visible && (
                        <div className="form-group">
                          <label>{getFieldInfo('firstNameNp').label_en || 'पहिलो नाम'} {getFieldInfo('firstNameNp').is_mandatory && <span className="req">*</span>}</label>
                          <NepaliTransliterationInput value={form.firstNameNp} onChange={v => handleInputChange('firstNameNp', v)} placeholder="पहिलो नाम" className="ne-font" required={getFieldInfo('firstNameNp').is_mandatory} />
                        </div>
                      )}
                      {getFieldInfo('middleNameNp').is_visible && (
                        <div className="form-group">
                          <label>{getFieldInfo('middleNameNp').label_en || 'बीचको नाम'} {getFieldInfo('middleNameNp').is_mandatory && <span className="req">*</span>}</label>
                          <NepaliTransliterationInput value={form.middleNameNp} onChange={v => handleInputChange('middleNameNp', v)} placeholder="बीचको नाम" className="ne-font" required={getFieldInfo('middleNameNp').is_mandatory} />
                        </div>
                      )}
                      {getFieldInfo('lastNameNp').is_visible && (
                        <div className="form-group">
                          <label>{getFieldInfo('lastNameNp').label_en || 'थर'} {getFieldInfo('lastNameNp').is_mandatory && <span className="req">*</span>}</label>
                          <NepaliTransliterationInput value={form.lastNameNp} onChange={v => handleInputChange('lastNameNp', v)} placeholder="थर" className="ne-font" required={getFieldInfo('lastNameNp').is_mandatory} />
                        </div>
                      )}
                    </div>

                    <div className="grid-4" style={{ marginTop: '12px' }}>
                      {getFieldInfo('gender').is_visible && (
                        <div className="form-group">
                          <label>{getFieldInfo('gender').label_en || 'Gender'} {getFieldInfo('gender').is_mandatory && <span className="req">*</span>}</label>
                          <SearchableSelect options={['Male', 'Female', 'Other']} value={form.gender} onChange={v => handleInputChange('gender', v)} required={getFieldInfo('gender').is_mandatory} />
                        </div>
                      )}
                      {getFieldInfo('dobBS').is_visible && (
                        <div className="form-group">
                          <label>{getFieldInfo('dobBS').label_en || 'Date of Birth (BS)'} {getFieldInfo('dobBS').is_mandatory && <span className="req">*</span>}</label>
                          <NepaliDatePicker value={form.dobBS} onChange={v => handleInputChange('dobBS', v)} required={getFieldInfo('dobBS').is_mandatory} />
                        </div>
                      )}
                      {getFieldInfo('dobAD').is_visible && (
                        <div className="form-group">
                          <label>{getFieldInfo('dobAD').label_en || 'Date of Birth (AD)'} {getFieldInfo('dobAD').is_mandatory && <span className="req">*</span>}</label>
                          <input type="date" value={form.dobAD} onChange={e => handleInputChange('dobAD', e.target.value)} required={getFieldInfo('dobAD').is_mandatory} />
                        </div>
                      )}
                      {getFieldInfo('bloodGroup').is_visible && (
                        <div className="form-group">
                          <label>{getFieldInfo('bloodGroup').label_en || 'Blood Group'} {getFieldInfo('bloodGroup').is_mandatory && <span className="req">*</span>}</label>
                          <input type="text" placeholder="A+, B-, etc" value={form.bloodGroup} onChange={e => handleInputChange('bloodGroup', e.target.value)} required={getFieldInfo('bloodGroup').is_mandatory} />
                        </div>
                      )}
                    </div>

                    <div className="grid-3" style={{ marginTop: '12px' }}>
                      {getFieldInfo('religion').is_visible && (
                        <div className="form-group">
                          <label>{getFieldInfo('religion').label_en || 'Religion'} {getFieldInfo('religion').is_mandatory && <span className="req">*</span>}</label>
                          <SearchableSelect options={religions} value={form.religion} onChange={v => handleInputChange('religion', v)} placeholder="Select Religion" required={getFieldInfo('religion').is_mandatory} />
                        </div>
                      )}
                      {getFieldInfo('janajati').is_visible && (
                        <div className="form-group">
                          <label>{getFieldInfo('janajati').label_en || 'Is Disadvantaged Janajati?'} {getFieldInfo('janajati').is_mandatory && <span className="req">*</span>}</label>
                          <label className="form-check" style={{ marginTop: '8px' }}>
                            <input type="checkbox" checked={form.janajati} onChange={e => handleInputChange('janajati', e.target.checked)} required={getFieldInfo('janajati').is_mandatory} />
                            <span style={{ fontSize: '13px' }}>Yes</span>
                          </label>
                        </div>
                      )}
                      {getFieldInfo('caste').is_visible && (
                        <div className="form-group">
                          <label>{getFieldInfo('caste').label_en || 'Caste / Ethnicity'} {getFieldInfo('caste').is_mandatory && <span className="req">*</span>}</label>
                          <SearchableSelect options={castes} value={form.caste} onChange={v => handleInputChange('caste', v)} placeholder="Select Caste" required={getFieldInfo('caste').is_mandatory} />
                        </div>
                      )}
                    </div>

                    <div className="grid-3" style={{ marginTop: '12px' }}>
                      {getFieldInfo('nationality').is_visible && (
                        <div className="form-group">
                          <label>{getFieldInfo('nationality').label_en || 'Nationality'} {getFieldInfo('nationality').is_mandatory && <span className="req">*</span>}</label>
                          <SearchableSelect options={nationalities} value={form.nationality || defaultNationality} onChange={v => handleInputChange('nationality', v)} placeholder="Select Nationality" required={getFieldInfo('nationality').is_mandatory} />
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}

              {isSectionVisible('CONTACT & PERSONAL') && (
                <>
                  <div className="grid-3" style={{ marginTop: '12px' }}>
                    {getFieldInfo('phone').is_visible && (
                      <div className="form-group">
                        <label>{getFieldInfo('phone').label_en || 'Personal Contact No.'} {getFieldInfo('phone').is_mandatory && <span className="req">*</span>}</label>
                        <input type="text" required={getFieldInfo('phone').is_mandatory} value={form.phone} onChange={e => handleInputChange('phone', e.target.value)} />
                      </div>
                    )}
                    {getFieldInfo('officePhone').is_visible && (
                      <div className="form-group">
                        <label>{getFieldInfo('officePhone').label_en || 'Office Contact No.'} {getFieldInfo('officePhone').is_mandatory && <span className="req">*</span>}</label>
                        <input type="text" required={getFieldInfo('officePhone').is_mandatory} value={form.officePhone} onChange={e => handleInputChange('officePhone', e.target.value)} />
                      </div>
                    )}
                    {getFieldInfo('personalEmail').is_visible && (
                      <div className="form-group">
                        <label>{getFieldInfo('personalEmail').label_en || 'Personal Email'} {getFieldInfo('personalEmail').is_mandatory && <span className="req">*</span>}</label>
                        <input type="email" required={getFieldInfo('personalEmail').is_mandatory} value={form.personalEmail} onChange={e => handleInputChange('personalEmail', e.target.value)} />
                      </div>
                    )}
                  </div>

                  <div className="grid-3" style={{ marginTop: '12px' }}>
                    {getFieldInfo('officeEmail').is_visible && (
                      <div className="form-group">
                        <label>{getFieldInfo('officeEmail').label_en || 'Official Email'} {getFieldInfo('officeEmail').is_mandatory && <span className="req">*</span>}</label>
                        <input type="email" required={getFieldInfo('officeEmail').is_mandatory} value={form.officeEmail} onChange={e => handleInputChange('officeEmail', e.target.value)} />
                      </div>
                    )}
                    {getFieldInfo('maritalStatus').is_visible && (
                      <div className="form-group">
                        <label>{getFieldInfo('maritalStatus').label_en || 'Marital Status'} {getFieldInfo('maritalStatus').is_mandatory && <span className="req">*</span>}</label>
                        <SearchableSelect options={['Single', 'Married', 'Divorced', 'Widowed']} value={form.maritalStatus} onChange={v => handleInputChange('maritalStatus', v)} required={getFieldInfo('maritalStatus').is_mandatory} />
                      </div>
                    )}
                    {getFieldInfo('spouseName').is_visible && (
                      <div className="form-group">
                        <label>{getFieldInfo('spouseName').label_en || 'Spouse Name'}</label>
                        <input type="text" value={form.spouseName} onChange={e => handleInputChange('spouseName', e.target.value)} disabled={form.maritalStatus === 'Single'} style={form.maritalStatus === 'Single' ? { background: '#f1f5f9', color: '#94a3b8' } : {}} />
                      </div>
                    )}
                  </div>

                  <div className="grid-3" style={{ marginTop: '12px' }}>
                    {getFieldInfo('spousePhone').is_visible && (
                      <div className="form-group">
                        <label>{getFieldInfo('spousePhone').label_en || 'Spouse Contact No.'} {getFieldInfo('spousePhone').is_mandatory && <span className="req">*</span>}</label>
                        <input type="text" required={getFieldInfo('spousePhone').is_mandatory} value={form.spousePhone} onChange={e => handleInputChange('spousePhone', e.target.value)} disabled={form.maritalStatus === 'Single'} style={form.maritalStatus === 'Single' ? { background: '#f1f5f9', color: '#94a3b8' } : {}} />
                      </div>
                    )}
                    {getFieldInfo('anniversary').is_visible && (
                      <div className="form-group" style={form.maritalStatus === 'Single' ? { opacity: 0.5, pointerEvents: 'none' } : {}}>
                        <label>{getFieldInfo('anniversary').label_en || 'Anniversary Date (BS)'}</label>
                        <NepaliDatePicker value={form.anniversary} onChange={v => handleInputChange('anniversary', v)} />
                      </div>
                    )}
                  </div>
                </>
              )}

              {isSectionVisible('FAMILY DETAILS') && (
                <>
                  <div className="grid-2" style={{ marginTop: '12px' }}>
                    {getFieldInfo('fatherName').is_visible && (
                      <div className="form-group">
                        <label>{getFieldInfo('fatherName').label_en || 'Father Name'} {getFieldInfo('fatherName').is_mandatory && <span className="req">*</span>}</label>
                        <input type="text" required={getFieldInfo('fatherName').is_mandatory} value={form.fatherName} onChange={e => handleInputChange('fatherName', e.target.value)} />
                      </div>
                    )}
                    {getFieldInfo('fatherPhone').is_visible && (
                      <div className="form-group">
                        <label>{getFieldInfo('fatherPhone').label_en || 'Father Contact No.'} {getFieldInfo('fatherPhone').is_mandatory && <span className="req">*</span>}</label>
                        <input type="text" required={getFieldInfo('fatherPhone').is_mandatory} value={form.fatherPhone} onChange={e => handleInputChange('fatherPhone', e.target.value)} />
                      </div>
                    )}
                  </div>

                  <div className="grid-3" style={{ marginTop: '12px' }}>
                    {getFieldInfo('motherName').is_visible && (
                      <div className="form-group">
                        <label>{getFieldInfo('motherName').label_en || 'Mother Name'} {getFieldInfo('motherName').is_mandatory && <span className="req">*</span>}</label>
                        <input type="text" required={getFieldInfo('motherName').is_mandatory} value={form.motherName} onChange={e => handleInputChange('motherName', e.target.value)} />
                      </div>
                    )}
                    {getFieldInfo('motherPhone').is_visible && (
                      <div className="form-group">
                        <label>{getFieldInfo('motherPhone').label_en || 'Mother Contact No.'} {getFieldInfo('motherPhone').is_mandatory && <span className="req">*</span>}</label>
                        <input type="text" required={getFieldInfo('motherPhone').is_mandatory} value={form.motherPhone} onChange={e => handleInputChange('motherPhone', e.target.value)} />
                      </div>
                    )}
                    {getFieldInfo('grandFatherName').is_visible && (
                      <div className="form-group">
                        <label>{getFieldInfo('grandFatherName').label_en || 'Grand Father Name'} {getFieldInfo('grandFatherName').is_mandatory && <span className="req">*</span>}</label>
                        <input type="text" required={getFieldInfo('grandFatherName').is_mandatory} value={form.grandFatherName} onChange={e => handleInputChange('grandFatherName', e.target.value)} />
                      </div>
                    )}
                  </div>
                </>
              )}

              {getFieldInfo('qualification').is_visible && (
                <div className="form-group" style={{ marginTop: '12px' }}>
                  <label>{getFieldInfo('qualification').label_en || 'Qualification'} {getFieldInfo('qualification').is_mandatory && <span className="req">*</span>}</label>
                  <input type="text" required={getFieldInfo('qualification').is_mandatory} value={form.qualification} onChange={e => handleInputChange('qualification', e.target.value)} />
                </div>
              )}
            </div>

            <div className="form-photo-panel">
              <input type="file" ref={sigInputRef} hidden accept="image/*" onChange={(e) => handleFileSelect(e, 'signature')} />
              <input ref={photoInputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={(e) => handleFileSelect(e, 'photo')} />

              <div
                className="photo-circle-frame"
                style={{ width: '130px', height: '160px', borderRadius: '6px', border: '1px solid #d1d5db', cursor: 'pointer', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8fafc', position: 'relative' }}
                onClick={() => setPhotoModal(true)}
                title="Click to manage photo"
              >
                {previews.photo ? (
                  <>
                    <img src={previews.photo} alt="Profile" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    <div
                      className="photo-overlay"
                      style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: 0, transition: '0.2s', zIndex: 10 }}
                      onMouseEnter={(e) => e.currentTarget.style.opacity = 1}
                      onMouseLeave={(e) => e.currentTarget.style.opacity = 0}
                    >
                      <button type="button" onClick={(e) => { e.stopPropagation(); setMediaPreview({ show: true, url: previews.photo, title: 'Employee Photo' }); }} style={{ background: 'white', border: 'none', borderRadius: '50%', width: '36px', height: '36px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
                        <Eye size={18} color="var(--primary)" />
                      </button>
                    </div>
                  </>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', pointerEvents: 'none' }}>
                    {/* Custom Solid Silhouette */}
                    <div style={{ width: '54px', height: '54px', borderRadius: '50%', background: '#e2e8f0', position: 'relative', marginBottom: '12px', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <div style={{ width: '20px', height: '20px', background: '#cbd5e1', borderRadius: '50%', position: 'absolute', top: '8px' }}></div>
                      <div style={{ width: '36px', height: '26px', background: '#cbd5e1', borderRadius: '18px 18px 0 0', position: 'absolute', bottom: '-4px' }}></div>
                    </div>
                    <span style={{ fontSize: '10px', color: '#64748b', fontWeight: '500', lineHeight: '1.4' }}>Click to upload</span>
                    <span style={{ fontSize: '9px', color: '#94a3af' }}>2×2 inch JPG/PNG</span>
                  </div>
                )}
              </div>

              <div className="photo-actions" style={{ marginTop: '10px' }}>
                <button type="button" className="btn-upload btn-teal" onClick={() => setPhotoModal(true)}>
                  Manage Photo
                </button>
              </div>

              <div className="sig-upload-box" style={{ width: '130px', height: '52px', border: '1px dashed #d1d5db', borderRadius: '6px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#9ca3af', fontSize: '10px', marginTop: '10px', position: 'relative', overflow: 'hidden' }}>
                {previews.signature ? (
                  <img src={previews.signature} alt="Signature" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                ) : (
                  'Signature'
                )}
              </div>

              <button type="button" className="btn-upload btn-outline" style={{ width: '130px', marginTop: '6px' }} onClick={() => sigInputRef.current?.click()}>
                Upload Signature
              </button>
            </div>
          </div>

          {isSectionVisible('PERSONAL IDS & DOCUMENTS') && (
            <>
              <div className="sec-div">Identification Number</div>
              <div className="form-section-container">
                <div className="grid-4">
                  {getFieldInfo('panId').is_visible && (
                    <div className="form-group">
                      <label>{getFieldInfo('panId').label_en || 'Pan Id'} {getFieldInfo('panId').is_mandatory && <span className="req">*</span>}</label>
                      <input type="text" required={getFieldInfo('panId').is_mandatory} value={form.panId} onChange={e => handleInputChange('panId', e.target.value)} />
                    </div>
                  )}
                  {getFieldInfo('citizenshipNo').is_visible && (
                    <div className="form-group">
                      <label>{getFieldInfo('citizenshipNo').label_en || 'Citizenship No.'} {getFieldInfo('citizenshipNo').is_mandatory && <span className="req">*</span>}</label>
                      <input type="text" required={getFieldInfo('citizenshipNo').is_mandatory} value={form.citizenshipNo} onChange={e => handleInputChange('citizenshipNo', e.target.value)} />
                    </div>
                  )}
                  {getFieldInfo('citizenshipIssueDate').is_visible && (
                    <div className="form-group">
                      <label>{getFieldInfo('citizenshipIssueDate').label_en || 'Citizenship Issue Date (BS)'} {getFieldInfo('citizenshipIssueDate').is_mandatory && <span className="req">*</span>}</label>
                      <NepaliDatePicker value={form.citizenshipIssueDate} onChange={v => handleInputChange('citizenshipIssueDate', v)} required={getFieldInfo('citizenshipIssueDate').is_mandatory} />
                    </div>
                  )}
                  {getFieldInfo('citizenshipIssuePlace').is_visible && (
                    <div className="form-group">
                      <label>{getFieldInfo('citizenshipIssuePlace').label_en || 'Citizenship Issue Place'} {getFieldInfo('citizenshipIssuePlace').is_mandatory && <span className="req">*</span>}</label>
                      <input type="text" required={getFieldInfo('citizenshipIssuePlace').is_mandatory} value={form.citizenshipIssuePlace} onChange={e => handleInputChange('citizenshipIssuePlace', e.target.value)} />
                    </div>
                  )}
                </div>
                <div className="grid-4" style={{ marginTop: '12px' }}>
                  {getFieldInfo('licenseNo').is_visible && (
                    <div className="form-group">
                      <label>{getFieldInfo('licenseNo').label_en || 'Driving Licence No.'} {getFieldInfo('licenseNo').is_mandatory && <span className="req">*</span>}</label>
                      <input type="text" required={getFieldInfo('licenseNo').is_mandatory} value={form.licenseNo} onChange={e => handleInputChange('licenseNo', e.target.value)} />
                    </div>
                  )}
                  {getFieldInfo('licenseIssueDate').is_visible && (
                    <div className="form-group">
                      <label>{getFieldInfo('licenseIssueDate').label_en || 'Licence Issue Date (BS)'} {getFieldInfo('licenseIssueDate').is_mandatory && <span className="req">*</span>}</label>
                      <NepaliDatePicker value={form.licenseIssueDate} onChange={v => handleInputChange('licenseIssueDate', v)} required={getFieldInfo('licenseIssueDate').is_mandatory} />
                    </div>
                  )}
                  {getFieldInfo('licenseExpiryDate').is_visible && (
                    <div className="form-group">
                      <label>{getFieldInfo('licenseExpiryDate').label_en || 'Licence Expiry Date (BS)'} {getFieldInfo('licenseExpiryDate').is_mandatory && <span className="req">*</span>}</label>
                      <NepaliDatePicker value={form.licenseExpiryDate} onChange={v => handleInputChange('licenseExpiryDate', v)} required={getFieldInfo('licenseExpiryDate').is_mandatory} />
                    </div>
                  )}
                  {getFieldInfo('licenseIssuePlace').is_visible && (
                    <div className="form-group">
                      <label>{getFieldInfo('licenseIssuePlace').label_en || 'Licence Issue Place'} {getFieldInfo('licenseIssuePlace').is_mandatory && <span className="req">*</span>}</label>
                      <input type="text" required={getFieldInfo('licenseIssuePlace').is_mandatory} value={form.licenseIssuePlace} onChange={e => handleInputChange('licenseIssuePlace', e.target.value)} />
                    </div>
                  )}
                </div>
              </div>
            </>
          )}

          {/* Documents Upload Section */}
          <>
            <div className="sec-div">Documents</div>
            <div className="form-section-container">
              <div className="grid-4">
                {['pan', 'citizenship', 'nationalId', 'license'].map(docKey => {
                  const labels = { pan: 'PAN Card', citizenship: 'Citizenship', nationalId: 'National ID', license: 'Driving License' };
                  const fieldKeys = { pan: 'panPhoto', citizenship: 'citizenshipPhoto', nationalId: 'nationalIdPhoto', license: 'licensePhoto' };
                  // Only treat as having a document if the URL is a fully-valid (non-truncated) data URL or HTTP URL
                  const rawUrl = docPreviews[docKey] || form[fieldKeys[docKey]];
                  const hasDoc = isValidDocUrl(rawUrl);
                  return (
                    <div key={docKey} className="form-group">
                      <label>{labels[docKey]}</label>
                      <div style={{ border: '1px dashed #cbd5e1', borderRadius: '6px', padding: '10px', textAlign: 'center', minHeight: '100px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '8px', position: 'relative', background: '#f8fafc' }}>
                        {hasDoc ? (
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '5px' }}>
                            {rawUrl.toLowerCase().endsWith('.pdf') ? (
                              <div style={{ fontSize: '14px', color: '#64748b' }}>PDF Document</div>
                            ) : (
                              <img
                                src={rawUrl}
                                alt={labels[docKey]}
                                style={{ maxWidth: '100%', maxHeight: '80px', objectFit: 'contain', borderRadius: '4px', cursor: 'pointer' }}
                                onClick={() => setMediaPreview({ show: true, url: rawUrl, title: labels[docKey] })}
                                onError={e => { e.target.style.display = 'none'; }}
                              />
                            )}
                            <div style={{ display: 'flex', gap: '5px' }}>
                              <button type="button" onClick={() => setMediaPreview({ show: true, url: rawUrl, title: labels[docKey] })} style={{ fontSize: '10px', color: 'var(--primary)', background: 'none', border: '1px solid var(--primary)', borderRadius: '4px', padding: '2px 6px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '3px' }}><Eye size={10} />View</button>
                              <button type="button" onClick={() => handleDownload(rawUrl, `${docKey}.png`)} style={{ fontSize: '10px', color: '#10b981', background: 'none', border: '1px solid #10b981', borderRadius: '4px', padding: '2px 6px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '3px' }}><Download size={10} />Get</button>
                              <button type="button" onClick={() => { setDocPreviews(p => ({ ...p, [docKey]: null })); handleInputChange(fieldKeys[docKey], ''); }} style={{ fontSize: '10px', color: '#ef4444', background: 'none', border: '1px solid #ef4444', borderRadius: '4px', padding: '2px 6px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '3px' }}><Trash2 size={10} />Del</button>
                            </div>
                          </div>
                        ) : (
                          <label style={{ cursor: 'pointer', fontSize: '12px', color: '#64748b' }}>
                            <span style={{ display: 'block', fontSize: '20px' }}>📎</span>
                            Click to Upload
                            <input type="file" accept="image/*,application/pdf" style={{ display: 'none' }}
                              onChange={e => {
                                const file = e.target.files[0];
                                if (!file) return;
                                const reader = new FileReader();
                                reader.onloadend = () => {
                                  setDocPreviews(p => ({ ...p, [docKey]: reader.result }));
                                  handleInputChange(fieldKeys[docKey], reader.result);
                                };
                                reader.readAsDataURL(file);
                              }}
                            />
                          </label>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </>

          {isSectionVisible('OFFICIAL DETAILS') && (
            <>
              <div className="sec-div">Official Detail</div>
              <div className="form-section-container">
                <div className="grid-4">
                  {getFieldInfo('department').is_visible && (
                    <div className="form-group">
                      <label>{getFieldInfo('department').label_en || 'Department'} {getFieldInfo('department').is_mandatory && <span className="req">*</span>}</label>
                      <SearchableSelect options={departments} value={form.department} onChange={v => handleInputChange('department', v)} placeholder="Select Department" required={getFieldInfo('department').is_mandatory} />
                    </div>
                  )}
                  {getFieldInfo('designation').is_visible && (
                    <div className="form-group">
                      <label>{getFieldInfo('designation').label_en || 'Designation'} {getFieldInfo('designation').is_mandatory && <span className="req">*</span>}</label>
                      <SearchableSelect options={designations} value={form.designation} onChange={v => handleInputChange('designation', v)} placeholder="Select Designation" required={getFieldInfo('designation').is_mandatory} />
                    </div>
                  )}
                  {getFieldInfo('category').is_visible && (
                    <div className="form-group">
                      <label>{getFieldInfo('category').label_en || 'Category'} {getFieldInfo('category').is_mandatory && <span className="req">*</span>}</label>
                      <SearchableSelect options={categories} value={form.category} onChange={v => handleInputChange('category', v)} placeholder="Select Category" required={getFieldInfo('category').is_mandatory} />
                    </div>
                  )}
                  {getFieldInfo('level').is_visible && (
                    <div className="form-group">
                      <label>{getFieldInfo('level').label_en || 'Level'} {getFieldInfo('level').is_mandatory && <span className="req">*</span>}</label>
                      <SearchableSelect options={levels} value={form.level} onChange={v => handleInputChange('level', v)} placeholder="Select Level" required={getFieldInfo('level').is_mandatory} />
                    </div>
                  )}
                </div>
                <div className="grid-4" style={{ marginTop: '12px' }}>
                  {getFieldInfo('isTeaching').is_visible && (
                    <div className="form-group">
                      <label>{getFieldInfo('isTeaching').label_en || 'Is Teaching'} {getFieldInfo('isTeaching').is_mandatory && <span className="req">*</span>}</label>
                      <div style={{ display: 'flex', gap: '15px', marginTop: '8px' }}>
                        <label style={{ display: 'flex', gap: '5px', fontSize: '13px', cursor: 'pointer', alignItems: 'center' }}>
                          <input type="radio" name="isTeaching" value="Yes" checked={form.isTeaching === 'Yes'} onChange={e => handleInputChange('isTeaching', e.target.value)} required={getFieldInfo('isTeaching').is_mandatory} /> Yes
                        </label>
                        <label style={{ display: 'flex', gap: '5px', fontSize: '13px', cursor: 'pointer', alignItems: 'center' }}>
                          <input type="radio" name="isTeaching" value="No" checked={form.isTeaching === 'No'} onChange={e => handleInputChange('isTeaching', e.target.value)} required={getFieldInfo('isTeaching').is_mandatory} /> No
                        </label>
                      </div>
                    </div>
                  )}
                  {getFieldInfo('subjectTeacher').is_visible && (
                    <div className="form-group">
                      <label>{getFieldInfo('subjectTeacher').label_en || 'Subject Teacher'} {getFieldInfo('subjectTeacher').is_mandatory && <span className="req">*</span>}</label>
                      <input type="text" value={form.subjectTeacher} onChange={e => handleInputChange('subjectTeacher', e.target.value)} required={getFieldInfo('subjectTeacher').is_mandatory} />
                    </div>
                  )}
                  {getFieldInfo('serviceType').is_visible && (
                    <div className="form-group">
                      <label>{getFieldInfo('serviceType').label_en || 'Service Type'} {getFieldInfo('serviceType').is_mandatory && <span className="req">*</span>}</label>
                      <SearchableSelect options={serviceTypes} value={form.serviceType} onChange={v => handleInputChange('serviceType', v)} placeholder="Select Service" required={getFieldInfo('serviceType').is_mandatory} />
                    </div>
                  )}
                  {getFieldInfo('joinDate').is_visible && (
                    <div className="form-group">
                      <label>{getFieldInfo('joinDate').label_en || 'Date of Joining (BS)'} {getFieldInfo('joinDate').is_mandatory && <span className="req">*</span>}</label>
                      <NepaliDatePicker value={form.joinDate} onChange={v => handleInputChange('joinDate', v)} required={getFieldInfo('joinDate').is_mandatory} />
                    </div>
                  )}
                </div>
              </div>
            </>
          )}

          {isSectionVisible('ADDRESS (PERMANENT)') && (
            <>
              <div className="sec-div">Permanent Address</div>
              <div className="form-section-container">
                <div className="grid-4">
                  {getFieldInfo('pCountry').is_visible && (
                    <div className="form-group">
                      <label>{getFieldInfo('pCountry').label_en || 'Country'} {getFieldInfo('pCountry').is_mandatory && <span className="req">*</span>}</label>
                      <input type="text" required={getFieldInfo('pCountry').is_mandatory} value={form.pCountry} onChange={e => handleInputChange('pCountry', e.target.value)} />
                    </div>
                  )}
                  {getFieldInfo('pProvince').is_visible && (
                    <div className="form-group">
                      <label>{getFieldInfo('pProvince').label_en || 'Province'} {getFieldInfo('pProvince').is_mandatory && <span className="req">*</span>}</label>
                      <SearchableSelect
                        options={provinceOptions}
                        value={form.pProvince}
                        onChange={v => handleInputChange('pProvince', v)}
                        placeholder="Select Province"
                        required={getFieldInfo('pProvince').is_mandatory}
                      />
                    </div>
                  )}
                  {getFieldInfo('pDistrict').is_visible && (
                    <div className="form-group">
                      <label>{getFieldInfo('pDistrict').label_en || 'District'} {getFieldInfo('pDistrict').is_mandatory && <span className="req">*</span>}</label>
                      <SearchableSelect
                        options={getDistrictOptions(form.pProvince)}
                        value={form.pDistrict}
                        onChange={v => handleInputChange('pDistrict', v)}
                        placeholder={form.pProvince ? 'Select District' : 'Select Province First'}
                        disabled={!form.pProvince}
                        required={getFieldInfo('pDistrict').is_mandatory}
                      />
                    </div>
                  )}
                  {getFieldInfo('pMunicipality').is_visible && (
                    <div className="form-group">
                      <label>{getFieldInfo('pMunicipality').label_en || 'Municipality/VDC'} {getFieldInfo('pMunicipality').is_mandatory && <span className="req">*</span>}</label>
                      <SearchableSelect
                        options={getMunicipalityOptions(form.pProvince, form.pDistrict)}
                        value={form.pMunicipality}
                        onChange={v => handleInputChange('pMunicipality', v)}
                        placeholder={form.pDistrict ? 'Select Municipality' : 'Select District First'}
                        disabled={!form.pProvince || !form.pDistrict}
                        required={getFieldInfo('pMunicipality').is_mandatory}
                      />
                    </div>
                  )}
                </div>
                <div className="grid-3" style={{ marginTop: '12px' }}>
                  <div className="form-group">
                    <label>Ward No.</label>
                    <SearchableSelect
                      options={getWardOptions(form.pProvince, form.pDistrict, form.pMunicipality)}
                      value={form.pWard}
                      onChange={v => handleInputChange('pWard', v)}
                      placeholder={form.pMunicipality ? 'Select Ward No.' : 'Select Municipality First'}
                      disabled={!form.pProvince || !form.pDistrict || !form.pMunicipality}
                    />
                  </div>
                  <div className="form-group">
                    <label>Street</label>
                    <input type="text" value={form.pStreet} onChange={e => handleInputChange('pStreet', e.target.value)} />
                  </div>
                  <div className="form-group">
                    <label>Full Address</label>
                    <input type="text" value={form.pFullAddress} onChange={e => handleInputChange('pFullAddress', e.target.value)} />
                  </div>
                </div>
              </div>
            </>
          )}

          {isSectionVisible('ADDRESS (TEMPORARY)') && (
            <>
              <div className="sec-div">Temporary Address</div>
              <div className="form-section-container">
                <label className="form-check" style={{ marginBottom: '16px' }}>
                  <input type="checkbox" checked={form.tSameAsP} onChange={e => handleInputChange('tSameAsP', e.target.checked)} />
                  <span style={{ fontSize: '13px' }}>Same as Permanent Address</span>
                </label>
                <div className="grid-4">
                  {getFieldInfo('tCountry').is_visible && (
                    <div className="form-group">
                      <label>{getFieldInfo('tCountry').label_en || 'Country'} {getFieldInfo('tCountry').is_mandatory && <span className="req">*</span>}</label>
                      <input type="text" required={getFieldInfo('tCountry').is_mandatory} value={form.tCountry} onChange={e => handleInputChange('tCountry', e.target.value)} readOnly={form.tSameAsP} className={form.tSameAsP ? 'readonly-input' : ''} />
                    </div>
                  )}
                  {getFieldInfo('tProvince').is_visible && (
                    <div className="form-group">
                      <label>{getFieldInfo('tProvince').label_en || 'Province'} {getFieldInfo('tProvince').is_mandatory && <span className="req">*</span>}</label>
                      <SearchableSelect
                        options={provinceOptions}
                        value={form.tProvince}
                        onChange={v => handleInputChange('tProvince', v)}
                        placeholder="Select Province"
                        disabled={form.tSameAsP}
                        required={getFieldInfo('tProvince').is_mandatory}
                      />
                    </div>
                  )}
                  {getFieldInfo('tDistrict').is_visible && (
                    <div className="form-group">
                      <label>{getFieldInfo('tDistrict').label_en || 'District'} {getFieldInfo('tDistrict').is_mandatory && <span className="req">*</span>}</label>
                      <SearchableSelect
                        options={getDistrictOptions(form.tProvince)}
                        value={form.tDistrict}
                        onChange={v => handleInputChange('tDistrict', v)}
                        placeholder={form.tProvince ? 'Select District' : 'Select Province First'}
                        disabled={form.tSameAsP || !form.tProvince}
                        required={getFieldInfo('tDistrict').is_mandatory}
                      />
                    </div>
                  )}
                  {getFieldInfo('tMunicipality').is_visible && (
                    <div className="form-group">
                      <label>{getFieldInfo('tMunicipality').label_en || 'Municipality/VDC'} {getFieldInfo('tMunicipality').is_mandatory && <span className="req">*</span>}</label>
                      <SearchableSelect
                        options={getMunicipalityOptions(form.tProvince, form.tDistrict)}
                        value={form.tMunicipality}
                        onChange={v => handleInputChange('tMunicipality', v)}
                        placeholder={form.tDistrict ? 'Select Municipality' : 'Select District First'}
                        disabled={form.tSameAsP || !form.tProvince || !form.tDistrict}
                        required={getFieldInfo('tMunicipality').is_mandatory}
                      />
                    </div>
                  )}
                </div>
                <div className="grid-3" style={{ marginTop: '12px' }}>
                  <div className="form-group">
                    <label>Ward No.</label>
                    <SearchableSelect
                      options={getWardOptions(form.tProvince, form.tDistrict, form.tMunicipality)}
                      value={form.tWard}
                      onChange={v => handleInputChange('tWard', v)}
                      placeholder={form.tMunicipality ? 'Select Ward No.' : 'Select Municipality First'}
                      disabled={form.tSameAsP || !form.tProvince || !form.tDistrict || !form.tMunicipality}
                      readOnly={form.tSameAsP}
                      className={form.tSameAsP ? 'readonly-input' : ''}
                    />
                  </div>
                  <div className="form-group">
                    <label>Street</label>
                    <input type="text" value={form.tStreet} onChange={e => handleInputChange('tStreet', e.target.value)} readOnly={form.tSameAsP} className={form.tSameAsP ? 'readonly-input' : ''} />
                  </div>
                  <div className="form-group">
                    <label>Full Address</label>
                    <input type="text" value={form.tFullAddress} onChange={e => handleInputChange('tFullAddress', e.target.value)} readOnly={form.tSameAsP} className={form.tSameAsP ? 'readonly-input' : ''} />
                  </div>
                </div>
              </div>
            </>
          )}

          {isSectionVisible('EMERGENCY & FINANCIALS') && (
            <>
              <div className="sec-div">Emergency Contact</div>
              <div className="form-section-container">
                <div className="grid-3">
                  {getFieldInfo('emergName').is_visible && (
                    <div className="form-group">
                      <label>{getFieldInfo('emergName').label_en || 'Person Name'} {getFieldInfo('emergName').is_mandatory && <span className="req">*</span>}</label>
                      <input type="text" required={getFieldInfo('emergName').is_mandatory} value={form.emergName} onChange={e => handleInputChange('emergName', e.target.value)} />
                    </div>
                  )}
                  {getFieldInfo('emergRel').is_visible && (
                    <div className="form-group">
                      <label>{getFieldInfo('emergRel').label_en || 'Relationship'} {getFieldInfo('emergRel').is_mandatory && <span className="req">*</span>}</label>
                      <input type="text" required={getFieldInfo('emergRel').is_mandatory} value={form.emergRel} onChange={e => handleInputChange('emergRel', e.target.value)} />
                    </div>
                  )}
                  {getFieldInfo('emergAddr').is_visible && (
                    <div className="form-group">
                      <label>{getFieldInfo('emergAddr').label_en || 'Address'} {getFieldInfo('emergAddr').is_mandatory && <span className="req">*</span>}</label>
                      <input type="text" required={getFieldInfo('emergAddr').is_mandatory} value={form.emergAddr} onChange={e => handleInputChange('emergAddr', e.target.value)} />
                    </div>
                  )}
                </div>
              </div>

              <div className="sec-div">Bank Account</div>
              <div className="form-section-container">
                <div className="grid-4">
                  {getFieldInfo('bankName').is_visible && (
                    <div className="form-group">
                      <label>{getFieldInfo('bankName').label_en || 'Bank Name'} {getFieldInfo('bankName').is_mandatory && <span className="req">*</span>}</label>
                      <input type="text" required={getFieldInfo('bankName').is_mandatory} value={form.bankName} onChange={e => handleInputChange('bankName', e.target.value)} />
                    </div>
                  )}
                  {getFieldInfo('bankBranch').is_visible && (
                    <div className="form-group">
                      <label>{getFieldInfo('bankBranch').label_en || 'Branch'} {getFieldInfo('bankBranch').is_mandatory && <span className="req">*</span>}</label>
                      <input type="text" required={getFieldInfo('bankBranch').is_mandatory} value={form.bankBranch} onChange={e => handleInputChange('bankBranch', e.target.value)} />
                    </div>
                  )}
                  {getFieldInfo('bankAccNo').is_visible && (
                    <div className="form-group">
                      <label>{getFieldInfo('bankAccNo').label_en || 'Account No.'} {getFieldInfo('bankAccNo').is_mandatory && <span className="req">*</span>}</label>
                      <input type="text" required={getFieldInfo('bankAccNo').is_mandatory} value={form.bankAccNo} onChange={e => handleInputChange('bankAccNo', e.target.value)} />
                    </div>
                  )}
                  {getFieldInfo('bankAccName').is_visible && (
                    <div className="form-group">
                      <label>{getFieldInfo('bankAccName').label_en || 'Account Name'} {getFieldInfo('bankAccName').is_mandatory && <span className="req">*</span>}</label>
                      <input type="text" required={getFieldInfo('bankAccName').is_mandatory} value={form.bankAccName} onChange={e => handleInputChange('bankAccName', e.target.value)} />
                    </div>
                  )}
                </div>
              </div>
            </>
          )}

          <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', padding: '20px 0 24px', borderTop: '1px solid #e5e7eb', marginTop: '30px' }}>
            <button type="button" className="btn btn-success" onClick={() => window.history.back()}>Back To List</button>
            <Button type="button" variant="outline" onClick={() => {
              setModal({
                show: true,
                type: 'warning',
                title: 'Reset Form',
                message: 'Are you sure you want to reset the form?',
                confirmText: 'Reset Now',
                showCancel: true,
                onConfirm: () => { setForm(initialForm); setModal({ ...modal, show: false }); }
              });
            }}>Reset</Button>
            <Button type="submit" variant="primary" style={{ padding: '7px 40px' }}>
              {isEditMode ? 'Update' : 'Save'}
            </Button>
          </div>
        </form>
      </div>

      {photoModal && (
        <div className="photo-modal-overlay" onClick={() => setPhotoModal(false)}>
          <div className="photo-modal" onClick={e => e.stopPropagation()}>
            <div className="photo-modal-header">
              <h3>Employee Photo</h3>
              <button className="photo-modal-close" onClick={() => setPhotoModal(false)}>Close</button>
            </div>
            <div className="photo-modal-body">
              <div className="photo-circle-frame">
                {cameraActive ? (
                  <video ref={videoRef} autoPlay playsInline style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : previews.photo ? (
                  <img src={previews.photo} alt="Profile" />
                ) : (
                  <div className="photo-circle-placeholder"><span>No Photo</span></div>
                )}
              </div>
              <p style={{ fontSize: '11px', color: '#6b7280', textAlign: 'center', margin: '12px 0' }}>Recommended: 2×2 inch, JPG/PNG, max 500KB</p>
            </div>
            <div className="photo-modal-actions">
              {cameraActive ? (
                <Button variant="primary" onClick={capturePhoto}>Capture</Button>
              ) : (
                <>
                  <Button variant="primary" onClick={() => photoInputRef.current?.click()}>Upload</Button>
                  <button className="btn btn-dark" onClick={startCamera}>Camera</button>
                  {previews.photo && (
                    <button className="btn btn-success" onClick={() => handleDownload(previews.photo, 'employee_photo.png')}>Download</button>
                  )}
                </>
              )}
              {previews.photo && !cameraActive && (
                <Button variant="danger" onClick={handleRemovePhoto}>Remove</Button>
              )}
              <Button variant="outline" onClick={() => { if (cameraActive) stopCamera(); setPhotoModal(false); }}>Cancel</Button>
            </div>
          </div>
        </div>
      )}

      <AlertModal
        show={modal.show}
        title={modal.title}
        message={modal.message}
        type={modal.type}
        showCancel={modal.showCancel}
        confirmText={modal.confirmText}
        onClose={() => setModal({ ...modal, show: false })}
        onConfirm={modal.onConfirm}
      />

      {mediaPreview.show && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0,0,0,0.85)',
            zIndex: 9999,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '40px',
          }}
          onClick={() => setMediaPreview({ show: false, url: '', title: '' })}
        >
          <div style={{ position: 'absolute', top: '20px', right: '30px', display: 'flex', gap: '15px' }}>
            <button
              onClick={(e) => {
                e.stopPropagation();
                const isPdf = mediaPreview.url.toLowerCase().startsWith('data:application/pdf') || mediaPreview.url.toLowerCase().endsWith('.pdf');
                handleDownload(mediaPreview.url, `preview_file${isPdf ? '.pdf' : '.png'}`);
              }}
              style={{
                background: 'var(--primary)',
                color: 'white',
                border: 'none',
                padding: '8px 20px',
                borderRadius: '4px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                fontWeight: '500',
              }}
            >
              <Download size={18} /> Download
            </button>
            <button
              onClick={() => setMediaPreview({ show: false, url: '', title: '' })}
              style={{
                background: 'rgba(255,255,255,0.2)',
                color: 'white',
                border: 'none',
                width: '40px',
                height: '40px',
                borderRadius: '50%',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <X size={24} />
            </button>
          </div>
          <div
            style={{
              background: 'white',
              padding: '10px',
              borderRadius: '8px',
              maxWidth: '90vw',
              maxHeight: '80vh',
              overflow: 'hidden',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {(() => {
              const isPdf = mediaPreview.url.toLowerCase().startsWith('data:application/pdf') || mediaPreview.url.toLowerCase().endsWith('.pdf');
              return isPdf ? (
                <embed src={mediaPreview.url} type="application/pdf" width="100%" height="75vh" />
              ) : (
                <img
                  src={mediaPreview.url}
                  alt={mediaPreview.title}
                  style={{ maxWidth: '100%', maxHeight: '75vh', display: 'block', borderRadius: '4px' }}
                />
              );
            })()}
            <div style={{ padding: '15px 5px 5px', textAlign: 'center', fontWeight: '600', color: '#1f2937' }}>
              {mediaPreview.title}
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default AddEmployeePage;
