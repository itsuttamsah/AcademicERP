import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import TabNavigation from '../../components/TabNavigation';
import AcademicTab from './AcademicTab';
import AppConfigPage from '../SystemConfig/AppConfigPage';

const BASE = '/setup/configuration';

const TABS = [
  { label: 'STUDENT',  path: `${BASE}/student`   },
  { label: 'EMPLOYEE', path: `${BASE}/employee`  },
  { label: 'ACADEMIC', path: `${BASE}/academic`  },
];

// Placeholder tab for future use
const PlaceholderTab = ({ name }) => (
  <div style={{
    display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
    height: '300px', gap: '12px', color: '#94a3b8',
  }}>
    <div style={{
      width: '56px', height: '56px', borderRadius: '50%',
      background: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center',
    }}>
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2">
        <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
      </svg>
    </div>
    <div style={{ fontSize: '14px', fontWeight: '600', color: '#64748b' }}>{name} Configuration</div>
    <div style={{ fontSize: '13px', color: '#94a3b8' }}>This section is coming soon.</div>
  </div>
);

const ConfigurationPage = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const path = location.pathname;

  // Default to /academic if at base
  React.useEffect(() => {
    if (path === BASE || path === BASE + '/') {
      navigate(`${BASE}/academic`, { replace: true });
    }
  }, [path, navigate]);

  const renderContent = () => {
    if (path.includes('/academic')) return <AcademicTab />;
    if (path.includes('/student'))  return <PlaceholderTab name="Student" />;
    if (path.includes('/employee')) return <AppConfigPage />;
    return <AcademicTab />;
  };

  return (
    <div className="module-container animate-fadeIn">
      <TabNavigation tabs={TABS} />
      <div className="sub-tab-content" style={{ padding: '0' }}>
        {renderContent()}
      </div>
    </div>
  );
};

export default ConfigurationPage;
