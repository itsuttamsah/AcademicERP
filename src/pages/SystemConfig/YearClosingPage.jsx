// import React, { useState, useEffect } from 'react';
// import { RefreshCw, X, ShieldAlert, Users, ArrowRight, Key, Zap, GraduationCap } from 'lucide-react';
// import SearchableSelect from '../../components/SearchableSelect';
// import AlertModal from '../../components/AlertModal';
// import API_URL from '../../config/api';

// // ── Toggle Switch ─────────────────────────────────────────────────────────────
// const ToggleSwitch = ({ value, onChange, label }) => (
//   <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', padding: '5px 0' }}>
//     <div
//       onClick={() => onChange(!value)}
//       style={{
//         display: 'inline-flex', alignItems: 'center',
//         borderRadius: '20px', width: '52px', height: '26px',
//         position: 'relative', flexShrink: 0,
//         background: value ? 'var(--primary)' : '#cbd5e1',
//         cursor: 'pointer', transition: 'background 0.3s',
//       }}
//     >
//       <div style={{
//         position: 'absolute', width: '20px', height: '20px',
//         background: '#fff', borderRadius: '50%',
//         boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
//         left: value ? '28px' : '3px', transition: 'left 0.3s'
//       }} />
//     </div>
//     <span style={{ fontSize: 13, color: '#475569', fontWeight: 500, userSelect: 'none' }}>{label}</span>
//   </label>
// );

// // ── Section Title ─────────────────────────────────────────────────────────────
// const SectionTitle = ({ children, icon }) => (
//   <div style={{
//     fontSize: '13px', fontWeight: '700', color: 'var(--primary)',
//     textTransform: 'uppercase', letterSpacing: '0.8px',
//     paddingBottom: '10px', borderBottom: '2px solid var(--primary)',
//     marginBottom: '20px', marginTop: '8px',
//     display: 'flex', alignItems: 'center', gap: 8
//   }}>
//     {icon && React.cloneElement(icon, { size: 14, strokeWidth: 2.5 })}
//     {children}
//   </div>
// );

// // ── Student Selection Modal ───────────────────────────────────────────────────
// const StudentModal = ({ show, onClose, rowLabel, students, selectedIds, onToggle, onSave }) => {
//   const [search, setSearch] = useState('');
//   if (!show) return null;

//   const filtered = students.filter(s =>
//     s.name?.toLowerCase().includes(search.toLowerCase()) ||
//     String(s.roll_no || '').includes(search) ||
//     String(s.admission_no || '').toLowerCase().includes(search.toLowerCase())
//   );

//   const allSelected = filtered.length > 0 && filtered.every(s => selectedIds.includes(s.id));

//   const handleSelectAll = () => {
//     if (allSelected) {
//       filtered.forEach(s => { if (selectedIds.includes(s.id)) onToggle(s.id); });
//     } else {
//       filtered.forEach(s => { if (!selectedIds.includes(s.id)) onToggle(s.id); });
//     }
//   };

//   return (
//     <div style={{
//       position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)',
//       backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center',
//       justifyContent: 'center', zIndex: 9000, animation: 'ycModalFadeIn 0.2s ease-out'
//     }}>
//       <div style={{
//         background: '#fff', width: '820px', maxWidth: '96vw', borderRadius: '12px',
//         boxShadow: '0 20px 50px rgba(0,0,0,0.25)', overflow: 'hidden',
//         animation: 'ycModalSlideUp 0.25s cubic-bezier(0.34,1.56,0.64,1)',
//         display: 'flex', flexDirection: 'column', maxHeight: '85vh'
//       }}>
//         <div style={{
//           padding: '16px 24px', background: 'var(--primary)',
//           display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexShrink: 0
//         }}>
//           <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
//             <Users size={18} color="#fff" />
//             <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: '#fff' }}>
//               Custom Student Selection — {rowLabel}
//             </h3>
//           </div>
//           <button onClick={onClose} style={{
//             border: 'none', background: 'rgba(255,255,255,0.2)',
//             cursor: 'pointer', color: '#fff', borderRadius: 6,
//             display: 'flex', alignItems: 'center', padding: '4px 6px'
//           }}>
//             <X size={18} />
//           </button>
//         </div>
//         <div style={{
//           padding: '10px 20px', background: '#f0fdf4',
//           borderBottom: '1px solid #bbf7d0', fontSize: 13,
//           color: '#15803d', fontWeight: 500, flexShrink: 0
//         }}>
//           Select the students you want to promote for this class.
//           <strong style={{ marginLeft: 8 }}>{selectedIds.length} selected</strong>
//         </div>
//         <div style={{ padding: '12px 20px', borderBottom: '1px solid #e2e8f0', flexShrink: 0 }}>
//           <input
//             type="text"
//             placeholder="Search by name, roll no or admission no..."
//             value={search}
//             onChange={e => setSearch(e.target.value)}
//             style={{
//               width: '100%', padding: '8px 12px', borderRadius: 4,
//               border: '1px solid #cbd5e1', fontSize: 13, outline: 'none',
//               boxSizing: 'border-box'
//             }}
//           />
//         </div>
//         <div style={{ flex: 1, overflowY: 'auto' }}>
//           <table style={{ width: '100%', borderCollapse: 'collapse' }}>
//             <thead style={{ background: '#f8fafc', position: 'sticky', top: 0, zIndex: 2 }}>
//               <tr>
//                 <th style={{ padding: '10px 16px', width: 44 }}>
//                   <input type="checkbox" checked={allSelected} onChange={handleSelectAll}
//                     style={{ width: 15, height: 15, cursor: 'pointer', accentColor: 'var(--primary)' }} />
//                 </th>
//                 {['S.No.', 'Roll No', 'Regd No', 'Name', 'Section'].map(h => (
//                   <th key={h} style={{ padding: '10px 12px', textAlign: 'left', fontSize: 11, fontWeight: 800, color: '#475569', textTransform: 'uppercase' }}>{h}</th>
//                 ))}
//               </tr>
//             </thead>
//             <tbody>
//               {filtered.length === 0 ? (
//                 <tr>
//                   <td colSpan={6} style={{ padding: '30px', textAlign: 'center', color: '#94a3b8', fontSize: 13 }}>
//                     No students found
//                   </td>
//                 </tr>
//               ) : (
//                 filtered.map((s, i) => {
//                   const checked = selectedIds.includes(s.id);
//                   return (
//                     <tr
//                       key={s.id}
//                       onClick={() => onToggle(s.id)}
//                       style={{
//                         borderBottom: '1px solid #f1f5f9', cursor: 'pointer',
//                         background: checked ? '#eff6ff' : (i % 2 === 0 ? '#fff' : '#fafafa'),
//                         transition: 'background 0.15s'
//                       }}
//                     >
//                       <td style={{ padding: '9px 16px', textAlign: 'center' }}>
//                         <input type="checkbox" checked={checked} onChange={() => onToggle(s.id)}
//                           onClick={e => e.stopPropagation()}
//                           style={{ width: 15, height: 15, cursor: 'pointer', accentColor: 'var(--primary)' }} />
//                       </td>
//                       <td style={{ padding: '9px 12px', fontSize: 13, color: '#64748b' }}>{i + 1}</td>
//                       <td style={{ padding: '9px 12px', fontSize: 13, color: '#64748b' }}>{s.roll_no || '—'}</td>
//                       <td style={{ padding: '9px 12px', fontSize: 13, color: '#64748b' }}>{s.registration_no || '—'}</td>
//                       <td style={{ padding: '9px 12px', fontSize: 13, fontWeight: 600, color: '#1e293b' }}>{s.name}</td>
//                       <td style={{ padding: '9px 12px', fontSize: 13, color: '#64748b' }}>{s.section_name || '—'}</td>
//                     </tr>
//                   );
//                 })
//               )}
//             </tbody>
//           </table>
//         </div>
//         <div style={{
//           padding: '16px 24px', borderTop: '1px solid #e2e8f0',
//           display: 'flex', justifyContent: 'space-between', alignItems: 'center',
//           background: '#f8fafc', flexShrink: 0
//         }}>
//           <span style={{ fontSize: 13, color: '#64748b' }}>
//             {selectedIds.length} of {students.length} students selected
//           </span>
//           <div style={{ display: 'flex', gap: 10 }}>
//             <button className="btn btn-outline" onClick={onClose} style={{ height: 34 }}>Cancel</button>
//             <button className="btn btn-primary" onClick={() => { onSave(); onClose(); }} style={{ height: 34 }}>Save Selection</button>
//           </div>
//         </div>
//       </div>
//     </div>
//   );
// };

