import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { 
  Building2, Edit3, Trash2, Plus, X, Search, Check, 
  Layout, LayoutGrid, LayoutList, Download, Printer, FileSpreadsheet, Armchair, Edit
} from 'lucide-react';
import TableControls from '@/components/TableControls';
import ConfirmModal from '@/components/ConfirmModal';
import SearchableSelect from '@/components/SearchableSelect';
import ExportMenu from '@/components/ExportMenu';
import AlertModal from '@/components/AlertModal';
import { useSchedule } from '@/context/ScheduleContext';
import apiClient from '@/utils/apiClient';
import Button from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
// ── Room Card Component ───────────────────────────────────────────────────────
const RoomCard = ({ room, classOptions, onEdit, onDelete }) => {
  const getClassName = () => {
    if (room.class_name) return room.class_name;
    if (room.class_section_id) {
      const match = classOptions.find(c => c.value === room.class_section_id.toString());
      return match ? match.label : 'N/A';
    }
    return 'N/A';
  };

  return (
    <div style={{ background: '#fff', border: '1px solid #cbd5e1', borderRadius: '2px', overflow: 'hidden' }}>
      <div style={{ padding: '10px 15px', background: '#eaeff1', borderBottom: '1px solid #cbd5e1', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: 'var(--text-mid)', fontWeight: 'bold', fontFamily: 'Georgia, serif', fontSize: '16px' }}>
          <Armchair size={20} color="#64748b" />
          <span>
            {room.room_no 
              ? (room.room_no.toLowerCase().includes('room') ? room.room_no : `ROOM NO.: ${room.room_no}`)
              : 'ROOM NO.: N/A'}
          </span>
        </div>
        <div style={{ display: 'flex', gap: '10px' }}>
          <button style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0 }} onClick={() => onEdit(room)}><Edit size={16} color="#38bdf8" /></button>
          <button style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0 }} onClick={() => onDelete(room)}><Trash2 size={16} color="#f87171" /></button>
        </div>
      </div>
      <div style={{ padding: '15px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
          <span style={{ color: '#475569' }}>Class Name</span>
          <span style={{ fontWeight: 'bold', color: 'var(--text-mid)' }}>{getClassName()}</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
          <span style={{ color: '#475569' }}>Layout Type</span>
          <span style={{ fontWeight: 'bold', color: 'var(--text-mid)' }}>{room.layout_type || 'Left/Right'}</span>
        </div>
        {(room.layout_type === 'Left / Right' || !room.layout_type) && (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
              <span style={{ color: '#475569' }}>Left Side</span>
              <span style={{ fontWeight: 'bold', color: 'var(--text-mid)' }}>{room.rows_left || 0} Benches</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
              <span style={{ color: '#475569' }}>Right Side</span>
              <span style={{ fontWeight: 'bold', color: 'var(--text-mid)' }}>{room.rows_right || 0} Benches</span>
            </div>
          </>
        )}
        {room.layout_type === 'Single Side' && (
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
            <span style={{ color: '#475569' }}>Total Rows</span>
            <span style={{ fontWeight: 'bold', color: 'var(--text-mid)' }}>{room.rows_single || 0} Benches</span>
          </div>
        )}
        {room.layout_type === 'Blank' && (
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
            <span style={{ color: '#475569' }}>Assigned Classes</span>
            <span style={{ fontWeight: 'bold', color: 'var(--text-mid)' }}>{room.blank_classes?.length || 0}</span>
          </div>
        )}
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
          <span style={{ color: '#475569' }}>Net Seating Capacity</span>
          <span style={{ fontWeight: 'bold', color: 'var(--text-mid)' }}>{room.capacity || 0} Seats</span>
        </div>
      </div>
    </div>
  );
};

