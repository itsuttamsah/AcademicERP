import React, { useState } from 'react';
import FeeReturnsTab from './FeeReturnsTab';
import FeeReturnsCollectionTab from './FeeReturnsCollectionTab';
import CollectionReportTab from '../ReceiptBook/CollectionReportTab';
import './FeeReturnPage.css';

const FeeReturnPage = () => {
  const [activeTab, setActiveTab] = useState('fee-return');

  return (
    <div className="module-container fee-return-page">
      <div className="tab-nav" style={{ marginBottom: '0' }}>
        <button
          className={`tab-nav-link${activeTab === 'fee-return' ? ' active' : ''}`}
          onClick={() => setActiveTab('fee-return')}
        >
          FEE RETURN
        </button>
        <button
          className={`tab-nav-link${activeTab === 'fee-return-collection' ? ' active' : ''}`}
          onClick={() => setActiveTab('fee-return-collection')}
        >
          RETURN RECORDS
        </button>
        <button
          className={`tab-nav-link${activeTab === 'reports' ? ' active' : ''}`}
          onClick={() => setActiveTab('reports')}
        >
          REPORTS
        </button>
      </div>

      {activeTab === 'fee-return' && <FeeReturnsTab />}
      {activeTab === 'fee-return-collection' && <FeeReturnsCollectionTab />}
      {activeTab === 'reports' && <CollectionReportTab />}
    </div>
  );
};

export default FeeReturnPage;
