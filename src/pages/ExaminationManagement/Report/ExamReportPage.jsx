import React from 'react';
import { Route, Routes, Navigate } from 'react-router-dom';
import TabulationPage from './TabulationPage';
import MarksheetPage  from './MarksheetPage';

const PlaceholderPage = ({ title }) => (
  <div className="module-container animate-fadeIn">
    <div style={{ padding: '60px 20px', textAlign: 'center', color: '#94a3b8' }}>
      <div style={{ fontSize: '36px', marginBottom: '10px' }}>🔧</div>
      <div style={{ fontWeight: 600, fontSize: '15px', color: '#475569' }}>{title}</div>
      <div style={{ fontSize: '13px', marginTop: '6px' }}>Under development.</div>
    </div>
  </div>
);

const ExamReportPage = () => (
  <Routes>
    <Route path="tabulation/*" element={<TabulationPage />} />
    <Route path="marksheet/*"  element={<MarksheetPage />}  />
    <Route path="cas"          element={<PlaceholderPage title="CAS Tabulation" />} />
    <Route path="analysis"     element={<PlaceholderPage title="Result Analysis" />} />
    <Route index               element={<Navigate to="tabulation" replace />} />
  </Routes>
);

export default ExamReportPage;
