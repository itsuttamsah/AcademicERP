import React, { useState, useEffect } from 'react';
import { 
  User, GraduationCap, Calendar, Phone, Mail, MapPin, 
  TrendingUp, Book, Clock, Award, Printer, Edit2, 
  History, FileText, Camera, ChevronRight, Download, Filter, Search
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import SearchableSelect from '../../../../components/SearchableSelect';
import Button from '../../../../components/ui/Button';
import { Spinner } from '../../../../components/ui/Spinner';

const StudentPortfolioPage = () => {
  const navigate = useNavigate();
  const [students, setStudents] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [student, setStudent] = useState(null);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('profile');
  const [classes, setClasses] = useState([]);
  const [sections, setSections] = useState([]);
  const [attendanceSummary, setAttendanceSummary] = useState(null);

  // Fetch all students, classes, sections for the dropdown
  useEffect(() => {
    const getApiUrl = () => {
      if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
        return 'http://localhost:5000';
      }
      return ''; // Same domain in production
    };
    const API_URL = getApiUrl();
    
    const fetchList = async () => {
      try {
        const token = localStorage.getItem('erp_token');
        const [studRes, clsRes, secRes] = await Promise.all([
          fetch(`${API_URL}/api/students?status=all`, { headers: { 'Authorization': `Bearer ${token}` } }),
          fetch(`${API_URL}/api/classes`, { headers: { 'Authorization': `Bearer ${token}` } }),
          fetch(`${API_URL}/api/sections`, { headers: { 'Authorization': `Bearer ${token}` } }),
        ]);
        const studData = await studRes.json();
        const clsData = await clsRes.json();
        const secData = await secRes.json();
        setStudents(Array.isArray(studData) ? studData : []);
        setClasses(Array.isArray(clsData) ? clsData : []);
        setSections(Array.isArray(secData) ? secData : []);
      } catch (err) {
        console.error('Failed to fetch student list:', err);
      }
    };
    fetchList();
  }, []);

  // Fetch specific student details
  useEffect(() => {
    if (!selectedId) {
      setStudent(null);
      return;
    }
    const getApiUrl = () => {
      if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
        return 'http://localhost:5000';
      }
      return '';
    };
    const API_URL = getApiUrl();

    const fetchDetails = async () => {
      setLoading(true);
      try {
        const token = localStorage.getItem('erp_token');
        const res = await fetch(`${API_URL}/api/students/${selectedId}`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        const data = await res.json();
        // Resolve class and section names from IDs
        const clsObj = classes.find(c => c.id === data.class_id || c.id === parseInt(data.class_id));
        const secObj = sections.find(s => s.id === data.section_id || s.id === parseInt(data.section_id));
        data.class_name = data.class_name || (clsObj ? clsObj.name : null);
        data.section_name = data.section_name || (secObj ? secObj.name : null);
        setStudent(data);
      } catch (err) {
        console.error('Failed to fetch details:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchDetails();
  }, [selectedId, classes, sections]);

  useEffect(() => {
    if (!student || !student.class_id || !student.academic_year) {
      setAttendanceSummary(null);
      return;
    }

    const getApiUrl = () => {
      if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
        return 'http://localhost:5000';
      }
      return '';
    };
    const API_URL = getApiUrl();

    const fetchAttendance = async () => {
      try {
        const token = localStorage.getItem('erp_token');
        const params = new URLSearchParams({
          class_id: String(student.class_id),
          academic_year: String(student.academic_year)
        });
        if (student.section_id) params.set('section_id', String(student.section_id));

        const res = await fetch(`${API_URL}/api/attendance/analysis/student-report?${params.toString()}`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        const data = await res.json();

        if (Array.isArray(data)) {
          const row = data.find(r => String(r.student_id) === String(student.id));
          if (row) {
            const present = Number(row.totals?.present ?? row.present ?? 0);
            const absent = Number(row.totals?.absent ?? row.absent ?? 0);
            const leave = Number(row.totals?.leave ?? row.leave ?? 0);
            const total = Number(row.totals?.total ?? row.total ?? 0);
            setAttendanceSummary({
              present,
              absent,
              leave,
              total,
              percent: total ? Number(((present / total) * 100).toFixed(1)) : null
            });
            return;
          }
        }
        setAttendanceSummary({ total: 0 });
      } catch (err) {
        console.error('Failed to fetch attendance summary:', err);
        setAttendanceSummary({ total: 0 });
      }
    };

    fetchAttendance();
  }, [student]);

  const getLatestAcademicGPA = (stu) => {
    if (!stu) return 'N/A';
    const history = Array.isArray(stu.academicHistory) ? stu.academicHistory.filter(Boolean) : [];
    if (history.length > 0) {
      const sorted = [...history].sort((a, b) => {
        const aYear = Number(a.passout_year) || 0;
        const bYear = Number(b.passout_year) || 0;
        return bYear - aYear;
      });
      const latest = sorted[0];
      if (latest && latest.gpa != null && String(latest.gpa).trim() !== '') {
        return latest.gpa;
      }
    }
    return stu.passout_gpa || 'N/A';
  };

  const latestAcademicGPA = getLatestAcademicGPA(student);

  const studentOptions = students.map(s => {
    const fullName = `${s.first_name || ''} ${s.middle_name ? s.middle_name + ' ' : ''}${s.last_name || ''}`.trim();
    const id = s.registration_no || s.id;
    const parts = [fullName, id];
    if (s.className) parts.push(s.className);
    if (s.sectionName) parts.push(s.sectionName);
    return {
      value: s.id.toString(),
      label: parts.join('-')
    };
  });

  const fileInputRef = React.useRef(null);
  const [uploading, setUploading] = useState(false);

  const handlePhotoUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const getApiUrl = () => {
      if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
        // Match the port exactly as used in other working components
        return 'http://localhost:5000';
      }
      return '';
    };
    const API_URL = getApiUrl();
    const token = localStorage.getItem('erp_token');

    if (!token) {
      alert('Session expired. Please log in again.');
      return;
    }

    const formData = new FormData();
    formData.append('photo', file);

    setUploading(true);
    try {
      const url = `${API_URL}/api/students/${selectedId}/upload-photo`;

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
        body: formData
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || `Server responded with ${res.status}`);
      }

      const data = await res.json();
      if (data.success) {
        setStudent(prev => ({ ...prev, photo: data.photo }));
      } else {
        throw new Error(data.error || 'Upload failed');
      }
    } catch (err) {
      console.error('Upload Error:', err);
      alert(`Upload Failed: ${err.message}`);
    } finally {
      setUploading(false);
    }
  };

  const StatCard = ({ icon: Icon, label, value, color, trend }) => (
    <div className="stat-card" style={{
      background: '#fff',
      padding: '20px',
      borderRadius: '12px',
      border: '1px solid #e2e8f0',
      display: 'flex',
      alignItems: 'center',
      gap: '15px',
      boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)'
    }}>
      <div style={{
        width: '48px',
        height: '48px',
        borderRadius: '10px',
        background: `${color}15`,
        color: color,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center'
      }}>
        <Icon size={24} />
      </div>
      <div>
        <div style={{ fontSize: '13px', color: '#64748b', fontWeight: '500' }}>{label}</div>
        <div style={{ fontSize: '20px', fontWeight: '700', color: '#1e293b' }}>{value}</div>
        {trend && <div style={{ fontSize: '11px', color: '#10b981', marginTop: '2px' }}>{trend}</div>}
      </div>
    </div>
  );

  return (
    <div className="module-container" style={{ background: '#f8fafc', minHeight: '100vh' }}>
      {/* SEARCH HEADER */}
      <div style={{ 
        padding: '16px 20px', 
        background: '#fff', 
        borderBottom: '1px solid #e2e8f0',
        position: 'sticky',
        top: 0,
        zIndex: 100,
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center'
      }}>
        <div style={{ width: '400px' }}>
          <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#64748b', textTransform: 'uppercase', marginBottom: '8px' }}>
            Select Student Portfolio
          </label>
          <SearchableSelect 
            options={studentOptions} 
            value={selectedId} 
            onChange={setSelectedId}
            placeholder="Search by name, ID or registration no..."
          />
        </div>
        {student && (
          <div style={{ display: 'flex', gap: '10px' }}>
            <button 
              className="btn-secondary" 
              onClick={() => window.print()}
              style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 16px', borderRadius: '6px', border: '1px solid #e2e8f0', background: '#fff', fontSize: '13px', fontWeight: '600' }}
            >
              <Printer size={16} /> Print Profile
            </button>
            <Button 
              variant="primary" 
              onClick={() => navigate('/student/add', { state: { editStudentId: student.id } })}
              style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 16px', borderRadius: '6px', background: 'var(--primary)', color: '#fff', fontSize: '13px', fontWeight: '600' }}
            >
              <Edit2 size={16} /> Edit Profile
            </Button>
          </div>
        )}

        <style>{`
          .print-only-container { 
            display: none !important; 
          }
          @media print {
            .navbar, .sidebar, .portfolio-header, .btn-primary, .btn-secondary, .tabs-container, .portfolio-content, .dashboard-header, .dashboard-tabs, .top-header {
              display: none !important;
            }
            .print-only-container { 
              display: block !important; 
              padding: 20px;
              color: #000;
              background: #fff;
              width: 100%;
              position: absolute;
              top: 0;
              left: 0;
              z-index: 9999;
            }
            .print-section {
              margin-bottom: 30px;
              break-inside: avoid;
            }
            .print-title {
              font-size: 20px;
              font-weight: 700;
              border-bottom: 2px solid #0583ad;
              padding-bottom: 8px;
              margin-bottom: 15px;
              color: #0583ad;
            }
            .print-grid {
              display: grid;
              grid-template-columns: 1fr 1fr;
              gap: 20px;
            }
            .print-label { font-weight: 600; color: #4b5563; width: 150px; display: inline-block; }
            .print-value { color: #111; }
            table { width: 100%; border-collapse: collapse; margin-top: 10px; }
            th, td { border: 1px solid #e2e8f0; padding: 10px; text-align: left; font-size: 13px; }
            th { background: #f8fafc !important; font-weight: 700; }
          }
        `}</style>
      </div>

      {/* ═══════════════ PRINT ONLY VIEW ═══════════════ */}
      {student && (
        <div className="print-only-container">
          <div style={{ textAlign: 'center', marginBottom: '30px', borderBottom: '3px solid #0583ad', paddingBottom: '20px' }}>
            <h1 style={{ margin: 0, fontSize: '28px', color: '#0583ad' }}>STUDENT PROGRESS REPORT</h1>
            <p style={{ margin: '5px 0', fontSize: '14px', color: '#666' }}>Official Academic Record</p>
          </div>

          <div className="print-section">
            <div className="print-grid">
              <div style={{ display: 'flex', gap: '20px' }}>
                <div style={{ width: '120px', height: '120px', borderRadius: '8px', border: '1px solid #ddd', overflow: 'hidden', background: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {student.photo ? (
                    <img 
                      src={student.photo} 
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      alt="Student"
                      onError={(e) => { e.target.style.display = 'none'; }}
                    />
                  ) : (
                    <img src={(student.gender || '').toLowerCase() === 'female' ? '/assets/Student-Girl-Icon.png' : '/assets/Student-Boy-Icon.png'} style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: 0.8 }} alt="Student Placeholder" />
                  )}
                </div>
                <div>
                  <h2 style={{ margin: '0 0 10px 0', fontSize: '24px', color: '#1e293b' }}>{student.first_name} {student.middle_name ? student.middle_name + ' ' : ''}{student.last_name}</h2>
                  <p style={{ margin: '4px 0' }}><span className="print-label">Registration No:</span> <span className="print-value">{student.registration_no || '—'}</span></p>
                  <p style={{ margin: '4px 0' }}><span className="print-label">Class / Section:</span> <span className="print-value">{student.class_name || '—'} / {student.section_name || '—'}</span></p>
                  <p style={{ margin: '4px 0' }}><span className="print-label">Roll Number:</span> <span className="print-value">{student.roll_no || '—'}</span></p>
                </div>
              </div>
              <div style={{ padding: '15px', background: '#f8fafc', borderRadius: '8px' }}>
                <p><span className="print-label">Status:</span> <span className="print-value" style={{ fontWeight: 700, color: '#10b981' }}>{student.status?.toUpperCase()}</span></p>
                <p><span className="print-label">Admission Date:</span> <span className="print-value">{student.admit_date || '—'}</span></p>
                <p><span className="print-label">Gender:</span> <span className="print-value">{student.gender || '—'}</span></p>
                <p><span className="print-label">Date of Birth:</span> <span className="print-value">{student.dob_bs ? student.dob_bs.split('T')[0].split(' ')[0] : '—'} (BS)</span></p>
              </div>
            </div>
          </div>

          <div className="print-section">
            <div className="print-title">Personal Information</div>
            <div className="print-grid">
              <div>
                <p><span className="print-label">Father's Name:</span> <span className="print-value">{student.father_name || '—'}</span></p>
                <p><span className="print-label">Mother's Name:</span> <span className="print-value">{student.mother_name || '—'}</span></p>
                <p><span className="print-label">Contact No:</span> <span className="print-value">{student.contact_no || '—'}</span></p>
              </div>
              <div>
                <p><span className="print-label">Email:</span> <span className="print-value">{student.email || '—'}</span></p>
                <p><span className="print-label">Address:</span> <span className="print-value">{student.perm_address || '—'}</span></p>
                <p><span className="print-label">Blood Group:</span> <span className="print-value">{student.blood_group || '—'}</span></p>
              </div>
            </div>
          </div>

          <div className="print-section">
            <div className="print-title">Academic Performance History</div>
            <table>
              <thead>
                <tr>
                  <th>ACADEMIC YEAR</th>
                  <th>LEVEL / CLASS</th>
                  <th>SECTION</th>
                  <th>ROLL NO</th>
                  <th>GPA / RESULT</th>
                </tr>
              </thead>
              <tbody>
                {student.academicHistory && student.academicHistory.length > 0 ? (
                  student.academicHistory.map((h, i) => (
                    <tr key={i}>
                      <td>{h.academic_year || '—'}</td>
                      <td>{h.class_name || '—'}</td>
                      <td>{h.section_name || '—'}</td>
                      <td>{h.roll_no || '—'}</td>
                      <td style={{ fontWeight: 600 }}>{h.gpa || '—'}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="5" style={{ textAlign: 'center', color: '#666' }}>No previous academic history available.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div style={{ marginTop: '50px', display: 'flex', justifyContent: 'space-between' }}>
            <div style={{ textAlign: 'center' }}>
              <div style={{ width: '150px', borderBottom: '1px solid #000', marginBottom: '5px' }}></div>
              <p style={{ fontSize: '12px' }}>Class Teacher's Signature</p>
            </div>
            <div style={{ textAlign: 'center' }}>
              <div style={{ width: '150px', borderBottom: '1px solid #000', marginBottom: '5px' }}></div>
              <p style={{ fontSize: '12px' }}>Principal's Signature</p>
            </div>
          </div>
        </div>
      )}

      <div className="portfolio-content" style={{ padding: '20px' }}>
        {!selectedId ? (
          <div style={{ textAlign: 'center', padding: '100px 0' }}>
            <div style={{ width: '80px', height: '80px', borderRadius: '50%', background: '#e0f2fe', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px' }}>
              <User size={40} color="var(--primary)" />
            </div>
            <h3 style={{ fontSize: '18px', color: '#1e293b', marginBottom: '8px' }}>No Student Selected</h3>
            <p style={{ color: '#64748b' }}>Please select a student from the dropdown above to view their comprehensive portfolio.</p>
          </div>
        ) : loading ? (
          <Spinner container text="Loading student data..." />
        ) : student && (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: '320px 1fr', gap: '24px', marginBottom: '24px' }}>
              {/* LEFT: PROFILE HERO */}
              <div style={{ background: '#fff', borderRadius: '16px', border: '1px solid #e2e8f0', overflow: 'hidden', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
                <div style={{ height: '100px', background: 'linear-gradient(135deg, var(--primary) 0%, #007f98 100%)' }} />
                <div style={{ padding: '0 20px 24px', marginTop: '-50px', textAlign: 'center' }}>
                  <input 
                    type="file" 
                    ref={fileInputRef} 
                    style={{ display: 'none' }} 
                    accept="image/*" 
                    onChange={handlePhotoUpload} 
                  />
                  <div 
                    onClick={() => fileInputRef.current.click()}
                    style={{ 
                      width: '100px', 
                      height: '100px', 
                      borderRadius: '50%', 
                      border: '4px solid #fff', 
                      boxShadow: '0 4px 10px rgba(0,0,0,0.1)', 
                      margin: '0 auto',
                      background: '#f1f5f9',
                      overflow: 'hidden',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      position: 'relative',
                      group: 'true'
                    }}
                    className="profile-upload-container"
                  >
                    {uploading ? (
                      <div className="spin-anim"><TrendingUp size={24} color="var(--primary)" /></div>
                    ) : student.photo ? (
                      <img 
                        src={student.photo} 
                        alt="Profile" 
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        onError={(e) => { e.target.onerror = null; e.target.style.display = 'none'; e.target.parentNode.innerHTML = '<div style="color:#94a3b8"><svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg></div>'; }}
                      />
                    ) : (
                      <img src={(student.gender || '').toLowerCase() === 'female' ? '/assets/Student-Girl-Icon.png' : '/assets/Student-Boy-Icon.png'} style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: 0.8 }} alt="Student Placeholder" />
                    )}
                    
                    {/* Camera Overlay on Hover */}
                    <div style={{
                      position: 'absolute',
                      inset: 0,
                      background: 'rgba(0,0,0,0.4)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: '#fff',
                      opacity: 0,
                      transition: 'opacity 0.2s',
                    }} className="camera-overlay">
                      <Edit2 size={24} />
                    </div>
                  </div>

                  <style>{`
                    .profile-upload-container:hover .camera-overlay {
                      opacity: 1 !important;
                    }
                  `}</style>
                  <h2 style={{ marginTop: '16px', fontSize: '20px', fontWeight: '700', color: '#1e293b' }}>
                    {`${student.first_name || ''} ${student.middle_name ? student.middle_name + ' ' : ''}${student.last_name || ''}`.trim()}
                  </h2>
                  <div style={{ fontSize: '13px', color: '#64748b', marginBottom: '12px' }}>ID: {student.registration_no || student.id}</div>
<div style={{ fontSize: '13px', color: '#64748b', marginBottom: '8px' }}>Class: {student.class_name || (student.class && student.class.name) || '—'}</div>
<div style={{ fontSize: '13px', color: '#64748b', marginBottom: '8px' }}>Section: {student.section_name || (student.section && student.section.name) || '—'}</div>
                  <div style={{ display: 'inline-block', padding: '4px 12px', borderRadius: '20px', background: '#ecfdf5', color: '#059669', fontSize: '12px', fontWeight: '700', textTransform: 'uppercase' }}>
                    {student.status || 'Active'}
                  </div>
                  
                  <div style={{ borderTop: '1px solid #f1f5f9', marginTop: '20px', paddingTop: '20px', textAlign: 'left', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '13px', color: '#475569' }}>
                      <GraduationCap size={16} /> <span>Class: <strong>{student.class_name || (student.class && student.class.name) || 'Not Assigned'}</strong></span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '13px', color: '#475569' }}>
                      <Award size={16} /> <span>Section: <strong>{student.section_name || (student.section && student.section.name) || 'Not Assigned'}</strong></span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '13px', color: '#475569' }}>
                      <Calendar size={16} /> <span>Roll No: <strong>{student.roll_no || 'N/A'}</strong></span>
                    </div>
                  </div>
                </div>
              </div>

              {/* RIGHT: STATS & SUMMARY */}
              <div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '20px', marginBottom: '24px' }}>
                  <StatCard 
                    icon={Clock} 
                    label="Attendance" 
                    value={attendanceSummary && attendanceSummary.total ? `${attendanceSummary.present}/${attendanceSummary.total}` : 'No Data'} 
                    color="#3b82f6" 
                    trend={attendanceSummary && attendanceSummary.percent != null ? `${attendanceSummary.percent}% Present` : 'Records not found'} 
                  />
                  <StatCard 
                    icon={TrendingUp} 
                    label="Academic GPA" 
                    value={latestAcademicGPA || 'N/A'} 
                    color="#8b5cf6" 
                    trend={latestAcademicGPA && latestAcademicGPA !== 'N/A' ? "Latest from history" : "No GPA recorded"} 
                  />
                  <StatCard 
                    icon={Book} 
                    label="Library" 
                    value="0 Books" 
                    color="#f59e0b" 
                    trend="No active issues" 
                  />
                </div>

                <div style={{ background: '#fff', borderRadius: '16px', border: '1px solid #e2e8f0', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)', height: 'calc(100% - 110px)' }}>
                  <div style={{ display: 'flex', borderBottom: '1px solid #e2e8f0' }}>
                    {/* ... existing tab buttons ... */}
                    {['profile', 'academics', 'documents', 'timeline'].map(tab => (
                      <button 
                        key={tab}
                        onClick={() => setActiveTab(tab)}
                        style={{ 
                          padding: '16px 24px', 
                          fontSize: '13px', 
                          fontWeight: '600', 
                          color: activeTab === tab ? 'var(--primary)' : '#64748b',
                          background: 'none',
                          border: 'none',
                          borderBottom: activeTab === tab ? '2px solid var(--primary)' : '2px solid transparent',
                          textTransform: 'capitalize',
                          cursor: 'pointer'
                        }}
                      >
                        {tab}
                      </button>
                    ))}
                  </div>
                  
                  <div style={{ padding: '24px', maxHeight: '400px', overflowY: 'auto' }}>
                    {activeTab === 'profile' && (
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '30px' }}>
                        {/* ... Personal & Parent details already using student.* ... */}
                        <div>
                          <h4 style={{ fontSize: '14px', fontWeight: '700', color: '#1e293b', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <User size={16} /> Personal Details
                          </h4>
                          {[
                            ['Gender', student.gender],
                            ['Date of Birth', student.dob_ad ? student.dob_ad.split('T')[0].split(' ')[0] : student.dob_bs ? student.dob_bs.split('T')[0].split(' ')[0] : null],
                            ['Blood Group', student.blood_group || 'N/A'],
                            ['Religion', student.religion],
                            ['Mobile No', student.contact_no || student.mobile_no || student.father_contact || student.mother_contact]
                          ].map(([lbl, val]) => (
                            <div key={lbl} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #f8fafc', fontSize: '13px' }}>
                              <span style={{ color: '#64748b' }}>{lbl}</span>
                              <span style={{ fontWeight: '500', color: '#1e293b' }}>{val || 'N/A'}</span>
                            </div>
                          ))}
                        </div>
                        <div>
                          <h4 style={{ fontSize: '14px', fontWeight: '700', color: '#1e293b', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <MapPin size={16} /> Parent & Address
                          </h4>
                          {[
                            ['Father Name', student.father_name],
                            ['Mother Name', student.mother_name],
                            ['Address', student.temp_address || student.curr_address],
                            ['Guardian', student.guardian_name],
                          ].map(([lbl, val]) => (
                            <div key={lbl} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #f8fafc', fontSize: '13px' }}>
                              <span style={{ color: '#64748b' }}>{lbl}</span>
                              <span style={{ fontWeight: '500', color: '#1e293b', textAlign: 'right', maxWidth: '200px' }}>{val || 'N/A'}</span>
                            </div>
                          ))}
                          
                          <div style={{ marginTop: '16px', padding: '12px', background: '#f8fafc', borderRadius: '8px', border: '1px dashed #cbd5e1' }}>
                            <div style={{ fontSize: '12px', fontWeight: '700', color: '#64748b', marginBottom: '8px', textTransform: 'uppercase' }}>Sibling Links</div>
                            {student.siblings && student.siblings.length > 0 ? (
                              student.siblings.map((sib, i) => (
                                <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '13px', marginBottom: i === student.siblings.length - 1 ? 0 : '8px' }}>
                                  <span style={{ fontWeight: '600', color: 'var(--primary)' }}>{sib.sibling_name}</span>
                                  <span style={{ fontSize: '11px', color: '#64748b' }}>{sib.sibling_class_sec}</span>
                                </div>
                              ))
                            ) : (
                              <div style={{ fontSize: '12px', color: '#94a3b8', fontStyle: 'italic' }}>No siblings linked.</div>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                    {activeTab === 'academics' && (
                      <div>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                          <thead>
                            <tr style={{ textAlign: 'left', borderBottom: '2px solid #f1f5f9' }}>
                              <th style={{ padding: '12px 8px', color: '#64748b' }}>Class/Program</th>
                              <th style={{ padding: '12px 8px', color: '#64748b' }}>School/University</th>
                              <th style={{ padding: '12px 8px', color: '#64748b' }}>Year</th>
                              <th style={{ padding: '12px 8px', color: '#64748b' }}>GPA / Score</th>
                              <th style={{ padding: '12px 8px', color: '#64748b' }}>Division</th>
                            </tr>
                          </thead>
                          <tbody>
                            {(student.academicHistory || []).map((h, i) => (
                              <tr key={i} style={{ borderBottom: '1px solid #f1f5f9' }}>
                                <td style={{ padding: '12px 8px' }}>{h.class_name}</td>
                                <td style={{ padding: '12px 8px' }}>{h.school_college}</td>
                                <td style={{ padding: '12px 8px' }}>{h.passout_year}</td>
                                <td style={{ padding: '12px 8px', fontWeight: '600' }}>{h.gpa || h.percentage || h.marks_obtained || '—'}</td>
                                <td style={{ padding: '12px 8px' }}><span style={{ padding: '2px 8px', borderRadius: '4px', background: '#ecfdf5', color: '#059669', fontSize: '11px' }}>{h.division || 'Passed'}</span></td>
                              </tr>
                            ))}
                            {(!student.academicHistory || student.academicHistory.length === 0) && (
                              <tr><td colSpan={5} style={{ padding: '40px', textAlign: 'center', color: '#94a3b8' }}>No previous academic records found.</td></tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    )}
                    {activeTab === 'documents' && (
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: '20px' }}>
                        {/* Dynamic photo/signature if exists */}
                        {student.photo && (
                          <div style={{ padding: '15px', border: '1px solid #e2e8f0', borderRadius: '10px', textAlign: 'center' }}>
                            <User size={32} color="var(--primary)" style={{ marginBottom: '10px' }} />
                            <div style={{ fontSize: '12px', fontWeight: '600', color: '#475569' }}>Profile Photo</div>
                            <a href={student.photo} target="_blank" rel="noreferrer" style={{ marginTop: '10px', display: 'block', color: 'var(--primary)', fontSize: '11px', fontWeight: '700', textDecoration: 'none' }}>Preview</a>
                          </div>
                        )}
                        {student.signature && (
                          <div style={{ padding: '15px', border: '1px solid #e2e8f0', borderRadius: '10px', textAlign: 'center' }}>
                            <FileText size={32} color="#94a3b8" style={{ marginBottom: '10px' }} />
                            <div style={{ fontSize: '12px', fontWeight: '600', color: '#475569' }}>Signature</div>
                            <a href={student.signature} target="_blank" rel="noreferrer" style={{ marginTop: '10px', display: 'block', color: 'var(--primary)', fontSize: '11px', fontWeight: '700', textDecoration: 'none' }}>Preview</a>
                          </div>
                        )}
                        {/* Fallback info */}
                        <div style={{ padding: '40px', gridColumn: '1/-1', textAlign: 'center', color: '#94a3b8', fontSize: '13px' }}>
                          Other documents (Birth Cert, Transfer, etc.) are currently being migrated to the cloud storage.
                        </div>
                      </div>
                    )}
                    {activeTab === 'timeline' && (
                      <div style={{ position: 'relative', paddingLeft: '30px' }}>
                        <div style={{ position: 'absolute', left: '10px', top: '0', bottom: '0', width: '2px', background: '#e2e8f0' }} />
                        
                        {/* Dynamic Admission Entry */}
                        <div style={{ position: 'relative', marginBottom: '30px' }}>
                          <div style={{ position: 'absolute', left: '-25px', top: '0', width: '12px', height: '12px', borderRadius: '50%', background: 'var(--primary)', border: '3px solid #fff', boxShadow: '0 0 0 1px #e2e8f0' }} />
                          <div style={{ fontSize: '11px', fontWeight: '700', color: '#94a3b8', textTransform: 'uppercase', marginBottom: '4px' }}>{student.admit_date || 'Unknown Date'}</div>
                          <div style={{ fontSize: '14px', fontWeight: '700', color: '#1e293b' }}>New Admission</div>
                          <div style={{ fontSize: '13px', color: '#64748b' }}>Student admitted to <strong>Grade {student.className}</strong></div>
                        </div>

                        {/* Dynamic History Entries */}
                        {(student.academicHistory || []).sort((a,b) => b.passout_year - a.passout_year).map((item, i) => (
                          <div key={i} style={{ position: 'relative', marginBottom: '30px' }}>
                            <div style={{ position: 'absolute', left: '-25px', top: '0', width: '12px', height: '12px', borderRadius: '50%', background: '#8b5cf6', border: '3px solid #fff', boxShadow: '0 0 0 1px #e2e8f0' }} />
                            <div style={{ fontSize: '11px', fontWeight: '700', color: '#94a3b8', textTransform: 'uppercase', marginBottom: '4px' }}>Year {item.passout_year}</div>
                            <div style={{ fontSize: '14px', fontWeight: '700', color: '#1e293b' }}>Academic Promotion</div>
                            <div style={{ fontSize: '13px', color: '#64748b' }}>Successfully completed <strong>{item.class_name}</strong> from {item.school_college} with {item.gpa || item.percentage || item.division}.</div>
                          </div>
                        ))}

                        {/* Fallback if no history */}
                        {(!student.academicHistory || student.academicHistory.length === 0) && (
                          <div style={{ fontSize: '13px', color: '#94a3b8', fontStyle: 'italic' }}>No additional timeline events found.</div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      <style dangerouslySetInnerHTML={{ __html: `
        .stat-card { transition: transform 0.2s, box-shadow 0.2s; cursor: default; }
        .stat-card:hover { transform: translateY(-3px); box-shadow: 0 10px 15px -3px rgba(0,0,0,0.1); }
        .btn-primary { transition: opacity 0.2s; cursor: pointer; border: none; }
        .btn-primary:hover { opacity: 0.9; }
        .btn-secondary:hover { background: #f8fafc !important; }
      `}} />
    </div>
  );
};

export default StudentPortfolioPage;
