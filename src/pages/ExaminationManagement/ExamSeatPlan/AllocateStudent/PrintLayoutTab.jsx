import React from 'react';
import { Layout, FileText } from 'lucide-react';

const PrintLayoutTab = () => {
  return (
    <div className="animate-fadeIn">
       <h3 style={{ fontSize: '18px', fontWeight: '500', color: 'var(--text-mid)', marginBottom: '10px' }}>Print Layout</h3>
       <p style={{ color: '#64748b', fontSize: '14px' }}>Generate and visualize the physical room layouts with student names.</p>
       <div style={{ background: '#f8fafc', padding: '8px 15px', borderRadius: '4px', fontSize: '12px', color: '#10b981', fontWeight: '600', border: '1px solid #e2e8f0', marginTop: '15px', width: 'fit-content' }}>
          Select room to generate layout
       </div>
    </div>
  );
};

const styles = {
  card: { background: '#fff', borderRadius: '12px', border: '1px solid #e2e8f0', padding: '100px 20px', textAlign: 'center' },
  emptyState: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '15px' },
  title: { fontSize: '20px', fontWeight: '500', color: 'var(--text-mid)', margin: 0 },
  text: { color: '#64748b', fontSize: '15px', maxWidth: '400px', margin: '0 auto' },
  filterHint: { background: '#f8fafc', padding: '8px 20px', borderRadius: '20px', fontSize: '13px', color: '#10b981', fontWeight: '600', border: '1px solid #e2e8f0', marginTop: '10px' }
};

export default PrintLayoutTab;