// // ── Main Page ─────────────────────────────────────────────────────────────────
// const YearClosingPage = () => {
//   const [settings, setSettings] = useState({
//     examType: '',
//     promoteTo: 'All Student',
//     rollNoLogic: 'As Previous RollNo',
//     sectionLogic: "As It's",
//     fromYear: '',
//     toYear: '',
//     fiscalYear: '',
//     transferOpening: true,
//     forwardFeeMapping: false,
//     forwardTransport: false,
//     forwardHostel: false,
//     forwardDiscount: false,
//     forwardSchedule: false,
//     closingPwd: '',
//     closingOtp: '',
//   });

//   const [classes, setClasses] = useState([]);
//   const [examTypes, setExamTypes] = useState([]);
//   const [years, setYears] = useState([]);
//   const [mapping, setMapping] = useState([]);
//   const [students, setStudents] = useState([]);
//   const [passoutClassIds, setPassoutClassIds] = useState([]); // NEW
//   const [loading, setLoading] = useState(false);
//   const [fetching, setFetching] = useState(true);

//   const [studentModal, setStudentModal] = useState({ show: false, rowIdx: null });
//   const [tempSelected, setTempSelected] = useState([]);
//   const [alert, setAlert] = useState({ show: false, title: '', message: '', type: 'info' });
//   const [confirmAlert, setConfirmAlert] = useState({ show: false });

//   const showAlert = (title, message, type = 'info') =>
//     setAlert({ show: true, title, message, type });

//   // ── Fetch initial data ────────────────────────────────────────────────────
//   useEffect(() => {
//     const fetchData = async () => {
//       try {
//         setFetching(true);
//         const token = localStorage.getItem('erp_token');
//         const h = { Authorization: `Bearer ${token}` };
//         const [clsRes, exRes, yrRes, stdRes] = await Promise.all([
//           fetch(`${API_URL}/api/classes`, { headers: h }),
//           fetch(`${API_URL}/api/exam-types`, { headers: h }),
//           fetch(`${API_URL}/api/academic-years`, { headers: h }),
//           fetch(`${API_URL}/api/students`, { headers: h }),
//         ]);
//         const clsData = clsRes.ok ? await clsRes.json() : [];
//         const exData = exRes.ok ? await exRes.json() : [];
//         const yrData = yrRes.ok ? await yrRes.json() : [];
//         const stdData = stdRes.ok ? await stdRes.json() : [];

//         setClasses(Array.isArray(clsData) ? clsData : []);
//         setExamTypes(Array.isArray(exData) ? exData : []);
//         setYears(Array.isArray(yrData) ? yrData : []);
//         setStudents(Array.isArray(stdData) ? stdData : []);

//         if (Array.isArray(clsData)) {
//           setMapping(clsData.map(c => ({
//             fromClassId: c.id,
//             fromClassName: c.name,
//             toClassId: '',
//             examId: '',
//             isAll: true,
//             selectedStudents: [],
//           })));
//         }
//         if (Array.isArray(yrData)) {
//           const active = yrData.find(y => y.is_active === 1 || y.is_active === true);
//           if (active) setSettings(p => ({ ...p, fromYear: String(active.id) }));
//         }
//       } catch (err) {
//         console.error('Year Closing fetch error:', err);
//         showAlert('Load Error', 'Could not load required data. Please refresh.', 'danger');
//       } finally {
//         setFetching(false);
//       }
//     };
//     fetchData();
//   }, []);

//   const updateSetting = (field, val) => setSettings(p => ({ ...p, [field]: val }));

//   const updateRow = (idx, field, val) => {
//     setMapping(prev => {
//       const next = [...prev];
//       next[idx] = { ...next[idx], [field]: val };
//       return next;
//     });
//   };

//   // ── Toggle passout class ──────────────────────────────────────────────────
//   const togglePassoutClass = (classId) => {
//     const id = Number(classId);
//     setPassoutClassIds(prev => {
//       const next = prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id];
//       // Auto-set toClassId to 'graduated' for passout classes in mapping
//       setMapping(m => m.map(row =>
//         row.fromClassId === id
//           ? { ...row, toClassId: next.includes(id) ? 'graduated' : '' }
//           : row
//       ));
//       return next;
//     });
//   };

//   // ── Student modal ─────────────────────────────────────────────────────────
//   const openStudentModal = (rowIdx) => {
//     setTempSelected([...(mapping[rowIdx]?.selectedStudents || [])]);
//     setStudentModal({ show: true, rowIdx });
//   };

//   const toggleTempStudent = (id) => {
//     setTempSelected(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
//   };

//   const saveStudentSelection = () => {
//     updateRow(studentModal.rowIdx, 'selectedStudents', tempSelected);
//     updateRow(studentModal.rowIdx, 'isAll', false);
//   };

//   const modalStudents = studentModal.rowIdx !== null
//     ? students.filter(s => {
//       const row = mapping[studentModal.rowIdx];
//       return s.class_name === row?.fromClassName || s.class_id === row?.fromClassId;
//     })
//     : [];

//   // ── Validation & Execute ──────────────────────────────────────────────────
//   const handleUpgradeClick = () => {
//     if (!settings.fromYear || !settings.toYear)
//       return showAlert('Missing Fields', 'Please select both Source (From) and Destination (To) Academic Years.', 'danger');
//     if (settings.fromYear === settings.toYear)
//       return showAlert('Invalid Selection', 'Source and Destination years must be different.', 'danger');
//     if (!settings.examType)
//       return showAlert('Missing Fields', 'Please select an Exam Type for promotion calculation.', 'danger');
//     if (!settings.closingPwd)
//       return showAlert('Security Required', 'A closing password is required to execute year closing.', 'danger');
//     setConfirmAlert({ show: true });
//   };

//   const executeUpgrade = async () => {
//     setLoading(true);
//     try {
//       const token = localStorage.getItem('erp_token');
//       const response = await fetch(`${API_URL}/api/year-closing/execute`, {
//         method: 'POST',
//         headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
//         body: JSON.stringify({ settings, mapping, passoutClassIds }),
//       });
//       const data = await response.json();
//       if (!response.ok) throw new Error(data.error || 'Failed to execute year closing');
//       showAlert('Year Closing Complete', data.message || 'Year closing completed successfully!', 'success');
//     } catch (err) {
//       console.error('Year Closing Error:', err);
//       showAlert('Process Failed', err.message, 'danger');
//     } finally {
//       setLoading(false);
//     }
//   };

//   const fromYearLabel = years.find(y => String(y.id) === settings.fromYear)?.year_name || '';
//   const toYearLabel = years.find(y => String(y.id) === settings.toYear)?.year_name || '';

