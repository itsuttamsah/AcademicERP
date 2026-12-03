import React, { useState, useRef, useEffect } from 'react';
import TabNavigation from '@/components/TabNavigation';
import AlertModal from '@/components/AlertModal';
import NepaliDatePicker from '@/components/NepaliDatePicker';
import SearchableSelect from '@/components/SearchableSelect';
import { useLocation, useNavigate } from 'react-router-dom';
import { useSchedule } from '@/context/ScheduleContext';
import apiClient from '@/utils/apiClient';
import Button from '@/components/ui/Button';

const TABS = [
  { label: 'ADD EMPLOYEE', path: '/teacher/add' },
  { label: 'QUICK REGISTRATION', path: '/teacher/quick-add' },
  { label: 'LIST OF EMPLOYEE', path: '/teacher/list' },
];

const initialForm = {
  id: '', code: '', enrollNo: '0',
  firstName: '', middleName: '', lastName: '',
  gender: 'Male', dobBS: '', dobAD: '',
  nationality: 'Nepali',
  phone: '', personalEmail: '',
  fatherName: '', fatherPhone: '',
  pFullAddress: '', pDistrict: '', pWard: '0',
  department: '', designation: '', category: '',
  isTeaching: 'Yes', joinDate: '',
};

const QuickRegistrationPage = () => {
  const { teachers, setTeachers, teacherCategories } = useSchedule();

  const departments = (teacherCategories || []).filter(c => c.category_type === 'DEPARTMENT').map(c => c.name);
  const designations = (teacherCategories || []).filter(c => c.category_type === 'DESIGNATION').map(c => c.name);
  const categories = (teacherCategories || []).filter(c => c.category_type === 'CATEGORY').map(c => c.name);
  const location = useLocation();
  const navigate = useNavigate();

  const editData = location.state?.editData;
  const isEditMode = !!editData;

  const [form, setForm] = useState(initialForm);
  const [alertConfig, setAlertConfig] = useState({
    show: false, title: '', message: '', type: 'info',
    onConfirm: null, confirmText: 'Okay', showCancel: false
  });

  // Photo State
  const [previews, setPreviews] = useState({ photo: null });
  const [files, setFiles] = useState({ photo: null });
  const [photoModal, setPhotoModal] = useState(false);
  const [loading, setLoading] = useState(false);
  const photoInputRef = useRef(null);

  const [formConfig, setFormConfig] = useState(null);
  const [configLoading, setConfigLoading] = useState(true);

  const fetchFormConfig = async () => {
    try {
      const data = await apiClient.get('/api/config/form/teacher_registration');
      window.dispatchEvent(new Event('erp_data_changed'));
      setFormConfig(data);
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
      return await apiClient.get('/api/teachers/next-ids', {
        params: { t: Date.now() },
        headers: { 'Cache-Control': 'no-cache' },
      });
    } catch (err) { console.error('Failed to fetch next IDs:', err); }
    return null;
  };

  useEffect(() => {
    if (isEditMode) {
      setForm({ ...initialForm, ...editData, id: editData.id || editData.employeeId });
      if (editData.photo) setPreviews(prev => ({ ...prev, photo: editData.photo }));
    } else {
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
    fetchFormConfig();
  }, []);

  const handleInputChange = (field, value) => {
    setForm(prev => ({ ...prev, [field]: value }));
  };

  const handleSave = async () => {
    // Validate required fields
    const requiredFields = [
      { key: 'firstName', label: 'First Name' },
      { key: 'gender', label: 'Gender' },
      { key: 'phone', label: 'Contact No.' },
      { key: 'department', label: 'Department' },
      { key: 'designation', label: 'Designation' },
    ];
    const missing = requiredFields.filter(f => !form[f.key] || (typeof form[f.key] === 'string' && form[f.key].trim() === ''));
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
      const formData = new FormData();

      // Build full name for compatibility
      const fullName = `${form.firstName} ${form.middleName || ''} ${form.lastName}`.trim();
      const payload = { ...form, name: fullName };

      Object.keys(payload).forEach(key => {
        if (payload[key] !== null && payload[key] !== undefined) {
          formData.append(key, payload[key]);
        }
      });

      if (files.photo) formData.append('photo', files.photo);

      const savedData = await apiClient.post('/api/teachers', formData);
      setTeachers(prev => [...prev, savedData]);
      setAlertConfig({
        show: true,
        title: 'Success!',
        message: isEditMode ? 'Employee Record updated successfully.' : 'Quick Registration completed successfully.',
        type: 'success',
        confirmText: 'Okay',
        showCancel: false,
        onConfirm: async () => {
          // Fetch next IDs from server for accurate auto-increment
          const ids = await fetchNextIds();
          if (ids) {
            setForm({ ...initialForm, id: ids.nextId, code: ids.nextCode });
          }
          setPreviews({ photo: null });
          setFiles({ photo: null });
        }
      });
    } catch (err) {
      console.error("Failed to save teacher:", err);
      setAlertConfig({ show: true, title: 'Error', message: err.message || 'Failed to connect to cloud server', type: 'warning' });
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setAlertConfig({
      show: true,
      title: 'Confirm Reset',
      message: 'Are you sure you want to reset all fields?',
      type: 'warning',
      confirmText: 'Reset Form',
      showCancel: true,
      onConfirm: () => {
        setForm({ ...initialForm, id: form.id, code: form.code });
        setPreviews({ photo: null });
        setFiles({ photo: null });
      }
    });
  };

  const handleFileChange = (field, e) => {
    const file = e.target.files[0];
    if (file) {
      setFiles(prev => ({ ...prev, [field]: file }));
      const reader = new FileReader();
      reader.onloadend = () => {
        setPreviews(prev => ({ ...prev, [field]: reader.result }));
      };
      reader.readAsDataURL(file);
    }
    setPhotoModal(false);
  };

  const removePhoto = () => {
    setPreviews(prev => ({ ...prev, photo: null }));
    setFiles(prev => ({ ...prev, photo: null }));
    setPhotoModal(false);
  };

  return (
    <div className="module-container">
      <TabNavigation tabs={TABS} />

      <div className="form-section">
        <div className="form-photo-wrap" style={{ padding: '0 16px' }}>

          {/* ── Main Form Content (LEFT) ── */}
          <div className="form-main-content">

            {/* ═══════════════ EMPLOYEE INFORMATION ═══════════════ */}
            {isSectionVisible('EMPLOYEE INFORMATION') && (
            <>
            <div className="sec-div">Employee Information</div>
            <div className="form-section-container">
              <div className="grid-3">
                {getFieldInfo('id').is_visible && (
                  <div className="form-group" style={{ maxWidth: 120 }}>
                    <label>{getFieldInfo('id').label_en || 'Employee Id'}</label>
                    <input type="text" readOnly className="readonly-input" value={form.id || ''} />
                  </div>
                )}
                {getFieldInfo('code').is_visible && (
                  <div className="form-group">
                    <label>{getFieldInfo('code').label_en || 'Employee Code'} <span className="req">*</span></label>
                    <input type="text" readOnly className="readonly-input" value={form.code || ''} />
                  </div>
                )}
                <div className="form-group"><div></div></div>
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
                    <input type="date" required={getFieldInfo('dobAD').is_mandatory} value={form.dobAD} onChange={e => handleInputChange('dobAD', e.target.value)} />
                  </div>
                )}
                {getFieldInfo('nationality').is_visible && (
                  <div className="form-group">
                    <label>{getFieldInfo('nationality').label_en || 'Nationality'} {getFieldInfo('nationality').is_mandatory && <span className="req">*</span>}</label>
                    <input type="text" required={getFieldInfo('nationality').is_mandatory} value={form.nationality} onChange={e => handleInputChange('nationality', e.target.value)} />
                  </div>
                )}
              </div>

              <div className="grid-3" style={{ marginTop: '12px' }}>
                {getFieldInfo('phone').is_visible && (
                  <div className="form-group">
                    <label>{getFieldInfo('phone').label_en || 'Contact No.'} {getFieldInfo('phone').is_mandatory && <span className="req">*</span>}</label>
                    <input type="text" required={getFieldInfo('phone').is_mandatory} value={form.phone} onChange={e => handleInputChange('phone', e.target.value)} />
                  </div>
                )}
                {getFieldInfo('personalEmail').is_visible && (
                  <div className="form-group">
                    <label>{getFieldInfo('personalEmail').label_en || 'Email'} {getFieldInfo('personalEmail').is_mandatory && <span className="req">*</span>}</label>
                    <input type="email" required={getFieldInfo('personalEmail').is_mandatory} value={form.personalEmail} onChange={e => handleInputChange('personalEmail', e.target.value)} />
                  </div>
                )}
                <div className="form-group"><div></div></div>
              </div>
            </div>
            </>
            )}

            {/* ═══════════════ PARENT / GUARDIAN ═══════════════ */}
            {isSectionVisible('FAMILY DETAILS') && (
            <>
            <div className="sec-div">Parent Guardian Details</div>
            <div className="form-section-container">
              <div className="grid-4">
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
                {getFieldInfo('pFullAddress').is_visible && (
                  <div className="form-group">
                    <label>{getFieldInfo('pFullAddress').label_en || 'Address'} {getFieldInfo('pFullAddress').is_mandatory && <span className="req">*</span>}</label>
                    <input type="text" required={getFieldInfo('pFullAddress').is_mandatory} value={form.pFullAddress} onChange={e => handleInputChange('pFullAddress', e.target.value)} />
                  </div>
                )}
                {getFieldInfo('pDistrict').is_visible && (
                  <div className="form-group">
                    <label>{getFieldInfo('pDistrict').label_en || 'District'} {getFieldInfo('pDistrict').is_mandatory && <span className="req">*</span>}</label>
                    <input type="text" required={getFieldInfo('pDistrict').is_mandatory} value={form.pDistrict} onChange={e => handleInputChange('pDistrict', e.target.value)} />
                  </div>
                )}
              </div>
            </div>
            </>
            )}

            {/* ═══════════════ OFFICIAL DETAILS ═══════════════ */}
            {isSectionVisible('OFFICIAL DETAILS') && (
            <>
            <div className="sec-div">Official Details</div>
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
              </div>
              <div className="grid-4" style={{ marginTop: '12px' }}>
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

          </div>

          {/* ── Photo Panel (RIGHT) ── */}
          <div className="form-photo-panel" style={{ width: '140px', marginTop: '20px', flexShrink: 0 }}>
            <div className="photo-circle-frame" style={{ width: '130px', height: '160px', borderRadius: '6px', border: '1px solid #d1d5db', cursor: 'pointer', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8fafc' }} onClick={() => setPhotoModal(true)}>
              {previews.photo ? (
                <img src={previews.photo} style={{ width: '100%', height: '100%', objectFit: 'cover' }} alt="P" />
              ) : (
                <div style={{ textAlign: 'center' }}>
                  <span style={{ fontSize: '9px', color: '#9ca3af' }}>Photo: 2×2 inch<br />JPG/PNG max 500KB</span>
                </div>
              )}
            </div>
            <div className="photo-actions">
              <button type="button" className="btn-upload btn-teal" onClick={() => setPhotoModal(true)}>
                Upload
              </button>
              <button type="button" className="btn-upload btn-dark" onClick={() => setPhotoModal(true)}>
                Camera
              </button>
            </div>
          </div>

        </div>

        {/* ═══════════════ FORM ACTIONS (Bottom) ═══════════════ */}
        <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', padding: '20px 0 8px', borderTop: '1px solid #e5e7eb', marginTop: '16px' }}>
          <Button type="button" variant="outline" onClick={handleReset} disabled={loading}>Reset</Button>
          <Button type="button" variant="primary" onClick={handleSave} disabled={loading}>
            {loading ? 'Saving...' : isEditMode ? 'Update' : 'Save'}
          </Button>
        </div>
      </div>

      {/* ═══════════════ PHOTO UPLOAD MODAL ═══════════════ */}
      {photoModal && (
        <div className="photo-modal-overlay" onClick={() => setPhotoModal(false)}>
          <div className="photo-modal" onClick={e => e.stopPropagation()}>
            <div className="photo-modal-header">
              <h3>Employee Photo</h3>
              <button className="photo-modal-close" onClick={() => setPhotoModal(false)}>Close</button>
            </div>
            <div className="photo-modal-body">
              <div className="photo-circle-frame">
                {previews.photo ? (
                  <img src={previews.photo} alt="Employee" />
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
                <Button variant="danger" onClick={removePhoto}>
                  Remove
                </Button>
              )}
              <Button variant="outline" onClick={() => setPhotoModal(false)}>Cancel</Button>
            </div>
            <input ref={photoInputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={(e) => handleFileChange('photo', e)} />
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
    </div>
  );
};

export default QuickRegistrationPage;
