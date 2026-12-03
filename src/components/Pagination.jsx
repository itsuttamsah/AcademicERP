import React, { useState, useEffect } from 'react';

const Pagination = ({ currentPage, totalPages, onPageChange, showJump = true }) => {
  const [pageInput, setPageInput] = useState(currentPage || 1);

  useEffect(() => {
    setPageInput(currentPage);
  }, [currentPage]);

  if (!totalPages || totalPages <= 1) return null;

  const getPageNumbers = () => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }

    const pages = new Set();
    // Always include first 2 pages
    pages.add(1);
    pages.add(2);

    // Current page and adjacent neighbors
    for (let i = Math.max(1, currentPage - 1); i <= Math.min(totalPages, currentPage + 1); i++) {
      pages.add(i);
    }

    // Always include last 2 pages
    pages.add(totalPages - 1);
    pages.add(totalPages);

    const sorted = Array.from(pages).sort((a, b) => a - b);
    const result = [];

    for (let i = 0; i < sorted.length; i++) {
      if (i > 0) {
        const diff = sorted[i] - sorted[i - 1];
        if (diff === 2) {
          result.push(sorted[i - 1] + 1);
        } else if (diff > 2) {
          result.push('.....');
        }
      }
      result.push(sorted[i]);
    }

    return result;
  };

  const handleJump = () => {
    const val = parseInt(pageInput, 10);
    if (!isNaN(val) && val >= 1 && val <= totalPages) {
      onPageChange(val);
    } else {
      setPageInput(currentPage);
    }
  };

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
      <div className="pagination" style={{ display: 'flex', alignItems: 'center', gap: '4px', margin: 0, padding: 0 }}>
        <button
          type="button"
          className="pagination-btn"
          disabled={currentPage <= 1}
          onClick={() => onPageChange(currentPage - 1)}
          title="Previous Page"
          aria-label="Previous Page"
        >
          &lt;
        </button>

        {getPageNumbers().map((pg, idx) => (
          typeof pg === 'number' ? (
            <button
              type="button"
              key={idx}
              className={`pagination-btn${pg === currentPage ? ' active' : ''}`}
              onClick={() => onPageChange(pg)}
            >
              {pg}
            </button>
          ) : (
            <span
              key={idx}
              style={{
                padding: '0 4px',
                color: '#94a3b8',
                fontSize: '13px',
                userSelect: 'none',
                letterSpacing: '1px'
              }}
            >
              {pg}
            </span>
          )
        ))}

        <button
          type="button"
          className="pagination-btn"
          disabled={currentPage >= totalPages}
          onClick={() => onPageChange(currentPage + 1)}
          title="Next Page"
          aria-label="Next Page"
        >
          &gt;
        </button>
      </div>

      {showJump && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', color: '#475569' }}>
          <span>Goto Page</span>
          <input
            type="number"
            min={1}
            max={totalPages}
            value={pageInput}
            onChange={(e) => setPageInput(e.target.value)}
            onBlur={handleJump}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleJump();
            }}
            style={{
              width: '52px',
              height: '30px',
              padding: '2px 6px',
              border: '1px solid #cbd5e1',
              borderRadius: '4px',
              fontSize: '13px',
              textAlign: 'center',
              outline: 'none',
              background: '#fff',
              color: '#334155'
            }}
          />
          <span>of {totalPages}</span>
        </div>
      )}
    </div>
  );
};

export default Pagination;
