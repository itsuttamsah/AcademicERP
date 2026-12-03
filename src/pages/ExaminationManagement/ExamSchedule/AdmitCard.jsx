import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Search, Printer, Download, X } from 'lucide-react';
import apiClient from '@/utils/apiClient';
import { useSchedule } from '@/context/ScheduleContext';
import SearchableSelect from '@/components/SearchableSelect';
import NepaliDate from 'nepali-date-converter';
import html2pdf from 'html2pdf.js';
import AlertModal from '@/components/AlertModal';
import { admitCardTemplates } from '@/Templates/AdmitCard';
import Button from '@/components/ui/Button';
const AdmitCard = () => {
  const { classes: globalClasses, schoolInfo, activeYear } = useSchedule();
  const [examTypes, setExamTypes] = useState([]);
  const [classes, setClasses] = useState([]);
  const [sections, setSections] = useState([]);
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedSection, setSelectedSection] = useState('');
  const [selectedExamType, setSelectedExamType] = useState('');
  // ── Template selection: defaults to blank (user must choose) ──
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [students, setStudents] = useState([]);
  const [selectedStudents, setSelectedStudents] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [scheduleData, setScheduleData] = useState([]);
  const [shifts, setShifts] = useState([]);
  const [generating, setGenerating] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [pdfUrl, setPdfUrl] = useState(null);
  const [previewSearchTerm, setPreviewSearchTerm] = useState('');
  const [alertModal, setAlertModal] = useState({ show: false, title: '', message: '', type: 'danger' });

  // ── Resolve selected template from registry ──
  const selectedTemplate = admitCardTemplates.find(
    t => t.templateMeta.id === selectedTemplateId
  ) || null;

  const isFilledTemplate = selectedTemplate?.templateMeta.type === 'filled';

  // ── Build dropdown options from template registry ──
  const reportOptions = [
    { value: '', label: '— Select Report —' },
    ...admitCardTemplates.map(t => ({ value: t.templateMeta.id, label: t.templateMeta.label }))
  ];

  // Sync global classes to local state
  useEffect(() => {
    if (globalClasses && globalClasses.length > 0) {
      setClasses(globalClasses);
    }
  }, [globalClasses]);

  // AD to BS converter
  const adToBs = (adStr) => {
    if (!adStr) return '';
    try {
      const d = new Date(adStr);
      if (isNaN(d.getTime())) return '';
      return new NepaliDate(d).format('YYYY-MM-DD');
    } catch { return ''; }
  };

  // Fetch exam types and shifts on mount
  useEffect(() => {
    const fetchInitial = async () => {
      try {
        const [etData, shData] = await Promise.all([
          apiClient.get(`/api/exam-types?academic_year=${activeYear || ''}`).catch(() => []),
          apiClient.get('/api/exam-shifts').catch(() => [])
        ]);
        setExamTypes(etData || []);
        setShifts(shData || []);
        // If classes are still empty, try to fetch them manually too
        if (!globalClasses || globalClasses.length === 0) {
          const clData = await apiClient.get('/api/classes').catch(() => []);
          setClasses(clData || []);
        }
      } catch (err) {
        console.error('Error fetching initial data:', err);
      }
    };
    fetchInitial();
  }, [globalClasses, activeYear]);

  // Fetch sections when class changes
  useEffect(() => {
    if (!selectedClass) { setSections([]); return; }
    const fetchSections = async () => {
      try {
        const assigned = await apiClient.get('/api/students/active-pairings');
        const filtered = (assigned || [])
          .filter(s => String(s.class_id) === String(selectedClass))
          .map(s => ({ id: s.section_id, section_name: s.sectionName }));
        const uniqueSections = Array.from(new Map(filtered.map(item => [item.id, item])).values());
        setSections(uniqueSections);
      } catch (err) { console.error('Error fetching sections:', err); }
    };
    fetchSections();
  }, [selectedClass]);

  // Fetch students when class/section changes
  useEffect(() => {
    if (!selectedClass) { setStudents([]); return; }
    const fetchStudents = async () => {
      try {
        const all = await apiClient.get('/api/students?status=active');
        const filtered = (all || []).filter(s => {
          const classMatch = String(s.class_id) === String(selectedClass);
          const secMatch = !selectedSection || String(s.section_id) === String(selectedSection);
          return classMatch && secMatch;
        });
        setStudents(filtered);
      } catch (err) { console.error('Error fetching students:', err); }
    };
    fetchStudents();
  }, [selectedClass, selectedSection]);

  // Fetch exam schedule when class + exam type selected
  useEffect(() => {
    const fetchSchedule = async () => {
      if (!selectedClass || !selectedExamType) { setScheduleData([]); return; }
      try {
        let url = `/api/exam-schedules?exam_type_id=${selectedExamType}&class_id=${selectedClass}&academic_year=${activeYear || ''}`;
        if (selectedSection) url += `&section_id=${selectedSection}`;
        const data = await apiClient.get(url);
        setScheduleData(data || []);
      } catch (err) { console.error('Error fetching schedule:', err); }
    };
    fetchSchedule();
  }, [selectedClass, selectedSection, selectedExamType, activeYear]);

  // Filter students for display
  const filteredStudents = students.filter(s => {
    const name = [s.first_name, s.middle_name, s.last_name].filter(Boolean).join(' ').toLowerCase();
    return name.includes(searchTerm.toLowerCase()) || (s.roll_no || '').toLowerCase().includes(searchTerm.toLowerCase());
  });

  const toggleStudent = (id) => {
    setSelectedStudents(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const toggleAll = () => {
    setSelectedStudents(prev => prev.length === filteredStudents.length ? [] : filteredStudents.map(s => s.id));
  };

  const getShiftName = (id) => shifts.find(s => String(s.id) === String(id))?.name || '';
  const getExamTypeName = () => examTypes.find(e => String(e.id) === String(selectedExamType))?.name || 'Annual';

  const currentYear = new NepaliDate().format('YYYY');

  const getClassName = () => {
    const cls = globalClasses.find(c => String(c.id) === String(selectedClass));
    const sec = sections.find(s => String(s.id) === String(selectedSection));
    return [cls?.class_name || cls?.name, sec?.section_name].filter(Boolean).join(' - ');
  };

  // ── Prepare common data shared by all templates ────────────────────────────
  const prepareTemplateData = (filterTerm = '') => {
    // Process exam name
    let examName = selectedExamType ? getExamTypeName() : `Examination ${currentYear}`;
    if (selectedExamType) {
      if (!examName.toLowerCase().includes('examination')) {
        examName += ' Examination';
      }
      if (!examName.includes(currentYear.toString())) {
        examName += ` ${currentYear}`;
      }
    }

    // Process school name parts
    const rawName = schoolInfo?.name || "";
    const nameParts = rawName.trim().split(/\s+/);
    let schoolName = schoolInfo?.displayName || "";
    if (!schoolName || schoolName.length > 15 || schoolName.toLowerCase() === rawName.toLowerCase()) {
      schoolName = nameParts[0] || "";
    }

    let schoolFull = "";
    if (schoolName && rawName.toLowerCase().startsWith(schoolName.toLowerCase())) {
      schoolFull = rawName.substring(schoolName.length).trim();
    } else if (nameParts.length > 1) {
      schoolFull = nameParts.slice(1).join(" ");
    }

    if (schoolFull && schoolFull === schoolFull.toUpperCase()) {
      schoolFull = schoolFull
        .toLowerCase()
        .replace(/\b[a-z]/g, (letter) => letter.toUpperCase())
        .replace(/\bpvt\.?/i, "Pvt.")
        .replace(/\bltd\.?/i, "Ltd.");
    }

    const schoolAddr = schoolInfo?.address || "";
    const schoolContact = schoolInfo?.phone || "";
    const schoolEmail = schoolInfo?.email || "";
    const logoSrc = schoolInfo?.document_logo || '';

    // Process student cards (only for filled templates)
    let cards = [];
    if (isFilledTemplate) {
      let chosen = selectedStudents.length > 0
        ? students.filter(s => selectedStudents.includes(s.id))
        : students;

      // Apply preview search filter if present
      if (filterTerm) {
        chosen = chosen.filter(s => {
          const name = [s.first_name, s.middle_name, s.last_name].filter(Boolean).join(' ').toLowerCase();
          const roll = String(s.roll_no || '').toLowerCase();
          return name.includes(filterTerm.toLowerCase()) || roll.includes(filterTerm.toLowerCase());
        });
      }

      cards = chosen.map(s => ({
        name: [s.first_name, s.middle_name, s.last_name].filter(Boolean).join(' '),
        className: s.className || (globalClasses?.find(c => String(c.id) === String(s.class_id))?.class_name) || (globalClasses?.find(c => String(c.id) === String(s.class_id))?.name) || '',
        sectionName: s.sectionName || (sections?.find(sec => String(sec.id) === String(s.section_id))?.section_name) || '',
        rollNo: s.roll_no || '',
        symbolNo: s.symbol_no || '',
        fatherName: s.father_name || '',
        photo: s.photo || null,
        id: s.id,
        dobBS: s.dob_bs ? s.dob_bs.split(' ')[0].replace(/-/g, '/') : '',
        regNo: s.registration_no || s.id
      }));
    }

    return { cards, schoolName, schoolFull, schoolAddr, schoolContact, schoolEmail, examName, logoSrc, scheduleData, adToBs };
  };

  // ── Build HTML using the selected template ─────────────────────────────────
  const buildAdmitCardHTML = (filterTerm = '') => {
    const templateData = prepareTemplateData(filterTerm);

    if (!selectedTemplate || !selectedTemplate.buildHTML) {
      console.error("No valid template selected!");
      return `<div style="padding: 20px; text-align: center; color: red;">No template found. Please select a valid report type.</div>`;
    }

    return selectedTemplate.buildHTML(templateData);
  };

  const handleGenerate = async (filter = '') => {
    // Fix: if filter is a React event (from onClick), reset it to empty string
    const searchFilter = typeof filter === 'string' ? filter : '';

    if (!selectedClass) {
      setAlertModal({ show: true, title: 'Validation Error', message: 'Please select a Class before generating.', type: 'danger' });
      return;
    }
    if (!selectedExamType) {
      setAlertModal({ show: true, title: 'Validation Error', message: 'Please select an Exam Type before generating.', type: 'danger' });
      return;
    }
    if (!selectedTemplateId) {
      setAlertModal({ show: true, title: 'Validation Error', message: 'Please select a Report Type before generating.', type: 'danger' });
      return;
    }

    if (isFilledTemplate && students.length === 0) {
      setAlertModal({ show: true, title: 'Validation Error', message: 'No students found for the selected class. Please select a valid class first.', type: 'danger' });
      return;
    }
    setGenerating(true);
    try {
      const htmlContent = buildAdmitCardHTML(searchFilter);
      // Use a visibility:hidden wrapper so the container stays in normal
      // document flow (required for html2canvas to compute styles correctly)
      // but is completely invisible — no layout shift for the user.
      // The inner container needs visibility:visible so html2canvas renders it.
      const wrapper = document.createElement('div');
      wrapper.style.cssText = 'visibility:hidden;overflow:hidden;height:0;';
      const container = document.createElement('div');
      container.style.cssText = 'visibility:visible;';
      container.innerHTML = htmlContent;
      wrapper.appendChild(container);
      document.body.appendChild(wrapper);

      // html2canvas internally calls window.scrollTo(0, 0) before capturing —
      // that is the real cause of the visible "page jump". Save and restore.
      const savedScrollX = window.scrollX;
      const savedScrollY = window.scrollY;

      const templateOrientation = selectedTemplate?.templateMeta?.orientation || 'landscape';

      const blob = await html2pdf()
        .set({
          margin: 0,
          filename: `admit_card_${getClassName().replace(/\s/g, '_')}.pdf`,
          image: { type: 'jpeg', quality: 1 },
          html2canvas: {
            scale: 3,
            useCORS: true,
            logging: false,
            scrollX: 0,
            scrollY: 0,
          },
          jsPDF: { unit: 'mm', format: 'a4', orientation: templateOrientation },
          pagebreak: { mode: 'css' }
        })
        .from(container)
        .outputPdf('blob');

      // Restore scroll immediately after html2canvas is done
      window.scrollTo(savedScrollX, savedScrollY);

      document.body.removeChild(wrapper);
      const url = URL.createObjectURL(blob);
      setPdfUrl(url);
      setShowPreview(true);
    } catch (err) {
      console.error('PDF generation error:', err);
      setAlertModal({ show: true, title: 'Generation Error', message: 'Failed to generate PDF. Check console for details.', type: 'danger' });
    }
    setGenerating(false);
  };

  const closePdf = () => {
    setShowPreview(false);
    if (pdfUrl && pdfUrl.startsWith('blob:')) {
      URL.revokeObjectURL(pdfUrl);
    }
    setPdfUrl(null);
  };

  return (
    <div className="tab-content animate-fadeIn">
      {/* Filters Row — sticky */}
      <div style={{ position: 'sticky', top: 'var(--header-total)', zIndex: 10, background: 'var(--white)', borderBottom: '1px solid #e2e8f0', padding: '14px 20px', marginBottom: '0' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr 1.2fr 1.2fr auto', gap: '15px', alignItems: 'end' }}>
          <div className="form-group" style={{ margin: 0 }}>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: 'var(--text-mid)', marginBottom: '8px' }}>Class</label>
            <SearchableSelect
              options={globalClasses.map(c => ({ value: String(c.id), label: c.class_name || c.name }))}
              value={String(selectedClass)}
              onChange={val => { setSelectedClass(val); setSelectedSection(''); setSelectedStudents([]); }}
              placeholder="Select Class"
              menuPortalTarget={document.body}
            />
          </div>
          <div className="form-group" style={{ margin: 0 }}>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: 'var(--text-mid)', marginBottom: '8px' }}>Section</label>
            <SearchableSelect
              options={sections.map(s => ({ value: String(s.id), label: s.section_name }))}
              value={String(selectedSection)}
              onChange={val => { setSelectedSection(val); setSelectedStudents([]); }}
              disabled={!selectedClass}
              placeholder={selectedClass ? "All Sections" : "Select Class first"}
              menuPortalTarget={document.body}
            />
          </div>
          <div className="form-group" style={{ margin: 0 }}>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: 'var(--text-mid)', marginBottom: '8px' }}>Exam Type</label>
            <SearchableSelect
              options={examTypes.map(t => ({ value: String(t.id), label: t.name }))}
              value={String(selectedExamType)}
              onChange={val => setSelectedExamType(val)}
              placeholder="Select Exam Type"
              menuPortalTarget={document.body}
            />
          </div>
          <div className="form-group" style={{ margin: 0 }}>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: 'var(--text-mid)', marginBottom: '8px' }}>Report Type</label>
            <SearchableSelect
              options={reportOptions}
              value={selectedTemplateId}
              onChange={val => setSelectedTemplateId(val)}
              placeholder="Select Report Type"
              menuPortalTarget={document.body}
            />
          </div>

          {/* Generate Button in the SAME row */}
          <div style={{ marginTop: '10px' }}>
            <Button
              variant="primary"
              style={{
                padding: '0 20px', height: '34px', display: 'flex', alignItems: 'center',
                justifyContent: 'center', background: '#0583ad', border: 'none',
                borderRadius: '4px', color: '#fff', fontSize: '13px', fontWeight: '600', cursor: 'pointer',
                whiteSpace: 'nowrap'
              }}
              onClick={handleGenerate}
              disabled={generating}
            >
              {generating ? 'Generating...' : 'Generate & Preview'}
            </Button>
          </div>
        </div>
      </div>

      <div>
        {/* Student Selection Table (only for "filled" type templates) */}
        {isFilledTemplate && selectedClass && (
          <div style={{ marginBottom: '16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
              <h4 style={{ margin: 0, fontSize: '14px', color: '#334155' }}>
                Select Students ({selectedStudents.length > 0 ? `${selectedStudents.length} selected` : 'All will be included'})
              </h4>
            </div>

            <div className="data-table-wrap" style={{ padding: 0, maxHeight: '300px', overflowY: 'auto' }}>
              <table className="data-table">
                <thead style={{ position: 'sticky', top: 0, zIndex: 2 }}>
                  <tr>
                    <th style={{ width: '40px', textAlign: 'center' }}>
                      <input type="checkbox" checked={selectedStudents.length === filteredStudents.length && filteredStudents.length > 0} onChange={toggleAll} style={{ accentColor: '#0583ad' }} />
                    </th>
                    <th style={{ width: '60px', textAlign: 'center' }}>S.NO.</th>
                    <th style={{ width: '28%' }}>STUDENT NAME</th>
                    <th style={{ width: '120px' }}>ROLL NO.</th>
                    <th style={{ width: '20%' }}>CLASS/SEC.</th>
                    <th>FATHER'S NAME</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStudents.length > 0 ? filteredStudents.map((s, idx) => (
                    <tr key={s.id} style={{ background: idx % 2 === 0 ? '#fff' : '#fafafa' }}>
                      <td style={{ textAlign: 'center' }}>
                        <input type="checkbox" checked={selectedStudents.includes(s.id)} onChange={() => toggleStudent(s.id)} style={{ accentColor: '#0583ad' }} />
                      </td>
                      <td style={{ textAlign: 'center' }}>{idx + 1}</td>
                      <td>{[s.first_name, s.middle_name, s.last_name].filter(Boolean).join(' ')}</td>
                      <td>{s.roll_no || ''}</td>
                      <td>
                        {globalClasses?.find(c => String(c.id) === String(s.class_id))?.class_name || globalClasses?.find(c => String(c.id) === String(s.class_id))?.name || ''}
                        {s.section_id && sections?.find(sec => String(sec.id) === String(s.section_id))?.section_name ? ` - ${sections.find(sec => String(sec.id) === String(s.section_id)).section_name}` : ''}
                      </td>
                      <td>{s.father_name || ''}</td>
                    </tr>
                  )) : (
                    <tr>
                      <td colSpan={6} style={{ textAlign: 'center', padding: '20px', color: '#94a3b8' }}>
                        {selectedClass ? 'No students found for this class' : 'Select a class to view students'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Embedded PDF Preview - Replaces the Modal as requested */}
        {showPreview && pdfUrl && (
          <div style={{
            marginTop: '24px',
            border: '1px solid #e2e8f0',
            borderRadius: '8px',
            overflow: 'hidden',
            boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
            animation: 'fadeIn 0.3s ease-out'
          }}>
            {/* Main Preview Header (Dark Blue) */}
            <div style={{
              background: '#0f172a',
              color: '#fff',
              padding: '12px 20px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              borderBottom: '1px solid rgba(255,255,255,0.05)'
            }}>
              {/* Left side: Title */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1 }}>
                <div
                  onClick={closePdf}
                  style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', width: '28px', height: '28px', borderRadius: '50%', background: 'rgba(255,255,255,0.1)' }}
                >
                  <X size={16} />
                </div>
                <span style={{ fontWeight: '600', fontSize: '15px' }}>
                  Admit Card — {getClassName() || 'Blank'}
                </span>
              </div>

              {/* Center: Smart Search */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 1 }}>
                <div style={{ position: 'relative', width: '320px' }}>
                  <input
                    type="text"
                    placeholder="Type Name or Roll No & Press Enter..."
                    value={previewSearchTerm}
                    onChange={(e) => setPreviewSearchTerm(e.target.value)}
                    onKeyPress={(e) => {
                      if (e.key === 'Enter') handleGenerate(previewSearchTerm);
                    }}
                    style={{
                      width: '100%', padding: '8px 35px 8px 12px', borderRadius: '6px',
                      border: '1px solid rgba(255,255,255,0.2)', background: 'rgba(255,255,255,0.05)',
                      color: '#fff', fontSize: '13px', outline: 'none', transition: 'all 0.2s',
                      boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.1)'
                    }}
                  />
                  <div
                    onClick={() => handleGenerate(previewSearchTerm)}
                    style={{ position: 'absolute', right: '8px', top: '7px', padding: '4px', borderRadius: '4px', cursor: 'pointer', background: 'rgba(255,255,255,0.1)' }}
                  >
                    <Search size={14} style={{ color: '#fff' }} />
                  </div>
                </div>
              </div>

              {/* Right side: Actions */}
              <div style={{ display: 'flex', gap: '10px', flex: 1, justifyContent: 'flex-end' }}>
                <button
                  onClick={() => {
                    const a = document.createElement('a');
                    a.href = pdfUrl;
                    a.download = `Admit_Card_${getClassName().replace(/\s/g, '_') || 'Blank'}.pdf`;
                    a.click();
                  }}
                  style={{ ...previewBtnStyle, background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.2)' }}
                >
                  <Download size={14} /> Download PDF
                </button>
                <button
                  onClick={() => window.open(pdfUrl, '_blank')}
                  style={{ ...previewBtnStyle, background: '#0ea5e9' }}
                >
                  <Printer size={14} /> Print Now
                </button>
              </div>
            </div>

            {/* Iframe Viewport */}
            <div style={{ height: '700px', background: '#334155' }}>
              <iframe
                src={pdfUrl}
                style={{ width: '100%', height: '100%', border: 'none' }}
                title="Admit Card PDF View"
              />
            </div>
          </div>
        )}

      </div>
      <AlertModal
        show={alertModal.show}
        title={alertModal.title}
        message={alertModal.message}
        type={alertModal.type}
        onClose={() => setAlertModal({ ...alertModal, show: false })}
      />
    </div>
  );
};

const previewBtnStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  padding: '6px 14px',
  borderRadius: '4px',
  border: 'none',
  color: '#fff',
  fontSize: '12.5px',
  fontWeight: '600',
  cursor: 'pointer',
  transition: 'all 0.2s'
};

export default AdmitCard;