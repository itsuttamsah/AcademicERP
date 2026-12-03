import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import TabNavigation from '../../components/TabNavigation';
import FeeConfigTab from './FeeSetup/FeeConfigTab';
import BillConfigTab from './FeeSetup/BillConfigTab';
import TaxConfigTab from './FeeSetup/TaxConfigTab';
import ReceiptConfigTab from './FeeSetup/ReceiptConfigTab';

const SETUP_TABS = [
  { label: 'RECEIPT CONFIG', path: '/fee-management/setup/receipt-config' },
  { label: 'FEE CONFIG', path: '/fee-management/setup/fee-config' },
  { label: 'BILL CONFIG', path: '/fee-management/setup/bill-config' },
  { label: 'TAX CONFIG', path: '/fee-management/setup/tax-config' },
];

const FeeSetupPage = () => (
  <div className="module-container">
    <TabNavigation tabs={SETUP_TABS} />
    <Routes>
      <Route index element={<Navigate to="receipt-config" replace />} />
      <Route path="receipt-config" element={<ReceiptConfigTab />} />
      <Route path="fee-config" element={<FeeConfigTab />} />
      <Route path="bill-config" element={<BillConfigTab />} />
      <Route path="tax-config" element={<TaxConfigTab />} />
    </Routes>
  </div>
);

export default FeeSetupPage;
