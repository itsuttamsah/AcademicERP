import React, { useState, useEffect, useRef } from 'react';
import { Printer, Download, Search, FileText } from 'lucide-react';
import { resolveAssetUrl } from '@/config/api';
import SearchableSelect from '@/components/SearchableSelect';
import MultiSelectDropdown from '@/components/MultiSelectDropdown';
import { useSchedule } from '@/context/ScheduleContext';
import { X } from 'lucide-react';
import NepaliDate from 'nepali-date-converter';
import html2pdf from 'html2pdf.js';
import apiClient from '@/utils/apiClient';
import Button from '@/components/ui/Button';
const PrintSchedule = () => {
  const { classes: allClasses, schoolInfo, activeYear } = useSchedule();
  const logoSrc = resolveAssetUrl(schoolInfo?.document_logo || schoolInfo?.logo || '');
  const [examTypes, setExamTypes] = useState([]);
  const [selectedExamType, setSelectedExamType] = useState('');
  const [selectedClasses, setSelectedClasses] = useState([]);
  const [scheduleData, setScheduleData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [viewMode, setViewMode] = useState('landscape'); // Default to landscape for matrix schedule
  const [pdfUrl, setPdfUrl] = useState(null);

  // Customizer States
  const [showCustomizer, setShowCustomizer] = useState(true);
  const [noticeTitle, setNoticeTitle] = useState('Notice');
  const [noticeText, setNoticeText] = useState(
    'This is to notify all parents/guardians and students that the First Terminal Examination 2083 will commence from 18th Asar as per the examination routine provided. We kindly request all parents/guardians to guide and support their children in preparing for the examinations. Additionally, please ensure that the school fees are cleared up to the month of Asar to receive the Admit Card, which is mandatory for entry into the examination hall.'
  );
  const [shiftLeftText1, setShiftLeftText1] = useState('Time: - 06:45 to 08:45 1st Shift');
  const [shiftLeftText2, setShiftLeftText2] = useState('Time: - 09:30 to 11:30 2nd Shift');
  const [shiftRightText1, setShiftRightText1] = useState('Class: 1 to 8 1st Shift');
  const [shiftRightText2, setShiftRightText2] = useState('Class: PG to U.K.G 2nd Shift');
  
  const [customNote1, setCustomNote1] = useState('1. Students are strictly prohibited from bringing any rough paper, reference books, or subject copies into the examination hall.');
  const [customNote2, setCustomNote2] = useState('(आ-आफ्नो नानीबाबुहरुको मासिक शुल्क र परीक्षा शुल्क बुझाई सचेत अभिभावकको परिचय दिनुहुन अनुरोध गरिन्छ ।)');
  
  const [footerDept, setFooterDept] = useState('Examination Department');
  const [footerContact, setFooterContact] = useState('9804253417, 9845015004');

  const routineRef = useRef(null);

  // Fetch Exam Types on mount
  useEffect(() => {
    const fetchExamTypes = async () => {
      try {
        const data = await apiClient.get(`/api/exam-types?academic_year=${activeYear || ''}`);
        setExamTypes(data || []);
      } catch (err) { console.error('Fetch error:', err); }
    };
    fetchExamTypes();
  }, [activeYear]);

  const handleGenerate = async () => {
    if (!selectedExamType) {
      alert("Please select an Exam Type first.");
      return;
    }
    
    setLoading(true);
    try {
      const classParams = selectedClasses.length > 0 ? `&class_ids=${selectedClasses.join(',')}` : '';
      const data = await apiClient.get(`/api/exam-schedules/report?exam_type_id=${selectedExamType}&academic_year=${activeYear || ''}${classParams}`);
      setScheduleData(data || []);
      if (!data || data.length === 0) {
        alert("No schedule found for the selected criteria.");
        setLoading(false);
        return;
      }
      // Let React render the hidden div, then generate PDF
      setTimeout(() => {
        generatePdfBlob();
      }, 300); // Small delay to ensure DOM is updated
    } catch (err) {
      console.error('Error fetching routine:', err);
      alert(`Connection error: ${err.message}`);
      setLoading(false);
    }
  };

  const adToBs = (adStr) => {
    if (!adStr) return '';
    try {
      const d = new Date(adStr);
      if (isNaN(d.getTime())) return '';
      return new NepaliDate(d).format('YYYY-MM-DD');
    } catch { return ''; }
  };

  const getDayName = (dateStr) => {
    if (!dateStr) return '';
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    return days[new Date(dateStr).getDay()];
  };

  const generatePdfBlob = async () => {
    if (!routineRef.current) return;
    
    setGenerating(true);
    try {
      const opt = {
        margin: 0,
        filename: `Exam_Routine_${Date.now()}.pdf`,
        image: { type: 'jpeg', quality: 0.95 },
        html2canvas: { scale: 1.4, useCORS: true, logging: false },
        jsPDF: { unit: 'mm', format: 'a4', orientation: viewMode },
        pagebreak: { mode: 'css' }
      };

      const blob = await html2pdf()
        .set(opt)
        .from(routineRef.current)
        .outputPdf('blob');

      const url = URL.createObjectURL(blob);
      setPdfUrl(url);
      setShowPreview(true);
    } catch (err) {
      console.error('PDF generation error:', err);
      alert('Failed to generate PDF. Check console for details.');
    } finally {
      setGenerating(false);
      setLoading(false);
    }
  };

  const closePdf = () => {
    setShowPreview(false);
    if (pdfUrl && pdfUrl.startsWith('blob:')) {
      URL.revokeObjectURL(pdfUrl);
    }
    setPdfUrl(null);
  };

  // Group data by class for the vertical layout (if needed)
  const groupedData = scheduleData.reduce((acc, item) => {
    if (!acc[item.class_name]) acc[item.class_name] = [];
    acc[item.class_name].push(item);
    return acc;
  }, {});

  // Matrix Layout calculations
  const isAllClasses = selectedClasses.length === 0;
  
  // 1. Get unique dates, sorted chronologically
  const uniqueDates = [...new Set(scheduleData.map(item => item.exam_date))]
    .sort((a, b) => new Date(a) - new Date(b));

  // 2. Get unique classes
  // We want to sort them roughly from highest to lowest if possible, but let's use the order from allClasses
  const activeClassNames = [...new Set(scheduleData.map(item => item.class_name))];
  const sortedClassNames = allClasses
    .map(c => c.class_name || c.name)
    .filter(name => activeClassNames.includes(name)); // Keeps original array order

  // If some classes aren't in allClasses (rare), append them
  activeClassNames.forEach(name => {
    if (!sortedClassNames.includes(name)) sortedClassNames.push(name);
  });

  // Sort classes in reverse order (e.g. Class 10 to Nursery) to match typical routine layout
  sortedClassNames.reverse();

  const selectedExamTypeName = examTypes.find(t => String(t.id) === String(selectedExamType))?.name || 'Examination';

  return (
    <div className="tab-content animate-fadeIn">
      {/* Control Bar */}
      <div style={{ marginBottom: '20px', background: '#f8fafc', padding: '20px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '250px 1fr 200px 160px', gap: '20px', alignItems: 'end', marginBottom: '15px' }}>
          <div className="form-group">
            <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: 'var(--text-mid)', marginBottom: '8px' }}>Select Examination</label>
            <SearchableSelect
              options={examTypes.map(t => ({ value: String(t.id), label: t.name }))}
              value={String(selectedExamType)}
              onChange={setSelectedExamType}
              placeholder="Choose Examination..."
              menuPortalTarget={document.body}
            />
          </div>
          <div className="form-group">
            <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: 'var(--text-mid)', marginBottom: '8px' }}>Classes (Optional)</label>
            <MultiSelectDropdown
              options={allClasses.map(c => ({ value: String(c.id), label: c.class_name || c.name }))}
              value={selectedClasses}
              onChange={setSelectedClasses}
              placeholder="All Classes"
              hideSearch={true}
              menuPortalTarget={document.body}
            />
          </div>
          <div className="form-group">
            <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: 'var(--text-mid)', marginBottom: '8px' }}>Page Orientation</label>
            <SearchableSelect
              options={[
                { value: 'portrait', label: 'Portrait (A4)' },
                { value: 'landscape', label: 'Landscape (A4)' }
              ]}
              value={viewMode}
              onChange={setViewMode}
              placeholder="Select Orientation"
              menuPortalTarget={document.body}
            />
          </div>
          <div style={{ display: 'flex', gap: '10px' }}>
            <Button 
              onClick={handleGenerate} 
              disabled={loading || generating}
              variant="primary"
              style={{ flex: 1, height: '38px', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0583ad', border: 'none', color: '#fff', borderRadius: '4px', fontWeight: '600', fontSize: '14px' }}
            >
              {(loading || generating) ? <div className="spinner-small" style={{ marginRight: '8px' }}></div> : null}
              {(loading || generating) ? 'Generating...' : 'Generate & Print'}
            </Button>
          </div>
        </div>

        {/* Collapsible Customizer Section */}
        <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '15px' }}>
          <button 
            onClick={() => setShowCustomizer(!showCustomizer)}
            style={{ background: 'none', border: 'none', color: '#0583ad', fontWeight: '600', fontSize: '14px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', padding: 0 }}
          >
            {showCustomizer ? '▼ Hide Routine Customizer (Notice, Shifts, Notes)' : '▶ Edit Routine Customizer (Notice, Shifts, Notes)'}
          </button>

          {showCustomizer && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginTop: '15px', padding: '15px', background: '#fff', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
              <div>
                <h4 style={{ margin: '0 0 10px 0', fontSize: '14px', color: '#1e293b', borderBottom: '1px solid #f1f5f9', paddingBottom: '5px' }}>Notice Editor</h4>
                <div style={{ marginBottom: '10px' }}>
                  <label style={{ fontSize: '12px', fontWeight: '600', color: '#64748b', display: 'block', marginBottom: '4px' }}>Notice Title</label>
                  <input 
                    type="text" 
                    value={noticeTitle} 
                    onChange={(e) => setNoticeTitle(e.target.value)} 
                    style={{ width: '100%', padding: '6px 10px', borderRadius: '4px', border: '1px solid #cbd5e1', fontSize: '13px' }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: '600', color: '#64748b', display: 'block', marginBottom: '4px' }}>Notice Content</label>
                  <textarea 
                    value={noticeText} 
                    onChange={(e) => setNoticeText(e.target.value)} 
                    rows={4}
                    style={{ width: '100%', padding: '8px 10px', borderRadius: '4px', border: '1px solid #cbd5e1', fontSize: '12.5px', resize: 'vertical', lineHeight: '1.4' }}
                  />
                </div>

                <h4 style={{ margin: '15px 0 10px 0', fontSize: '14px', color: '#1e293b', borderBottom: '1px solid #f1f5f9', paddingBottom: '5px' }}>Instructions & Notes</h4>
                <div style={{ marginBottom: '10px' }}>
                  <label style={{ fontSize: '12px', fontWeight: '600', color: '#64748b', display: 'block', marginBottom: '4px' }}>Note 1 (English)</label>
                  <textarea 
                    value={customNote1} 
                    onChange={(e) => setCustomNote1(e.target.value)} 
                    rows={2}
                    style={{ width: '100%', padding: '6px 10px', borderRadius: '4px', border: '1px solid #cbd5e1', fontSize: '12.5px', resize: 'none' }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: '600', color: '#64748b', display: 'block', marginBottom: '4px' }}>Note 2 (Nepali / Extra)</label>
                  <textarea 
                    value={customNote2} 
                    onChange={(e) => setCustomNote2(e.target.value)} 
                    rows={2}
                    style={{ width: '100%', padding: '6px 10px', borderRadius: '4px', border: '1px solid #cbd5e1', fontSize: '12.5px', resize: 'none' }}
                  />
                </div>
              </div>

              <div>
                <h4 style={{ margin: '0 0 10px 0', fontSize: '14px', color: '#1e293b', borderBottom: '1px solid #f1f5f9', paddingBottom: '5px' }}>Shift Details</h4>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '10px' }}>
                  <div>
                    <label style={{ fontSize: '12px', fontWeight: '600', color: '#64748b', display: 'block', marginBottom: '4px' }}>Shift 1 Timing (Left)</label>
                    <input 
                      type="text" 
                      value={shiftLeftText1} 
                      onChange={(e) => setShiftLeftText1(e.target.value)} 
                      style={{ width: '100%', padding: '6px 10px', borderRadius: '4px', border: '1px solid #cbd5e1', fontSize: '12.5px' }}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: '12px', fontWeight: '600', color: '#64748b', display: 'block', marginBottom: '4px' }}>Shift 1 Classes (Right)</label>
                    <input 
                      type="text" 
                      value={shiftRightText1} 
                      onChange={(e) => setShiftRightText1(e.target.value)} 
                      style={{ width: '100%', padding: '6px 10px', borderRadius: '4px', border: '1px solid #cbd5e1', fontSize: '12.5px' }}
                    />
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '15px' }}>
                  <div>
                    <label style={{ fontSize: '12px', fontWeight: '600', color: '#64748b', display: 'block', marginBottom: '4px' }}>Shift 2 Timing (Left)</label>
                    <input 
                      type="text" 
                      value={shiftLeftText2} 
                      onChange={(e) => setShiftLeftText2(e.target.value)} 
                      style={{ width: '100%', padding: '6px 10px', borderRadius: '4px', border: '1px solid #cbd5e1', fontSize: '12.5px' }}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: '12px', fontWeight: '600', color: '#64748b', display: 'block', marginBottom: '4px' }}>Shift 2 Classes (Right)</label>
                    <input 
                      type="text" 
                      value={shiftRightText2} 
                      onChange={(e) => setShiftRightText2(e.target.value)} 
                      style={{ width: '100%', padding: '6px 10px', borderRadius: '4px', border: '1px solid #cbd5e1', fontSize: '12.5px' }}
                    />
                  </div>
                </div>

                <h4 style={{ margin: '10px 0 10px 0', fontSize: '14px', color: '#1e293b', borderBottom: '1px solid #f1f5f9', paddingBottom: '5px' }}>Footer & Signatures</h4>
                <div style={{ marginBottom: '10px' }}>
                  <label style={{ fontSize: '12px', fontWeight: '600', color: '#64748b', display: 'block', marginBottom: '4px' }}>Department Name</label>
                  <input 
                    type="text" 
                    value={footerDept} 
                    onChange={(e) => setFooterDept(e.target.value)} 
                    style={{ width: '100%', padding: '6px 10px', borderRadius: '4px', border: '1px solid #cbd5e1', fontSize: '12.5px' }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: '600', color: '#64748b', display: 'block', marginBottom: '4px' }}>Contact Phone numbers</label>
                  <input 
                    type="text" 
                    value={footerContact} 
                    onChange={(e) => setFooterContact(e.target.value)} 
                    style={{ width: '100%', padding: '6px 10px', borderRadius: '4px', border: '1px solid #cbd5e1', fontSize: '12.5px' }}
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Embedded PDF Preview */}
      {showPreview && pdfUrl && (
        <div style={{ 
          border: '1.5px solid #c8c8d9', 
          borderRadius: '4px', 
          overflow: 'hidden',
          animation: 'fadeIn 0.3s ease-out',
          marginTop: '10px'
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
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div 
                onClick={closePdf}
                style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', width: '28px', height: '28px', borderRadius: '50%', background: 'rgba(255,255,255,0.1)' }}
              >
                <X size={16} />
              </div>
              <span style={{ fontWeight: '600', fontSize: '15px' }}>
                {selectedExamTypeName} Routine — 2081
              </span>
            </div>

            <div style={{ display: 'flex', gap: '10px' }}>
              <button 
                onClick={() => {
                  const a = document.createElement('a');
                  a.href = pdfUrl;
                  a.download = `Exam_Routine_${Date.now()}.pdf`;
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

          {/* Iframe Viewport (Native PDF Toolbar enabled) */}
          <div style={{ height: '750px', background: '#525659' }}>
            <iframe 
              src={pdfUrl} 
              style={{ width: '100%', height: '100%', border: 'none' }} 
              title="Exam Routine PDF View" 
            />
          </div>
        </div>
      )}

      {/* Hidden container for PDF generation */}
      <div style={{ position: 'absolute', left: '-9999px', top: 0 }}>
        <div ref={routineRef} style={{ 
          width: viewMode === 'portrait' ? '210mm' : '297mm', 
          height: viewMode === 'portrait' ? '297mm' : '210mm',
          padding: '8mm 10mm', 
          background: '#fff',
          fontFamily: '"Times New Roman", Times, serif',
          boxSizing: 'border-box'
        }}>
          {/* Main Professional Boarder Wrapper to match image */}
          <div style={{ 
            border: '2px double #000000', 
            padding: '12px', 
            boxSizing: 'border-box',
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            fontFamily: '"Times New Roman", Times, serif'
          }}>
            <div>
              {/* Header */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '15px', marginBottom: '8px' }}>
                {logoSrc && (
                  <img 
                    src={logoSrc} 
                    style={{ width: '55px', height: '55px', objectFit: 'contain' }} 
                    alt="Logo" 
                  />
                )}
                <div style={{ textAlign: 'center' }}>
                  <h1 style={{ 
                    margin: '0', 
                    padding: '0',
                    fontSize: '22px', 
                    fontWeight: '800', 
                    textTransform: 'uppercase', 
                    letterSpacing: '0.5px',
                    fontFamily: 'Century, "Century Gothic", sans-serif',
                    lineHeight: '1.1'
                  }}>
                    {schoolInfo?.name || 'Academic ERP'}
                  </h1>
                  <p style={{ 
                    margin: '0', 
                    padding: '0',
                    fontSize: '14px', 
                    fontWeight: '500', 
                    color: '#000',
                    fontFamily: '"Monotype Corsiva", cursive, sans-serif',
                    lineHeight: '1.2'
                  }}>
                    {schoolInfo?.address || 'Your Address'}
                  </p>
                  <p style={{ 
                    margin: '0', 
                    padding: '0',
                    fontSize: '13px', 
                    fontWeight: '700', 
                    textTransform: 'capitalize', 
                    color: '#000',
                    fontFamily: '"Times New Roman", Times, serif',
                    lineHeight: '1.2'
                  }}>
                    Department Of Examination
                  </p>
                </div>
              </div>

              {/* Notice Editor Content Area */}
              {noticeText && (
                <div style={{ textAlign: 'center', marginBottom: '8px', padding: '0 5px' }}>
                  <h3 style={{ 
                    margin: '0 auto', 
                    padding: '0',
                    fontSize: '12px', 
                    fontWeight: '800', 
                    textTransform: 'uppercase',
                    fontFamily: '"Times New Roman", Times, serif',
                    lineHeight: '1.2'
                  }}>
                    {noticeTitle || 'Notice'}
                  </h3>
                  <p style={{ 
                    margin: '0', 
                    padding: '0',
                    fontSize: '12px', 
                    lineHeight: '1.35', 
                    textAlign: 'justify', 
                    color: '#000', 
                    fontWeight: '500',
                    fontFamily: '"Times New Roman", Times, serif'
                  }}>
                    {noticeText}
                  </p>
                </div>
              )}

              {/* Shift Information Two-Column Grid */}
              <div style={{ 
                display: 'flex', 
                justifyContent: 'space-between', 
                alignItems: 'flex-start',
                fontSize: '12px',
                fontWeight: '700', 
                marginBottom: '8px',
                padding: '0 4px',
                color: '#000',
                fontFamily: '"Times New Roman", Times, serif'
              }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0px' }}>
                  {shiftLeftText1 && <div style={{ margin: 0, padding: 0 }}>{shiftLeftText1}</div>}
                  {shiftLeftText2 && <div style={{ margin: 0, padding: 0 }}>{shiftLeftText2}</div>}
                </div>
                <div style={{ textAlign: 'center', alignSelf: 'center', fontStyle: 'italic', fontSize: '12px', margin: 0, padding: 0 }}>
                  Exam Schedule 2083
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0px', textAlign: 'right' }}>
                  {shiftRightText1 && <div style={{ margin: 0, padding: 0 }}>{shiftRightText1}</div>}
                  {shiftRightText2 && <div style={{ margin: 0, padding: 0 }}>{shiftRightText2}</div>}
                </div>
              </div>

              {/* Routine Tables */}
              {isAllClasses ? (
                /* MATRIX LAYOUT (Rows = Classes, Cols = Dates) */
                <div style={{ marginBottom: '8px', padding: 0 }}>
                  <table style={{ 
                    width: '100%', 
                    borderCollapse: 'collapse', 
                    fontSize: '12px', 
                    border: '1.5px solid #000',
                    fontFamily: '"Times New Roman", Times, serif'
                  }}>
                    <thead>
                      <tr style={{ background: '#e2e8f0', color: '#000' }}>
                        <th style={{ border: '1px solid #000', padding: '4px', textAlign: 'center', fontWeight: 'bold', width: '80px' }}>
                          Date
                        </th>
                        {uniqueDates.map(date => (
                          <th key={date} style={{ border: '1px solid #000', padding: '4px', textAlign: 'center', fontWeight: 'bold' }}>
                            {adToBs(date)}
                          </th>
                        ))}
                      </tr>
                      <tr style={{ background: '#f1f5f9', color: '#000' }}>
                        <th style={{ border: '1px solid #000', padding: '4px', textAlign: 'center', fontWeight: 'bold' }}>
                          Days
                        </th>
                        {uniqueDates.map(date => (
                          <th key={date} style={{ border: '1px solid #000', padding: '4px', textAlign: 'center', fontWeight: 'bold' }}>
                            {getDayName(date)}
                          </th>
                        ))}
                      </tr>
                      <tr style={{ background: '#f8fafc', color: '#000' }}>
                        <th style={{ border: '1px solid #000', padding: '4px', textAlign: 'center', fontWeight: 'bold' }}>
                          Classes ↓
                        </th>
                        {uniqueDates.map(date => (
                          <th key={date} style={{ border: '1px solid #000', padding: '4px', textAlign: 'center', fontWeight: 'bold' }}>
                            Subjects
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {sortedClassNames.map((className, rIdx) => (
                        <tr key={className} style={{ background: rIdx % 2 === 0 ? '#fff' : '#f8fafc' }}>
                          <td style={{ border: '1px solid #000', padding: '3px 6px', fontWeight: 'bold', textAlign: 'center', background: '#f1f5f9' }}>
                            {className}
                          </td>
                          {uniqueDates.map(date => {
                            const scheduleItem = scheduleData.find(item => item.class_name === className && item.exam_date === date);
                            return (
                              <td key={date} style={{ border: '1px solid #000', padding: '3px 4px', textAlign: 'center', fontWeight: '500' }}>
                                {scheduleItem ? scheduleItem.subject_name : '-'}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                /* VERTICAL LAYOUT (For specific selected classes) */
                Object.keys(groupedData).map((className, idx) => (
                  <div key={className} style={{ marginBottom: '12px', pageBreakInside: 'avoid', padding: 0 }}>
                    <div style={{ 
                      background: '#f1f5f9', 
                      padding: '4px 8px', 
                      borderLeft: '4px solid #0583ad', 
                      marginBottom: '4px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      fontFamily: '"Times New Roman", Times, serif'
                    }}>
                      <h3 style={{ margin: 0, fontSize: '12px', fontWeight: '700' }}>CLASS: {className}</h3>
                      <span style={{ fontSize: '10px', fontWeight: '600', color: '#475569' }}>Routine details</span>
                    </div>
                    
                    <table style={{ 
                      width: '100%', 
                      borderCollapse: 'collapse', 
                      fontSize: '12px', 
                      border: '1px solid #cbd5e1',
                      fontFamily: '"Times New Roman", Times, serif'
                    }}>
                      <thead>
                        <tr style={{ background: '#0583ad', color: '#fff' }}>
                          <th style={{ border: '1px solid #0583ad', padding: '4px 6px', textAlign: 'left', width: '120px' }}>Date (BS)</th>
                          <th style={{ border: '1px solid #0583ad', padding: '4px 6px', textAlign: 'left', width: '80px' }}>Day</th>
                          <th style={{ border: '1px solid #0583ad', padding: '4px 6px', textAlign: 'left' }}>Subject</th>
                          <th style={{ border: '1px solid #0583ad', padding: '4px 6px', textAlign: 'left', width: '120px' }}>Time / Shift</th>
                        </tr>
                      </thead>
                      <tbody>
                        {groupedData[className].map((row, rIdx) => (
                          <tr key={rIdx} style={{ background: rIdx % 2 === 0 ? '#fff' : '#f8fafc' }}>
                            <td style={{ border: '1px solid #e2e8f0', padding: '4px 6px', fontWeight: '600' }}>
                              {adToBs(row.exam_date)}
                            </td>
                            <td style={{ border: '1px solid #e2e8f0', padding: '4px 6px' }}>
                              {getDayName(row.exam_date)}
                            </td>
                            <td style={{ border: '1px solid #e2e8f0', padding: '4px 6px', fontWeight: '600' }}>
                              {row.subject_name}
                            </td>
                            <td style={{ border: '1px solid #e2e8f0', padding: '4px 6px' }}>
                              {row.shift_name ? `${row.shift_name} (${row.start_time?.substring(0,5)} - ${row.end_time?.substring(0,5)})` : `${row.start_time?.substring(0,5)} - ${row.end_time?.substring(0,5)}`}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ))
              )}
            </div>

            {/* Note & Footer Layout exactly matching image */}
            <div style={{ marginTop: '8px', padding: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', fontFamily: '"Times New Roman", Times, serif' }}>
                
                {/* Notes Block */}
                <div style={{ fontSize: '12px', color: '#000', maxWidth: '65%', lineHeight: '1.3' }}>
                  <div style={{ display: 'flex', gap: '3px' }}>
                    <span style={{ fontWeight: '800' }}>Note:</span>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                      {customNote1 && <div style={{ fontWeight: '700', margin: 0, padding: 0 }}>{customNote1}</div>}
                      {customNote2 && <div style={{ fontStyle: 'italic', fontSize: '14px', color: '#000', margin: 0, padding: 0 }}>{customNote2}</div>}
                    </div>
                  </div>
                </div>

                {/* Exam Department Stamp Signature Block */}
                <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                  {logoSrc && (
                    <img 
                      src={logoSrc} 
                      style={{ width: '35px', height: '35px', objectFit: 'contain', opacity: 0.85, marginBottom: '2px' }} 
                      alt="Stamp Logo" 
                    />
                  )}
                  {footerDept && (
                    <div style={{ fontSize: '12px', fontWeight: '800', borderTop: '1px solid #000', paddingTop: '2px', margin: 0 }}>
                      {footerDept}
                    </div>
                  )}
                  {footerContact && (
                    <div style={{ fontSize: '12px', fontWeight: '700', color: '#000', marginTop: '1px', margin: 0 }}>
                      {footerContact}
                    </div>
                  )}
                </div>

              </div>
            </div>

          </div>
        </div>
      </div>

      <style dangerouslySetInnerHTML={{ __html: `
        .routine-paper {
          position: relative;
          transition: width 0.3s ease;
        }
        .btn-success {
          background: #10b981;
          color: white;
          border: none;
        }
        .btn-success:hover {
          background: #059669;
        }
        .spinner-small {
          width: 16px;
          height: 16px;
          border: 2px solid #ffffff;
          border-top: 2px solid transparent;
          border-radius: 50%;
          animation: spin 1s linear infinite;
        }
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}} />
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

export default PrintSchedule;
