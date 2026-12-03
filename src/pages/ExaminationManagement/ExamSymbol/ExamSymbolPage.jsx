import React, { useState, useEffect, useMemo } from 'react';
import usePageRefresh from "@/hooks/usePageRefresh";
import apiClient from '@/utils/apiClient';
import SearchableSelect from '@/components/SearchableSelect';
import AlertModal from '@/components/AlertModal';
import { Save, RefreshCw } from 'lucide-react';
import Button from '@/components/ui/Button';

const ExamSymbolPage = () => {
  const [classes, setClasses] = useState([]);
  const [sections, setSections] = useState([]);
  const [students, setStudents] = useState([]);
  
  const [classId, setClassId] = useState('');
  const [sectionId, setSectionId] = useState('');
  
  const [prefix, setPrefix] = useState('');
  const [startingNumber, setStartingNumber] = useState('1');
  
  const [symbolData, setSymbolData] = useState({});
  const [saving, setSaving] = useState(false);
  const [alert, setAlert] = useState({ show: false, title: '', message: '', type: 'success' });

  // Load initial data
  const fetchData = async () => {
    try {
      const [clsData, secData, allStudents] = await Promise.all([
        apiClient.get('/api/classes'),
        apiClient.get('/api/sections'),
        apiClient.get('/api/students')
      ]);
      
      if (Array.isArray(clsData)) setClasses(clsData);
      if (Array.isArray(secData)) setSections(secData);
      if (Array.isArray(allStudents)) {
        setStudents(allStudents);
        
        // Initialize local state with existing symbol numbers
        const initialData = {};
        allStudents.forEach(st => {
          initialData[st.id] = st.symbol_no || '';
        });
        setSymbolData(initialData);
      }
    } catch (err) {
      console.error("Failed to fetch initial data", err);
    }
  };

  usePageRefresh(fetchData, []);

  // Filter students based on selection
  const filteredStudents = useMemo(() => {
    if (!classId) return [];
    return students
      .filter(s => String(s.class_id) === String(classId) && (!sectionId || String(s.section_id) === String(sectionId)))
      .sort((a, b) => {
        const rA = parseInt(a.roll_no) || 0;
        const rB = parseInt(b.roll_no) || 0;
        return rA - rB;
      });
  }, [students, classId, sectionId]);

  const normalizeSymbol = (value) => String(value || '').trim().toLowerCase();

  const getDuplicateSymbols = (data) => {
    const seen = new Set();
    const duplicates = new Set();
    Object.values(data).forEach(value => {
      const symbol = normalizeSymbol(value);
      if (!symbol) return;
      if (seen.has(symbol)) duplicates.add(symbol);
      seen.add(symbol);
    });
    return duplicates;
  };

  const handleGenerate = () => {
    if (filteredStudents.length === 0) {
      setAlert({ show: true, title: 'Warning', message: 'No students found to generate symbol numbers.', type: 'warning' });
      return;
    }
    
    let currentNum = parseInt(startingNumber) || 1;
    const newData = { ...symbolData };
    
    filteredStudents.forEach(st => {
      newData[st.id] = `${prefix}${currentNum}`;
      currentNum++;
    });

    const duplicateSymbols = getDuplicateSymbols(newData);
    if (duplicateSymbols.size > 0) {
      setAlert({ show: true, title: 'Duplicate Symbol Number', message: 'The generated symbol numbers already exist for another student. Please change the prefix or starting number.', type: 'warning' });
      return;
    }
    
    setSymbolData(newData);
  };

  const handleSymbolChange = (studentId, value) => {
    const nextData = { ...symbolData, [studentId]: value };
    const normalizedValue = normalizeSymbol(value);
    const isDuplicate = normalizedValue && Object.entries(nextData).some(([id, symbol]) => (
      id !== String(studentId) && normalizeSymbol(symbol) === normalizedValue
    ));

    if (isDuplicate) {
      setAlert({ show: true, title: 'Duplicate Symbol Number', message: 'This symbol number is already assigned to another student.', type: 'warning' });
      return;
    }
    setSymbolData(nextData);
  };

  const handleResetSymbols = () => {
    const resetData = { ...symbolData };
    filteredStudents.forEach(st => { resetData[st.id] = ''; });
    setSymbolData(resetData);
  };

  const handleSave = async () => {
    if (filteredStudents.length === 0) return;

    const duplicateSymbols = getDuplicateSymbols(symbolData);
    if (duplicateSymbols.size > 0) {
      setAlert({ show: true, title: 'Duplicate Symbol Number', message: 'Each symbol number must be unique across all students before saving.', type: 'danger' });
      return;
    }
    setSaving(true);
    
    // Prepare bulk payload
    const payload = filteredStudents.map(st => ({
      id: st.id,
      symbol_no: symbolData[st.id]
    }));

    try {
      await apiClient.post('/api/students/bulk-symbol', { students: payload });
      window.dispatchEvent(new Event('erp_data_changed'));
      setAlert({ show: true, title: 'Success', message: 'Symbol numbers saved successfully!', type: 'success' });
      // Update local students array to reflect saved state
      setStudents(prev => prev.map(st => {
        const updated = payload.find(p => p.id === st.id);
        return updated ? { ...st, symbol_no: updated.symbol_no } : st;
      }));
    } catch (err) {
      console.error(err);
      setAlert({ show: true, title: 'Error', message: err.message, type: 'danger' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="module-container exam-symbol-page" style={{ padding: 'var(--page-padding)' }}>
      <div style={{ marginBottom: '24px' }}>
        {/* Filters */}
        <div className="form-row" style={{ display: 'flex', gap: '20px', marginBottom: '20px', alignItems: 'flex-end' }}>
          <div className="form-group" style={{ flex: 1, maxWidth: '250px' }}>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: '#475569', marginBottom: '8px' }}>Class <span className="req">*</span></label>
            <SearchableSelect 
              options={classes.map(c => ({ value: String(c.id), label: c.name }))}
              value={classId} 
              onChange={setClassId}
              placeholder="Select Class"
              menuPortalTarget={document.body}
            />
          </div>
          <div className="form-group" style={{ flex: 1, maxWidth: '250px' }}>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: '#475569', marginBottom: '8px' }}>Section</label>
            <SearchableSelect 
              options={sections.map(s => ({ value: String(s.id), label: s.name }))}
              value={sectionId} 
              onChange={setSectionId}
              placeholder="All Sections"
              menuPortalTarget={document.body}
            />
          </div>
        </div>

        {/* Auto Generation Bar */}
        <div style={{ borderTop: '1px solid #e2e8f0', padding: '18px 0 0', display: 'flex', gap: '15px', alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <div className="form-group" style={{ width: '150px' }}>
            <label style={{ fontSize: '12px', color: '#64748b' }}>Prefix (Optional)</label>
            <input type="text" className="form-control" value={prefix} onChange={e => setPrefix(e.target.value)} placeholder="e.g. 2083-" />
          </div>
          <div className="form-group" style={{ width: '150px' }}>
            <label style={{ fontSize: '12px', color: '#64748b' }}>Starting Number</label>
            <input type="number" className="form-control" value={startingNumber} onChange={e => setStartingNumber(e.target.value)} min="1" />
          </div>
          <Button variant="outline" style={{ display: 'flex', alignItems: 'center', gap: '8px', height: '36px' }} onClick={handleGenerate}>
            <RefreshCw size={14} /> Auto Generate
          </Button>
        </div>
      </div>

      {classId && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', gap: '16px', flexWrap: 'wrap' }}>
            <h4 style={{ margin: 0, fontSize: '14px', color: '#334155' }}>
              Student List ({filteredStudents.length})
            </h4>
            <div style={{ display: 'flex', gap: '8px' }}>
            <Button variant="outline" style={{ display: 'flex', alignItems: 'center', gap: '8px' }} onClick={handleResetSymbols} disabled={saving || filteredStudents.length === 0}>
              <RefreshCw size={15} /> Reset
            </Button>
            <Button variant="primary" style={{ display: 'flex', alignItems: 'center', gap: '8px' }} onClick={handleSave} disabled={saving || filteredStudents.length === 0}>
              <Save size={16} /> {saving ? 'Saving...' : 'Save Symbol Numbers'}
            </Button>
            </div>
          </div>

          <div className="data-table-wrap" style={{ padding: 0 }}>
            <div className="data-table-container" style={{ maxHeight: 'calc(100vh - 360px)' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th style={{ width: '70px', textAlign: 'center' }}>S.N.</th>
                  <th>STUDENT NAME</th>
                  <th style={{ width: '120px', textAlign: 'center' }}>ROLL NO.</th>
                  <th style={{ width: '280px' }}>SYMBOL NUMBER</th>
                </tr>
              </thead>
              <tbody>
                {filteredStudents.length > 0 ? (
                  filteredStudents.map((st, index) => (
                    <tr key={st.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ textAlign: 'center', color: '#64748b' }}>{index + 1}</td>
                      <td style={{ color: '#1e293b', fontWeight: '500' }}>
                        {st.first_name} {st.middle_name || ''} {st.last_name}
                      </td>
                      <td style={{ textAlign: 'center', color: '#64748b' }}>{st.roll_no}</td>
                      <td>
                        <input 
                          type="text" 
                          className="form-control" 
                          value={symbolData[st.id] || ''} 
                          onChange={(e) => handleSymbolChange(st.id, e.target.value)}
                          placeholder="Enter symbol number"
                          aria-label={`Symbol number for ${st.first_name} ${st.last_name}`}
                          style={{ width: '100%', height: '34px', border: '1px solid #cbd5e1', borderRadius: '4px', padding: '0 10px' }}
                        />
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="4" style={{ padding: '30px', textAlign: 'center', color: '#94a3b8' }}>
                      No students found for the selected criteria.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            </div>
          </div>
        </div>
      )}

      <AlertModal 
        show={alert.show} 
        title={alert.title} 
        message={alert.message} 
        type={alert.type} 
        onClose={() => setAlert({ ...alert, show: false })} 
      />
    </div>
  );
};

export default ExamSymbolPage;