//   return (
//     <div className="module-container" style={{ position: 'relative' }}>
//       {/* Loading Overlay */}
//       {loading && (
//         <div style={{
//           position: 'absolute', inset: 0, background: 'rgba(255,255,255,0.82)',
//           zIndex: 2000, display: 'flex', alignItems: 'center', justifyContent: 'center',
//           flexDirection: 'column', gap: 16, backdropFilter: 'blur(2px)'
//         }}>
//           <RefreshCw size={42} color="var(--primary)" style={{ animation: 'ycSpin 1s linear infinite' }} />
//           <div style={{ textAlign: 'center' }}>
//             <p style={{ fontWeight: 700, color: 'var(--primary)', fontSize: 16, margin: 0 }}>Processing Year Closing…</p>
//             <p style={{ fontSize: 13, color: '#64748b', margin: '4px 0 0' }}>Please do not refresh or close this tab.</p>
//           </div>
//         </div>
//       )}

//       <div className="form-section" style={{ maxHeight: 'calc(100vh - 120px)', overflowY: 'auto' }}>

//         {/* ── Section 1: Global Settings ── */}
//         <SectionTitle icon={<Zap />}>Global Promotion Settings</SectionTitle>

//         <div className="form-row" style={{ gap: 15, marginBottom: 15, flexWrap: 'wrap' }}>
//           <div className="form-group" style={{ flex: '1 1 180px' }}>
//             <label>Select Exam</label>
//             <SearchableSelect
//               options={examTypes.map(e => ({ value: String(e.id), label: e.name || e.display_name }))}
//               value={settings.examType}
//               onChange={val => updateSetting('examType', val)}
//               placeholder="Exam Type..."
//               disabled={fetching}
//             />
//           </div>
//           <div className="form-group" style={{ flex: '1 1 180px' }}>
//             <label>Promote To</label>
//             <SearchableSelect
//               options={[
//                 { value: 'All Student', label: 'All Students' },
//                 { value: 'Pass Student Only', label: 'Pass Students Only' },
//                 { value: 'Custom', label: 'Custom List' },
//               ]}
//               value={settings.promoteTo}
//               onChange={val => updateSetting('promoteTo', val)}
//               hideSearch
//             />
//           </div>
//           <div className="form-group" style={{ flex: '1 1 180px' }}>
//             <label>Roll No Logic</label>
//             <SearchableSelect
//               options={[
//                 { value: 'As Previous RollNo', label: 'As Previous Roll No' },
//                 { value: 'RankWise', label: 'Rank Wise' },
//                 { value: 'Alphabetically', label: 'Alphabetically' },
//                 { value: 'Set Zero(0) to all', label: 'Set Zero (0) to All' },
//               ]}
//               value={settings.rollNoLogic}
//               onChange={val => updateSetting('rollNoLogic', val)}
//               hideSearch
//             />
//           </div>
//           <div className="form-group" style={{ flex: '1 1 180px' }}>
//             <label>Section Logic</label>
//             <SearchableSelect
//               options={[
//                 { value: "As It's", label: "As It's" },
//                 { value: 'RankWise', label: 'Rank Wise' },
//               ]}
//               value={settings.sectionLogic}
//               onChange={val => updateSetting('sectionLogic', val)}
//               hideSearch
//             />
//           </div>
//         </div>

//         {/* Year selection */}
//         <div className="form-row" style={{ gap: 15, marginBottom: 15, flexWrap: 'wrap', alignItems: 'flex-end' }}>
//           <div className="form-group" style={{ flex: '1 1 200px' }}>
//             <label>From Year <span style={{ color: '#ef4444' }}>*</span></label>
//             <SearchableSelect
//               options={years.map(y => ({ value: String(y.id), label: y.year_name + (y.is_closed ? ' (Closed)' : y.is_active ? ' (Active)' : '') }))}
//               value={settings.fromYear}
//               onChange={val => updateSetting('fromYear', val)}
//               placeholder="Source Year..."
//               disabled={fetching}
//             />
//           </div>
//           <div style={{ display: 'flex', alignItems: 'center', paddingBottom: 6, color: '#94a3b8' }}>
//             <ArrowRight size={20} />
//           </div>
//           <div className="form-group" style={{ flex: '1 1 200px' }}>
//             <label>To Year <span style={{ color: '#ef4444' }}>*</span></label>
//             <SearchableSelect
//               options={years.filter(y => !y.is_closed).map(y => ({ value: String(y.id), label: y.year_name + (y.is_active ? ' (Active)' : '') }))}
//               value={settings.toYear}
//               onChange={val => updateSetting('toYear', val)}
//               placeholder="Destination Year..."
//               disabled={fetching}
//             />
//           </div>
//           <div className="form-group" style={{ flex: '1 1 200px' }}>
//             <label>Fiscal Year</label>
//             <SearchableSelect
//               options={years.map(y => ({ value: String(y.id), label: y.year_name }))}
//               value={settings.fiscalYear}
//               onChange={val => updateSetting('fiscalYear', val)}
//               placeholder="Fiscal Year..."
//               disabled={fetching}
//             />
//           </div>
//         </div>

//         {/* Forward toggles */}
//         <div style={{
//           background: '#f8fafc', border: '1px solid #e2e8f0',
//           borderRadius: 8, padding: '16px 20px', marginBottom: 20,
//           display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '8px 30px'
//         }}>
//           {[
//             { id: 'transferOpening', label: 'Transfer Student Opening' },
//             { id: 'forwardFeeMapping', label: 'Forward Fee Mapping' },
//             { id: 'forwardTransport', label: 'Forward Transport Mapping' },
//             { id: 'forwardHostel', label: 'Forward Hostel Mapping' },
//             { id: 'forwardDiscount', label: 'Forward Discount Setup' },
//             { id: 'forwardSchedule', label: 'Forward Class Schedule' },
//           ].map(opt => (
//             <ToggleSwitch
//               key={opt.id}
//               value={settings[opt.id]}
//               onChange={val => updateSetting(opt.id, val)}
//               label={opt.label}
//             />
//           ))}
//         </div>

//         {/* ── Section 2: Passout Classes ── */}
//         <SectionTitle icon={<GraduationCap />}>Passout Classes</SectionTitle>

//         <div style={{
//           background: '#fdf4ff', border: '1px solid #e9d5ff',
//           borderRadius: 8, padding: '16px 20px', marginBottom: 24
//         }}>
//           <p style={{ margin: '0 0 12px', fontSize: 13, color: '#6b21a8', fontWeight: 500 }}>
//             Select which class(es) are graduating this year. Students in these classes will be marked as
//             <strong> Passout</strong> and will not be promoted. They will appear in their class when viewing
//             the previous year, and in the Passout tab for current and future years.
//           </p>
//           <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
//             {fetching ? (
//               <span style={{ fontSize: 13, color: '#94a3b8' }}>Loading classes…</span>
//             ) : classes.length === 0 ? (
//               <span style={{ fontSize: 13, color: '#94a3b8' }}>No classes found.</span>
//             ) : (
//               classes.map(cls => {
//                 const isPassout = passoutClassIds.includes(cls.id);
//                 return (
//                   <button
//                     key={cls.id}
//                     onClick={() => togglePassoutClass(cls.id)}
//                     style={{
//                       padding: '6px 16px', borderRadius: 20, fontSize: 13, fontWeight: 600,
//                       cursor: 'pointer', transition: 'all 0.2s',
//                       border: isPassout ? '2px solid #7c3aed' : '2px solid #e2e8f0',
//                       background: isPassout ? '#7c3aed' : '#fff',
//                       color: isPassout ? '#fff' : '#475569',
//                       display: 'flex', alignItems: 'center', gap: 6,
//                     }}
//                   >
//                     {isPassout && <GraduationCap size={13} />}
//                     {cls.name}
//                   </button>
//                 );
//               })
//             )}
//           </div>
//           {passoutClassIds.length > 0 && (
//             <div style={{
//               marginTop: 12, padding: '8px 12px', background: '#ede9fe',
//               borderRadius: 6, fontSize: 12, color: '#5b21b6', fontWeight: 500
//             }}>
//               🎓 {passoutClassIds.length} class(es) selected as passout — their students will be marked as graduated.
//             </div>
//           )}
//         </div>

