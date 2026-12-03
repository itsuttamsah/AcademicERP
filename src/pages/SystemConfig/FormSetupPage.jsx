import React, { useState, useEffect, useMemo } from 'react';
import API_URL from '../../config/api';
import AlertModal from '../../components/AlertModal';
import SearchableSelect from '../../components/SearchableSelect';
import { Search } from 'lucide-react';
import Button from '../../components/ui/Button';
import { Spinner } from '../../components/ui/Spinner';

// Matches the exact toggle design from Exam Setup > General Configuration
const ToggleSwitch = ({ value, onChange }) => (
  <div
    onClick={onChange}
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      borderRadius: '20px',
      width: '62px',
      height: '28px',
      position: 'relative',
      flexShrink: 0,
      background: value ? 'var(--primary)' : '#cbd5e1',
      cursor: 'pointer',
      transition: 'background 0.3s'
    }}
  >
    <div style={{
      position: 'absolute',
      width: '22px',
      height: '22px',
      background: '#fff',
      borderRadius: '50%',
      boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
      left: value ? '36px' : '4px',
      transition: 'left 0.3s'
    }} />
    <span style={{
      fontSize: '10px',
      fontWeight: '900',
      position: 'absolute',
      color: value ? '#fff' : '#64748b',
      left: value ? '8px' : '30px',
      userSelect: 'none',
      letterSpacing: '0.5px'
    }}>
      {value ? 'YES' : 'NO'}
    </span>
  </div>
);

