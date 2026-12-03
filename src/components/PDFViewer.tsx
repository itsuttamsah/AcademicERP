import React, { useState } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';
import 'react-pdf/dist/esm/Page/AnnotationLayer.css';

// Configure pdfjs worker
pdfjs.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjs.version}/pdf.worker.min.js`;

interface PDFViewerProps {
  url: string; // PDF file URL or Blob URL
  className?: string;
}

const PDFViewer: React.FC<PDFViewerProps> = ({ url, className }) => {
  const [numPages, setNumPages] = useState<number>(0);
  const [pageNumber, setPageNumber] = useState<number>(1);
  const [scale, setScale] = useState<number>(1);

  const onDocumentLoadSuccess = ({ numPages }: { numPages: number }) => {
    setNumPages(numPages);
    setPageNumber(1);
    setScale(1);
  };

  const goPrev = () => setPageNumber(prev => Math.max(prev - 1, 1));
  const goNext = () => setPageNumber(prev => Math.min(prev + 1, numPages));
  const zoomIn = () => setScale(prev => Math.min(prev + 0.2, 3));
  const zoomOut = () => setScale(prev => Math.max(prev - 0.2, 0.5));

  return (
    <div className={`pdf-viewer ${className ?? ''}`} style={{ position: 'relative', width: '100%', height: '100%' }}>
      <Document file={url} onLoadSuccess={onDocumentLoadSuccess} loading={<div className="loading">Loading PDF…</div>}>
        <Page pageNumber={pageNumber} scale={scale} />
      </Document>
      {numPages > 1 && (
        <div className="pdf-controls" style={{ position: 'absolute', bottom: 10, left: '50%', transform: 'translateX(-50%)', display: 'flex', gap: 8, background: 'rgba(0,0,0,0.4)', padding: '4px 8px', borderRadius: 4 }}>
          <button onClick={goPrev} disabled={pageNumber <= 1}>Prev</button>
          <span>{pageNumber} / {numPages}</span>
          <button onClick={goNext} disabled={pageNumber >= numPages}>Next</button>
          <button onClick={zoomOut} disabled={scale <= 0.5}>-</button>
          <span>{Math.round(scale * 100)}%</span>
          <button onClick={zoomIn} disabled={scale >= 3}>+</button>
        </div>
      )}
    </div>
  );
};

export default PDFViewer;
