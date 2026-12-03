import React from 'react';
import NepaliDate from 'nepali-date-converter';

const PrintLetterhead = ({ schoolInfo, title, subtitle, signatures = [] }) => {
  const today = new NepaliDate();
  const todayFormatted = `${today.getYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

  const schoolName = schoolInfo?.name || schoolInfo?.displayName || 'Medhavan Academia';
  const schoolAddress = schoolInfo?.address || '';
  const schoolPhone = schoolInfo?.phone || '';
  const schoolEmail = schoolInfo?.email || '';
  const schoolLogo = schoolInfo?.logo || schoolInfo?.document_logo || '';

  return (
    <div className="print-only print-letterhead-container">
      {/* ── Top Header ─────────────────────────────────────────── */}
      <div className="print-header">
        {schoolLogo && (
          <img src={schoolLogo} alt="Logo" className="print-school-logo" />
        )}
        <div className="print-school-info">
          <h1 className="print-school-name">{schoolName}</h1>
          {schoolAddress && <p className="print-school-meta">{schoolAddress}</p>}
          {(schoolPhone || schoolEmail) && (
            <p className="print-school-meta">
              {schoolPhone && <span>Phone: {schoolPhone}</span>}
              {schoolPhone && schoolEmail && <span> | </span>}
              {schoolEmail && <span>Email: {schoolEmail}</span>}
            </p>
          )}
        </div>
      </div>

      {/* ── Document Title ─────────────────────────────────────── */}
      <div className="print-report-title-bar">
        <h2 className="print-report-title">{title}</h2>
        {subtitle && <p className="print-report-sub">{subtitle}</p>}
        <div className="print-date-badge">Generated Date: {todayFormatted} BS</div>
      </div>

      {/* ── Signature Block (rendered at bottom of printout) ──── */}
      {signatures && signatures.length > 0 && (
        <div className="print-signatures-footer">
          {signatures.map((sig, i) => (
            <div key={i} className="print-signature-box">
              <div className="print-signature-line" />
              <div className="print-signature-label">{sig}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default PrintLetterhead;
