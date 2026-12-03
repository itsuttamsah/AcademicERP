import { useLocation } from 'react-router-dom';
import TabNavigation from '../../../components/TabNavigation';
import MarksSetupTab from './MarksSetupTab';
import MarksSetupStatusTab from './MarksSetupStatusTab';
import MarkSetupTransferTab from './MarkSetupTransferTab';

const MarkSetupPage = () => {
  const location = useLocation();
  const path = location.pathname;

  const tabs = [
    { label: 'MARKS SETUP', path: '/exam/mark-setup' },
    { label: 'MARKS SETUP STATUS', path: '/exam/mark-setup/status' },
    { label: 'MARK SETUP TRANSFER', path: '/exam/mark-setup/transfer' }
  ];

  const renderContent = () => {
    if (path.includes('/status')) return <MarksSetupStatusTab />;
    if (path.includes('/transfer')) return <MarkSetupTransferTab />;
    return <MarksSetupTab />;
  };

  return (
    <div className="module-container animate-fadeIn">
      <TabNavigation tabs={tabs} />
      
      {/* Content Area */}
      <div className="sub-tab-content" style={{ padding: '5px 20px' }}>
        {renderContent()}
      </div>
    </div>
  );
};

export default MarkSetupPage;
