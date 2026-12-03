import React, { useState, useMemo, useEffect } from 'react';
import * as XLSX from '@e965/xlsx';
import TableControls from '@/components/TableControls';
import SearchableSelect from '@/components/SearchableSelect';
import AlertModal from '@/components/AlertModal';
import { useSchedule } from '@/context/ScheduleContext';
import apiClient from '@/utils/apiClient';
import Button from '@/components/ui/Button';

const ImportMarksTab = () => {
  const { classes = [], sections = [], assignedSections = [], activeYear } = useSchedule();

  const [formData, setFormData] = useState({
    class: '',
    exam: ''
  });

  const [examTypes, setExamTypes] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [masterId, setMasterId] = useState(null);
  const [students, setStudents] = useState([]);
  
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [alertConfig, setAlertConfig] = useState({ show: false, title: '', message: '', type: 'info' });
  const showAlert = (type, title, message) => setAlertConfig({ show: true, type, title, message });

  const [parsedData, setParsedData] = useState([]);
  const [fileInputKey, setFileInputKey] = useState(Date.now());

  useEffect(() => {
    const fetchExams = async () => {
      try {
        const data = await apiClient.get('/api/exam-types');
        setExamTypes(data || []);
      } catch (err) { console.error('Failed to load exam types', err); }
    };
    fetchExams();
  }, []);

  const classOptions = useMemo(() => {
    const opts = [];
    classes.forEach(c => {
      opts.push({ value: `class_${c.id}`, label: c.name, type: 'class' });
      // Map assigned sections for this class
      const clsAssigned = (assignedSections || []).filter(as => String(as.class_id || as.classId) === String(c.id));
      clsAssigned.forEach(as => {
        const secId = as.section_id || as.id;
        const secName = as.sectionName || as.name || (sections.find(s => String(s.id) === String(secId))?.name) || 'Unnamed';
        opts.push({ value: `sec_${c.id}_${secId}`, label: `${c.name} - ${secName}`, type: 'section' });
      });
    });
    return opts;
  }, [classes, sections, assignedSections]);

  useEffect(() => {
    const loadData = async () => {
      if (!formData.class || !formData.exam) {
        setSubjects([]);
        setStudents([]);
        setMasterId(null);
        setParsedData([]);
        return;
      }

      let classId = '';
      let sectionId = '';
      if (formData.class.startsWith('class_')) {
        classId = formData.class.split('_')[1];
      } else if (formData.class.startsWith('sec_')) {
        const parts = formData.class.split('_');
        classId = parts[1];
        sectionId = parts[2];
      }

      setLoading(true);
      try {
        let studentUrl = `/api/students?status=active&class_id=${classId}`;
        if (sectionId) studentUrl += `&section_id=${sectionId}`;
        if (activeYear) studentUrl += `&academic_year=${encodeURIComponent(activeYear)}`;
        const setupUrl = `/api/mark-setups?class_id=${classId}&section_id=${sectionId || ''}&exam_type_id=${formData.exam}`;
        const [studentsData, setup] = await Promise.all([
          apiClient.get(studentUrl).catch(() => []),
          apiClient.get(setupUrl).catch(() => null)
        ]);
        let dynamicSubjects = [];
        let mid = null;
        if (setup && setup.details) {
          mid = setup.id;
          dynamicSubjects = setup.details
            .filter(d => d.is_included)
            .map(d => ({
              id: d.id,
              name: d.subject_name,
              has_th: !!d.has_th,
              has_pr: !!d.has_pr,
              full_th: parseFloat(d.full_th) || 0,
              full_pr: parseFloat(d.full_pr) || 0,
            }));
        }
        setSubjects(dynamicSubjects);
        setMasterId(mid);
        let stds = (studentsData || []);
        stds.sort((a, b) => {
          const secA = (a.section_name || '').toLowerCase();
          const secB = (b.section_name || '').toLowerCase();
          if (secA < secB) return -1;
          if (secA > secB) return 1;
          const rollA = parseInt(a.roll_no) || 0;
          const rollB = parseInt(b.roll_no) || 0;
          return rollA - rollB;
        });
        setStudents(stds);
      } catch (err) {
        console.error('Failed to load data', err);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [formData.class, formData.exam, activeYear]);

  const handleDownloadTemplate = () => {
    if (students.length === 0) {
      showAlert('danger', 'Error', 'No students found for this selection.');
      return;
    }
    if (subjects.length === 0) {
      showAlert('danger', 'Error', 'No exam setup found for this class and exam type.');
      return;
    }

    const wsData = [];
    const headerRow = ['Student ID', 'Roll No', 'Student Name', 'Section'];
    subjects.forEach(sub => {
      if (sub.has_th) headerRow.push(`${sub.name} [TH - ${sub.id}]`);
      if (sub.has_pr) headerRow.push(`${sub.name} [PR - ${sub.id}]`);
    });
    headerRow.push('Remarks');
    wsData.push(headerRow);

    students.forEach(s => {
      const row = [s.id, s.roll_no || '', `${s.first_name || ''} ${s.last_name || ''}`.trim(), s.section_name || ''];
      subjects.forEach(sub => {
        if (sub.has_th) row.push('');
        if (sub.has_pr) row.push('');
      });
      row.push('');
      wsData.push(row);
    });

    const ws = XLSX.utils.aoa_to_sheet(wsData);
    
    // Protect IDs column from editing (informative)
    ws['!cols'] = [{ wch: 10 }, { wch: 10 }, { wch: 25 }, { wch: 15 }];
    
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Marks Template');

    const className = classOptions.find(o => o.value === formData.class)?.label || 'Class';
    const examName = examTypes.find(e => e.id === formData.exam)?.name || 'Exam';
    const filename = `Marks_Template_${className}_${examName}.xlsx`.replace(/[^a-z0-9_.-]/gi, '_');
    
    XLSX.writeFile(wb, filename);
  };

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const bstr = evt.target.result;
        const wb = XLSX.read(bstr, { type: 'binary' });
        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];
        const data = XLSX.utils.sheet_to_json(ws, { header: 1 });

        if (data.length < 2) throw new Error("File is empty or missing data rows.");

        const headers = data[0];
        const rows = data.slice(1);

        const idIndex = headers.indexOf('Student ID');
        if (idIndex === -1) throw new Error("Invalid template: 'Student ID' column missing.");

        // Extract setup_detail_id from header columns
        const subCols = [];
        headers.forEach((h, idx) => {
          if (!h) return;
          const match = h.match(/\[(TH|PR) - (\d+)\]/);
          if (match) {
            subCols.push({ index: idx, type: match[1].toLowerCase(), detailId: parseInt(match[2]) });
          }
        });

        const remarksIndex = headers.indexOf('Remarks');

        const newParsedData = [];
        const errors = [];

        rows.forEach((r, rIdx) => {
          if (!r[idIndex]) return; // Skip empty rows
          const stdId = parseInt(r[idIndex]);
          const studentInfo = students.find(s => s.id === stdId);
          if (!studentInfo) return; // Student not in current class selection

          const stdObj = {
            id: stdId,
            name: `${studentInfo.first_name || ''} ${studentInfo.last_name || ''}`.trim(),
            roll_no: studentInfo.roll_no || '',
            marks: {},
            remarks: remarksIndex !== -1 ? (r[remarksIndex] || '') : ''
          };

          subCols.forEach(col => {
            const rawVal = r[col.index];
            const cleanVal = String(rawVal || '').trim();
            if (!stdObj.marks[col.detailId]) {
              stdObj.marks[col.detailId] = { th: '', pr: '' };
            }

            if (cleanVal.toUpperCase() === 'AB' || cleanVal.toUpperCase() === 'A') {
              stdObj.marks[col.detailId][col.type] = 'AB';
            } else if (cleanVal !== '') {
              const numVal = parseFloat(cleanVal);
              if (isNaN(numVal)) {
                errors.push(`Row ${rIdx + 2}: Invalid mark '${cleanVal}' for ${studentInfo.first_name}`);
              } else {
                const subConfig = subjects.find(s => s.id === col.detailId);
                if (subConfig) {
                  const maxMark = col.type === 'th' ? subConfig.full_th : subConfig.full_pr;
                  if (numVal > maxMark) {
                    errors.push(`Row ${rIdx + 2}: Mark ${numVal} exceeds max ${maxMark} for ${studentInfo.first_name}`);
                  }
                }
                stdObj.marks[col.detailId][col.type] = String(numVal);
              }
            }
          });

          newParsedData.push(stdObj);
        });

        if (errors.length > 0) {
          showAlert('danger', 'Validation Errors', errors.join('\n'));
        } else {
          setParsedData(newParsedData);
        }
      } catch (err) {
        showAlert('danger', 'Error reading file', err.message);
      }
    };
    reader.readAsBinaryString(file);
    // Reset file input so same file can be uploaded again if needed
    setFileInputKey(Date.now());
  };

  const handleSave = async () => {
    if (!masterId || parsedData.length === 0) return;
    setSaving(true);
    try {
      const marksToSave = [];
      parsedData.forEach(std => {
        Object.keys(std.marks).forEach(detailIdStr => {
          const m = std.marks[detailIdStr];
          if (m.th !== '' || m.pr !== '' || std.remarks) {
            marksToSave.push({
              student_id: std.id,
              master_id: masterId,
              setup_detail_id: parseInt(detailIdStr),
              th: m.th,
              pr: m.pr,
              remarks: std.remarks
            });
          }
        });
      });
      if (marksToSave.length === 0) {
        showAlert('info', 'No Data', 'No marks data found to save.');
        setSaving(false);
        return;
      }
      const result = await apiClient.post('/api/mark-entries', { exam_type_id: formData.exam, marks: marksToSave });
      showAlert('success', 'Success', `Successfully imported ${result.count} mark entries.`);
      setParsedData([]);
    } catch (err) {
      showAlert('danger', 'Save Failed', err.message);
    } finally {
      setSaving(false);
    }
  };

  const hasData = parsedData.length > 0;

  return (
    <div className="animate-fadeIn" style={{ height: 'calc(100vh - 150px)', display: 'flex', flexDirection: 'column', padding: '16px 20px 0 20px' }}>
      
      {/* Filter and Action Row */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '16px', flexWrap: 'wrap', gap: '16px' }}>
        
        {/* Left Side: Dropdowns */}
        <div style={{ display: 'flex', gap: '16px', alignItems: 'flex-end' }}>
          <div style={{ width: '350px' }}>
            <label style={{ display: 'block', fontSize: '13px', color: '#64748b', marginBottom: '6px', fontWeight: '500' }}>Exam Type</label>
            <SearchableSelect
              options={examTypes.map(e => ({ value: e.id, label: e.name }))}
              value={formData.exam}
              onChange={(val) => { setFormData(p => ({ ...p, exam: val })); setParsedData([]); }}
              placeholder="Select Exam"
            />
          </div>
          <div style={{ width: '250px' }}>
            <label style={{ display: 'block', fontSize: '13px', color: '#64748b', marginBottom: '6px', fontWeight: '500' }}>Class / Section</label>
            <SearchableSelect
              options={classOptions}
              value={formData.class}
              onChange={(val) => { setFormData(p => ({ ...p, class: val })); setParsedData([]); }}
              placeholder="Select Class/Section"
            />
          </div>
        </div>

        {/* Right Side: Action Buttons */}
        <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-end' }}>
          <Button 
            onClick={handleDownloadTemplate} 
            disabled={loading || !formData.class || !formData.exam}
            variant="outline"
            style={{ height: '38px' }}
          >
            Download Template
          </Button>
          
          <div style={{ position: 'relative', height: '38px' }}>
            <input
              key={fileInputKey}
              type="file"
              accept=".xlsx, .xls"
              onChange={handleFileUpload}
              disabled={loading || !formData.class || !formData.exam}
              style={{ position: 'absolute', opacity: 0, width: '100%', height: '100%', cursor: 'pointer', zIndex: 5 }}
            />
            <Button 
              disabled={loading || !formData.class || !formData.exam}
              variant="primary"
              style={{ height: '100%' }}
            >
              Upload Excel
            </Button>
          </div>

          <Button 
            onClick={handleSave} 
            disabled={saving || !hasData} 
            variant="primary" 
            style={{ height: '38px', minWidth: '80px' }}
          >
            {saving ? 'Saving...' : 'Save'}
          </Button>
        </div>
      </div>

      {/* Table Container */}
      <div style={{ flex: 1, padding: '10px 0', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
        <div style={{ flex: 1, overflow: 'auto', border: '1.5px solid #c8c8d9', borderRadius: '4px', background: '#fff' }}>
          <table className="data-table" style={{ borderCollapse: 'separate', borderSpacing: 0, width: '100%', minWidth: 'max-content' }}>
            <thead>
              <tr>
                <th className="sticky-col" style={{ position: 'sticky', top: 0, left: 0, background: '#f8fafc', zIndex: 30, borderBottom: '1.5px solid #c8c8d9', borderRight: '1.5px solid #c8c8d9' }}>Student</th>
                {subjects.map(sub => (
                  <th key={sub.id} style={{ position: 'sticky', top: 0, textAlign: 'center', background: '#f8fafc', zIndex: 20, borderBottom: '1.5px solid #c8c8d9', borderRight: '1.5px solid #c8c8d9' }}>
                    <div style={{ fontWeight: '600' }}>{sub.name}</div>
                    <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', fontSize: '11px', color: '#64748b', marginTop: '4px' }}>
                      {sub.has_th && <span>TH ({sub.full_th})</span>}
                      {sub.has_pr && <span>PR ({sub.full_pr})</span>}
                    </div>
                  </th>
                ))}
                <th style={{ position: 'sticky', top: 0, background: '#f8fafc', zIndex: 20, borderBottom: '1.5px solid #c8c8d9' }}>Remarks</th>
              </tr>
            </thead>
            <tbody>
              {!hasData ? (
                <tr>
                  <td colSpan={subjects.length + 2} style={{ padding: '40px', textAlign: 'center', color: '#64748b' }}>
                    {loading ? 'Loading...' : 'Upload an Excel file to preview marks here.'}
                  </td>
                </tr>
              ) : (
                parsedData.map(std => (
                  <tr key={std.id}>
                    <td className="sticky-col" style={{ position: 'sticky', left: 0, background: '#fff', zIndex: 10, borderBottom: '1px solid #e2e8f0', borderRight: '1.5px solid #c8c8d9' }}>
                      <div style={{ fontWeight: '600', color: '#1e293b' }}>{std.name}</div>
                      <div style={{ fontSize: '11px', color: '#64748b' }}>Roll: {std.roll_no || '-'}</div>
                    </td>
                    {subjects.map(sub => {
                      const marks = std.marks[sub.id] || {};
                      return (
                        <td key={sub.id} style={{ textAlign: 'center', padding: '8px', borderBottom: '1px solid #e2e8f0', borderRight: '1.5px solid #c8c8d9' }}>
                          <div style={{ display: 'flex', justifyContent: 'center', gap: '8px' }}>
                            {sub.has_th && (
                              <span style={{ display: 'inline-block', width: '36px', padding: '2px 4px', background: marks.th ? '#f1f5f9' : 'transparent', borderRadius: '4px', border: marks.th ? '1px solid #cbd5e1' : 'none' }}>
                                {marks.th || '-'}
                              </span>
                            )}
                            {sub.has_pr && (
                              <span style={{ display: 'inline-block', width: '36px', padding: '2px 4px', background: marks.pr ? '#f1f5f9' : 'transparent', borderRadius: '4px', border: marks.pr ? '1px solid #cbd5e1' : 'none' }}>
                                {marks.pr || '-'}
                              </span>
                            )}
                          </div>
                        </td>
                      );
                    })}
                    <td style={{ color: '#475569', fontSize: '13px', borderBottom: '1px solid #e2e8f0' }}>{std.remarks}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <AlertModal
        show={alertConfig.show}
        title={alertConfig.title}
        message={alertConfig.message}
        type={alertConfig.type}
        onClose={() => setAlertConfig({ ...alertConfig, show: false })}
      />
    </div>
  );
};

export default ImportMarksTab;
