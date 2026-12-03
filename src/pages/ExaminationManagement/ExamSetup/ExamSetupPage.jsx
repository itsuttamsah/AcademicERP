import React from 'react';
import { Settings, PlusCircle, Wrench, ShieldCheck, HelpCircle } from 'lucide-react';
import TabNavigation from '../../../components/TabNavigation';

const ExamSetupPage = () => {
  const tabs = [
    { label: 'GENERAL SETUP', path: '/exam/setup' },
  ];

  return (
    <div className="module-container animate-fadeIn">
      <TabNavigation tabs={tabs} />
      <div className="sub-tab-content" style={{ padding: '24px' }}>
        <div style={{
          maxWidth: '800px',
          margin: '40px auto',
          background: '#fff',
          borderRadius: '12px',
          border: '1px solid #e2e8f0',
          boxShadow: '0 4px 12px rgba(0,0,0,0.04)',
          overflow: 'hidden'
        }}>
          <div style={{
            background: 'linear-gradient(135deg, #f8fafc 0%, #edf2f7 100%)',
            padding: '32px 24px',
            textAlign: 'center',
            borderBottom: '1px solid #e2e8f0'
          }}>
            <div style={{
              width: '64px',
              height: '64px',
              borderRadius: '50%',
              background: '#e0f2fe',
              color: 'var(--primary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 16px',
              boxShadow: '0 2px 8px rgba(0, 130, 166, 0.15)'
            }}>
              <Settings size={32} />
            </div>
            <h2 style={{ fontSize: '20px', fontWeight: '800', color: '#1e293b', margin: '0 0 8px' }}>
              Exam Setup
            </h2>
            <p style={{ fontSize: '13.5px', color: '#64748b', maxWidth: '480px', margin: '0 auto', lineHeight: '1.5' }}>
              This module is reserved for examination-specific configurations, protocols, and center management.
            </p>
          </div>

          <div style={{ padding: '28px 32px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px', marginBottom: '24px' }}>
              <div style={{ border: '1px solid #e2e8f0', borderRadius: '8px', padding: '16px', background: '#f8fafc' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#0369a1', marginBottom: '8px' }}>
                  <Wrench size={18} />
                  <span style={{ fontSize: '13px', fontWeight: '700' }}>Custom Rules</span>
                </div>
                <p style={{ fontSize: '12px', color: '#64748b', margin: 0 }}>
                  Ready to connect custom examination rules and institution-wide exam constraints.
                </p>
              </div>

              <div style={{ border: '1px solid #e2e8f0', borderRadius: '8px', padding: '16px', background: '#f8fafc' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#047857', marginBottom: '8px' }}>
                  <ShieldCheck size={18} />
                  <span style={{ fontSize: '13px', fontWeight: '700' }}>Security & Audits</span>
                </div>
                <p style={{ fontSize: '12px', color: '#64748b', margin: 0 }}>
                  Prepared for exam paper security, invigilator credentials, and lock deadlines.
                </p>
              </div>
            </div>

            <div style={{
              background: '#fffbeb',
              border: '1px solid #fef3c7',
              borderRadius: '8px',
              padding: '12px 16px',
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              fontSize: '12.5px',
              color: '#92400e'
            }}>
              <HelpCircle size={18} style={{ flexShrink: 0 }} />
              <span>
                <strong>Note:</strong> Grading formulas, marksheet configurations, and GPA setups are configured under <strong>Result Setup</strong>.
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ExamSetupPage;
