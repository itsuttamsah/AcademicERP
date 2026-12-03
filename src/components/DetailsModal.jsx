import React from 'react';
import { X } from 'lucide-react';
import API_URL from '../config/api';

const studentPlaceholderPhoto = (gender) => {
  const key = (gender || '').toLowerCase().trim();
  return ['female', 'f', 'girl', 'girls', 'woman', 'women'].includes(key)
    ? '/assets/Student-Girl-Icon.png'
    : '/assets/Student-Boy-Icon.png';
};

const DetailsModal = ({ show, student, onClose }) => {
  if (!show || !student) return null;

  const typeColors = {
    info: { bg: '#eff6ff', border: '#bfdbfe', text: '#1e3a8a' },
  };
  const colors = typeColors.info;

  const photoUrl = student.photo
    ? (student.photo.startsWith('http') ? student.photo : `${API_URL}/uploads/students/${student.photo}`)
    : studentPlaceholderPhoto(student.gender);

  return (
    <div className="modal-backdrop" style={{
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)',
      display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000
    }}>
      <div className="modal-content" style={{
        background: '#fff', borderRadius: '8px', width: '550px', maxWidth: '95%',
        border: `2px solid ${colors.border}`,
        boxShadow: '0 12px 28px rgba(0,0,0,0.15)',
        padding: '24px',
        position: 'relative',
        maxHeight: '90vh', overflowY: 'auto'
      }}>
        <button onClick={onClose} style={{
          position: 'absolute', top: '12px', right: '12px', background: 'transparent', border: 'none', cursor: 'pointer'
        }}>
          <X size={20} color={colors.text} />
        </button>
        <h2 style={{ marginBottom: '16px', color: colors.text }}>Student Details</h2>
        {/* Photo on the left, details on the right */}
        <div style={{ display: 'flex', gap: '24px', alignItems: 'flex-start' }}>
          {photoUrl && (
            <div>
              <img
                src={photoUrl}
                alt="Student"
                style={{
                  width: '120px',
                  height: '120px',
                  objectFit: 'cover',
                  borderRadius: '8px',
                  marginTop: '4px',
                }}
              />
            </div>
          )}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', rowGap: '8px', columnGap: '12px' }}>
            <strong>Reg No.</strong><span>: {student.registration_no || '—'}</span>
            <strong>Name</strong><span>: {student.first_name} {student.last_name}</span>
            <strong>Class / Section</strong><span>: {student.className || student.class_name || '—'} / {student.sectionName || student.section_name || '—'}</span>
            <strong>Roll No.</strong><span>: {student.roll_no || '—'}</span>
            <strong>Gender</strong><span>: {student.gender}</span>
            <strong>DOB (B.S.)</strong><span>: {student.dob_bs ? student.dob_bs.split('T')[0].split(' ')[0] : '—'}</span>
            <strong>DOB (A.D.)</strong><span>: {student.dob_ad ? student.dob_ad.split('T')[0].split(' ')[0] : '—'}</span>
            <strong>Father</strong><span>: {student.father_name || '—'} / {student.father_contact || '—'}</span>
            <strong>Address</strong><span>: {student.perm_address || '—'}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DetailsModal;
