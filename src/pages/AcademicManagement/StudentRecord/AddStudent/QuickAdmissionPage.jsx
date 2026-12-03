import React, { useState, useEffect, useRef } from 'react';
import TabNavigation from '../../../../components/TabNavigation';
import { useLocation, useNavigate } from 'react-router-dom';
import { useSchedule } from '../../../../context/ScheduleContext';
import SearchableSelect from '../../../../components/SearchableSelect';
import AlertModal from '../../../../components/AlertModal';
import NepaliDate from 'nepali-date-converter';
import NepaliDatePicker from '../../../../components/NepaliDatePicker';
import MultiSelectDropdown from '../../../../components/MultiSelectDropdown';
import { 
  Eye, Download, Upload, Trash2, User, X, Camera 
} from 'lucide-react';
import API_URL from '../../../../config/api';
import Button from '../../../../components/ui/Button';

const TABS = [
  { label: 'ADMISSION', path: '/student/add' },
  { label: 'QUICK ADMISSION', path: '/student/quick-add' },
  { label: 'STUDENT LIST', path: '/student/list' },
  { label: 'FAMILY', path: '/student/family' },
];



const initialForm = {
  id: '', 
  registration_no: '', 
  admit_date: new NepaliDate().format('YYYY-MM-DD'),
  first_name: '',
  middle_name: '',
  last_name: '',
  gender: 'Male',
  dob_bs: '',
  dob_ad: '',
  contact_no: '',
  father_name: '',
  mother_name: '',
  father_contact: '',
  father_email: '',
  perm_address: '',
  perm_district: '',
  perm_ward: '0',
  class_id: '',
  section_id: '',
  roll_no: '',
  academic_year: '2083',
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
  rfid_card_no: '0'
};