// ── ReRoomSetupTab Main Component ──────────────────────────────────────────────
const ReRoomSetupTab = () => {
  const { activeYear } = useSchedule();
  const [loading, setLoading] = useState(false);
  const [rooms, setRooms] = useState([]);
  const [examId, setExamId] = useState('');
  const [reExamId, setReExamId] = useState('');
  const [shiftId, setShiftId] = useState('');
  
  const [examOptions, setExamOptions] = useState([]);
  const [reExamOptions, setReExamOptions] = useState([]);
  const [shiftOptions, setShiftOptions] = useState([]);
  
  const [modal, setModal] = useState({ show: false, title: '', message: '', action: null });
  const [showForm, setShowForm] = useState(false);
  const [editingRoom, setEditingRoom] = useState(null);

  // Alert Modal State
  const [alert, setAlert] = useState({ show: false, title: '', message: '', type: 'success' });
  const [classOptions, setClassOptions] = useState([]);
  const [formData, setFormData] = useState({
    room_no: '',
    room_class: '',
    layout_type: 'Left / Right',
    rows_left: 3,
    rows_right: 3,
    rows_single: 5,
    students_per_bench: 3,
    capacity_blank: 40,
    blank_classes: [],
    orientation_left: 'horizontal',
    orientation_right: 'horizontal'
  });

  const availableClassOptions = useMemo(() => {
    const usedInStandard = rooms
      .filter(r => r.id !== editingRoom?.id)
      .map(r => r.class_section_id?.toString());
    
    const usedInBlank = rooms
      .filter(r => r.id !== editingRoom?.id)
      .flatMap(r => Array.isArray(r.blank_classes) ? r.blank_classes : []);
    
    const allUsed = new Set([...usedInStandard, ...usedInBlank]);
    return classOptions.filter(opt => !allUsed.has(opt.value.toString()));
  }, [classOptions, rooms, editingRoom]);

  const calculateCapacity = () => {
    if (formData.layout_type === 'Left / Right') {
      return ((Number(formData.rows_left) || 0) + (Number(formData.rows_right) || 0)) * (Number(formData.students_per_bench) || 0);
    } else if (formData.layout_type === 'Single Side') {
      return (Number(formData.rows_single) || 0) * (Number(formData.students_per_bench) || 0);
    } else if (formData.layout_type === 'Blank') {
      return Number(formData.capacity_blank) || 0;
    }
    return 0;
  };

  // Fetch Initial Lookups
  useEffect(() => {
    (async () => {
      try {
        const [eRes, sRes, pairings, allInternalClasses] = await Promise.all([
          apiClient.get(`/api/exam-types?academic_year=${activeYear || ''}`),
          apiClient.get('/api/exam-shifts'),
          apiClient.get('/api/students/active-pairings'),
          apiClient.get('/api/classes')
        ]);

        setExamOptions(eRes.map(e => ({ value: e.id.toString(), label: e.display_name || e.name })));
        setShiftOptions(sRes.map(s => ({ value: s.id.toString(), label: s.name })));

        if (Array.isArray(pairings) && Array.isArray(allInternalClasses)) {
          const options = pairings.map(p => ({
            value: p.id.toString(),
            label: p.sectionName ? `${p.className} - ${p.sectionName}` : p.className,
            classId: p.class_id
          }));
          
          // Add classes that have NO pairings as standalone options
          const pairedClassIds = new Set(pairings.map(p => p.class_id));
          allInternalClasses.forEach(cl => {
            if (!pairedClassIds.has(cl.id)) {
              options.push({
                value: (cl.id * 10000).toString(), // Virtual ID for class-only
                label: cl.class_name || cl.name,
                classId: cl.id
              });
            }
          });
          
          setClassOptions(options);
        }
      } catch (err) { setAlert({ show: true, title: 'Error', message: 'Failed to load filters.', type: 'danger' }); }
    })();
  }, [activeYear]);

  // Fetch Re-Exams when Exam changes
  useEffect(() => {
    if (!examId) { setReExamOptions([]); setReExamId(''); return; }
    (async () => {
      try {
        const data = await apiClient.get(`/api/re-exam-types?for_exam_id=${examId}`);
        setReExamOptions(data.map(re => ({ value: re.id.toString(), label: re.display_name || re.name })));
      } catch (err) { console.error('Failed to load re-exams'); }
    })();
  }, [examId]);

  // Fetch Rooms
  useEffect(() => {
    if (!examId || !reExamId || !shiftId) { setRooms([]); return; }
    (async () => {
      setLoading(true);
      try {
        const data = await apiClient.get(`/api/re-exam-rooms?exam_id=${examId}&re_exam_id=${reExamId}&shift_id=${shiftId}`);
        setRooms(data);
      } catch (err) { setAlert({ show: true, title: 'Error', message: 'Failed to load rooms.', type: 'danger' }); }
      finally { setLoading(false); }
    })();
  }, [examId, reExamId, shiftId]);

  const handleAdd = () => {
    setEditingRoom(null);
    setFormData({ 
      room_no: '', room_class: '', layout_type: 'Left / Right', 
      rows_left: 3, rows_right: 3, rows_single: 5, students_per_bench: 3,
      capacity_blank: 40, blank_classes: [],
      orientation_left: 'horizontal', orientation_right: 'horizontal'
    });
    setShowForm(true);
  };

  const handleEdit = (room) => {
    setEditingRoom(room);
    setFormData({ 
      room_no: room.room_no || '', 
      room_class: room.class_section_id || '', 
      layout_type: room.layout_type || 'Left / Right',
      rows_left: room.rows_left || 3,
      rows_right: room.rows_right || 3,
      rows_single: room.rows_single || 5,
      students_per_bench: room.students_per_bench || 3,
      capacity_blank: room.capacity_blank || 40,
      blank_classes: room.blank_classes || [],
      orientation_left: room.orientation_left || 'horizontal',
      orientation_right: room.orientation_right || 'horizontal'
    });
    setShowForm(true);
  };

  const handleDelete = (room) => {
    setModal({
      show: true,
      title: 'Delete Room',
      message: `Are you sure you want to delete "${room.room_no}"?`,
      type: 'warning',
      action: async () => {
        try {
          await apiClient.delete(`/api/re-exam-rooms/${room.id}`);
          window.dispatchEvent(new Event('erp_data_changed'));
          setAlert({ show: true, title: 'Success', message: 'Room deleted.', type: 'success' });
          setRooms(rooms.filter(r => r.id !== room.id));
        } catch (err) { setAlert({ show: true, title: 'Error', message: 'Error deleting room.', type: 'danger' }); }
        setModal(p => ({ ...p, show: false }));
      }
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!formData.room_no) { setAlert({ show: true, title: 'Error', message: 'Room No is required.', type: 'danger' }); return; }

    try {
      const payload = { 
        ...formData, 
        class_section_id: formData.room_class,
        capacity: calculateCapacity(), 
        exam_id: examId, 
        re_exam_id: reExamId,
        shift_id: shiftId 
      };

      if (editingRoom) {
        await apiClient.put(`/api/re-exam-rooms/${editingRoom.id}`, payload);
      } else {
        await apiClient.post('/api/re-exam-rooms', payload);
      }

      window.dispatchEvent(new Event('erp_data_changed'));
      setAlert({ show: true, title: 'Success', message: editingRoom ? 'Room updated.' : 'Room added.', type: 'success' });
      setShowForm(false);
      // Refresh
      const refreshData = await apiClient.get(`/api/re-exam-rooms?exam_id=${examId}&re_exam_id=${reExamId}&shift_id=${shiftId}`);
      setRooms(refreshData);
    } catch (err) { setAlert({ show: true, title: 'Error', message: 'Save failed.', type: 'danger' }); }
  };

  return (
    <div className="module-container animate-fadeIn">
      <AlertModal 
        show={alert.show} 
        title={alert.title} 
        message={alert.message} 
        type={alert.type} 
        onClose={() => setAlert({ ...alert, show: false })} 
      />
      <div style={{ padding: '5px 20px 0 20px', boxSizing: 'border-box', width: '100%' }}>

      {/* ── Filters ────────────────────────────────────────────────────── */}
      <div style={styles.filterRow}>
        <div className="form-group" style={{ width: '280px', flex: 'none' }}>
          <label style={styles.label}>Select Exam</label>
          <SearchableSelect options={examOptions} value={examId} onChange={setExamId} placeholder="-- Select Exam --" menuPortalTarget={document.body} />
        </div>
        <div className="form-group" style={{ width: '280px', flex: 'none' }}>
          <label style={styles.label}>Select Re-Exam</label>
          <SearchableSelect options={reExamOptions} value={reExamId} onChange={setReExamId} placeholder="-- Select Re-Exam --" disabled={!examId} menuPortalTarget={document.body} />
        </div>
        <div className="form-group" style={{ width: '280px', flex: 'none' }}>
          <label style={styles.label}>Select Shift</label>
          <SearchableSelect options={shiftOptions} value={shiftId} onChange={setShiftId} placeholder="-- Select Shift --" menuPortalTarget={document.body} />
        </div>
        <div style={{ marginLeft: 'auto', marginRight: '5px', display: 'flex', gap: '8px', alignItems: 'flex-end', flexShrink: 0 }}>
          <ExportMenu 
            onExcel={() => setAlert({ show: true, title: 'Export', message: 'Excel export starting...', type: 'info' })} 
            onCSV={() => setAlert({ show: true, title: 'Export', message: 'CSV export starting...', type: 'info' })}
            onPDF={() => setAlert({ show: true, title: 'Export', message: 'PDF export starting...', type: 'info' })}
          />
          <button className="tbl-icon-btn" title="Print"><Printer size={16} /></button>
          <Button variant="primary" icon={Plus} onClick={handleAdd}>
            Add Room
          </Button>
        </div>
      </div>

      {/* ── Room Grid ───────────────────────────────────────────────────── */}
      {loading ? (
        <Spinner container text="Loading rooms..." />
      ) : !examId || !reExamId || !shiftId ? (
        <div style={styles.emptyState}>
          <Building2 size={48} color="#e2e8f0" />
          <p>Please select Exam, Re-Exam and Shift to view Room Setup.</p>
        </div>
      ) : rooms.length === 0 ? (
        <div style={styles.emptyState}>
          <Building2 size={48} color="#e2e8f0" />
          <p>No rooms configured for this re-exam shift. Click "Add Room" to start.</p>
        </div>
      ) : (
        <div style={styles.grid}>
          {rooms.map(room => (
            <RoomCard key={room.id} room={room} classOptions={classOptions} onEdit={handleEdit} onDelete={handleDelete} />
          ))}
        </div>
      )}

      {/* ── Modal Form ──────────────────────────────────────────────────── */}
      {showForm && (
        <div style={styles.modalOverlay}>
          <div style={styles.modalBox}>
            <div style={styles.modalHead}>
              <span style={styles.modalTitle}>{editingRoom ? 'Edit Room' : 'Add New Room'}</span>
              <button style={styles.closeBtn} onClick={() => setShowForm(false)}><X size={20} /></button>
            </div>
            <form onSubmit={handleSave}>
              <div style={styles.modalBody}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginBottom: '20px' }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>Room Name / Number</label>
                    <input 
                      type="text" value={formData.room_no} 
                      onChange={e => setFormData({...formData, room_no: e.target.value})} 
                      placeholder="1"
                      style={styles.input}
                    />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>Room Class</label>
                    <SearchableSelect 
                      options={availableClassOptions} 
                      value={formData.room_class} 
                      onChange={val => setFormData({...formData, room_class: val})} 
                      placeholder="Select Class-Section" 
                    />
                  </div>
                </div>

                <div className="form-group" style={{ marginBottom: '20px' }}>
                  <label>Layout Type</label>
                  <div style={{ display: 'flex', gap: '10px' }}>
                    <button type="button" style={formData.layout_type === 'Left / Right' ? styles.segBtnActive : styles.segBtn} onClick={() => setFormData({...formData, layout_type: 'Left / Right'})}>Left / Right</button>
                    <button type="button" style={formData.layout_type === 'Single Side' ? styles.segBtnActive : styles.segBtn} onClick={() => setFormData({...formData, layout_type: 'Single Side'})}>Single Side</button>
                    <button type="button" style={formData.layout_type === 'Blank' ? styles.segBtnActive : styles.segBtn} onClick={() => setFormData({...formData, layout_type: 'Blank'})}>Blank</button>
                  </div>
                </div>

                {formData.layout_type !== 'Blank' && (
                  <>
                    <div style={styles.configBox}>
                      <span style={styles.configTitle}>{formData.layout_type} Configuration</span>
                      <div style={{ display: 'grid', gridTemplateColumns: formData.layout_type === 'Left / Right' ? '1fr 1fr 1fr' : '1fr 1fr', gap: '20px', marginTop: '10px' }}>
                        {formData.layout_type === 'Left / Right' && (
                          <>
                            <div className="form-group" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: 0 }}>
                              <label style={{ marginBottom: '8px' }}>Rows-Left Side</label>
                              <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                                <input type="number" style={{ ...styles.inputCenter, width: '65px' }} value={formData.rows_left} onChange={e => setFormData({...formData, rows_left: e.target.value})} />
                                <button type="button" onClick={() => setFormData({...formData, orientation_left: formData.orientation_left === 'vertical' ? 'horizontal' : 'vertical'})} style={{ padding: '6px 10px', fontSize: '12px', background: formData.orientation_left === 'vertical' ? '#0ea5e9' : '#e2e8f0', color: formData.orientation_left === 'vertical' ? '#fff' : '#475569', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: '500' }} title="Toggle Orientation">
                                  {formData.orientation_left === 'vertical' ? 'Vertical' : 'Horizontal'}
                                </button>
                              </div>
                            </div>
                            <div className="form-group" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: 0 }}>
                              <label style={{ marginBottom: '8px' }}>Rows-Right Side</label>
                              <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                                <input type="number" style={{ ...styles.inputCenter, width: '65px' }} value={formData.rows_right} onChange={e => setFormData({...formData, rows_right: e.target.value})} />
                                <button type="button" onClick={() => setFormData({...formData, orientation_right: formData.orientation_right === 'vertical' ? 'horizontal' : 'vertical'})} style={{ padding: '6px 10px', fontSize: '12px', background: formData.orientation_right === 'vertical' ? '#0ea5e9' : '#e2e8f0', color: formData.orientation_right === 'vertical' ? '#fff' : '#475569', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: '500' }} title="Toggle Orientation">
                                  {formData.orientation_right === 'vertical' ? 'Vertical' : 'Horizontal'}
                                </button>
                              </div>
                            </div>
                          </>
                        )}
                        {formData.layout_type === 'Single Side' && (
                          <div className="form-group" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: 0 }}>
                            <label style={{ marginBottom: '8px' }}>Total Rows</label>
                            <input type="number" style={styles.inputCenter} value={formData.rows_single} onChange={e => setFormData({...formData, rows_single: e.target.value})} />
                          </div>
                        )}
                        <div className="form-group" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: 0 }}>
                          <label style={{ marginBottom: '8px' }}>Student Per Bench</label>
                          <input type="number" style={styles.inputCenter} value={formData.students_per_bench} onChange={e => setFormData({...formData, students_per_bench: e.target.value})} />
                        </div>
                      </div>
                    </div>

                    <div style={styles.previewBox}>
                      <h4 style={styles.previewTitle}>
                        {formData.room_no ? formData.room_no.toUpperCase() : 'ROOM NO. X'}-PREVIEW
                      </h4>
                      <p style={styles.previewText}>
                        {formData.layout_type === 'Left / Right' ? 
                          `${formData.rows_left || 0} left + ${formData.rows_right || 0} right benches x ${formData.students_per_bench || 0} seats = ${calculateCapacity()} total` :
                          `${formData.rows_single || 0} rows x ${formData.students_per_bench || 0} seats = ${calculateCapacity()} total`
                        }
                      </p>
                    </div>
                  </>
                )}
                {formData.layout_type === 'Blank' && (
                  <>
                    <div style={{ ...styles.configBox, padding: '20px' }}>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.5fr', gap: '20px' }}>
                        <div className="form-group" style={{ marginBottom: 0 }}>
                          <select 
                            style={styles.input}
                            value=""
                            onChange={(e) => {
                              const val = e.target.value;
                              if (val && !formData.blank_classes.includes(val)) {
                                setFormData({...formData, blank_classes: [...formData.blank_classes, val]});
                              }
                            }}
                          >
                            <option value="">Select Class-Section</option>
                            {classOptions.filter(c => !formData.blank_classes.includes(c.value)).map(c => (
                               <option key={c.value} value={c.value}>{c.label}</option>
                            ))}
                          </select>
                        </div>
                        <div style={{ border: '1px solid #cbd5e1', borderRadius: '4px', background: '#fff', padding: '12px', minHeight: '80px', display: 'flex', flexWrap: 'wrap', gap: '8px', alignContent: 'flex-start' }}>
                          {formData.blank_classes.map(val => {
                             const label = classOptions.find(c => c.value === val)?.label || val;
                             return (
                               <div key={val} style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '4px', padding: '4px 10px', fontSize: '13px', color: '#334155', display: 'flex', alignItems: 'center', gap: '8px', height: 'fit-content' }}>
                                 {label}
                                 <button type="button" onClick={() => setFormData({...formData, blank_classes: formData.blank_classes.filter(v => v !== val)})} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, fontSize: '16px', lineHeight: '1', color: '#64748b' }}>×</button>
                               </div>
                             );
                          })}
                        </div>
                      </div>
                    </div>

                    <div style={styles.previewBox}>
                      <h4 style={styles.previewTitle}>
                        {formData.room_no ? formData.room_no.toUpperCase() : 'ROOM NO. X'}- PREVIEW
                      </h4>
                      <p style={styles.previewText}>
                        Selected Class-Section: {formData.blank_classes.length}
                      </p>
                    </div>
                  </>
                )}
              </div>
              <div style={styles.modalFoot}>
                <Button type="button" variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
                <button type="submit" className="btn" style={styles.saveBtn}>Save Room</button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={modal.show}
        onClose={() => setModal(p => ({ ...p, show: false }))}
        onConfirm={modal.action}
        title={modal.title}
        message={modal.message}
        type="warning"
      />
      </div>
    </div>
  );
};

