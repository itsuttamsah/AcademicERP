import React, { useState, useRef, useEffect } from 'react';
import { Download, FileText, FileSpreadsheet, FileCode, ChevronDown } from 'lucide-react';

const ExportMenu = ({ onExcel, onCSV, onPDF, onTemplate, label = "Export" }) => {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div className="export-menu-container" ref={menuRef} style={{ position: 'relative', display: 'inline-block' }}>
      <button 
        className="tbl-icon-btn" 
        onClick={() => setIsOpen(!isOpen)}
        title="Download Options"
        style={{ 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'center',
          gap: '2px',
          padding: '0 4px',
          width: '56px', // Slightly wider to fit icon + chevron comfortably
          height: '32px',
          background: isOpen ? '#f1f5f9' : '#fff',
          border: '1px solid #cbd5e1',
          borderRadius: '4px',
          cursor: 'pointer',
          transition: 'all 0.2s',
          color: '#475569',
          boxShadow: isOpen ? 'inset 0 2px 4px rgba(0,0,0,0.05)' : 'none'
        }}
      >
        <Download size={17} strokeWidth={2.2} />
        <ChevronDown size={12} strokeWidth={3} style={{ 
          transform: isOpen ? 'rotate(180deg)' : 'none', 
          transition: '0.2s', 
          color: '#94a3b8',
          marginTop: '1px'
        }} />
      </button>

      {isOpen && (
        <div className="export-dropdown" style={{
          position: 'absolute',
          top: '100%',
          right: 0,
          marginTop: '8px',
          background: '#fff',
          border: '1px solid #e2e8f0',
          borderRadius: '8px',
          boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)',
          zIndex: 1000,
          minWidth: '170px',
          overflow: 'hidden',
          padding: '4px'
        }}>
          <div style={{ padding: '8px 12px', fontSize: '11px', fontWeight: '700', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Available Formats
          </div>
          
          <button 
            className="export-item" 
            onClick={() => { onExcel?.(); setIsOpen(false); }}
            style={{ ...itemStyle }}
          >
            <div style={{ ...iconCircle, background: '#ecfdf5', color: '#10b981' }}>
              <FileSpreadsheet size={14} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
              <span style={{ fontSize: '13px', fontWeight: '600' }}>Excel</span>
              <span style={{ fontSize: '10px', color: '#64748b' }}>Spreadsheet (.xlsx)</span>
            </div>
          </button>

          <button 
            className="export-item" 
            onClick={() => { onCSV?.(); setIsOpen(false); }}
            style={{ ...itemStyle }}
          >
            <div style={{ ...iconCircle, background: '#eff6ff', color: '#3b82f6' }}>
              <FileCode size={14} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
              <span style={{ fontSize: '13px', fontWeight: '600' }}>CSV</span>
              <span style={{ fontSize: '10px', color: '#64748b' }}>Comma Separated (.csv)</span>
            </div>
          </button>

          <button 
            className="export-item" 
            onClick={() => { onPDF?.(); setIsOpen(false); }}
            style={{ ...itemStyle }}
          >
            <div style={{ ...iconCircle, background: '#fef2f2', color: '#ef4444' }}>
              <FileText size={14} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
              <span style={{ fontSize: '13px', fontWeight: '600' }}>PDF</span>
              <span style={{ fontSize: '10px', color: '#64748b' }}>Portable Document (.pdf)</span>
            </div>
          </button>

          {onTemplate && (
            <>
              <div style={{ margin: '4px 0', borderTop: '1px solid #f1f5f9' }} />
              <button 
                className="export-item" 
                onClick={() => { onTemplate(); setIsOpen(false); }}
                style={{ ...itemStyle }}
              >
                <div style={{ ...iconCircle, background: '#f5f3ff', color: '#8b5cf6' }}>
                  <FileSpreadsheet size={14} />
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
                  <span style={{ fontSize: '13px', fontWeight: '600' }}>Template</span>
                  <span style={{ fontSize: '10px', color: '#64748b' }}>Import Template (.xlsx)</span>
                </div>
              </button>
            </>
          )}
        </div>
      )}

      <style dangerouslySetInnerHTML={{ __html: `
        .export-item {
          width: 100%;
          display: flex;
          alignItems: center;
          gap: 12px;
          padding: 8px 12px;
          border: none;
          background: transparent;
          cursor: pointer;
          border-radius: 6px;
          transition: all 0.2s;
          color: #1e293b;
        }
        .export-item:hover {
          background: #f8fafc;
        }
      `}} />
    </div>
  );
};

const itemStyle = {
  width: '100%',
  display: 'flex',
  alignItems: 'center',
  gap: '12px',
  padding: '8px 12px',
  border: 'none',
  background: 'transparent',
  cursor: 'pointer',
  borderRadius: '6px',
  transition: 'all 0.2s',
  textAlign: 'left'
};

const iconCircle = {
  width: '30px',
  height: '30px',
  borderRadius: '50%',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0
};

export default ExportMenu;