const QuickAdmissionPage = () => {
  const { classes, sections: allSections, assignedSections, academicYears, boards, studentCategories } = useSchedule();
  
  const studentTypes = (studentCategories || []).filter(c => c.category_type === 'STUDENT_TYPE').map(c => c.name);
  const mediums = (studentCategories || []).filter(c => c.category_type === 'MEDIUM').map(c => c.name);
  const houseNames = (studentCategories || []).filter(c => c.category_type === 'HOUSE_NAME').map(c => c.name);
  const houseDresses = (studentCategories || []).filter(c => c.category_type === 'HOUSE_DRESS').map(c => c.name);
  const boardNames = (boards || []).map(b => b.board_name);
  const years = (academicYears || []).map(y => y.year_name);

  const location = useLocation();
  const navigate = useNavigate();

  const editData = location.state?.editData;
  const isEditMode = !!editData;

  const [form, setForm] = useState(initialForm);
  
  // Custom Alert Modal State (Matches AddStudentPage)
  const [alertConfig, setAlertConfig] = useState({ 
    show: false, title: '', message: '', type: 'info', 
    onConfirm: null, confirmText: 'Okay', showCancel: false 
  });

  // Photo State (Matches AddStudentPage)
  const [previews, setPreviews] = useState({ photo: null });
  const [files, setFiles] = useState({ photo: null });
  const [photoModal, setPhotoModal] = useState(false);
  const [loading, setLoading] = useState(false);
  const photoInputRef = useRef(null);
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

  const fetchNextIds = async () => {
    try {
        const token = localStorage.getItem('erp_token');
        const res = await fetch(`${API_URL}/api/students/next-ids?t=${Date.now()}`, {
            headers: { 
              'Authorization': `Bearer ${token}`,
              'Cache-Control': 'no-cache'
            }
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
        const res = await fetch(`${API_URL}/api/students/next-roll-no?classId=${classId}&sectionId=${sectionId}&t=${Date.now()}`, {
            headers: { 
              'Authorization': `Bearer ${token}`,
              'Cache-Control': 'no-cache'
            }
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

  useEffect(() => {
    if (isEditMode) {
      setForm({ 
        ...initialForm, 
        ...editData, 
        id: editData.id,
        section_id: editData.section_id?.toString() || '',
        class_id: editData.class_id?.toString() || ''
      });
      if (editData.photo) setPreviews(prev => ({ ...prev, photo: editData.photo }));
    } else {
      // 1. Try to get Last ID from localStorage for immediate visibility
      const lastId = localStorage.getItem('last_student_system_id');
      if (!form.id) {
        const nextId = lastId ? parseInt(lastId) + 1 : 1;
        setForm(prev => ({ ...prev, id: nextId, registration_no: String(nextId) }));
      }

      // 2. Fetch from server to sync/verify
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
    }
  }, [isEditMode, JSON.stringify(editData)]); 

  // Sync Roll No when class/section changes
  useEffect(() => {
    if (!isEditMode && form.class_id && form.section_id) {
        fetchNextRollNo(form.class_id, form.section_id);
    }
  }, [form.class_id, form.section_id, isEditMode]);

  const handleInputChange = (field, value) => {
    setForm(prev => ({ ...prev, [field]: value }));
  };
  const handleSave = async () => {
    // Manually enforce mandatory fields
    const requiredFields = [
      { key: 'registration_no', label: 'Regd.No.' },
      { key: 'admit_date', label: 'Admit Date' },
      { key: 'first_name', label: 'First Name' },
      { key: 'gender', label: 'Gender' },
      { key: 'father_name', label: 'Father Name' },
      { key: 'perm_address', label: 'Address' },
      { key: 'class_id', label: 'Class' },
      { key: 'academic_year', label: 'Academic Year' }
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
      // Ensure it maps nicely as an 'active' status just like regular admission
      let payload = { ...form, status: 'active' };

      // We don't fetch IDs here on save like AddStudentPage mostly to prevent double SystemID jumping 
      // but if !form.registration_no, we fetch it
      if (!payload.registration_no) {
        const ids = await fetchNextIds();
        if (ids) payload.registration_no = ids.nextAdmissionNo;
      }

      Object.keys(payload).forEach(key => {
        if (payload[key] !== null && payload[key] !== undefined) {
           formData.append(key, payload[key]);
        }
      });
      formData.append('isEdit', isEditMode ? 'true' : 'false');

      if (files.photo) formData.append('photo', files.photo);

      const token = localStorage.getItem('erp_token');
      const res = await fetch(`${API_URL}/api/students`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
        body: formData
      });

      if (res.ok) {
        window.dispatchEvent(new Event('erp_data_changed'));
        setAlertConfig({
          show: true,
          title: 'Success!',
          message: isEditMode ? 'Quick Admission Record updated successfully.' : 'Quick Admission completed successfully.',
          type: 'success',
          confirmText: 'Okay',
          showCancel: false,
          onConfirm: async () => {
            setLoading(true);
            const currentId = parseInt(form.id);
            // Record last ID for local memory
            if (currentId) localStorage.setItem('last_student_system_id', currentId);
            
            const nextLocalId = (currentId || 0) + 1;
            
            setForm({ 
              ...initialForm, 
              id: nextLocalId, 
              registration_no: String(nextLocalId),
              roll_no: '' 
            });

            const res = await fetchNextIds();
            if (res) {
              setForm(prev => ({ 
                ...prev, 
                id: res.nextSystemId, 
                registration_no: res.nextAdmissionNo 
              }));
              localStorage.setItem('last_student_system_id', res.nextSystemId - 1);
            }
            setLoading(false);
          }
        });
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

  const handleReset = () => {
    setAlertConfig({
      show: true,
      title: 'Confirm Reset',
      message: 'Are you sure you want to reset all fields? Any unsaved changes will be lost.',
      type: 'warning',
      confirmText: 'Reset Form',
      showCancel: true,
      onConfirm: () => {
        setForm({ ...initialForm, id: form.id, registration_no: form.registration_no });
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
        {/* DO NOT use a traditional form submit to match AddStudentPage which uses button onClick */}
        <div className="form-photo-wrap" style={{ padding: '0 16px' }}>
          
          {/* ── Main Form Content (LEFT) ── */}
          <div className="form-main-content">
            
            {/* ═══════════════ STUDENT INFORMATION ═══════════════ */}
            <div className="sec-div">Student Information</div>
            <div className="form-section-container">
                <div className="grid-3">
                  <div className="form-group">
                    <label>System ID (Student ID)</label>
                    <input 
                      type="text" 
                      value={form.id || ''} 
                      onChange={e => !isEditMode && handleInputChange('id', e.target.value)}
                      readOnly={isEditMode}
                      className={isEditMode ? 'readonly-input' : ''}
                      title={!isEditMode ? "Click to manually change if needed" : "System ID cannot be changed in edit mode"}
                    />
                  </div>
                  <div className="form-group">
                    <label>Admission No / Regd. No <span className="req">*</span></label>
                    <input 
                      type="text" 
                      value={form.registration_no || ''} 
                      onChange={e => !isEditMode && handleInputChange('registration_no', e.target.value)}
                      readOnly={isEditMode}
                      className={isEditMode ? 'readonly-input' : ''}
                      title={!isEditMode ? "Click to manually change if needed" : "Admission No cannot be changed in edit mode"}
                    />
                  </div>
                  <div className="form-group"><label>Admit Date <span className="req">*</span></label><NepaliDatePicker value={form.admit_date} onChange={v => handleInputChange('admit_date', v)} placeholder="YYYY-MM-DD" /></div>
                </div>

                <div className="grid-3" style={{marginTop:'12px'}}>
                  <div className="form-group"><label>First Name<span className="req">*</span></label><input type="text" required value={form.first_name} onChange={e => handleInputChange('first_name', e.target.value)} /></div>
                  <div className="form-group"><label>Middle Name</label><input type="text" value={form.middle_name} onChange={e => handleInputChange('middle_name', e.target.value)} /></div>
                  <div className="form-group"><label>Last Name</label><input type="text" value={form.last_name} onChange={e => handleInputChange('last_name', e.target.value)} /></div>
                </div>

                <div className="grid-4" style={{marginTop:'12px'}}>
                  <div className="form-group"><label>Gender<span className="req">*</span></label>
                    <SearchableSelect 
                        options={['Male', 'Female', 'Other']} 
                        value={form.gender} 
                        onChange={v => handleInputChange('gender', v)} 
                    />
                  </div>
                  <div className="form-group"><label>DOB (Age: )</label><NepaliDatePicker value={form.dob_bs} onChange={v => handleInputChange('dob_bs', v)} placeholder="" /></div>
                  <div className="form-group"><label>DOB(AD) (Age: )</label><input type="date" value={form.dob_ad} onChange={e => handleInputChange('dob_ad', e.target.value)} /></div>
                  <div className="form-group"><label>Contact No.</label><input type="text" value={form.contact_no} onChange={e => handleInputChange('contact_no', e.target.value)} /></div>
                </div>
            </div>

            {/* ═══════════════ PARENT GUARDIAN DETAILS ═══════════════ */}
            <div className="sec-div">Parent Guardian Details</div>
            <div className="form-section-container">
                <div className="grid-4">
                  <div className="form-group"><label>Father Name<span className="req">*</span></label><input type="text" value={form.father_name} required onChange={e => handleInputChange('father_name', e.target.value)} /></div>
                  <div className="form-group"><label>Mother Name</label><input type="text" value={form.mother_name} onChange={e => handleInputChange('mother_name', e.target.value)} /></div>
                  <div className="form-group"><label>Contact No.</label><input type="text" value={form.father_contact} onChange={e => handleInputChange('father_contact', e.target.value)} /></div>
                  <div className="form-group"><label>Email</label><input type="email" value={form.father_email} onChange={e => handleInputChange('father_email', e.target.value)} /></div>
                </div>
                <div className="grid-4" style={{marginTop:'12px'}}>
                  <div className="form-group"><label>Address<span className="req">*</span></label><input type="text" value={form.perm_address} required onChange={e => handleInputChange('perm_address', e.target.value)} /></div>
                  <div className="form-group"><label>District</label><input type="text" value={form.perm_district} onChange={e => handleInputChange('perm_district', e.target.value)} /></div>
                  <div className="form-group"><label>Ward No.</label><input type="text" value={form.perm_ward} onChange={e => handleInputChange('perm_ward', e.target.value)} /></div>
                  <div className="form-group"></div>
                </div>
            </div>

            {/* ═══════════════ ACADEMIC DETAILS ═══════════════ */}
            <div className="sec-div">Academic Details</div>
            <div className="form-section-container">
                <div className="grid-4">
                  <div className="form-group"><label>Class<span className="req">*</span></label>
                    <SearchableSelect 
                      options={classes.map(c => ({ value: c.id?.toString() || c.name, label: c.name }))} 
                      value={form.class_id} 
                      onChange={v => handleInputChange('class_id', v)} 
                    />
                  </div>
                  <div className="form-group"><label>Section</label>
                    <SearchableSelect 
                      options={allSections.map(s => ({ value: s.id.toString(), label: s.name || s.section_name }))} 
                      value={form.section_id} 
                      onChange={v => handleInputChange('section_id', v)} 
                    />
                  </div>
                  <div className="form-group"><label>Roll No.</label><input type="text" value={form.roll_no} onChange={e => handleInputChange('roll_no', e.target.value)} /></div>
                  <div className="form-group"><label>Academic Year<span className="req">*</span></label>
                    <SearchableSelect 
                      options={years} 
                      value={form.academic_year} 
                      onChange={v => handleInputChange('academic_year', v)} 
                    />
                  </div>
                </div>

                <div className="grid-4" style={{marginTop:'12px'}}>
                  <div className="form-group">
                      <label className="form-check" style={{ marginTop: '8px', marginBottom: '8px' }}>
                      <input type="checkbox" checked={form.is_new_student} onChange={e => handleInputChange('is_new_student', e.target.checked)} />
                      <span style={{fontSize:'12px'}}>Is New Student?</span>
                      </label>
                  </div>
                  <div className="form-group"><label>Student Type</label>
                    <SearchableSelect 
                      options={studentTypes} 
                      value={form.student_type} 
                      onChange={v => handleInputChange('student_type', v)} 
                    />
                  </div>
                  <div className="form-group"><label>Medium</label>
                    <SearchableSelect 
                      options={mediums} 
                      value={form.medium} 
                      onChange={v => handleInputChange('medium', v)} 
                    />
                  </div>
                  <div className="form-group"><label>House Name</label>
                    <SearchableSelect 
                      options={houseNames} 
                      value={form.house_name} 
                      onChange={v => handleInputChange('house_name', v)} 
                    />
                  </div>
                </div>

                <div className="grid-4" style={{marginTop:'12px'}}>
                  <div className="form-group"><label>House Dress</label>
                    <SearchableSelect 
                      options={houseDresses.filter(d => {
                        // Optional: if form.house_name is selected, filter houseDresses by parent_name
                        const raw = (studentCategories || []).find(c => c.category_type === 'HOUSE_DRESS' && c.name === d);
                        if (!form.house_name) return true;
                        return raw?.parent_name === form.house_name;
                      })} 
                      value={form.house_dress} 
                      onChange={v => handleInputChange('house_dress', v)} 
                    />
                  </div>
                  <div className="form-group"><label>Transport Point</label>
                    <SearchableSelect 
                      options={['Point A', 'Point B', 'Point C']} 
                      value={form.transport_point} 
                      onChange={v => handleInputChange('transport_point', v)} 
                    />
                  </div>
                  <div className="form-group"><label>Boarders Type</label>
                    <SearchableSelect 
                      options={['Full Boarder', 'Weekly Boarder']} 
                      value={form.boarders_type} 
                      onChange={v => handleInputChange('boarders_type', v)} 
                    />
                  </div>
                  <div className="form-group"><label>Select Board</label>
                    <SearchableSelect 
                      options={boardNames} 
                      value={form.board_name} 
                      onChange={v => handleInputChange('board_name', v)} 
                    />
                  </div>
                </div>

                <div className="grid-4" style={{marginTop:'12px'}}>
                  <div className="form-group"><label>Board Regd. No.</label><input type="text" value={form.board_reg_no} onChange={e => handleInputChange('board_reg_no', e.target.value)} /></div>
                  <div className="form-group"><label>Enroll No.</label><input type="text" value={form.enroll_no} onChange={e => handleInputChange('enroll_no', e.target.value)} /></div>
                  <div className="form-group"><label>RFID Card No.</label><input type="text" value={form.rfid_card_no} onChange={e => handleInputChange('rfid_card_no', e.target.value)} /></div>
                  <div className="form-group"></div>
                </div>
            </div>
            
          </div>

          {/* ── Photo Panel (RIGHT) ── */}
          <div className="form-photo-panel" style={{ width: '140px', marginTop: '20px', flexShrink: 0 }}>
            <div 
              className="photo-circle-frame" 
              style={{ width: '130px', height: '160px', borderRadius: '6px', border: '1px solid #d1d5db', cursor: 'pointer', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8fafc', position: 'relative' }}
            >
              {previews.photo ? (
                <>
                  <img src={previews.photo} style={{ width: '100%', height: '100%', objectFit: 'cover' }} alt="P" />
                  <div 
                    className="photo-overlay" 
                    style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: '8px', padding: '10px', opacity: 0, transition: '0.2s', zIndex: 10 }}
                    onMouseEnter={(e) => e.currentTarget.style.opacity = 1}
                    onMouseLeave={(e) => e.currentTarget.style.opacity = 0}
                  >
                    <button type="button" title="View Large" onClick={(e) => { e.stopPropagation(); setMediaPreview({ show: true, url: previews.photo, title: 'Student Photo' }); }} style={{ background: 'white', border: 'none', borderRadius: '50%', width: '30px', height: '30px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
                      <Eye size={15} color="var(--primary)" />
                    </button>
                    <button type="button" title="Download" onClick={(e) => { e.stopPropagation(); handleDownload(previews.photo, 'student_photo.png'); }} style={{ background: 'white', border: 'none', borderRadius: '50%', width: '30px', height: '30px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
                      <Download size={15} color="#10b981" />
                    </button>
                    <button type="button" title="Change Photo" onClick={(e) => { e.stopPropagation(); photoInputRef.current?.click(); }} style={{ background: 'white', border: 'none', borderRadius: '50%', width: '30px', height: '30px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
                      <Upload size={15} color="#3b82f6" />
                    </button>
                    <button type="button" title="Remove" onClick={(e) => { e.stopPropagation(); removePhoto(); }} style={{ background: 'white', border: 'none', borderRadius: '50%', width: '30px', height: '30px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
                      <Trash2 size={15} color="#ef4444" />
                    </button>
                  </div>
                </>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', pointerEvents: 'none' }} onClick={() => photoInputRef.current?.click()}>
                  <div style={{ width: '54px', height: '54px', borderRadius: '50%', background: '#e2e8f0', position: 'relative', marginBottom: '12px', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <div style={{ width: '20px', height: '20px', background: '#cbd5e1', borderRadius: '50%', position: 'absolute', top: '8px' }}></div>
                    <div style={{ width: '36px', height: '26px', background: '#cbd5e1', borderRadius: '18px 18px 0 0', position: 'absolute', bottom: '-4px' }}></div>
                  </div>
                  <span style={{ fontSize: '10px', color: '#64748b', fontWeight: '500', textAlign: 'center' }}>Click to upload</span>
                </div>
              )}
            </div>
            <div className="photo-actions">
              <button className="btn-upload btn-teal" onClick={() => setPhotoModal(true)}>
                Upload
              </button>
              <button className="btn-upload btn-dark" onClick={() => setPhotoModal(true)}>
                Camera
              </button>
            </div>
          </div>

        </div>

        {/* ═══════════════ FORM ACTIONS (Bottom) ═══════════════ */}
        <div style={{display:'flex',gap:'10px',justifyContent:'center',padding:'20px 0 8px',borderTop:'1px solid #e5e7eb',marginTop:'16px'}}>
          <Button type="button" variant="outline" onClick={handleReset} disabled={loading}>Reset</Button>
          <Button type="button" variant="primary" onClick={() => handleSave()} disabled={loading}>
            {loading ? 'Saving...' : 'Save'}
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
              <p style={{fontSize:'11px',color:'#6b7280',textAlign:'center',margin:'12px 0'}}>Recommended: 2×2 inch, JPG/PNG, max 500KB</p>
            </div>
            <div className="photo-modal-actions">
              <Button variant="primary" onClick={() => photoInputRef.current?.click()}>
                Upload
              </Button>
              {previews.photo && (
                <Button variant="danger" onClick={() => removePhoto()}>
                  Remove
                </Button>
              )}
              <Button variant="outline" onClick={() => setPhotoModal(false)}>Cancel</Button>
            </div>
            <input ref={photoInputRef} type="file" accept="image/*" style={{display:'none'}} onChange={(e) => handleFileChange('photo', e)} />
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

      {mediaPreview.show && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.85)', zIndex: 9999, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '40px' }} onClick={() => setMediaPreview({ show: false, url: '', title: '' })}>
          <div style={{ position: 'absolute', top: '20px', right: '30px', display: 'flex', gap: '15px' }}>
             <button onClick={(e) => { e.stopPropagation(); handleDownload(mediaPreview.url, 'student_photo.png'); }} style={{ background: 'var(--primary)', color: 'white', border: 'none', padding: '8px 20px', borderRadius: '4px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', fontWeight: '500' }}>
               <Download size={18} /> Download
             </button>
             <button onClick={() => setMediaPreview({ show: false, url: '', title: '' })} style={{ background: 'rgba(255,255,255,0.2)', color: 'white', border: 'none', width: '40px', height: '40px', borderRadius: '50%', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
               <X size={24} />
             </button>
          </div>
          <div style={{ background: 'white', padding: '10px', borderRadius: '8px', maxWidth: '90vw', maxHeight: '80vh', overflow: 'hidden' }} onClick={e => e.stopPropagation()}>
            <img src={mediaPreview.url} alt={mediaPreview.title} style={{ maxWidth: '100%', maxHeight: '75vh', display: 'block', borderRadius: '4px' }} />
            <div style={{ padding: '15px 5px 5px', textAlign: 'center', fontWeight: '600', color: '#1f2937' }}>{mediaPreview.title}</div>
          </div>
        </div>
      )}


      <style>{`
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes scaleUp { from { transform: scale(0.9); opacity: 0; } to { transform: scale(1); opacity: 1; } }
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes scaleUp { from { transform: scale(0.9); opacity: 0; } to { transform: scale(1); opacity: 1; } }
      `}</style>

    </div>
  );
};

export default QuickAdmissionPage;