const styles = {
  filterRow: { display: 'flex', width: '100%', boxSizing: 'border-box', gap: '20px', alignItems: 'flex-end', marginBottom: '25px', padding: '0 5px' },
  label: { fontSize: '12px', fontWeight: '600', color: '#64748b', marginBottom: '4px', display: 'block' },
  toolBtn: { height: '34px', width: '38px', padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b' },
  
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '20px' },
  loader: { padding: '50px', textAlign: 'center', color: '#94a3b8' },
  emptyState: { padding: '100px 0', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: '#94a3b8', gap: '15px' },

  card: { background: '#fff', border: '1px solid #e2e8f0', borderRadius: '8px', overflow: 'hidden', transition: 'transform 0.2s', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' },
  cardHead: { padding: '12px 15px', background: '#f8fafc', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-mid)' },
  cardActions: { display: 'flex', gap: '5px' },
  iconBtn: { background: 'none', border: 'none', padding: '4px', cursor: 'pointer', display: 'flex', alignItems: 'center' },
  cardBody: { padding: '15px', display: 'flex', flexDirection: 'column', gap: '10px' },
  cardRow: { display: 'flex', justifyContent: 'space-between', fontSize: '12.5px' },
  cardLbl: { color: '#64748b' },
  cardVal: { fontWeight: '600', color: 'var(--text-mid)' },

  modalOverlay: { position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.45)', display: 'flex', alignItems: 'flex-start', justifyContent: 'center', zIndex: 1000 },
  modalBox: { marginTop: '120px', background: '#fff', width: '580px', borderRadius: '12px', overflow: 'hidden', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)' },
  modalHead: { padding: '16px 24px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
  modalTitle: { fontWeight: '500', color: 'var(--text-mid)' },
  closeBtn: { background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' },
  modalBody: { padding: '24px' },
  formGrid: { display: 'flex', flexDirection: 'column', gap: '15px' },
  modalFoot: { padding: '16px 24px', background: '#f8fafc', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'flex-end', gap: '10px' },
  
  input: { width: '100%', height: '36px', border: '1px solid #cbd5e1', borderRadius: '4px', padding: '0 12px', outline: 'none', fontSize: '14px', color: '#334155' },
  inputCenter: { width: '100%', maxWidth: '120px', height: '36px', border: '1px solid #cbd5e1', borderRadius: '4px', padding: '0 12px', outline: 'none', fontSize: '14px', color: '#334155', textAlign: 'center' },
  
  segBtn: { flex: 1, height: '36px', background: '#fff', border: '1px solid #cbd5e1', color: '#475569', fontSize: '14px', fontWeight: '500', borderRadius: '4px', cursor: 'pointer', transition: 'all 0.2s' },
  segBtnActive: { flex: 1, height: '36px', background: '#f0fdfa', border: '1px solid #06b6d4', color: '#06b6d4', fontSize: '14px', fontWeight: '500', borderRadius: '4px', cursor: 'pointer', transition: 'all 0.2s' },
  
  configBox: { background: '#f8fafc', border: '1px solid #e2e8f0', padding: '15px 20px', borderRadius: '4px', marginBottom: '15px' },
  configTitle: { fontSize: '14px', fontWeight: '600', color: '#64748b' },
  
  previewBox: { background: '#f8fafc', border: '1px solid #e2e8f0', padding: '20px', borderRadius: '4px', textAlign: 'center' },
  previewTitle: { margin: '0 0 10px 0', color: '#64748b', fontSize: '15px', fontWeight: '500' },
  previewText: { margin: 0, color: '#475569', fontSize: '15px' },
  saveBtn: { padding: '8px 24px', background: '#0583ad', color: '#fff', fontWeight: '600' }
};

export default ReRoomSetupTab;
