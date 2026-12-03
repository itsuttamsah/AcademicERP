import React from 'react';
import { X, Printer, Download } from 'lucide-react';

/**
 * A professional Print Preview Modal.
 */
const PrintPreviewModal = ({
  isOpen,
  onClose,
  children,
  htmlContent,
  pdfUrl,
  onPrint,
  onDownload,
  title = "Print Preview",
  width = "210mm" // Default A4 width
}) => {
  if (!isOpen) return null;

  const handlePrint = () => {
    if (onPrint) {
      onPrint();
      return;
    }
    // If we have a PDF URL, open it in a new tab for printing
    if (pdfUrl) {
      window.open(pdfUrl, '_blank');
      return;
    }
    // Default print logic for raw HTML
    const printWindow = window.open('', '_blank');
    printWindow.document.write(htmlContent);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
      printWindow.close();
    }, 500);
  };

  const handleDownload = async () => {
    if (onDownload) {
      onDownload();
      return;
    }
    // If we have a PDF URL (blob), we can just download it
    if (pdfUrl && pdfUrl.startsWith('blob:')) {
      const a = document.createElement('a');
      a.href = pdfUrl;
      a.download = `${title.replace(/\s/g, '_')}.pdf`;
      a.click();
      return;
    }
    // Default download logic using html2pdf if htmlContent is present
    if (htmlContent) {
      try {
        const html2pdf = (await import('html2pdf.js')).default;
        const opt = {
          margin: 0,
          filename: `${title.replace(/\s/g, '_')}.pdf`,
          image: { type: 'jpeg', quality: 0.98 },
          html2canvas: { scale: 2, useCORS: true },
          jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
        };
        html2pdf().set(opt).from(htmlContent).save();
      } catch (err) {
        console.error("PDF Download failed", err);
      }
    }
  };

  return (
    <div style={{
      position: 'fixed',
      inset: 0,
        background: 'rgba(15, 23, 42, 0.45)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 9999,
      padding: '24px'
    }}>
      <div style={{
        width: '100%',
        maxWidth: '1200px',
        height: '100%',
        maxHeight: '92vh',
        background: 'rgba(255,255,255,0.96)',
        borderRadius: '14px',
        boxShadow: '0 18px 40px rgba(15, 23, 42, 0.18)',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        border: '1px solid rgba(15, 23, 42, 0.08)'
      }}>
        <div style={{
          padding: '20px 28px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: '1px solid rgba(15, 23, 42, 0.08)',
          background: '#ffffff'
        }}>
          <div>
            <div style={{ fontSize: '16px', fontWeight: 700, color: '#0f172a' }}>{title}</div>
            <div style={{ fontSize: '13px', color: '#475569', marginTop: '4px' }}>Preview your receipt before printing or downloading.</div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <button
              onClick={handleDownload}
              style={{ ...btnStyle, background: '#eef2ff', color: '#0f172a', border: '1px solid #c7d2fe' }}
            >
              <Download size={16} />
              <span>Download PDF</span>
            </button>
            <button
              onClick={handlePrint}
              style={{ ...btnStyle, background: '#2563eb', color: '#fff' }}
            >
              <Printer size={16} />
              <span>Print</span>
            </button>
            <button
              onClick={onClose}
              style={{
                background: 'transparent',
                border: '1px solid rgba(15, 23, 42, 0.1)',
                color: '#0f172a',
                width: '40px',
                height: '40px',
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div style={{
          flex: 1,
          overflow: 'hidden',
          background: '#f8fafc',
          padding: '12px'
        }}>
          <div style={{
            height: '100%',
            borderRadius: '8px',
            background: '#ffffff',
            border: '1px solid rgba(15, 23, 42, 0.08)',
            boxShadow: 'none',
            overflow: 'auto',
            padding: '8px'
          }}>
            {pdfUrl ? (
              <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', fontSize: '14px', padding: '20px', textAlign: 'center' }}>
                PDF preview is unavailable in this build.
              </div>
            ) : (
              <div style={{ display: 'flex', justifyContent: 'center', padding: '10px' }}>
                <div style={{
                  width: width,
                  maxWidth: '100%',
                  minHeight: '100%',
                  background: '#ffffff',
                  borderRadius: '4px',
                  boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
                  overflow: 'hidden'
                }}>
                  {htmlContent ? (
                    <iframe
                      title={title}
                      srcDoc={htmlContent}
                      style={{
                        display: 'block',
                        width: '100%',
                        height: '100%',
                        minHeight: '520px',
                        border: '0',
                        background: '#ffffff'
                      }}
                    />
                  ) : (
                    <div style={{ padding: '20mm' }}>{children}</div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

const btnStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  padding: '8px 16px',
  borderRadius: '6px',
  border: 'none',
  color: '#fff',
  fontSize: '13px',
  fontWeight: '600',
  cursor: 'pointer',
  transition: 'all 0.2s'
};

export default PrintPreviewModal;
