import React, { useState, useEffect } from 'react';
import { Settings, RefreshCcw, Save, Trash2, Edit } from 'lucide-react';
import SearchableSelect from '@/components/SearchableSelect';
import MultiSelectDropdown from '@/components/MultiSelectDropdown';
import AlertModal from '@/components/AlertModal';
import { useSchedule } from '@/context/ScheduleContext';
import { useAcademicConfig } from '@/hooks/useAcademicConfig';
import apiClient from '@/utils/apiClient';
const MarksSetupTab = () => {
  const { classes = [], assignedSections = [], subjectMappings = [], subjects: allSubjects = [] } = useSchedule();
  const { config: academicConfig } = useAcademicConfig();
  const sectionWiseOn = !!academicConfig.sectionWiseMarkSetup;

  const [formData, setFormData] = useState({
    classId: '',
    sectionId: '',
    examId: '',
    autoSum: false,
    fullMarks: '0',
    passMarks: '0',
    showDecimals: true,
    copyToClass: '',
    copyToSection: ''
  });

  const [examOptions, setExamOptions] = useState([]);
  const [tableData, setTableData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modal, setModal] = useState({ show: false, title: '', message: '', type: 'success' });

  // Fetch Exam Types
  useEffect(() => {
    const fetchExamTypes = async () => {
      try {
        const data = await apiClient.get('/api/exam-types');
        setExamOptions((data || []).map(e => ({ value: e.id, label: e.name })));
      } catch (err) { console.error(err); }
    };
    fetchExamTypes();
  }, []);

  // Fetch existing setup or Load from mapping
  useEffect(() => {
    const loadSetup = async () => {
      if (formData.classId && formData.examId) {
        try {
          // When sectionWise ON: use the user-selected sectionId; otherwise: first assigned section
          const resolvedSectionId = sectionWiseOn
            ? (formData.sectionId || null)
            : ((assignedSections || []).find(as => String(as.class_id || as.classId) === String(formData.classId))?.section_id || null);
          const url = `/api/mark-setups?class_id=${formData.classId}&section_id=${resolvedSectionId || ''}&exam_type_id=${formData.examId}`;
          const existing = await apiClient.get(url).catch(() => null);
          if (existing) {
            setFormData(prev => ({
              ...prev,
              autoSum: !!existing.auto_sum,
              fullMarks: existing.total_full_marks,
              passMarks: existing.total_pass_marks,
              showDecimals: !!existing.show_decimals
            }));
            const shouldShowDecimals = !!existing.show_decimals;
            const fmt = (v) => shouldShowDecimals ? (parseFloat(v) || 0).toFixed(2) : Math.round(parseFloat(v) || 0).toString();
            const mappedDetails = existing.details.map(d => ({
              ...d,
              full_th: fmt(d.full_th),
              full_pr: fmt(d.full_pr),
              pass_th: fmt(d.pass_th),
              pass_pr: fmt(d.pass_pr),
              include: !!d.is_included,
              obtain_th: d.obtain_th || 'INPUT',
              obtain_pr: d.obtain_pr || 'INPUT',
              type: d.subject_type || 'MAJOR',
              ...getSubjectMetadata(d.subject_name)
            }));
            setTableData(mappedDetails);
            return; // Loaded existing
          }
        } catch (err) { console.error("Load setup error:", err); }
      }

      // Fallback: Load from Mapping
      if (formData.classId) {
        const selectedClass = classes.find(c => String(c.id) === String(formData.classId));
        if (selectedClass) {
          let allUniqueSubjects = new Map();
          const targetClassName = (selectedClass.name || '').toString().trim().toLowerCase();
          const classSections = (assignedSections || []).filter(as => String(as.class_id || as.classId) === String(formData.classId));
          const sectionsToProcess = classSections.length > 0
            ? classSections.map(as => (as.sectionName || as.name || '').toString().trim().toLowerCase()).filter(Boolean)
            : [''];

          sectionsToProcess.forEach(secName => {
            const mapping = subjectMappings.find(m => {
              const mClass = (m.class || '').toString().trim().toLowerCase();
              const mSection = (m.section || '').toString().trim().toLowerCase();
              return mClass === targetClassName && mSection === secName;
            });
            if (mapping && mapping.rows) {
              mapping.rows.forEach(r => {
                if (r.subject) {
                  const meta = {
                    hasPR: r.paperType === 'PR' || r.paperType === 'TH+PR',
                    hasTH: r.paperType === 'TH' || r.paperType === 'TH+PR'
                  };
                  if (!allUniqueSubjects.has(r.subject)) allUniqueSubjects.set(r.subject, meta);
                  else {
                    const existing = allUniqueSubjects.get(r.subject);
                    allUniqueSubjects.set(r.subject, {
                      hasPR: existing.hasPR || meta.hasPR,
                      hasTH: existing.hasTH || meta.hasTH
                    });
                  }
                }
              });
            }
          });

          const fmt = (v) => formData.showDecimals ? (parseFloat(v) || 0).toFixed(2) : Math.round(parseFloat(v) || 0).toString();
          setTableData(Array.from(allUniqueSubjects.entries()).map(([subName, details]) => ({
            subject_name: subName, credit_th: '0', credit_pr: '0',
            full_th: fmt(0), full_pr: fmt(0), pass_th: fmt(0), pass_pr: fmt(0),
            include: true, obtain_th: 'INPUT', obtain_pr: 'INPUT', type: 'MAJOR',
            has_th: details.hasTH, has_pr: details.hasPR
          })));
        }
      } else {
        setTableData([]);
      }
    };
    loadSetup();
  }, [formData.classId, formData.sectionId, formData.examId, sectionWiseOn, classes, assignedSections, subjectMappings]);

  const getSubjectMetadata = (subName) => {
    // Helper to find th/pr status from mapping context
    const selectedClass = classes.find(c => String(c.id) === String(formData.classId));
    if (!selectedClass) return { has_th: true, has_pr: true };

    // Find in any mapped section or class-wide
    const classSections = (assignedSections || []).filter(as => String(as.class_id || as.classId) === String(formData.classId));
    const secs = classSections.length > 0 ? classSections.map(s => s.section_id || s.id) : [null];
    const targetClassName = (selectedClass.name || '').toString().trim().toLowerCase();

    for (const sid of secs) {
      const secName = sid ? (assignedSections.find(as => String(as.section_id) === String(sid))?.sectionName || '').toString().trim().toLowerCase() : '';

      const m = subjectMappings.find(m => {
        const mClass = (m.class || '').toString().trim().toLowerCase();
        const mSection = (m.section || '').toString().trim().toLowerCase();
        return mClass === targetClassName && mSection === secName;
      });

      const row = m?.rows?.find(r => r.subject === subName);
      if (row) return {
        has_th: row.paperType === 'TH' || row.paperType === 'TH+PR',
        has_pr: row.paperType === 'PR' || row.paperType === 'TH+PR'
      };
    }
    return { has_th: true, has_pr: true };
  };

  const handleSave = async () => {
    if (!formData.classId || !formData.examId) {
      setModal({ show: true, title: 'Missing Info', message: 'Please select Class and Exam Type.', type: 'danger' });
      return;
    }
    setLoading(true);
    try {
      // Determine which sections to process for the primary class
      let primarySectionIds = [null];
      if (sectionWiseOn && formData.sectionId) {
        primarySectionIds = [formData.sectionId];
      } else {
        const secList = (assignedSections || [])
          .filter(as => String(as.class_id || as.classId) === String(formData.classId))
          .map(s => s.section_id || s.id);
        if (secList.length > 0) primarySectionIds = secList;
      }
      const saveTargets = [{ classId: formData.classId, sectionIds: primarySectionIds }];
      // Determine copy-to targets
      if (formData.copyToClass) {
        let copySectionIds = [null];
        if (sectionWiseOn && formData.copyToSection) {
          copySectionIds = [formData.copyToSection];
        } else if (!sectionWiseOn || (sectionWiseOn && !formData.copyToSection)) {
          const secList = (assignedSections || [])
            .filter(as => String(as.class_id || as.classId) === String(formData.copyToClass))
            .map(s => s.section_id || s.id);
          if (secList.length > 0) copySectionIds = secList;
        }
        saveTargets.push({ classId: formData.copyToClass, sectionIds: copySectionIds });
      }
      for (const target of saveTargets) {
        await apiClient.post('/api/mark-setups', {
          classId: target.classId,
          sectionIds: target.sectionIds,
          examId: formData.examId,
          autoSum: formData.autoSum,
          fullMarks: formData.fullMarks,
          passMarks: formData.passMarks,
          showDecimals: formData.showDecimals,
          rows: tableData
        });
      }

      setModal({ show: true, title: 'Success', message: 'Mark setup saved successfully!', type: 'success' });
    } catch (err) {
      setModal({ show: true, title: 'Error', message: err.message, type: 'danger' });
    } finally { setLoading(false); }
  };

  // Filter sections based on selected class
  const filteredSections = (assignedSections || [])
    .filter(as => {
      if (!formData.classId) return false;

      const selectedClass = classes.find(c => String(c.id) === String(formData.classId));
      if (!selectedClass) return false;

      const targetClassName = (selectedClass.name || '').toString().trim().toLowerCase();

      // Potential IDs from the assignment row
      const asClassId = as.class_id || as.classId;
      // Potential Class Names from the assignment row
      const asClassName = (as.className || as.class_name || as.name || '').toString().trim().toLowerCase();

      // ID Match
      const idMatch = asClassId && String(asClassId) === String(formData.classId);

      // Name Match (Strongest fallback for name-based lookup systems)
      const nameMatch = targetClassName && asClassName === targetClassName;

      return (idMatch || nameMatch) && (as.sectionName || as.name);
    })
    .map(as => ({
      value: as.section_id || as.id,
      label: as.sectionName || as.name || 'Unnamed Section'
    }));

  // Auto-Sum Logic: Calculate totals whenever table data or autoSum toggle changes
  useEffect(() => {
    if (formData.autoSum && tableData.length > 0) {
      const totalFull = tableData.reduce((acc, row) => {
        if (!row.include) return acc;
        return acc + (parseFloat(row.full_th) || 0) + (parseFloat(row.full_pr) || 0);
      }, 0);

      const totalPass = tableData.reduce((acc, row) => {
        if (!row.include) return acc;
        return acc + (parseFloat(row.pass_th) || 0) + (parseFloat(row.pass_pr) || 0);
      }, 0);

      setFormData(prev => ({
        ...prev,
        fullMarks: formData.showDecimals ? totalFull.toFixed(2) : Math.round(totalFull).toString(),
        passMarks: formData.showDecimals ? totalPass.toFixed(2) : Math.round(totalPass).toString()
      }));
    }
  }, [formData.autoSum, formData.showDecimals, tableData]);

  const toggleDecimals = () => {
    const nextValue = !formData.showDecimals;
    setFormData(prev => ({ ...prev, showDecimals: nextValue }));

    // Auto-reformat existing table data marks
    setTableData(prev => prev.map(row => ({
      ...row,
      full_th: nextValue ? (parseFloat(row.full_th) || 0).toFixed(2) : Math.round(parseFloat(row.full_th) || 0).toString(),
      full_pr: nextValue ? (parseFloat(row.full_pr) || 0).toFixed(2) : Math.round(parseFloat(row.full_pr) || 0).toString(),
      pass_th: nextValue ? (parseFloat(row.pass_th) || 0).toFixed(2) : Math.round(parseFloat(row.pass_th) || 0).toString(),
      pass_pr: nextValue ? (parseFloat(row.pass_pr) || 0).toFixed(2) : Math.round(parseFloat(row.pass_pr) || 0).toString(),
    })));
  };

  const handleReset = () => {
    setFormData({
      classId: '',
      sectionId: '',
      examId: '',
      autoSum: false,
      fullMarks: '0',
      passMarks: '0',
      showDecimals: true,
      copyToClass: '',
      copyToSection: ''
    });
    setTableData([]);
  };

  const handleTableChange = (index, field, value) => {
    const updated = [...tableData];
    updated[index][field] = value;
    setTableData(updated);
  };

  const handleBulkChange = (field, value) => {
    const updated = tableData.map(row => {
      // Only apply to enabled fields (e.g. don't apply bulk PR to theory-only subs)
      const isTHField = field.endsWith('_th') || field === 'obtain_th';
      const isPRField = field.endsWith('_pr') || field === 'obtain_pr';

      if (isTHField && !row.has_th) return row;
      if (isPRField && !row.has_pr) return row;

      return { ...row, [field]: value };
    });
    setTableData(updated);
  };

  return (
    <div className="tab-content animate-fadeIn" style={{ padding: 0 }}>
      {/* Configuration Form */}
      <div style={{ marginBottom: 0, background: '#fff' }}>
        {/* Row 1: Core Selection */}
        <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', alignItems: 'flex-end', marginBottom: 8 }}>
          <div className="form-group" style={{ margin: 0, width: 200, flex: 'none' }}>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: '#475569', marginBottom: '8px' }}>Class <span className="req">*</span></label>
            <SearchableSelect
              value={formData.classId}
              options={classes.map(c => ({ value: c.id, label: c.name }))}
              placeholder="Select Class"
              onChange={(val) => setFormData({ ...formData, classId: val, sectionId: '', copyToSection: '' })}
              menuPortalTarget={document.body}
            />
          </div>

          {/* Section — only when sectionWise is ON */}
          {sectionWiseOn && (
            <div className="form-group" style={{ margin: 0, width: 190, flex: 'none' }}>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: '#475569', marginBottom: '8px' }}>
                Section
                <span style={{ fontSize: '10px', color: '#3b82f6', marginLeft: 6, fontWeight: 500 }}>SectionWise</span>
              </label>
              <SearchableSelect
                value={formData.sectionId}
                options={(assignedSections || [])
                  .filter(as => String(as.class_id || as.classId) === String(formData.classId))
                  .map(as => ({ value: String(as.section_id || as.id), label: as.sectionName || as.name }))}
                placeholder="Select Section"
                onChange={(val) => setFormData({ ...formData, sectionId: val })}
                menuPortalTarget={document.body}
                disabled={!formData.classId}
              />
            </div>
          )}

          <div className="form-group" style={{ margin: 0, width: 200, flex: 'none' }}>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: '#475569', marginBottom: '8px' }}>Exam Type <span className="req">*</span></label>
            <SearchableSelect
              value={formData.examId}
              options={examOptions}
              placeholder="Select Exam Type"
              onChange={(val) => setFormData({ ...formData, examId: val })}
              menuPortalTarget={document.body}
            />
          </div>

          <div className="form-group" style={{ margin: 0, width: 120, flex: 'none' }}>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: '#475569', marginBottom: '8px' }}>Full Marks</label>
            <input
              type="number"
              value={formData.fullMarks}
              onChange={(e) => setFormData({ ...formData, fullMarks: e.target.value })}
              readOnly={formData.autoSum}
              className={formData.autoSum ? "disabled" : ""}
              style={{ ...inputStyle, background: formData.autoSum ? '#f4f6f9' : '#fff' }}
            />
          </div>

          <div className="form-group" style={{ margin: 0, width: 120, flex: 'none' }}>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: '#475569', marginBottom: '8px' }}>Pass Marks</label>
            <input
              type="number"
              value={formData.passMarks}
              onChange={(e) => setFormData({ ...formData, passMarks: e.target.value })}
              readOnly={formData.autoSum}
              className={formData.autoSum ? "disabled" : ""}
              style={{ ...inputStyle, background: formData.autoSum ? '#f4f6f9' : '#fff' }}
            />
          </div>

          <div className="form-group" style={{ margin: 0, width: 190, flex: 'none' }}>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: '#475569', marginBottom: '8px' }}>Copy To Class</label>
            <SearchableSelect
              value={formData.copyToClass}
              options={classes.map(c => ({ value: c.id, label: c.name }))}
              placeholder="Select Target Class"
              onChange={(val) => setFormData({ ...formData, copyToClass: val, copyToSection: '' })}
              menuPortalTarget={document.body}
            />
          </div>

          {/* Copy To Section — only when sectionWise is ON and a copy class is chosen */}
          {sectionWiseOn && formData.copyToClass && (
            <div className="form-group" style={{ margin: 0, width: 190, flex: 'none' }}>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: '#475569', marginBottom: '8px' }}>
                Copy To Section
                <span style={{ fontSize: '10px', color: '#3b82f6', marginLeft: 6, fontWeight: 500 }}>SectionWise</span>
              </label>
              <SearchableSelect
                value={formData.copyToSection}
                options={(assignedSections || [])
                  .filter(as => String(as.class_id || as.classId) === String(formData.copyToClass))
                  .map(as => ({ value: String(as.section_id || as.id), label: as.sectionName || as.name }))}
                placeholder="Select Section"
                onChange={(val) => setFormData({ ...formData, copyToSection: val })}
                menuPortalTarget={document.body}
              />
            </div>
          )}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '16px' }}>
          <div style={{ display: 'flex', gap: '20px' }}>
            <div
              className="form-check"
              style={{ marginBottom: 0, cursor: 'pointer' }}
              onClick={() => setFormData({ ...formData, autoSum: !formData.autoSum })}
            >
              <input type="checkbox" checked={formData.autoSum} readOnly />
              <label style={{ fontSize: '13px', fontWeight: '500', cursor: 'pointer' }}>Auto Sum Full/Pass Marks</label>
            </div>

            <div
              className="form-check"
              style={{ marginBottom: 0, cursor: 'pointer' }}
              onClick={toggleDecimals}
            >
              <input type="checkbox" checked={formData.showDecimals} readOnly />
              <label style={{ fontSize: '13px', fontWeight: '500', cursor: 'pointer' }}>Include .00 Decimals</label>
            </div>
          </div>

          <div style={{ flex: 1, display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
            <button 
              type="button" 
              onClick={handleReset}
              style={{
                height: '34px',
                padding: '0px 24px',
                backgroundColor: 'rgb(230 230 230)',
                color: 'rgb(0 0 0)',
                border: '1px solid rgb(203, 213, 225)',
                borderRadius: '2px',
                cursor: 'pointer',
                fontWeight: '500',
                minWidth: '100px'
              }}
            >
              Reset
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={loading}
              style={{
                height: '34px',
                padding: '0px 24px',
                backgroundColor: 'var(--primary)',
                color: '#fff',
                border: 'none',
                borderRadius: '2px',
                cursor: 'pointer',
                fontWeight: '500',
                minWidth: '100px'
              }}
            >
              {loading ? 'Saving...' : 'Save'}
            </button>
          </div>
        </div>
      </div>

      {/* Complex Setup Table */}
      <div className="marks-setup-grid-container" style={{ padding: '6px 0 0', marginTop: 6 }}>
        <div 
          style={{ overflowY: 'auto', maxHeight: 'calc(100vh - 260px)', border: '1.5px solid #c8c8d9', borderRadius: '4px', background: '#fff' }}
        >
          <table className="setup-grid" style={{ width: '100%', borderCollapse: 'separate', borderSpacing: 0, minWidth: '1000px' }}>
            <thead style={{ position: 'sticky', top: 0, zIndex: 10, boxShadow: '0 2px 4px rgba(0,0,0,0.08)' }}>
              <tr>
                <th rowSpan={3} style={{ ...headerStyle, ...stickyColumnStyle, background: '#f1f5f9', height: '95px', zIndex: 11 }}>SUBJECT NAME</th>
                <th colSpan={2} style={{ ...headerStyle, width: '150px', minWidth: '150px' }}>CREDIT HOUR</th>
                <th colSpan={2} style={{ ...headerStyle, width: '150px', minWidth: '150px' }}>FULL MARKS</th>
                <th colSpan={2} style={{ ...headerStyle, width: '150px', minWidth: '150px' }}>PASS MARKS</th>
                <th rowSpan={3} style={headerStyle}>INCLUDE</th>
                <th colSpan={2} style={headerStyle}>OBTAIN MARK</th>
                <th colSpan={2} style={headerStyle}>SUBJECT TYPE</th>
              </tr>
              <tr>
                <th style={{ ...subHeaderStyle, width: '75px', minWidth: '75px' }}>TH</th>
                <th style={{ ...subHeaderStyle, width: '75px', minWidth: '75px' }}>PR</th>
                <th style={{ ...subHeaderStyle, width: '75px', minWidth: '75px' }}>TH</th>
                <th style={{ ...subHeaderStyle, width: '75px', minWidth: '75px' }}>PR</th>
                <th style={{ ...subHeaderStyle, width: '75px', minWidth: '75px' }}>TH</th>
                <th style={{ ...subHeaderStyle, width: '75px', minWidth: '75px' }}>PR</th>
                <th style={subHeaderStyle}>TH</th>
                <th style={subHeaderStyle}>PR</th>
                <th rowSpan={2} style={subHeaderStyle}>MAJOR</th>
                <th rowSpan={2} style={subHeaderStyle}>MINOR</th>
              </tr>
              <tr style={{ background: '#f8fafc' }}>
                <td style={inputCellStyle}><input type="text" style={bulkInputStyle} onChange={(e) => handleBulkChange('credit_th', e.target.value)} /></td>
                <td style={inputCellStyle}><input type="text" style={bulkInputStyle} onChange={(e) => handleBulkChange('credit_pr', e.target.value)} /></td>
                <td style={inputCellStyle}><input type="text" style={bulkInputStyle} onChange={(e) => handleBulkChange('full_th', e.target.value)} /></td>
                <td style={inputCellStyle}><input type="text" style={bulkInputStyle} onChange={(e) => handleBulkChange('full_pr', e.target.value)} /></td>
                <td style={inputCellStyle}><input type="text" style={bulkInputStyle} onChange={(e) => handleBulkChange('pass_th', e.target.value)} /></td>
                <td style={inputCellStyle}><input type="text" style={bulkInputStyle} onChange={(e) => handleBulkChange('pass_pr', e.target.value)} /></td>
                <td style={inputCellStyle}>
                  <select style={bulkSelectStyle} onChange={(e) => handleBulkChange('obtain_th', e.target.value)}>
                    <option value="INPUT">INPUT</option>
                    <option value="GRAD">GRAD</option>
                  </select>
                </td>
                <td style={inputCellStyle}>
                  <select style={bulkSelectStyle} onChange={(e) => handleBulkChange('obtain_pr', e.target.value)}>
                    <option value="INPUT">INPUT</option>
                    <option value="GRAD">GRAD</option>
                  </select>
                </td>
              </tr>
            </thead>
            <tbody>
              {tableData.length > 0 ? tableData.map((row, idx) => (
                <tr key={idx} style={{ background: idx % 2 === 0 ? '#fff' : '#f8fafc' }}>
                  <td style={{ ...stickyColumnStyle, ...cellStyle, borderBottom: '2px solid rgb(206, 206, 206)' }}>
                    {row.subject_name}
                  </td>
                  <td style={cellStyle}>
                    <input type="text" value={row.credit_th} onChange={(e) => handleTableChange(idx, 'credit_th', e.target.value)}
                      style={row.has_th ? gridInputStyle : disabledInputStyle} disabled={!row.has_th} />
                  </td>
                  <td style={cellStyle}>
                    <input type="text" value={row.credit_pr} onChange={(e) => handleTableChange(idx, 'credit_pr', e.target.value)}
                      style={row.has_pr ? gridInputStyle : disabledInputStyle} disabled={!row.has_pr} />
                  </td>
                  <td style={cellStyle}>
                    <input type="text" value={row.full_th} onChange={(e) => handleTableChange(idx, 'full_th', e.target.value)}
                      style={row.has_th ? gridInputStyle : disabledInputStyle} disabled={!row.has_th} />
                  </td>
                  <td style={cellStyle}>
                    <input type="text" value={row.full_pr} onChange={(e) => handleTableChange(idx, 'full_pr', e.target.value)}
                      style={row.has_pr ? gridInputStyle : disabledInputStyle} disabled={!row.has_pr} />
                  </td>
                  <td style={cellStyle}>
                    <input type="text" value={row.pass_th} onChange={(e) => handleTableChange(idx, 'pass_th', e.target.value)}
                      style={row.has_th ? gridInputStyle : disabledInputStyle} disabled={!row.has_th} />
                  </td>
                  <td style={cellStyle}>
                    <input type="text" value={row.pass_pr} onChange={(e) => handleTableChange(idx, 'pass_pr', e.target.value)}
                      style={row.has_pr ? gridInputStyle : disabledInputStyle} disabled={!row.has_pr} />
                  </td>
                  <td style={{ ...cellStyle, textAlign: 'center' }}>
                    <div style={checkboxContainerStyle} onClick={() => handleTableChange(idx, 'include', !row.include)}>
                      <div style={customCheckboxStyle(row.include)}>
                        {row.include && <div style={checkMarkStyle}></div>}
                      </div>
                    </div>
                  </td>
                  <td style={cellStyle}>
                    <select value={row.obtain_th} onChange={(e) => handleTableChange(idx, 'obtain_th', e.target.value)}
                      style={row.has_th ? gridSelectStyle : disabledSelectStyle} disabled={!row.has_th}>
                      <option value="INPUT">INPUT</option>
                      <option value="GRAD">GRAD</option>
                    </select>
                  </td>
                  <td style={cellStyle}>
                    <select value={row.obtain_pr} onChange={(e) => handleTableChange(idx, 'obtain_pr', e.target.value)}
                      style={row.has_pr ? gridSelectStyle : disabledSelectStyle} disabled={!row.has_pr}>
                      <option value="INPUT">INPUT</option>
                      <option value="GRAD">GRAD</option>
                    </select>
                  </td>
                  <td style={{ ...cellStyle, textAlign: 'center' }}>
                    <input type="radio" name={`type-${idx}`} checked={row.type === 'MAJOR'} onChange={() => handleTableChange(idx, 'type', 'MAJOR')} style={radioStyle} />
                  </td>
                  <td style={{ ...cellStyle, textAlign: 'center' }}>
                    <input type="radio" name={`type-${idx}`} checked={row.type === 'MINOR'} onChange={() => handleTableChange(idx, 'type', 'MINOR')} style={radioStyle} />
                  </td>
                </tr>
              )) : (
                <tr>
                  <td colSpan={12} style={{ padding: '40px', textAlign: 'center', color: '#64748b', fontSize: '14px' }}>
                    Select Class and Section to load subjects
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      <AlertModal
        show={modal.show}
        title={modal.title}
        message={modal.message}
        type={modal.type}
        onClose={() => setModal({ ...modal, show: false })}
      />
    </div>
  );
};

// --- Styles (Matched to ClassWiseMarksTab Specs) ---
const labelStyle = {
  display: 'block',
  fontSize: '13px',
  color: '#64748b',
  marginBottom: '6px',
  fontWeight: '500'
};

const inputStyle = {
  width: '100%',
  height: '34px',
  border: '1px solid #cbd5e1',
  borderRadius: '2px',
  padding: '0 10px',
  fontSize: '13px',
  color: '#334155',
  outline: 'none'
};

const btnResetStyle = {
  height: '34px',
  padding: '0px 24px',
  backgroundColor: 'rgb(230, 230, 230)',
  color: 'rgb(0, 0, 0)',
  border: '1px solid rgb(203, 213, 225)',
  borderRadius: '2px',
  cursor: 'pointer',
  fontWeight: '500',
  minWidth: '100px'
};

const btnSaveStyle = {
  height: '34px',
  padding: '0px 24px',
  backgroundColor: 'var(--primary)',
  color: '#fff',
  border: 'none',
  borderRadius: '2px',
  cursor: 'pointer',
  fontWeight: '500',
  minWidth: '100px'
};

const headerStyle = {
  background: '#f1f5f9',
  padding: '10px 8px',
  border: '1.5px solid #c8c8d9',
  color: '#475569',
  fontSize: '12px',
  fontWeight: '500',
  textAlign: 'center',
  whiteSpace: 'nowrap',
  position: 'sticky',
  top: 0,
  zIndex: 10
};

const subHeaderStyle = {
  background: '#f1f5f9',
  padding: '10px 8px',
  border: '1.5px solid #c8c8d9',
  color: '#475569',
  fontSize: '12px',
  fontWeight: '500',
  textAlign: 'center',
  position: 'sticky',
  top: '41px',
  zIndex: 10
};

const stickyColumnStyle = {
  position: 'sticky',
  left: 0,
  background: '#FFFFFF',
  zIndex: 5,
  width: '280px',
  minWidth: '280px',
  maxWidth: '280px',
  borderRight: '1.5px solid #c8c8d9',
  borderBottom: '1.5px solid #c8c8d9',
  fontSize: '13px',
  padding: '12px 16px',
  color: '#334155',
  fontWeight: '600'
};

const cellStyle = {
  padding: '8px 12px',
  border: '1.5px solid #c8c8d9',
  fontSize: '13px',
  color: '#334155',
  fontWeight: '500',
  height: '50px'
};

const inputCellStyle = {
  padding: '4px 8px',
  border: '1.5px solid #c8c8d9',
  textAlign: 'center',
  background: '#f8fafc'
};

const gridInputStyle = {
  width: '100%',
  padding: '0 8px',
  border: '1px solid #cbd5e1',
  borderRadius: '2px',
  textAlign: 'center',
  fontSize: '13px',
  height: '28px',
  color: '#334155',
  outline: 'none'
};

const bulkInputStyle = {
  width: '100%',
  padding: '0 8px',
  border: '1px solid #cbd5e1',
  borderRadius: '2px',
  background: '#fff',
  textAlign: 'center',
  fontSize: '12px',
  height: '24px',
  outline: 'none'
};

const gridSelectStyle = {
  width: '100%',
  padding: '0 4px',
  border: '1px solid #cbd5e1',
  borderRadius: '2px',
  fontSize: '13px',
  background: '#fff',
  height: '28px',
  cursor: 'pointer',
  color: '#334155',
  outline: 'none'
};

const bulkSelectStyle = {
  width: '100%',
  padding: '0 4px',
  border: '1px solid #cbd5e1',
  borderRadius: '2px',
  fontSize: '12px',
  background: '#fff',
  height: '24px',
  outline: 'none'
};

const disabledInputStyle = { ...gridInputStyle, background: '#f8fafc', cursor: 'not-allowed', color: '#94a3b8', border: '1px solid #e2e8f0' };
const disabledSelectStyle = { ...gridSelectStyle, background: '#f8fafc', cursor: 'not-allowed', color: '#94a3b8', border: '1px solid #e2e8f0' };

const radioStyle = { width: '16px', height: '16px', cursor: 'pointer', accentColor: 'var(--primary)' };

const checkboxContainerStyle = { display: 'flex', justifyContent: 'center', alignItems: 'center', cursor: 'pointer', userSelect: 'none' };
const customCheckboxStyle = (checked) => ({
  width: '18px', height: '18px', border: checked ? '2.5px solid var(--primary)' : '2px solid #cbd5e1', borderRadius: '3px',
  background: checked ? 'var(--primary)' : '#fff', display: 'flex', justifyContent: 'center', alignItems: 'center', transition: 'all 0.15s ease', position: 'relative'
});
const checkMarkStyle = { width: '4px', height: '8px', border: 'solid white', borderWidth: '0 2px 2px 0', transform: 'rotate(45deg)', marginBottom: '2px' };

export default MarksSetupTab;