//         {/* ── Section 3: Security & Execution ── */}
//         <SectionTitle icon={<Key />}>Security & Execution</SectionTitle>

//         <div className="form-row" style={{ gap: 15, marginBottom: 25, flexWrap: 'wrap', alignItems: 'flex-end' }}>
//           <div className="form-group" style={{ flex: '1 1 180px' }}>
//             <label>Closing Password <span style={{ color: '#ef4444' }}>*</span></label>
//             <input
//               type="password"
//               value={settings.closingPwd}
//               onChange={e => updateSetting('closingPwd', e.target.value)}
//               placeholder="Enter security password"
//             />
//           </div>
//           <div className="form-group" style={{ flex: '1 1 180px' }}>
//             <label>Closing OTP</label>
//             <input
//               type="text"
//               value={settings.closingOtp}
//               onChange={e => updateSetting('closingOtp', e.target.value)}
//               placeholder="Enter OTP if applicable"
//               maxLength={8}
//             />
//           </div>
//           <div style={{ display: 'flex', gap: 10, paddingBottom: 2 }}>
//             <button className="btn btn-outline" style={{ height: 34, whiteSpace: 'nowrap' }}>
//               Generate OTP
//             </button>
//             <button
//               className="btn btn-primary"
//               style={{ height: 34, whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: 6 }}
//               onClick={handleUpgradeClick}
//               disabled={loading || fetching}
//             >
//               <RefreshCw size={14} />
//               {loading ? 'Processing...' : 'Execute Year Closing'}
//             </button>
//           </div>
//         </div>

//         {/* ── Section 4: Class Mapping Table ── */}
//         <SectionTitle icon={<ArrowRight />}>Class Promotion Mapping</SectionTitle>

//         <div style={{ border: '1px solid #e2e8f0', borderRadius: 6, overflow: 'hidden', marginBottom: 24 }}>
//           <table style={{ width: '100%', borderCollapse: 'collapse' }}>
//             <thead style={{ background: '#eff3f6', borderBottom: '2px solid #cbd5e1' }}>
//               <tr>
//                 <th style={{ padding: '12px 16px', textAlign: 'left', fontSize: 12, fontWeight: 800, color: '#334155', textTransform: 'uppercase' }}>From Class</th>
//                 <th style={{ padding: '12px 16px', textAlign: 'left', fontSize: 12, fontWeight: 800, color: '#334155', textTransform: 'uppercase', width: 260 }}>To Class</th>
//                 <th style={{ padding: '12px 16px', textAlign: 'left', fontSize: 12, fontWeight: 800, color: '#334155', textTransform: 'uppercase', width: 220 }}>Exam (Override)</th>
//                 <th style={{ padding: '12px 16px', textAlign: 'center', fontSize: 12, fontWeight: 800, color: '#334155', textTransform: 'uppercase', width: 180 }}>Students</th>
//               </tr>
//             </thead>
//             <tbody>
//               {fetching ? (
//                 <tr>
//                   <td colSpan={4} style={{ padding: '30px', textAlign: 'center', color: '#94a3b8', fontSize: 13 }}>Loading class data…</td>
//                 </tr>
//               ) : mapping.length === 0 ? (
//                 <tr>
//                   <td colSpan={4} style={{ padding: '30px', textAlign: 'center', color: '#94a3b8', fontSize: 13 }}>No classes found.</td>
//                 </tr>
//               ) : (
//                 mapping.map((row, idx) => {
//                   const isPassout = passoutClassIds.includes(Number(row.fromClassId));
//                   return (
//                     <tr key={row.fromClassId} style={{
//                       borderBottom: '1px solid #f1f5f9',
//                       background: isPassout ? '#fdf4ff' : (idx % 2 === 0 ? '#fff' : '#fcfcfc'),
//                       transition: 'background 0.15s'
//                     }}>
//                       <td style={{ padding: '10px 16px' }}>
//                         <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
//                           <span style={{ fontSize: 14, fontWeight: 600, color: isPassout ? '#7c3aed' : '#1e293b' }}>
//                             {row.fromClassName}
//                           </span>
//                           {isPassout && (
//                             <span style={{
//                               fontSize: 11, fontWeight: 700, color: '#7c3aed',
//                               background: '#ede9fe', borderRadius: 10, padding: '2px 8px'
//                             }}>
//                               🎓 PASSOUT
//                             </span>
//                           )}
//                         </div>
//                       </td>
//                       <td style={{ padding: '8px 12px' }}>
//                         {isPassout ? (
//                           <span style={{ fontSize: 13, color: '#7c3aed', fontWeight: 600 }}>
//                             🎓 Graduated — students will be passed out
//                           </span>
//                         ) : (
//                           <SearchableSelect
//                             options={[
//                               { value: 'graduated', label: '🎓 Graduated / Left' },
//                               ...classes.map(c => ({ value: String(c.id), label: c.name }))
//                             ]}
//                             value={row.toClassId}
//                             onChange={val => updateRow(idx, 'toClassId', val)}
//                             placeholder="Next class..."
//                             menuPortalTarget={document.body}
//                             position="bottom"
//                           />
//                         )}
//                       </td>
//                       <td style={{ padding: '8px 12px' }}>
//                         <SearchableSelect
//                           options={[
//                             { value: '', label: 'Use Global Setting' },
//                             ...examTypes.map(e => ({ value: String(e.id), label: e.name || e.display_name }))
//                           ]}
//                           value={row.examId}
//                           onChange={val => updateRow(idx, 'examId', val)}
//                           placeholder="Override exam..."
//                           menuPortalTarget={document.body}
//                           position="bottom"
//                           disabled={isPassout}
//                         />
//                       </td>
//                       <td style={{ padding: '8px 12px' }}>
//                         {isPassout ? (
//                           <span style={{ fontSize: 12, color: '#94a3b8', display: 'block', textAlign: 'center' }}>N/A</span>
//                         ) : (
//                           <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
//                             <label style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 13, color: '#64748b', cursor: 'pointer', userSelect: 'none' }}>
//                               <input
//                                 type="checkbox"
//                                 checked={row.isAll}
//                                 onChange={e => {
//                                   updateRow(idx, 'isAll', e.target.checked);
//                                   if (e.target.checked) updateRow(idx, 'selectedStudents', []);
//                                 }}
//                                 style={{ width: 15, height: 15, cursor: 'pointer', accentColor: 'var(--primary)' }}
//                               />
//                               All
//                             </label>
//                             <button
//                               onClick={() => openStudentModal(idx)}
//                               style={{
//                                 padding: '5px 12px', borderRadius: 4, border: 'none',
//                                 background: row.isAll ? '#e2e8f0' : 'var(--primary)',
//                                 color: row.isAll ? '#64748b' : '#fff',
//                                 fontSize: 12, fontWeight: 600, cursor: 'pointer',
//                                 transition: 'all 0.2s', whiteSpace: 'nowrap'
//                               }}
//                             >
//                               {row.isAll ? 'Custom' : `Custom (${row.selectedStudents.length})`}
//                             </button>
//                           </div>
//                         )}
//                       </td>
//                     </tr>
//                   );
//                 })
//               )}
//             </tbody>
//           </table>
//         </div>