const FormSetupPage = () => {
  const [data, setData] = useState({ fields: {}, _sections: {} });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState(''); // Always empty for global headed view
  const [searchTerm, setSearchTerm] = useState('');
  const [activeForm, setActiveForm] = useState('');
  const [alert, setAlert] = useState({ show: false, title: '', message: '', type: 'info' });

  const sectionNames = useMemo(() => {
    const names = [...new Set(Object.values(data.fields).map(f => f.section))];
    return names.filter(n => n); // Filter empty
  }, [data.fields]);

  const currentFields = useMemo(() => {
    return Object.keys(data.fields)
      .filter(key => !activeTab || data.fields[key].section === activeTab)
      .filter(key => {
        const match = key.toLowerCase().includes(searchTerm.toLowerCase()) || 
                      (data.fields[key].label_en || '').toLowerCase().includes(searchTerm.toLowerCase());
        return match;
      })
      .sort((a, b) => {
        // Sort by section first if viewing all, then by order_no
        if (!activeTab) {
          const secA = data.fields[a].section || '';
          const secB = data.fields[b].section || '';
          if (secA !== secB) return secA.localeCompare(secB);
        }
        return (data.fields[a].order_no || 0) - (data.fields[b].order_no || 0);
      });
  }, [data.fields, activeTab, searchTerm]);

  useEffect(() => {
    fetchConfig();
  }, [activeForm]);

  const fetchConfig = async () => {
    if (!activeForm) return;
    setLoading(true);
    setError(null);
    try {
      const token = localStorage.getItem('erp_token');
      const res = await fetch(`${API_URL}/api/config/form/${activeForm}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const result = await res.json();
        
        // Populate sections metadata locally
        const sections = {};
        if (result.fields) {
          Object.values(result.fields).forEach(f => {
            if (f.section && !sections[f.section]) {
              sections[f.section] = { allow_edit_tab: true };
            }
          });
        }

        setData({
          fields: result.fields || {},
          _sections: sections
        });
      } else {
        setError(`Server returned error ${res.status}`);
      }
    } catch (err) {
      setError("Failed to connect to configuration server.");
    } finally {
      setLoading(false);
    }
  };

  const handleFieldChange = (fieldKey, property, value) => {
    setData(prev => ({
      ...prev,
      fields: {
        ...prev.fields,
        [fieldKey]: { ...prev.fields[fieldKey], [property]: value }
      }
    }));
  };

  const handleSectionMetaChange = (sectionName, property, value) => {
    setData(prev => ({
      ...prev,
      _sections: {
        ...prev._sections,
        [sectionName]: { ...prev._sections[sectionName], [property]: value }
      }
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const token = localStorage.getItem('erp_token');
      if (!token) {
        setAlert({ show: true, title: 'Authentication Error', message: 'You are not logged in. Please login and try again.', type: 'danger' });
        setSaving(false);
        return;
      }

      // Convert fields object to array of field items expected by SEMS backend PUT endpoint
      const fieldsArray = Object.entries(data.fields).map(([key, value]) => ({
        field_key: key,
        is_visible: value.is_visible,
        is_mandatory: value.is_mandatory,
        label_en: value.label_en,
        section: value.section,
        order_no: value.order_no || 0,
        can_edit: value.can_edit !== false
      }));
      
      const res = await fetch(`${API_URL}/api/config/form/${activeForm}`, {
        method: 'PUT',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}` 
        },
        body: JSON.stringify({ fields: fieldsArray })
      });

      if (res.ok) {
        setAlert({ show: true, title: 'Success', message: 'Configuration saved successfully.', type: 'success' });
      } else {
        const errorData = await res.json().catch(() => ({}));
        setAlert({ 
          show: true, 
          title: 'Save Failed', 
          message: errorData.error || `Server responded with ${res.status}: ${res.statusText}`, 
          type: 'danger' 
        });
      }
    } catch (err) {
      setAlert({ show: true, title: 'Network/Logic Error', message: `An unexpected error occurred: ${err.message}`, type: 'danger' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) return (
    <Spinner container size="lg" text="Loading System Configuration..." />
  );

  return (
    <div className="setup-modern-container">
      {/* HEADER: SELECT FORM & SEARCH */}
      <div className="setup-controls-row">
        <div className="selector-group">
          <label className="selector-label" style={{ fontSize: '12px', fontWeight: '600', color: '#475569', textTransform: 'uppercase', letterSpacing: '0.4px', marginBottom: '6px', display: 'block' }}>Select Form to Configure</label>
          <div style={{ width: '260px' }}>
            <SearchableSelect
              options={[
                { value: 'student_admission',   label: 'Student Admission' },
                { value: 'teacher_registration', label: 'Teacher Registration' },
                { value: 'billing_setup',        label: 'Billing & Fees' },
              ]}
              value={activeForm}
              onChange={setActiveForm}
              placeholder="-- Select Form --"
            />
          </div>
        </div>

        {activeForm && (
          <div className="tbl-search" style={{ position: 'relative' }}>
            <input
              type="text"
              placeholder="Search Fields"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{ padding: '8px 35px 8px 12px', border: '1px solid #cbd5e1', borderRadius: '4px', fontSize: '14px', outline: 'none', width: '220px' }}
            />
            <div className="tbl-search-icon" style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', color: '#64748b' }}>
              <Search size={16} />
            </div>
          </div>
        )}
      </div>

      {/* MAIN CONTENT AREA */}
      <main className="setup-main-content">
        {!activeForm ? (
          <div className="empty-state" style={{ padding: '80px 20px', textAlign: 'center', background: '#f8fafc', borderRadius: '6px', border: '1px dashed #cbd5e1' }}>
            <h2 style={{ fontSize: '18px', fontWeight: '600', color: '#475569', marginBottom: '8px' }}>No Form Selected</h2>
            <p style={{ color: '#94a3b8', fontSize: '14px' }}>Please select a form from the dropdown to begin configuration.</p>
          </div>
        ) : (
          <div className="setup-grid-container">
            <div className="setup-grid-head">
              <div className="col-name">FIELDS NAME</div>
              <div className="col-order">ORDER NO.</div>
              <div className="col-pill">INCLUDE</div>
              <div className="col-check">REQUIRED</div>
              <div className="col-check">CAN EDIT</div>
            </div>

            <div className="setup-grid-body">
              {(() => {
                let lastSection = null;
                return currentFields.map(key => {
                  const field = data.fields[key];
                  const sectionHeader = lastSection !== field.section ? (
                    <div key={`header-${field.section}`} className="setup-grid-section-header">
                      <div className="section-header-title">{field.section}</div>
                      <div className="section-header-meta">
                        <label className="checkbox-container">
                          <input 
                            type="checkbox" 
                            checked={data._sections[field.section]?.allow_edit_tab || false} 
                            onChange={e => handleSectionMetaChange(field.section, 'allow_edit_tab', e.target.checked)}
                          />
                          <span className="checkmark"></span>
                          Allow Edit Tab
                        </label>
                      </div>
                    </div>
                  ) : null;
                  
                  lastSection = field.section;
                  
                  return (
                    <React.Fragment key={key}>
                      {sectionHeader}
                      <div className="setup-grid-row">
                        <div className="col-name">
                          <input 
                            type="text" 
                            className="field-name-input"
                            value={field.label_en || ''} 
                            onChange={e => handleFieldChange(key, 'label_en', e.target.value)}
                          />
                        </div>
                        <div className="col-order">
                          <input 
                            type="number" 
                            className="order-input"
                            value={field.order_no || 0}
                            onChange={e => handleFieldChange(key, 'order_no', parseInt(e.target.value) || 0)}
                          />
                        </div>
                        <div className="col-pill" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <ToggleSwitch
                            value={!!field.is_visible}
                            onChange={() => {
                              if (activeForm === 'teacher_registration' && (key === 'teacher_id' || key === 'first_name' || key === 'last_name')) {
                                setAlert({ show: true, title: 'Protected Field', message: 'Employee Id and Names are critical system fields and cannot be hidden.', type: 'warning' });
                                return;
                              }
                              handleFieldChange(key, 'is_visible', !field.is_visible);
                            }}
                          />
                        </div>
                        <div className="col-check">
                          <label className="checkbox-container center">
                            <input 
                              type="checkbox" 
                              checked={field.is_mandatory} 
                              onChange={e => handleFieldChange(key, 'is_mandatory', e.target.checked)}
                            />
                            <span className="checkmark"></span>
                          </label>
                        </div>
                        <div className="col-check">
                          <label className="checkbox-container center">
                            <input 
                              type="checkbox" 
                              checked={field.can_edit} 
                              onChange={e => handleFieldChange(key, 'can_edit', e.target.checked)}
                            />
                            <span className="checkmark"></span>
                          </label>
                        </div>
                      </div>
                    </React.Fragment>
                  );
                });
              })()}
            </div>

            {/* FOOTER: CENTERED BUTTONS */}
            <footer className="setup-footer-bar">
              <Button variant="outline" onClick={fetchConfig} disabled={saving}>
                Reset
              </Button>
              <Button variant="primary" onClick={handleSave} disabled={saving}>
                {saving ? 'Saving...' : 'Save Configuration'}
              </Button>
            </footer>
          </div>
        )}
      </main>

      <AlertModal
        show={alert.show}
        title={alert.title}
        message={alert.message}
        type={alert.type}
        onClose={() => setAlert(p => ({ ...p, show: false }))}
      />

      <style>{`
        .setup-modern-container { 
          padding: 0; background: #fff; min-height: 100vh; 
          font-family: 'Inter', sans-serif; display: flex; flex-direction: column; 
        }
        .setup-controls-row { 
          display: flex; justify-content: space-between; align-items: flex-end; 
          padding: 20px 25px; background: #fcfdfe;
        }
        .selector-group { display: flex; flex-direction: column; gap: 6px; }
        .selector-label { font-size: 13px; color: #475569; font-weight: 400; }

        .setup-main-content { padding: 0 25px 25px; flex: 1; display: flex; flex-direction: column; }
        .setup-grid-container { border: 1px solid #cbd5e1; border-radius: 2px; background: white; flex: 1; display: flex; flex-direction: column; }
        .empty-state { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; color: #94a3b8; text-align: center; gap: 15px; }
        .setup-grid-head { display: grid; grid-template-columns: 2.5fr 1fr 1fr 1fr 1fr; background: #eff3f6; border-bottom: 2px solid #cbd5e1; }
        .setup-grid-head > div { font-size: 13px; font-weight: 800; color: #334155; padding: 12px 10px; border-right: 1px solid #cbd5e1; display: flex; align-items: center; justify-content: center; text-align: center; }
        .setup-grid-head > div:last-child { border-right: none; }
        .setup-grid-body { flex: 1; overflow-y: auto; max-height: calc(100vh - 250px); }
        .setup-grid-row { display: grid; grid-template-columns: 2.5fr 1fr 1fr 1fr 1fr; border-bottom: 1px solid #e2e8f0; }
        .setup-grid-row:hover { background: #f8fafc; }
        .setup-grid-row > div { padding: 8px 10px; border-right: 1px solid #e2e8f0; display: flex; align-items: center; justify-content: center; }
        .setup-grid-row > div:last-child { border-right: none; }
        .field-name-input { width: 100%; border: 1px solid transparent; background: transparent; padding: 6px; font-size: 14px; font-weight: 500; color: #1e293b; transition: all 0.2s; }
        .field-name-input:hover { background: #f1f5f9; border-color: #e2e8f0; }
        .field-name-input:focus { background: white; border-color: var(--primary); outline: none; }
        .order-input { width: 60px; padding: 4px; border: 1px solid #cbd5e1; border-radius: 2px; text-align: center; font-size: 13px; }
        .setup-grid-section-header { display: flex; justify-content: space-between; align-items: center; background: #f8fafc; padding: 10px 20px; border-top: 1px solid #cbd5e1; border-bottom: 1px solid #cbd5e1; position: sticky; top: 0; z-index: 5; }
        .section-header-title { font-size: 11px; font-weight: 800; color: var(--primary); letter-spacing: 1.2px; text-transform: uppercase; }
        .setup-footer-bar { padding: 20px; border-top: 1px solid #cbd5e1; background: #f8fafc; display: flex; justify-content: center; gap: 20px; }
        .checkbox-container { display: flex; align-items: center; gap: 10px; cursor: pointer; position: relative; }
        .checkbox-container input { opacity: 0; width: 0; height: 0; }
        .checkmark { width: 18px; height: 18px; background: white; border: 1px solid #cbd5e1; border-radius: 2px; position: relative; }
        .checkbox-container input:checked ~ .checkmark { background: var(--primary); border-color: var(--primary); }
        .checkmark:after { content: ""; position: absolute; display: none; left: 6px; top: 2px; width: 4px; height: 8px; border: solid white; border-width: 0 2px 2px 0; transform: rotate(45deg); }
        .checkbox-container input:checked ~ .checkmark:after { display: block; }
        .pill-toggle.disabled.on { background: #94a3b8; border-color: #94a3b8; }
        @keyframes spin { to { transform: rotate(360deg); } }
      `}</style>
    </div>
  );
};

export default FormSetupPage;
