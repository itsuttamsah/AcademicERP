import React, { useState, useEffect } from 'react';
import { Save, RefreshCcw } from 'lucide-react';
import AlertModal from '../../components/AlertModal';
import API_URL from '../../config/api';

// ── Shared Card ───────────────────────────────────────────────────────────────
const ConfigCard = ({ title, children }) => (
  <div style={{ border: '1.5px solid #e2e8f0', borderRadius: '6px', background: '#fff', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
    <div style={{ background: 'linear-gradient(135deg, #f1f5f9, #e8f0fb)', padding: '10px 16px', borderBottom: '1.5px solid #e2e8f0', display: 'flex', alignItems: 'center' }}>
      <h3 style={{ fontSize: '13px', fontWeight: '700', color: 'var(--primary)', margin: 0, letterSpacing: '0.3px' }}>{title}</h3>
    </div>
    <div style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '0' }}>
      {children}
    </div>
  </div>
);

// ── Radio Row ─────────────────────────────────────────────────────────────────
const RadioRow = ({ label, description, name, value, onChange }) => {
  const isActive = value === true;
  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      padding: '14px 0',
      borderBottom: '1px solid #f1f5f9',
    }}>
      {/* Left: label + description */}
      <div style={{ flex: 1, paddingRight: '24px' }}>
        <div style={{ fontSize: '13px', fontWeight: '600', color: '#1e293b', marginBottom: '2px' }}>{label}</div>
        {description && (
          <div style={{ fontSize: '11.5px', color: '#64748b', lineHeight: '1.5' }}>{description}</div>
        )}
      </div>

      {/* Right: radio buttons */}
      <div style={{ display: 'flex', gap: '8px', flexShrink: 0 }}>
        {/* Active */}
        <label style={{
          display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer',
          padding: '5px 14px', borderRadius: '20px', border: `1.5px solid ${isActive ? 'var(--primary)' : '#e2e8f0'}`,
          background: isActive ? 'var(--primary)' : '#fff',
          transition: 'all 0.2s ease', userSelect: 'none',
        }}>
          <input
            type="radio"
            name={name}
            checked={isActive}
            onChange={() => onChange(true)}
            style={{ display: 'none' }}
          />
          <div style={{
            width: '12px', height: '12px', borderRadius: '50%',
            border: `2px solid ${isActive ? '#fff' : '#94a3b8'}`,
            background: isActive ? '#fff' : 'transparent',
            display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
          }}>
            {isActive && <div style={{ width: '5px', height: '5px', borderRadius: '50%', background: 'var(--primary)' }} />}
          </div>
          <span style={{ fontSize: '12px', fontWeight: '600', color: isActive ? '#fff' : '#64748b', whiteSpace: 'nowrap' }}>Active</span>
        </label>

        {/* Deactive */}
        <label style={{
          display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer',
          padding: '5px 14px', borderRadius: '20px', border: `1.5px solid ${!isActive ? '#ef4444' : '#e2e8f0'}`,
          background: !isActive ? '#ef4444' : '#fff',
          transition: 'all 0.2s ease', userSelect: 'none',
        }}>
          <input
            type="radio"
            name={name}
            checked={!isActive}
            onChange={() => onChange(false)}
            style={{ display: 'none' }}
          />
          <div style={{
            width: '12px', height: '12px', borderRadius: '50%',
            border: `2px solid ${!isActive ? '#fff' : '#94a3b8'}`,
            background: !isActive ? '#fff' : 'transparent',
            display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
          }}>
            {!isActive && <div style={{ width: '5px', height: '5px', borderRadius: '50%', background: '#ef4444' }} />}
          </div>
          <span style={{ fontSize: '12px', fontWeight: '600', color: !isActive ? '#fff' : '#64748b', whiteSpace: 'nowrap' }}>Deactive</span>
        </label>
      </div>
    </div>
  );
};