//         {/* Warning Banner */}
//         <div style={{
//           display: 'flex', alignItems: 'flex-start', gap: 12,
//           background: '#fff7ed', border: '1px solid #fed7aa',
//           borderRadius: 8, padding: '14px 18px', marginBottom: 8
//         }}>
//           <ShieldAlert size={18} color="#f97316" style={{ flexShrink: 0, marginTop: 1 }} />
//           <div>
//             <p style={{ margin: 0, fontWeight: 700, fontSize: 13, color: '#9a3412' }}>
//               Critical Operation — Review Before Executing
//             </p>
//             <p style={{ margin: '4px 0 0', fontSize: 12, color: '#c2410c', lineHeight: 1.5 }}>
//               Year Closing will: (1) mark passout students as graduated, (2) promote all other students to their next class,
//               (3) forward all classes &amp; sections to the new year, (4) close the current year and activate the new year automatically.
//               This cannot be easily reversed. Ensure all data is backed up before proceeding.
//             </p>
//           </div>
//         </div>

//       </div>

//       {/* Student Modal */}
//       <StudentModal
//         show={studentModal.show}
//         onClose={() => setStudentModal({ show: false, rowIdx: null })}
//         rowLabel={studentModal.rowIdx !== null ? mapping[studentModal.rowIdx]?.fromClassName : ''}
//         students={modalStudents}
//         selectedIds={tempSelected}
//         onToggle={toggleTempStudent}
//         onSave={saveStudentSelection}
//       />

//       {/* Confirmation Modal */}
//       <AlertModal
//         show={confirmAlert.show}
//         title="Confirm Year Closing"
//         message={`You are about to close "${fromYearLabel}" and activate "${toYearLabel}".\n\nPassout classes: ${passoutClassIds.length > 0 ? classes.filter(c => passoutClassIds.includes(c.id)).map(c => c.name).join(', ') : 'None'}\n\nThis is a critical operation. Are you sure?`}
//         type="danger"
//         confirmText="Yes, Execute"
//         cancelText="Cancel"
//         showCancel
//         onClose={() => setConfirmAlert({ show: false })}
//         onConfirm={() => { setConfirmAlert({ show: false }); executeUpgrade(); }}
//       />

//       {/* Result Modal */}
//       <AlertModal
//         show={alert.show}
//         title={alert.title}
//         message={alert.message}
//         type={alert.type}
//         onClose={() => setAlert(p => ({ ...p, show: false }))}
//       />

//       <style>{`
//         @keyframes ycSpin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
//         @keyframes ycModalFadeIn { from { opacity: 0; } to { opacity: 1; } }
//         @keyframes ycModalSlideUp { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }
//       `}</style>
//     </div>
//   );
// };

// export default YearClosingPage;


import React, { useState, useEffect } from 'react';
import { RefreshCw, X, ShieldAlert, Users, ArrowRight, Key, Zap } from 'lucide-react';
import SearchableSelect from '../../components/SearchableSelect';
import AlertModal from '../../components/AlertModal';
import Button from '../../components/ui/Button';
import { Spinner } from '../../components/ui/Spinner';

// ── Toggle Switch (matches MenuCustomizationPage style) ──────────────────────
const ToggleSwitch = ({ value, onChange, label }) => (
  <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', padding: '5px 0' }}>
    <div
      onClick={() => onChange(!value)}
      style={{
        display: 'inline-flex', alignItems: 'center',
        borderRadius: '20px', width: '52px', height: '26px',
        position: 'relative', flexShrink: 0,
        background: value ? 'var(--primary)' : '#cbd5e1',
        cursor: 'pointer', transition: 'background 0.3s',
      }}
    >
      <div style={{
        position: 'absolute', width: '20px', height: '20px',
        background: '#fff', borderRadius: '50%',
        boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
        left: value ? '28px' : '3px', transition: 'left 0.3s'
      }} />
    </div>
    <span style={{ fontSize: 13, color: '#475569', fontWeight: 500, userSelect: 'none' }}>{label}</span>
  </label>
);

// ── Section Title (matches GeneralSetupPage style) ────────────────────────────
const SectionTitle = ({ children, icon }) => (
  <div style={{
    fontSize: '13px', fontWeight: '700', color: 'var(--primary)',
    textTransform: 'uppercase', letterSpacing: '0.8px',
    paddingBottom: '10px', borderBottom: '2px solid var(--primary)',
    marginBottom: '20px', marginTop: '8px',
    display: 'flex', alignItems: 'center', gap: 8
  }}>
    {icon && React.cloneElement(icon, { size: 14, strokeWidth: 2.5 })}
    {children}
  </div>
);

