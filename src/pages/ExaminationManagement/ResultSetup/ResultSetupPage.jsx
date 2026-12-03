import React from 'react';
import { useLocation } from 'react-router-dom';
import TabNavigation from '../../../components/TabNavigation';
import GeneralConfigTab from './GeneralConfigTab';
import AppConfigTab from './AppConfigTab';
import BlockMarksheetTab from './BlockMarksheetTab';
import BlockGroupMarksheetTab from './BlockGroupMarksheetTab';
import TemplatesTab from './TemplatesTab';

const ResultSetupPage = () => {
  const location = useLocation();
  const path = location.pathname;

  const basePath = '/exam/result-setup';

  const tabs = [
    { label: 'GENERAL CONFIGURATION', path: `${basePath}` },
    { label: 'APP CONFIGURATION',      path: `${basePath}/app` },
    { label: 'BLOCK MARKSHEET',        path: `${basePath}/block-marksheet` },
    { label: 'BLOCK GROUP MARKSHEET',  path: `${basePath}/block-group` },
    { label: 'TEMPLATES',              path: `${basePath}/templates` },
  ];

  const renderContent = () => {
    if (path.includes('/app'))            return <AppConfigTab />;
    if (path.includes('/block-group'))    return <BlockGroupMarksheetTab />;
    if (path.includes('/block-marksheet')) return <BlockMarksheetTab />;
    if (path.includes('/templates'))      return <TemplatesTab />;
    return <GeneralConfigTab />;
  };

  return (
    <div className="module-container animate-fadeIn">
      <TabNavigation tabs={tabs} />
      <div className="sub-tab-content" style={{ padding: '0' }}>
        {renderContent()}
      </div>
    </div>
  );
};

export default ResultSetupPage;
