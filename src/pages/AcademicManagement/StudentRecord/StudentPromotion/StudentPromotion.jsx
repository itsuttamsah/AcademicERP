import React, { useState, useEffect, useMemo } from 'react';
import { useSchedule } from '../../../../context/ScheduleContext';
import SearchableSelect from '../../../../components/SearchableSelect';
import MultiSelectDropdown from '../../../../components/MultiSelectDropdown';
import ConfirmModal from '../../../../components/ConfirmModal';
import API_URL from '../../../../config/api';
import { UserPlus, ArrowRight, CheckCircle, AlertTriangle, Search, ChevronRight } from 'lucide-react';
import Button from '../../../../components/ui/Button';
import { Spinner } from '../../../../components/ui/Spinner';

const StudentPromotion = () => {
  const { classes, assignedSections, activeYear, academicYears } = useSchedule();
  
  // Selection State
  const [source, setSource] = useState({ year: activeYear, classId: '', sectionId: '' });
  const [target, setTarget] = useState({ year: '', classId: '', sectionId: '' });
  
  // Data State
  const [students, setStudents] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  
  // UI State
  const [modal, setModal] = useState({ show: false, type: 'warning', title: '', message: '', onConfirm: null });
  const [isProcessing, setIsProcessing] = useState(false);

  // Auto-set target year to next one if possible
  useEffect(() => {
    if (academicYears && academicYears.length > 0 && !target.year) {
      const currentIdx = academicYears.findIndex(y => y.year === activeYear);
      if (currentIdx !== -1 && currentIdx < academicYears.length - 1) {
        setTarget(prev => ({ ...prev, year: academicYears[currentIdx + 1].year }));
      } else {
        setTarget(prev => ({ ...prev, year: activeYear }));
      }
    }
  }, [academicYears, activeYear, target.year]);

  // Fetch students when source changes
  useEffect(() => {
    const fetchStudents = async () => {
      if (!source.classId) {
        setStudents([]);
        return;
      }
      
      try {
        setLoading(true);
        const token = localStorage.getItem('erp_token');
        let url = `${API_URL}/api/students?academic_year=${source.year}&class_id=${source.classId}`;
        if (source.sectionId) url += `&section_id=${source.sectionId}`;
        
        const res = await fetch(url, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (res.ok) {
        window.dispatchEvent(new Event('erp_data_changed'));
          const data = await res.json();
          setStudents(data);
          setSelectedIds(data.map(s => s.id)); // Default select all
        }
      } catch (err) {
        console.error("Fetch students error:", err);
      } finally {
        setLoading(false);
      }
    };
    
    fetchStudents();
  }, [source.year, source.classId, source.sectionId]);

  const filteredStudents = useMemo(() => {
    return students.filter(s => 
      `${s.first_name} ${s.last_name}`.toLowerCase().includes(search.toLowerCase()) ||
      (s.registration_no || '').toLowerCase().includes(search.toLowerCase())
    );
  }, [students, search]);

  const toggleSelectAll = () => {
    if (selectedIds.length === filteredStudents.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredStudents.map(s => s.id));
    }
  };

  const toggleStudent = (id) => {
    setSelectedIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const handlePromote = async () => {
    if (selectedIds.length === 0) {
      alert("Please select at least one student.");
      return;
    }
    if (!target.year || !target.classId) {
      alert("Please select target Academic Year and Class.");
      return;
    }

    setModal({
      show: true,
      type: 'warning',
      title: 'Confirm Promotion',
      message: `Are you sure you want to promote ${selectedIds.length} students to ${target.year} - ${classes.find(c => c.id === parseInt(target.classId))?.name || classes.find(c => c.id === parseInt(target.classId))?.class_name}? This will create new records for the target year.`,
      confirmLabel: 'Promote Now',
      onConfirm: async () => {
        try {
          setIsProcessing(true);
          const token = localStorage.getItem('erp_token');
          const res = await fetch(`${API_URL}/api/students/promote`, {
            method: 'POST',
            headers: { 
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${token}` 
            },
            body: JSON.stringify({
              student_ids: selectedIds,
              target_year: target.year,
              target_class_id: target.classId,
              target_section_id: target.sectionId
            })
          });

          if (res.ok) {
        window.dispatchEvent(new Event('erp_data_changed'));
            setModal({
              show: true,
              type: 'success',
              title: 'Promotion Complete',
              message: `Successfully processed promotion for ${selectedIds.length} students.`,
              confirmLabel: 'Okay',
              hideCancel: true,
              onConfirm: () => setModal({ ...modal, show: false })
            });
            // Refresh list (they might be gone from current list if we move, but we copy, so they stay)
          } else {
            const err = await res.json();
            throw new Error(err.error || "Failed to promote students");
          }
        } catch (err) {
          setModal({
            show: true,
            type: 'warning',
            title: 'Promotion Blocked',
            message: err.message,
            confirmLabel: 'Understood',
            hideCancel: true,
            onConfirm: () => setModal({ ...modal, show: false })
          });
        } finally {
          setIsProcessing(false);
        }
      }
    });
  };

  return (
    <div className="module-container" style={{ padding: 'var(--page-padding)', background: '#f8fafc' }}>
      <div className="promotion-header" style={{ marginBottom: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: '800', color: '#0f172a', margin: 0, display: 'flex', alignItems: 'center', gap: '12px' }}>
            <UserPlus className="text-primary" size={32} />
            Student Promotion & Cohort Transition
          </h1>
          <p style={{ color: '#64748b', fontSize: '14px', marginTop: '4px' }}>
            Seamlessly upgrade students from one academic session to the next.
          </p>
        </div>
      </div>

      <div className="promotion-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px', marginBottom: '24px' }}>
        {/* Source Panel */}
        <div className="card" style={{ background: '#fff', borderRadius: '12px', border: '1px solid #e2e8f0', padding: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px', color: '#334155' }}>
            <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: '#eff6ff', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#2563eb', fontWeight: '700' }}>1</div>
            <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '700' }}>Source Context</h3>
          </div>
          
          <div className="form-row" style={{ display: 'flex', gap: '16px' }}>
            <div className="form-group" style={{ flex: 1 }}>
              <label>Academic Year</label>
              <SearchableSelect
                options={academicYears.map(y => ({ value: y.year, label: y.year }))}
                value={source.year}
                onChange={val => setSource({ ...source, year: val })}
              />
            </div>
            <div className="form-group" style={{ flex: 1 }}>
              <label>From Class</label>
              <SearchableSelect
                options={classes.map(c => ({ value: c.id, label: c.name || c.class_name }))}
                value={source.classId}
                onChange={val => setSource({ ...source, classId: val, sectionId: '' })}
              />
            </div>
            <div className="form-group" style={{ flex: 1 }}>
              <label>From Section</label>
              <SearchableSelect
                options={assignedSections.filter(as => (as.class_id || as.classId)?.toString() === source.classId?.toString()).map(as => ({ value: as.section_id || as.sectionId, label: as.section_name || as.sectionName || as.name }))}
                value={source.sectionId}
                onChange={val => setSource({ ...source, sectionId: val })}
                placeholder="All Sections"
              />
            </div>
          </div>
        </div>

        {/* Target Panel */}
        <div className="card" style={{ background: '#fff', borderRadius: '12px', border: '1px solid #e2e8f0', padding: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px', color: '#334155' }}>
            <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: '#f0fdf4', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#16a34a', fontWeight: '700' }}>2</div>
            <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '700' }}>Target Context</h3>
          </div>
          
          <div className="form-row" style={{ display: 'flex', gap: '16px' }}>
            <div className="form-group" style={{ flex: 1 }}>
              <label>Target Year</label>
              <SearchableSelect
                options={academicYears.map(y => ({ value: y.year, label: y.year }))}
                value={target.year}
                onChange={val => setTarget({ ...target, year: val })}
              />
            </div>
            <div className="form-group" style={{ flex: 1 }}>
              <label>To Class</label>
              <SearchableSelect
                options={classes.map(c => ({ value: c.id, label: c.name || c.class_name }))}
                value={target.classId}
                onChange={val => setTarget({ ...target, classId: val, sectionId: '' })}
              />
            </div>
            <div className="form-group" style={{ flex: 1 }}>
              <label>To Section</label>
              <SearchableSelect
                options={assignedSections.filter(as => (as.class_id || as.classId)?.toString() === target.classId?.toString()).map(as => ({ value: as.section_id || as.sectionId, label: as.section_name || as.sectionName || as.name }))}
                value={target.sectionId}
                onChange={val => setTarget({ ...target, sectionId: val })}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Student Selection List */}
      <div className="card" style={{ background: '#fff', borderRadius: '12px', border: '1px solid #e2e8f0', overflow: 'hidden' }}>
        <div style={{ padding: '20px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '700' }}>Students for Promotion ({selectedIds.length}/{students.length})</h3>
            <div className="tbl-search" style={{ width: '300px' }}>
               <input type="text" placeholder="Search students..." value={search} onChange={e => setSearch(e.target.value)} style={{ padding: '8px 12px 8px 36px' }} />
               <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
            </div>
          </div>
          <Button variant="outline" onClick={toggleSelectAll}>
            {selectedIds.length === filteredStudents.length ? 'Deselect All' : 'Select All'}
          </Button>
        </div>

        <div style={{ maxHeight: '400px', overflowY: 'auto' }}>
          {loading ? (
            <Spinner container text="Loading students..." />
          ) : filteredStudents.length === 0 ? (
            <div style={{ padding: '40px', textAlign: 'center', color: '#64748b' }}>No students found in source context.</div>
          ) : (
            <table className="data-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead style={{ position: 'sticky', top: 0, zIndex: 10 }}>
                <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                  <th style={{ width: '50px', textAlign: 'center', padding: '12px' }}>
                    <input type="checkbox" checked={selectedIds.length === filteredStudents.length && filteredStudents.length > 0} onChange={toggleSelectAll} />
                  </th>
                  <th style={{ textAlign: 'left', padding: '12px' }}>Registration No</th>
                  <th style={{ textAlign: 'left', padding: '12px' }}>Student Name</th>
                  <th style={{ textAlign: 'left', padding: '12px' }}>Gender</th>
                  <th style={{ textAlign: 'left', padding: '12px' }}>Current Section</th>
                </tr>
              </thead>
              <tbody>
                {filteredStudents.map(s => (
                  <tr key={s.id} onClick={() => toggleStudent(s.id)} style={{ cursor: 'pointer', borderBottom: '1px solid #f1f5f9', background: selectedIds.includes(s.id) ? '#f0f9ff' : 'transparent' }}>
                    <td style={{ textAlign: 'center', padding: '12px' }}>
                      <input type="checkbox" checked={selectedIds.includes(s.id)} onChange={() => {}} />
                    </td>
                    <td style={{ padding: '12px', fontWeight: '600', color: '#334155' }}>{s.registration_no}</td>
                    <td style={{ padding: '12px' }}>
                       <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: '#e2e8f0', overflow: 'hidden' }}>
                            {s.photo ? <img src={s.photo} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : null}
                          </div>
                          <span style={{ fontWeight: '500' }}>{s.first_name} {s.last_name}</span>
                       </div>
                    </td>
                    <td style={{ padding: '12px' }}>{s.gender}</td>
                    <td style={{ padding: '12px' }}>{s.sectionName || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div style={{ padding: '20px', background: '#f8fafc', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'flex-end', gap: '16px' }}>
           <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginRight: 'auto', color: '#64748b', fontSize: '13px' }}>
              <AlertTriangle size={16} className="text-warning" />
              Promotion will duplicate records to preserve historical data.
           </div>
           <Button variant="outline">Cancel</Button>
           <Button variant="primary" onClick={handlePromote} disabled={isProcessing || selectedIds.length === 0} style={{ padding: '10px 24px', display: 'flex', alignItems: 'center', gap: '8px' }}>
             {isProcessing ? 'Processing...' : (
               <>
                 Promote Students
                 <ChevronRight size={18} />
               </>
             )}
           </Button>
        </div>
      </div>

      <ConfirmModal
        isOpen={modal.show}
        onClose={() => setModal({ ...modal, show: false })}
        onConfirm={modal.onConfirm}
        title={modal.title}
        message={modal.message}
        type={modal.type}
        confirmLabel={modal.confirmLabel}
      />
    </div>
  );
};

export default StudentPromotion;