// ── Main Component ────────────────────────────────────────────────────────────
const AcademicTab = () => {
  const DEFAULT = {
    sectionWiseSubjectMapping: false,
    sectionWiseMarkSetup: false,
  };

  const [config, setConfig] = useState(DEFAULT);
  const [loading, setLoading] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [modal, setModal] = useState({ show: false, title: '', message: '', type: 'success' });

  const update = (key, val) => {
    setConfig(prev => ({ ...prev, [key]: val }));
    setDirty(true);
  };

  // Fetch
  useEffect(() => {
    const fetchConfig = async () => {
      try {
        setLoading(true);
        const token = localStorage.getItem('erp_token');
        const res = await fetch(`${API_URL}/api/academic-setup-config`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = await res.json();
          setConfig(prev => ({ ...prev, ...data }));
        }
      } catch (err) {
        console.error('Failed to fetch academic setup config:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchConfig();
  }, []);

  const handleSave = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('erp_token');
      const res = await fetch(`${API_URL}/api/academic-setup-config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(config),
      });
      if (res.ok) {
        setDirty(false);
        setModal({ show: true, title: 'Success', message: 'Academic configuration saved successfully!', type: 'success' });
      } else {
        setModal({ show: true, title: 'Error', message: 'Failed to save configuration.', type: 'danger' });
      }
    } catch (err) {
      setModal({ show: true, title: 'Error', message: err.message, type: 'danger' });
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async () => {
    if (!await confirmDialog('Reset all changes? This will reload the last saved settings.')) return;
    try {
      setLoading(true);
      const token = localStorage.getItem('erp_token');
      const res = await fetch(`${API_URL}/api/academic-setup-config`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setConfig(prev => ({ ...prev, ...data }));
        setDirty(false);
      }
    } catch (err) {
      console.error('Reset failed:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="animate-fadeIn" style={{ padding: 'var(--tab-content-padding)', background: '#f8fafc', minHeight: 'calc(100vh - 160px)' }}>

      {/* Info Banner */}
      <div style={{
        background: 'linear-gradient(135deg, #eff6ff, #e0f2fe)',
        border: '1px solid #bfdbfe', borderRadius: '6px',
        padding: '12px 16px', marginBottom: '20px',
        display: 'flex', alignItems: 'flex-start', gap: '10px',
      }}>
        <div style={{
          width: '20px', height: '20px', borderRadius: '50%', background: '#3b82f6',
          color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: '12px', fontWeight: '700', flexShrink: 0, marginTop: '1px',
        }}>i</div>
        <div>
          <div style={{ fontSize: '13px', fontWeight: '600', color: '#1e40af', marginBottom: '2px' }}>
            Academic Configuration
          </div>
          <div style={{ fontSize: '12px', color: '#3b82f6', lineHeight: '1.5' }}>
            These settings control how sections behave across the Academic module. Activating section-wise features
            will enable section-level filtering and data isolation for subject mapping and mark setup.
          </div>
        </div>
      </div>

      {/* Cards Grid */}
      <div style={{ maxWidth: '780px' }}>
        <ConfigCard title="SectionWise Setup">
          <RadioRow
            label="SectionWise Subject Mapping"
            description="When Active, subjects can be mapped separately for each section of a class. When Deactive, all sections in a class share the same subject list."
            name="sectionWiseSubjectMapping"
            value={config.sectionWiseSubjectMapping}
            onChange={v => update('sectionWiseSubjectMapping', v)}
          />
          <RadioRow
            label="SectionWise Mark Setup"
            description="When Active, mark configurations (full marks, pass marks, etc.) can be set separately per section. When Deactive, mark setups apply to the entire class."
            name="sectionWiseMarkSetup"
            value={config.sectionWiseMarkSetup}
            onChange={v => update('sectionWiseMarkSetup', v)}
          />
          {/* Remove border from last row */}
          <div style={{ height: '4px' }} />
        </ConfigCard>
      </div>

      {/* Action Buttons */}
      <div style={{ display: 'flex', gap: '12px', marginTop: '24px', paddingBottom: '20px' }}>
        <button
          onClick={handleReset}
          disabled={loading}
          style={{
            height: '38px', padding: '0 24px',
            backgroundColor: '#f1f5f9', color: '#475569',
            border: '1px solid #cbd5e1', borderRadius: '4px',
            cursor: loading ? 'not-allowed' : 'pointer',
            fontWeight: '600', fontSize: '13px',
            display: 'flex', alignItems: 'center', gap: '6px',
            opacity: loading ? 0.6 : 1,
          }}
        >
          <RefreshCcw size={14} />
          Reset
        </button>
        <button
          onClick={handleSave}
          disabled={loading}
          style={{
            height: '38px', padding: '0 28px',
            background: 'var(--primary)', color: '#fff',
            border: 'none', borderRadius: '4px',
            cursor: loading ? 'not-allowed' : 'pointer',
            fontWeight: '600', fontSize: '13px',
            opacity: loading ? 0.7 : 1,
            display: 'flex', alignItems: 'center', gap: '6px',
          }}
        >
          <Save size={14} />
          {loading ? 'Saving...' : 'Save Configuration'}
        </button>
        {dirty && (
          <span style={{ fontSize: '12px', color: '#f59e0b', display: 'flex', alignItems: 'center', gap: '4px' }}>
            <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#f59e0b', display: 'inline-block' }} />
            Unsaved changes
          </span>
        )}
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

export default AcademicTab;
