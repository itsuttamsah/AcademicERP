import React from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import API_URL from '../../../../../config/api';

const studentPlaceholderPhoto = (gender) => {
  const key = String(gender || '').toLowerCase().trim();
  return ['female', 'f', 'girl', 'girls', 'woman', 'women'].includes(key)
    ? '/assets/Student-Girl-Icon.png'
    : '/assets/Student-Boy-Icon.png';
};

const ViewFamilyMembersModal = ({
  show,
  viewModalData,
  onAddNew,
  onClose,
  onRemoveFamilyMember,
}) => {
  if (!show) return null;

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(2px)' }}>
      <div style={{ background: '#f8fafc', width: '900px', borderRadius: '8px', overflow: 'hidden', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)', fontFamily: 'inherit' }}>
        <div style={{ background: '#0284c7', padding: '16px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ margin: 0, color: '#fff', fontSize: '18px', fontWeight: '500', fontFamily: 'inherit' }}>
            Family Member of {viewModalData.targetStudent?.first_name} {viewModalData.targetStudent?.last_name}
          </h3>
          <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
            <span style={{ color: '#fff', fontSize: '14px', fontWeight: '600', textTransform: 'uppercase' }}>
              Total Member: {viewModalData.familyMembers?.length || 1}
            </span>
            <button onClick={() => onAddNew(viewModalData.targetStudent)} style={{ background: '#f8fafc', color: '#475569', border: 'none', borderRadius: '4px', padding: '6px 16px', fontWeight: '600', fontSize: '13px', cursor: 'pointer', fontFamily: 'inherit' }}>
              Add New
            </button>
            <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#fff', display: 'flex' }}><X size={24} /></button>
          </div>
        </div>

        <div style={{ padding: '20px', display: 'flex', gap: '15px', flexWrap: 'wrap', maxHeight: '500px', overflowY: 'auto' }}>
          {(viewModalData.familyMembers || []).map((member, index) => (
            <div key={`${member.id || index}`} style={{ background: '#fff', border: member.isElder ? '2px solid #fb923c' : '1px solid #cbd5e1', borderRadius: '8px', padding: '16px', width: 'calc(33.333% - 10px)', display: 'flex', justifyContent: 'space-between', boxShadow: member.isElder ? '0 0 0 1px rgba(251,146,60,0.25)' : '0 1px 3px rgba(0,0,0,0.05)', fontFamily: 'inherit' }}>
              <div style={{ fontSize: '13px', lineHeight: '1.6', color: '#334155', flex: 1, paddingRight: '10px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <span style={{ fontWeight: 700, color: member.isElder ? '#b45309' : '#0f172a' }}>{member.isElder ? 'Elder Member' : (index === 0 ? 'Self' : 'Sibling')}</span>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      type="button"
                      onClick={() => onAddNew(viewModalData.targetStudent)}
                      title="Add sibling"
                      style={{ background: '#ecfeff', border: '1px solid #a5f3fc', borderRadius: '4px', width: '26px', height: '26px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
                    >
                      <Plus size={14} color="#0891b2" strokeWidth={3} />
                    </button>
                    {index > 0 && (
                      <button
                        type="button"
                        onClick={() => onRemoveFamilyMember(viewModalData.targetStudent, member)}
                        title="Remove sibling"
                        style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '4px', width: '26px', height: '26px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
                      >
                        <Trash2 size={14} color="#dc2626" />
                      </button>
                    )}
                  </div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                    <span style={{ width: '60px', fontWeight: '600', color: '#475569' }}>Name</span>
                    <span>: {member.first_name} {member.last_name}</span>
                    {member.isElder && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', background: '#ffedd5', color: '#c2410c', borderRadius: '999px', padding: '2px 8px', fontSize: '11px', fontWeight: 700, textTransform: 'uppercase' }}>
                        ELDER
                      </span>
                    )}
                  </div>
                  <div style={{ display: 'flex' }}><span style={{ width: '60px', fontWeight: '600', color: '#475569' }}>Class</span> <span>: {member.class_name || '—'}</span></div>
                  <div style={{ display: 'flex' }}><span style={{ width: '60px', fontWeight: '600', color: '#475569' }}>Section</span> <span>: {member.section_name || member.sectionName || '—'}</span></div>
                  <div style={{ display: 'flex' }}><span style={{ width: '60px', fontWeight: '600', color: '#475569' }}>Father</span> <span>: {member.father_name || '—'}</span></div>
                  <div style={{ display: 'flex' }}><span style={{ width: '60px', fontWeight: '600', color: '#475569' }}>Address</span> <span>: {member.perm_address || '—'}</span></div>
                  <div style={{ display: 'flex' }}><span style={{ width: '60px', fontWeight: '600', color: '#475569' }}>Contact</span> <span>: {member.father_contact || '—'}</span></div>
                  <div style={{ display: 'flex' }}><span style={{ width: '60px', fontWeight: '600', color: '#475569' }}>Relation</span> <span>: {member.relation || (index === 0 ? 'Self' : 'Sibling')}</span></div>
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <div style={{ width: '65px', height: '65px', borderRadius: '50%', background: '#f8fafc', overflow: 'hidden', marginBottom: '8px' }}>
                  <img
                    src={member.photo ? (String(member.photo).startsWith('http') ? member.photo : `${API_URL}/uploads/students/${member.photo}`) : studentPlaceholderPhoto(member.gender)}
                    alt="Photo"
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default ViewFamilyMembersModal;
