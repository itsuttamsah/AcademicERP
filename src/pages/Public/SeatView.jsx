import React, { useState, useEffect } from 'react';
import API_URL from '../../config/api';
import SearchableSelect from '../../components/SearchableSelect';
import { Spinner } from '../../components/ui/Spinner';
import './SeatView.css';

// ── Main SeatView ─────────────────────────────────────────────────────────────
const SeatView = () => {
  const [schoolInfo, setSchoolInfo] = useState({ name: '', logo: '' });
  const [examTypes, setExamTypes] = useState([]);
  const [shifts, setShifts] = useState([]);
  const [classSections, setClassSections] = useState([]);
  const [students, setStudents] = useState([]);

  const [selectedExamType, setSelectedExamType] = useState('');
  const [selectedShift, setSelectedShift] = useState('');
  const [selectedClassSection, setSelectedClassSection] = useState('');
  const [selectedStudent, setSelectedStudent] = useState('');

  const [seatData, setSeatData] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);

  // On mount: fetch school info + published exam types
  useEffect(() => {
    const fetchInitial = async () => {
      try {
        const res = await fetch(`${API_URL}/api/public/seat-view/exam-types`);
        if (res.ok) {
          const data = await res.json();
          setSchoolInfo(data.schoolInfo || { name: '', logo: '' });
          setExamTypes(data.examTypes || []);
        }
      } catch (err) {
        console.error('Error fetching initial data:', err);
      } finally {
        setInitialLoading(false);
      }
    };
    fetchInitial();
  }, []);

  // When exam type changes → fetch shifts
  useEffect(() => {
    setSelectedShift('');
    setSelectedClassSection('');
    setSelectedStudent('');
    setClassSections([]);
    setStudents([]);
    setSeatData(null);
    setErrorMsg('');
    setShifts([]);

    if (!selectedExamType) return;

    fetch(`${API_URL}/api/public/seat-view/shifts?exam_type_id=${selectedExamType}`)
      .then(r => r.ok ? r.json() : [])
      .then(setShifts)
      .catch(console.error);
  }, [selectedExamType]);

  // When shift changes → fetch class-sections
  useEffect(() => {
    setSelectedClassSection('');
    setSelectedStudent('');
    setClassSections([]);
    setStudents([]);
    setSeatData(null);
    setErrorMsg('');

    if (!selectedExamType || !selectedShift) return;

    fetch(`${API_URL}/api/public/seat-view/class-sections?exam_type_id=${selectedExamType}&shift_id=${selectedShift}`)
      .then(r => r.ok ? r.json() : [])
      .then(setClassSections)
      .catch(console.error);
  }, [selectedExamType, selectedShift]);

  // When class-section changes → fetch students
  useEffect(() => {
    setSelectedStudent('');
    setStudents([]);
    setSeatData(null);
    setErrorMsg('');

    if (!selectedClassSection) return;

    const selected = classSections.find(cs => String(cs.value) === String(selectedClassSection));
    if (!selected) return;

    let url = `${API_URL}/api/public/seat-view/students?class_id=${selected.class_id}`;
    if (selected.section_id) url += `&section_id=${selected.section_id}`;

    fetch(url)
      .then(r => r.ok ? r.json() : [])
      .then(setStudents)
      .catch(console.error);
  }, [selectedClassSection]);

  const handleSearch = async () => {
    setErrorMsg('');
    setSeatData(null);

    if (!selectedExamType || !selectedShift || !selectedClassSection || !selectedStudent) {
      setErrorMsg('Please select all fields before searching.');
      return;
    }

    try {
      setLoading(true);
      const url = `${API_URL}/api/public/seat-view?exam_type_id=${selectedExamType}&shift_id=${selectedShift}&class_section_id=${selectedClassSection}&student_name=${selectedStudent}`;
      const res = await fetch(url);
      const data = await res.json();
      if (res.ok) setSeatData(data);
      else setErrorMsg(data.message || data.error || 'No seat data found.');
    } catch {
      setErrorMsg('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setSelectedExamType('');
    setSelectedShift('');
    setSelectedClassSection('');
    setSelectedStudent('');
    setSeatData(null);
    setErrorMsg('');
  };

  if (initialLoading) {
    return (
      <div className="sv-loading-screen">
        <Spinner size="lg" text="Loading..." />
      </div>
    );
  }

  const logoSrc = schoolInfo.logo
    ? (schoolInfo.logo.startsWith('http')
        ? schoolInfo.logo
        : `${API_URL}${schoolInfo.logo.startsWith('/') ? '' : '/'}${schoolInfo.logo}`)
    : null;

  const photoSrc = seatData?.photo
    ? (seatData.photo.startsWith('http')
        ? seatData.photo
        : `${API_URL}${seatData.photo.startsWith('/') ? '' : '/'}${seatData.photo}`)
    : null;

  const genderKey = (seatData?.gender || '').toLowerCase().trim();
  const placeholderPhotoSrc = ['female', 'f', 'girl', 'girls', 'woman', 'women'].includes(genderKey)
    ? '/assets/Student-Girl-Icon.png'
    : '/assets/Student-Boy-Icon.png';

  return (
    <div className="sv-root">
      {/* Header */}
      <header className="sv-header">
        <div className="sv-header-inner">
          {logoSrc
            ? <img src={logoSrc} alt="School Logo" className="sv-logo" />
            : <div className="sv-logo-placeholder">S</div>
          }
          <div className="sv-school-name">{schoolInfo.name || 'SCHOOL NAME'}</div>
        </div>
      </header>

      {/* Main */}
      <main className="sv-main">
        <div className="sv-card">
          <div className="sv-card-header">
            <h2 className="sv-card-title">Exam Seat Plan Lookup</h2>
            <p className="sv-card-subtitle">Select your details below to view your assigned seat.</p>
          </div>

          <div className="sv-form">
            {/* Exam Type — no search */}
            <div className="sv-field">
              <label className="sv-label">Exam Type</label>
               <SearchableSelect
                 options={examTypes}
                 value={selectedExamType}
                 onChange={setSelectedExamType}
                 placeholder="-- Select Exam Type --"
                 disabled={examTypes.length === 0}
                 hideSearch={true}
               />
            </div>

            {/* Shift — no search (usually few options) */}
            <div className="sv-field">
              <label className="sv-label">Shift</label>
               <SearchableSelect
                 options={shifts}
                 value={selectedShift}
                 onChange={setSelectedShift}
                 placeholder="-- Select Shift --"
                 disabled={!selectedExamType || shifts.length === 0}
                 hideSearch={true}
               />
              {selectedExamType && shifts.length === 0 && (
                <span className="sv-hint">No published shifts for this exam.</span>
              )}
            </div>

            {/* Class-Section — searchable */}
            <div className="sv-field">
              <label className="sv-label">Class-Section</label>
               <SearchableSelect
                 options={classSections}
                 value={selectedClassSection}
                 onChange={setSelectedClassSection}
                 placeholder="-- Select Class-Section --"
                 disabled={!selectedShift || classSections.length === 0}
                 hideSearch={false}
               />
            </div>

            {/* Student — searchable */}
            <div className="sv-field">
              <label className="sv-label">Name of Student</label>
               <SearchableSelect
                 options={students}
                 value={selectedStudent}
                 onChange={setSelectedStudent}
                 placeholder="-- Select Student --"
                 disabled={!selectedClassSection || students.length === 0}
                 hideSearch={false}
               />
            </div>

            {/* Buttons */}
            <div className="sv-actions">
              <button className="sv-btn sv-btn-primary" onClick={handleSearch} disabled={loading}>
                {loading ? <><span className="sv-btn-spinner"></span> Searching...</> : 'Search'}
              </button>
              <button className="sv-btn sv-btn-outline" onClick={handleReset}>Reset</button>
            </div>
          </div>

          {errorMsg && (
            <div className="sv-error">
              <span className="sv-error-icon">⚠</span> {errorMsg}
            </div>
          )}
        </div>

        {/* Result Card */}
        {seatData && (
          <div className="sv-result-card">
            <div className="sv-result-header">
              <span className="sv-result-badge">EXAM SEAT PLANNING</span>
            </div>

            <div className="sv-result-body">
              <div className="sv-info-section">
                <table className="sv-info-table">
                  <tbody>
                    <tr>
                      <td className="sv-info-label">Name</td>
                      <td className="sv-info-colon">:</td>
                      <td className="sv-info-value sv-info-name">{seatData.student_name}</td>
                      <td className="sv-info-label">ID</td>
                      <td className="sv-info-colon">:</td>
                      <td className="sv-info-value">{seatData.student_id}</td>
                    </tr>
                    <tr>
                      <td className="sv-info-label">Class</td>
                      <td className="sv-info-colon">:</td>
                      <td className="sv-info-value">{seatData.class_name}</td>
                      <td className="sv-info-label">Section</td>
                      <td className="sv-info-colon">:</td>
                      <td className="sv-info-value">{seatData.section_name || '—'}</td>
                    </tr>
                    <tr>
                      <td className="sv-info-label">Roll No.</td>
                      <td className="sv-info-colon">:</td>
                      <td className="sv-info-value" colSpan={3}>{seatData.roll_no || '—'}</td>
                    </tr>
                    <tr>
                      <td className="sv-info-label">Exam Type</td>
                      <td className="sv-info-colon">:</td>
                      <td className="sv-info-value sv-exam-type" colSpan={3}>{seatData.exam_type_name}</td>
                    </tr>
                  </tbody>
                </table>

                <div className="sv-seat-divider">
                  <span className="sv-seat-label">SEAT DETAILS</span>
                </div>

                <div className="sv-seat-grid">
                  <div className="sv-seat-item">
                    <span className="sv-seat-key">Room No.</span>
                    <span className="sv-seat-val">{seatData.room_no}</span>
                  </div>
                  <div className="sv-seat-item">
                    <span className="sv-seat-key">Bench Side</span>
                    <span className="sv-seat-val">{seatData.bench_side}</span>
                  </div>
                  <div className="sv-seat-item">
                    <span className="sv-seat-key">Bench No.</span>
                    <span className="sv-seat-val">{seatData.bench_no}</span>
                  </div>
                  <div className="sv-seat-item">
                    <span className="sv-seat-key">Seat No.</span>
                    <span className="sv-seat-val">{seatData.seat_no}</span>
                  </div>
                </div>
              </div>

              <div className="sv-photo-section">
                {photoSrc ? (
                  <img src={photoSrc} alt={seatData.student_name} className="sv-student-photo" />
                ) : (
                  <img src={placeholderPhotoSrc} alt={seatData.student_name} className="sv-student-photo" />
                )}
              </div>
            </div>

            <div className="sv-signature-row">
              <div className="sv-sig-block"><div className="sv-sig-line"></div><span className="sv-sig-label">Invigilator</span></div>
              <div className="sv-sig-block"><div className="sv-sig-line"></div><span className="sv-sig-label">Student</span></div>
              <div className="sv-sig-block"><div className="sv-sig-line"></div><span className="sv-sig-label">Principal</span></div>
            </div>
          </div>
        )}
      </main>

      <footer className="sv-footer">
        <p>This is a read-only public view. For queries, contact the school administration.</p>
      </footer>
    </div>
  );
};

export default SeatView;