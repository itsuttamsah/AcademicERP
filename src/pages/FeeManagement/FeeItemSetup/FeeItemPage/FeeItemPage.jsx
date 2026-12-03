import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import TabNavigation from '@/components/TabNavigation';
import FeeItemTab from './FeeItemTab';
import GroupwiseFeeItemTab from './GroupwiseFeeItemTab';

const ITEM_TABS = [
  { label: 'FEE ITEM', path: '/fee-management/fee-item/item' },
  { label: 'GROUPWISE FEE ITEM', path: '/fee-management/fee-item/groupwise' },
];

const FeeItemPage = () => {
  return (
    <div className="module-container">
      <TabNavigation tabs={ITEM_TABS} />
      <Routes>
        <Route index element={<Navigate to="item" replace />} />
        <Route path="item" element={<FeeItemTab />} />
        <Route path="groupwise" element={<GroupwiseFeeItemTab />} />
      </Routes>
    </div>
  );
};

export default FeeItemPage;