// ── Student Selection Modal ───────────────────────────────────────────────────
const StudentModal = ({ show, onClose, rowLabel, students, selectedIds, onToggle, onSave }) => {
  const [search, setSearch] = useState('');
  if (!show) return null;

  const filtered = students.filter(s =>
    s.name?.toLowerCase().includes(search.toLowerCase()) ||
    String(s.roll_no || '').includes(search) ||
    String(s.admission_no || '').toLowerCase().includes(search.toLowerCase())
  );

  const allSelected = filtered.length > 0 && filtered.every(s => selectedIds.includes(s.id));

  const handleSelectAll = () => {
    if (allSelected) {
      filtered.forEach(s => { if (selectedIds.includes(s.id)) onToggle(s.id); });
    } else {
      filtered.forEach(s => { if (!selectedIds.includes(s.id)) onToggle(s.id); });
    }
  };

  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)',
      backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center',
      justifyContent: 'center', zIndex: 9000, animation: 'ycModalFadeIn 0.2s ease-out'
    }}>
      <div style={{
        background: '#fff', width: '820px', maxWidth: '96vw', borderRadius: '12px',
        boxShadow: '0 20px 50px rgba(0,0,0,0.25)', overflow: 'hidden',
        animation: 'ycModalSlideUp 0.25s cubic-bezier(0.34,1.56,0.64,1)',
        display: 'flex', flexDirection: 'column', maxHeight: '85vh'
      }}>
        {/* Header */}
        <div style={{
          padding: '16px 24px', background: 'var(--primary)',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexShrink: 0
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Users size={18} color="#fff" />
            <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: '#fff' }}>
              Custom Student Selection — {rowLabel}
            </h3>
          </div>
          <button onClick={onClose} style={{
            border: 'none', background: 'rgba(255,255,255,0.2)',
            cursor: 'pointer', color: '#fff', borderRadius: 6,
            display: 'flex', alignItems: 'center', padding: '4px 6px'
          }}>
            <X size={18} />
          </button>
        </div>

        {/* Info bar */}
        <div style={{
          padding: '10px 20px', background: '#f0fdf4',
          borderBottom: '1px solid #bbf7d0', fontSize: 13,
          color: '#15803d', fontWeight: 500, flexShrink: 0
        }}>
          Select the students you want to promote or transfer specifically for this class.
          <strong style={{ marginLeft: 8 }}>{selectedIds.length} selected</strong>
        </div>

        {/* Search */}
        <div style={{ padding: '12px 20px', borderBottom: '1px solid #e2e8f0', flexShrink: 0 }}>
          <input
            type="text"
            placeholder="Search by name, roll no or admission no..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            style={{
              width: '100%', padding: '8px 12px', borderRadius: 4,
              border: '1px solid #cbd5e1', fontSize: 13, outline: 'none',
              boxSizing: 'border-box'
            }}
          />
        </div>

        {/* Table */}
        <div style={{ flex: 1, overflowY: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead style={{ background: '#f8fafc', position: 'sticky', top: 0, zIndex: 2 }}>
              <tr>
                <th style={{ padding: '10px 16px', width: 44 }}>
                  <input type="checkbox" checked={allSelected} onChange={handleSelectAll}
                    style={{ width: 15, height: 15, cursor: 'pointer', accentColor: 'var(--primary)' }} />
                </th>
                <th style={{ padding: '10px 12px', textAlign: 'left', fontSize: 11, fontWeight: 800, color: '#475569', textTransform: 'uppercase' }}>S.No.</th>
                <th style={{ padding: '10px 12px', textAlign: 'left', fontSize: 11, fontWeight: 800, color: '#475569', textTransform: 'uppercase' }}>Roll No</th>
                <th style={{ padding: '10px 12px', textAlign: 'left', fontSize: 11, fontWeight: 800, color: '#475569', textTransform: 'uppercase' }}>Regd No</th>
                <th style={{ padding: '10px 12px', textAlign: 'left', fontSize: 11, fontWeight: 800, color: '#475569', textTransform: 'uppercase' }}>Name</th>
                <th style={{ padding: '10px 12px', textAlign: 'left', fontSize: 11, fontWeight: 800, color: '#475569', textTransform: 'uppercase' }}>Section</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ padding: '30px', textAlign: 'center', color: '#94a3b8', fontSize: 13 }}>
                    No students found
                  </td>
                </tr>
              ) : (
                filtered.map((s, i) => {
                  const checked = selectedIds.includes(s.id);
                  return (
                    <tr
                      key={s.id}
                      onClick={() => onToggle(s.id)}
                      style={{
                        borderBottom: '1px solid #f1f5f9', cursor: 'pointer',
                        background: checked ? '#eff6ff' : (i % 2 === 0 ? '#fff' : '#fafafa'),
                        transition: 'background 0.15s'
                      }}
                    >
                      <td style={{ padding: '9px 16px', textAlign: 'center' }}>
                        <input type="checkbox" checked={checked} onChange={() => onToggle(s.id)}
                          onClick={e => e.stopPropagation()}
                          style={{ width: 15, height: 15, cursor: 'pointer', accentColor: 'var(--primary)' }} />
                      </td>
                      <td style={{ padding: '9px 12px', fontSize: 13, color: '#64748b' }}>{i + 1}</td>
                      <td style={{ padding: '9px 12px', fontSize: 13, color: '#64748b' }}>{s.roll_no || '—'}</td>
                      <td style={{ padding: '9px 12px', fontSize: 13, color: '#64748b' }}>{s.registration_no || '—'}</td>
                      <td style={{ padding: '9px 12px', fontSize: 13, fontWeight: 600, color: '#1e293b' }}>{s.name}</td>
                      <td style={{ padding: '9px 12px', fontSize: 13, color: '#64748b' }}>{s.section_name || '—'}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div style={{
          padding: '16px 24px', borderTop: '1px solid #e2e8f0',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          background: '#f8fafc', flexShrink: 0
        }}>
          <span style={{ fontSize: 13, color: '#64748b' }}>
            {selectedIds.length} of {students.length} students selected
          </span>
          <div style={{ display: 'flex', gap: 10 }}>
            <Button variant="outline" onClick={onClose} style={{ height: 34 }}>
              Cancel
            </Button>
            <Button variant="primary" onClick={() => { onSave(); onClose(); }} style={{ height: 34 }}>
              Save Selection
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

// ── Main Page ─────────────────────────────────────────────────────────────────
const YearClosingPage = () => {
  const [settings, setSettings] = useState({
    examType: '',
    promoteTo: 'All Student',
    rollNoLogic: 'As Previous RollNo',
    sectionLogic: "As It's",
    fromYear: '',
    toYear: '',
    fiscalYear: '',
    transferOpening: true,
    forwardFeeMapping: false,
    forwardTransport: false,
    forwardHostel: false,
    forwardDiscount: false,
    forwardSchedule: false,
    closingPwd: '',
    closingOtp: '',
  });

  const [classes, setClasses] = useState([]);
  const [examTypes, setExamTypes] = useState([]);
  const [years, setYears] = useState([]);
  const [mapping, setMapping] = useState([]);
  const [passoutClassIds, setPassoutClassIds] = useState([]); // classes marked as Passout
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);

  // Student modal state
  const [studentModal, setStudentModal] = useState({ show: false, rowIdx: null });
  const [tempSelected, setTempSelected] = useState([]);

  // AlertModal state
  const [alert, setAlert] = useState({ show: false, title: '', message: '', type: 'info' });
  // Confirm dialog state
  const [confirmAlert, setConfirmAlert] = useState({ show: false });

  const showAlert = (title, message, type = 'info') =>
    setAlert({ show: true, title, message, type });

  // ── Fetch initial data ───────────────────────────────────────────────────────
  useEffect(() => {
    const fetchData = async () => {
      try {
        setFetching(true);
        const token = localStorage.getItem('erp_token');
        const h = { Authorization: `Bearer ${token}` };
        const [clsRes, exRes, yrRes, stdRes] = await Promise.all([
          fetch(`${API_URL}/api/classes`, { headers: h }),
          fetch(`${API_URL}/api/exam-types`, { headers: h }),
          fetch(`${API_URL}/api/academic-years`, { headers: h }),
          fetch(`${API_URL}/api/students`, { headers: h }),
        ]);

        const clsData = clsRes.ok ? await clsRes.json() : [];
        const exData = exRes.ok ? await exRes.json() : [];
        const yrData = yrRes.ok ? await yrRes.json() : [];
        const stdData = stdRes.ok ? await stdRes.json() : [];

        setClasses(Array.isArray(clsData) ? clsData : []);
        setExamTypes(Array.isArray(exData) ? exData : []);
        setYears(Array.isArray(yrData) ? yrData : []);
        setStudents(Array.isArray(stdData) ? stdData : []);

        if (Array.isArray(clsData)) {
          setMapping(clsData.map(c => ({
            fromClassId: c.id,
            fromClassName: c.name,
            toClassId: '',
            examId: '',
            isAll: true,
            selectedStudents: [],
          })));
        }

        // Pre-fill the active year as "from year"
        if (Array.isArray(yrData)) {
          const active = yrData.find(y => y.is_active === 1 || y.is_active === true);
          if (active) {
            setSettings(p => ({ ...p, fromYear: String(active.id) }));
          }
        }
      } catch (err) {
        console.error('Year Closing fetch error:', err);
        showAlert('Load Error', 'Could not load required data. Please refresh.', 'danger');
      } finally {
        setFetching(false);
      }
    };
    fetchData();
  }, []);

  // Reset mapping + passoutClassIds when fromYear changes
  useEffect(() => {
    if (!settings.fromYear || classes.length === 0) return;
    setPassoutClassIds([]); // clear stale passout selections from previous fromYear
    setMapping(classes.map(c => ({
      fromClassId: c.id,
      fromClassName: c.name,
      toClassId: '',
      examId: '',
      isAll: true,
      selectedStudents: [],
    })));
  }, [settings.fromYear]); // eslint-disable-line react-hooks/exhaustive-deps

  const updateSetting = (field, val) => setSettings(p => ({ ...p, [field]: val }));

  const updateRow = (idx, field, val) => {
    setMapping(prev => {
      const next = [...prev];
      next[idx] = { ...next[idx], [field]: val };
      return next;
    });
    // Sync passoutClassIds: if toClassId is set to 'passout', add to list; if changed away, remove
    if (field === 'toClassId') {
      const fromClassId = mapping[idx]?.fromClassId;
      if (val === 'passout') {
        setPassoutClassIds(prev => prev.includes(fromClassId) ? prev : [...prev, fromClassId]);
      } else {
        setPassoutClassIds(prev => prev.filter(id => id !== fromClassId));
      }
    }
  };

  // ── Open student modal for a row ─────────────────────────────────────────────
  const openStudentModal = (rowIdx) => {
    setTempSelected([...(mapping[rowIdx]?.selectedStudents || [])]);
    setStudentModal({ show: true, rowIdx });
  };

  const toggleTempStudent = (id) => {
    setTempSelected(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const saveStudentSelection = () => {
    updateRow(studentModal.rowIdx, 'selectedStudents', tempSelected);
    updateRow(studentModal.rowIdx, 'isAll', false);
  };

  // Get students for the currently active modal row
  const modalStudents = studentModal.rowIdx !== null
    ? students.filter(s => {
      const row = mapping[studentModal.rowIdx];
      return s.class_name === row?.fromClassName || s.class_id === row?.fromClassId;
    })
    : [];

  // ── Validation & Execute ─────────────────────────────────────────────────────
  const handleUpgradeClick = () => {
    if (!settings.fromYear || !settings.toYear) {
      return showAlert('Missing Fields', 'Please select both Source (From) and Destination (To) Academic Years.', 'danger');
    }
    if (settings.fromYear === settings.toYear) {
      return showAlert('Invalid Selection', 'Source and Destination years must be different.', 'danger');
    }
    if (!settings.examType) {
      return showAlert('Missing Fields', 'Please select an Exam Type for promotion calculation.', 'danger');
    }
    if (!settings.closingPwd) {
      return showAlert('Security Required', 'A closing password is required to execute year closing.', 'danger');
    }
    // Show confirmation dialog
    setConfirmAlert({ show: true });
  };

  const executeUpgrade = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('erp_token');
      const response = await fetch(`${API_URL}/api/year-closing/execute`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ settings, mapping, passoutClassIds }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to execute year closing');
      showAlert('Year Closing Complete', data.message || 'Students have been promoted successfully!', 'success');
    } catch (err) {
      console.error('Year Closing Error:', err);
      showAlert('Process Failed', err.message, 'danger');
    } finally {
      setLoading(false);
    }
  };

  const fromYearLabel = years.find(y => String(y.id) === settings.fromYear)?.year_name || '';
  const toYearLabel = years.find(y => String(y.id) === settings.toYear)?.year_name || '';

  return (
    <div className="module-container" style={{ position: 'relative' }}>
      {/* ── Loading Overlay ── */}
      {loading && (
        <div style={{
          position: 'absolute', inset: 0, background: 'rgba(255,255,255,0.82)',
          zIndex: 2000, display: 'flex', alignItems: 'center', justifyContent: 'center',
          flexDirection: 'column', gap: 16, backdropFilter: 'blur(2px)'
        }}>
          <Spinner size="xl" text="Processing Year Closing…" textStyle={{ fontWeight: 700, color: 'var(--primary)', fontSize: 16 }} />
          <p style={{ fontSize: 13, color: '#64748b', margin: '4px 0 0', textAlign: 'center' }}>Please do not refresh or close this tab.</p>
        </div>
      )}

      <div className="form-section" style={{ maxHeight: 'calc(100vh - 120px)', overflowY: 'auto' }}>

        {/* ── Section 1: Global Settings ── */}
        <SectionTitle icon={<Zap />}>Global Promotion Settings</SectionTitle>

        {/* Row 1: Promotion configuration */}
        <div className="form-row" style={{ gap: 15, marginBottom: 15, flexWrap: 'wrap' }}>
          <div className="form-group" style={{ flex: '1 1 180px' }}>
            <label>Select Exam</label>
            <SearchableSelect
              options={examTypes.map(e => ({ value: String(e.id), label: e.name || e.display_name }))}
              value={settings.examType}
              onChange={val => updateSetting('examType', val)}
              placeholder="Exam Type..."
              disabled={fetching}
            />
          </div>
          <div className="form-group" style={{ flex: '1 1 180px' }}>
            <label>Promote To</label>
            <SearchableSelect
              options={[
                { value: 'All Student', label: 'All Students' },
                { value: 'Pass Student Only', label: 'Pass Students Only' },
                { value: 'Custom', label: 'Custom List' },
              ]}
              value={settings.promoteTo}
              onChange={val => updateSetting('promoteTo', val)}
              hideSearch
            />
          </div>
          <div className="form-group" style={{ flex: '1 1 180px' }}>
            <label>Roll No Logic</label>
            <SearchableSelect
              options={[
                { value: 'As Previous RollNo', label: 'As Previous Roll No' },
                { value: 'RankWise', label: 'Rank Wise' },
                { value: 'Alphabetically', label: 'Alphabetically' },
                { value: 'Set Zero(0) to all', label: 'Set Zero (0) to All' },
              ]}
              value={settings.rollNoLogic}
              onChange={val => updateSetting('rollNoLogic', val)}
              hideSearch
            />
          </div>
          <div className="form-group" style={{ flex: '1 1 180px' }}>
            <label>Section Logic</label>
            <SearchableSelect
              options={[
                { value: "As It's", label: "As It's" },
                { value: 'RankWise', label: 'Rank Wise' },
              ]}
              value={settings.sectionLogic}
              onChange={val => updateSetting('sectionLogic', val)}
              hideSearch
            />
          </div>
        </div>

        {/* Row 2: Year selection */}
        <div className="form-row" style={{ gap: 15, marginBottom: 15, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <div className="form-group" style={{ flex: '1 1 200px' }}>
            <label>From Year <span style={{ color: '#ef4444' }}>*</span></label>
            <SearchableSelect
              options={years.map(y => ({ value: String(y.id), label: y.year_name }))}
              value={settings.fromYear}
              onChange={val => updateSetting('fromYear', val)}
              placeholder="Source Year..."
              disabled={fetching}
            />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', paddingBottom: 6, color: '#94a3b8' }}>
            <ArrowRight size={20} />
          </div>
          <div className="form-group" style={{ flex: '1 1 200px' }}>
            <label>To Year <span style={{ color: '#ef4444' }}>*</span></label>
            <SearchableSelect
              options={years.map(y => ({ value: String(y.id), label: y.year_name }))}
              value={settings.toYear}
              onChange={val => updateSetting('toYear', val)}
              placeholder="Destination Year..."
              disabled={fetching}
            />
          </div>
          <div className="form-group" style={{ flex: '1 1 200px' }}>
            <label>Fiscal Year</label>
            <SearchableSelect
              options={years.map(y => ({ value: String(y.id), label: y.year_name }))}
              value={settings.fiscalYear}
              onChange={val => updateSetting('fiscalYear', val)}
              placeholder="Fiscal Year..."
              disabled={fetching}
            />
          </div>
        </div>

        {/* Row 3: Forward options toggles */}
        <div style={{
          background: '#f8fafc', border: '1px solid #e2e8f0',
          borderRadius: 8, padding: '16px 20px', marginBottom: 20,
          display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '8px 30px'
        }}>
          {[
            { id: 'transferOpening', label: 'Transfer Student Opening' },
            { id: 'forwardFeeMapping', label: 'Forward Fee Mapping' },
            { id: 'forwardTransport', label: 'Forward Transport Mapping' },
            { id: 'forwardHostel', label: 'Forward Hostel Mapping' },
            { id: 'forwardDiscount', label: 'Forward Discount Setup' },
            { id: 'forwardSchedule', label: 'Forward Class Schedule' },
          ].map(opt => (
            <ToggleSwitch
              key={opt.id}
              value={settings[opt.id]}
              onChange={val => updateSetting(opt.id, val)}
              label={opt.label}
            />
          ))}
        </div>

        {/* ── Section 2: Security & Execution ── */}
        <SectionTitle icon={<Key />}>Security & Execution</SectionTitle>

        <div className="form-row" style={{ gap: 15, marginBottom: 25, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <div className="form-group" style={{ flex: '1 1 180px' }}>
            <label>Closing Password <span style={{ color: '#ef4444' }}>*</span></label>
            <input
              type="password"
              value={settings.closingPwd}
              onChange={e => updateSetting('closingPwd', e.target.value)}
              placeholder="Enter security password"
            />
          </div>
          <div className="form-group" style={{ flex: '1 1 180px' }}>
            <label>Closing OTP</label>
            <input
              type="text"
              value={settings.closingOtp}
              onChange={e => updateSetting('closingOtp', e.target.value)}
              placeholder="Enter OTP if applicable"
              maxLength={8}
            />
          </div>
          <div style={{ display: 'flex', gap: 10, paddingBottom: 2 }}>
            <Button variant="outline" style={{ height: 34, whiteSpace: 'nowrap' }}>
              Generate OTP
            </Button>
            <Button
              variant="primary"
              style={{ height: 34, whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: 6 }}
              onClick={handleUpgradeClick}
              disabled={loading || fetching}
            >
              <RefreshCw size={14} />
              {loading ? 'Processing...' : 'Execute Year Closing'}
            </Button>
          </div>
        </div>

        {/* ── Section 3: Class Mapping Table ── */}
        <SectionTitle icon={<ArrowRight />}>Class Promotion Mapping</SectionTitle>

        <div style={{ border: '1px solid #e2e8f0', borderRadius: 6, overflow: 'hidden', marginBottom: 24 }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead style={{ background: '#eff3f6', borderBottom: '2px solid #cbd5e1' }}>
              <tr>
                <th style={{ padding: '12px 16px', textAlign: 'left', fontSize: 12, fontWeight: 800, color: '#334155', textTransform: 'uppercase' }}>
                  From Class
                </th>
                <th style={{ padding: '12px 16px', textAlign: 'left', fontSize: 12, fontWeight: 800, color: '#334155', textTransform: 'uppercase', width: 260 }}>
                  To Class
                </th>
                <th style={{ padding: '12px 16px', textAlign: 'left', fontSize: 12, fontWeight: 800, color: '#334155', textTransform: 'uppercase', width: 220 }}>
                  Exam (Override)
                </th>
                <th style={{ padding: '12px 16px', textAlign: 'center', fontSize: 12, fontWeight: 800, color: '#334155', textTransform: 'uppercase', width: 180 }}>
                  Students
                </th>
              </tr>
            </thead>
            <tbody>
              {fetching ? (
                <tr>
                  <td colSpan={4} style={{ padding: '30px', textAlign: 'center', color: '#94a3b8', fontSize: 13 }}>
                    Loading class data…
                  </td>
                </tr>
              ) : mapping.length === 0 ? (
                <tr>
                  <td colSpan={4} style={{ padding: '30px', textAlign: 'center', color: '#94a3b8', fontSize: 13 }}>
                    No classes found. Please check your academic year configuration.
                  </td>
                </tr>
              ) : (
                mapping.map((row, idx) => {
                  const isPassout = row.toClassId === 'passout';
                  return (
                  <tr key={row.fromClassId} style={{
                    borderBottom: '1px solid #f1f5f9',
                    background: isPassout ? '#fdf4ff' : (idx % 2 === 0 ? '#fff' : '#fcfcfc'),
                    transition: 'background 0.15s'
                  }}>
                    <td style={{ padding: '10px 16px' }}>
                      <span style={{ fontSize: 14, fontWeight: 600, color: isPassout ? '#7c3aed' : '#1e293b', display: 'flex', alignItems: 'center', gap: 6 }}>
                        {isPassout && <span style={{ fontSize: 13 }}>🎓</span>}
                        {row.fromClassName}
                      </span>
                    </td>
                    <td style={{ padding: '8px 12px' }}>
                      <SearchableSelect
                        options={[
                          { value: 'passout', label: '🎓 Passout (Last Class)' },
                          { value: 'graduated', label: '📋 Graduated / Left' },
                          ...classes.map(c => ({ value: String(c.id), label: c.name }))
                        ]}
                        value={row.toClassId}
                        onChange={val => updateRow(idx, 'toClassId', val)}
                        placeholder="Next class..."
                        menuPortalTarget={document.body}
                        position="bottom"
                      />
                    </td>
                    <td style={{ padding: '8px 12px' }}>
                      <SearchableSelect
                        options={[
                          { value: '', label: 'Use Global Setting' },
                          ...examTypes.map(e => ({ value: String(e.id), label: e.name || e.display_name }))
                        ]}
                        value={row.examId}
                        onChange={val => updateRow(idx, 'examId', val)}
                        placeholder="Override exam..."
                        menuPortalTarget={document.body}
                        position="bottom"
                      />
                    </td>
                    <td style={{ padding: '8px 12px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
                        <label style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 13, color: '#64748b', cursor: 'pointer', userSelect: 'none' }}>
                          <input
                            type="checkbox"
                            checked={row.isAll}
                            onChange={e => {
                              updateRow(idx, 'isAll', e.target.checked);
                              if (e.target.checked) updateRow(idx, 'selectedStudents', []);
                            }}
                            style={{ width: 15, height: 15, cursor: 'pointer', accentColor: 'var(--primary)' }}
                          />
                          All
                        </label>
                        <button
                          onClick={() => openStudentModal(idx)}
                          style={{
                            padding: '5px 12px', borderRadius: 4, border: 'none',
                            background: row.isAll ? '#e2e8f0' : 'var(--primary)',
                            color: row.isAll ? '#64748b' : '#fff',
                            fontSize: 12, fontWeight: 600, cursor: 'pointer',
                            transition: 'all 0.2s', whiteSpace: 'nowrap'
                          }}
                        >
                          {row.isAll ? 'Custom' : `Custom (${row.selectedStudents.length})`}
                        </button>
                      </div>
                    </td>
                  </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* ── Warning Banner ── */}
        <div style={{
          display: 'flex', alignItems: 'flex-start', gap: 12,
          background: '#fff7ed', border: '1px solid #fed7aa',
          borderRadius: 8, padding: '14px 18px', marginBottom: 8
        }}>
          <ShieldAlert size={18} color="#f97316" style={{ flexShrink: 0, marginTop: 1 }} />
          <div>
            <p style={{ margin: 0, fontWeight: 700, fontSize: 13, color: '#9a3412' }}>
              Critical Operation — Review Before Executing
            </p>
            <p style={{ margin: '4px 0 0', fontSize: 12, color: '#c2410c', lineHeight: 1.5 }}>
              Year Closing will migrate student records from the source year to the destination year based on your mapping above.
              This action affects all selected students and cannot be easily reversed. Ensure all data is backed up before proceeding.
            </p>
          </div>
        </div>

      </div>

      {/* ── Student Selection Modal ── */}
      <StudentModal
        show={studentModal.show}
        onClose={() => setStudentModal({ show: false, rowIdx: null })}
        rowLabel={studentModal.rowIdx !== null ? mapping[studentModal.rowIdx]?.fromClassName : ''}
        students={modalStudents}
        selectedIds={tempSelected}
        onToggle={toggleTempStudent}
        onSave={saveStudentSelection}
      />

      {/* ── Confirmation AlertModal ── */}
      <AlertModal
        show={confirmAlert.show}
        title="Confirm Year Closing"
        message={`You are about to migrate all students from:\n\n"${fromYearLabel}" → "${toYearLabel}"\n\nThis is a critical operation. Are you sure you want to proceed?`}
        type="danger"
        confirmText="Yes, Execute"
        cancelText="Cancel"
        showCancel
        onClose={() => setConfirmAlert({ show: false })}
        onConfirm={() => { setConfirmAlert({ show: false }); executeUpgrade(); }}
      />

      {/* ── Result AlertModal ── */}
      <AlertModal
        show={alert.show}
        title={alert.title}
        message={alert.message}
        type={alert.type}
        onClose={() => setAlert(p => ({ ...p, show: false }))}
      />

      <style>{`
        @keyframes ycSpin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        @keyframes ycModalFadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes ycModalSlideUp { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }
      `}</style>
    </div>
  );
};

export default YearClosingPage;