/**
 * Admit Card Template: 2×2 Blank Layout
 * 
 * Layout: 4 blank cards per A4 landscape page (2 columns × 2 rows)
 * Data:   Empty — for manual filling by hand
 * 
 * To create a new template, copy this file and modify the
 * templateMeta, renderCard(), and getStyles() functions.
 */

// ── Template Metadata ────────────────────────────────────────────────────────
export const templateMeta = {
  id: 'blank_2x2',
  label: '4 in 1 Blank_AdmitCard',
  type: 'blank',   // 'blank' = no student data required
};

// ── Main Build Function ──────────────────────────────────────────────────────
/**
 * Builds the full HTML document string for blank admit cards.
 * Generates exactly 4 blank cards (1 page) regardless of input.
 *
 * @param {Object}  params
 * @param {string}  params.schoolName – Short school name
 * @param {string}  params.schoolFull – Remaining school name text
 * @param {string}  params.schoolAddr – School address line
 * @param {string}  params.examName   – Formatted exam name string
 * @param {string}  params.logoSrc    – School logo image URL
 * @returns {string} Complete HTML document as a string
 */
export function buildHTML({ schoolName, schoolFull, schoolAddr, examName, logoSrc }) {
  // Always generate exactly 4 blank cards (1 full page)
  const blankCards = [{}, {}, {}, {}];

  const pageCards = blankCards.map(
    () => renderCard({ schoolName, schoolFull, schoolAddr, examName, logoSrc })
  ).join('');

  const page = `<div class="page">${pageCards}</div>`;

  return `<!DOCTYPE html><html><head><title>Admit Cards - Blank</title><link href="https://fonts.googleapis.com/css2?family=Besley:wght@700&display=swap" rel="stylesheet">${getStyles()}</head><body>${page}</body></html>`.trim();
}

// ── Card Renderer (Blank) ────────────────────────────────────────────────────
function renderCard({ schoolName, schoolFull, schoolAddr, examName, logoSrc }) {
  return `
    <div class="admitCard">
        <div class="header">
            <div class="header-top">
                <div class="logo-container">
                    ${logoSrc ? `<img src="${logoSrc}" alt="Logo" class="logo">` : ''}
                </div>
                <div class="school-info">
                    <h1 class="school-name">${schoolName}</h1>
                    <p class="school-secondary">${schoolFull}</p>
                </div>
            </div>
            <div class="header-bottom">
                <p class="school-address">${schoolAddr}</p>
                <p class="exam-name">${examName}</p>
                <h2 class="title">ADMIT CARD</h2> 
            </div>
        </div>
        <div class="student-info">
            <div class="row">
                <div class="field wide">
                    <strong>Name:</strong>
                    <span class="value"></span>
                </div>
                <div class="field">
                    <strong>ID:</strong>
                    <span class="value"></span>
                </div>
            </div>
            <div class="row">
                <div class="field wide">
                    <strong>Class:</strong>
                    <span class="value"></span>
                </div>
                <div class="field">
                    <strong>Section:</strong>
                    <span class="value"></span>
                </div>
                <div class="field">
                    <strong>Roll No.:</strong>
                    <span class="value"></span>
                </div>
            </div>
            <div class="row">
                <div class="field wide">
                    <strong>Father's Name:</strong>
                    <span class="value"></span>
                </div>
                <div class="field">
                    <strong>DOB:</strong>
                    <span class="value"></span>
                </div>
            </div>
        </div>
        <div class="footer">
            <div class="signature-box">
                <div class="line"></div>
                <p>Date</p>
            </div>
            <div class="signature-box">
                <div class="line"></div>
                <p>Principal Signature</p>
            </div>
        </div>
    </div>
  `;
}

// ── Styles ───────────────────────────────────────────────────────────────────
function getStyles() {
  return `
    <style>
      @import url('https://fonts.googleapis.com/css2?family=Besley:wght@700&display=swap');
      
      * {
          margin: 0;
          padding: 0;
          box-sizing: border-box;
      }

      body {
          margin: 0px;
          background: #fff;
      }

      @page {
          size: A4 landscape;
          margin: 0;
      }

      .page {
          width: 296mm;
          height: 209mm;
          overflow: hidden;
          page-break-inside: avoid;
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          grid-template-rows: repeat(2, 1fr);
          background: #fff;
          box-sizing: border-box;
      }

      .admitCard {
          display: flex;
          flex-direction: column;
          border: 1px solid #000;
          padding: 0px;
          overflow: hidden;
          margin: 10px;
          background: #fff;
      }
      .header {
          flex-shrink: 0;
      }
      .header-top
      {
          display: flex;
      }

      .logo {
          width: 100px;
          height: 90px;
          object-fit: contain;
          margin-top: 10px;
          margin-left: 20px;
      }
      .school-info
      {
          display: flex;
          flex-direction: column;
          justify-content: center;
          gap: 5px;
          margin-left: 5px;
          flex: 1;
      }
      .school-name {
          font-size: 70px;
          font-weight: bold;
          font-family: 'Besley', serif;
          line-height: 1;
          color: #000;
      }
      .school-secondary {
          font-size: 19px;
          font-family: 'Besley', serif;
          margin-top: -10px;
          color: #000;
      }
      .school-address {
          font-size: 15px;
          font-family:'monotype corsiva', cursive;
          margin-top: -5px;
          text-align: center;
          padding-left: 20px;
          color: #000;
      }
      .exam-name {
          font-size: 16px;
          font-weight: bold;
          margin-top: -5px;
          text-align: center;
          font-family: 'Besley', serif;
          padding-left: 40px;
          color: #000;
      }
      .title
      {
          font-size: 20px;
          font-weight: bold;
          text-align: center;
          margin-top: 0px;
          text-transform: uppercase;
          font-family: 'Besley', serif;
          padding-left: 20px;
          color: #000;

          text-decoration: underline;
          text-decoration-thickness: 1px;
          text-decoration-color: #5b5a5a;
          text-decoration-offset: 20px;
      }

      .student-info {
          font-family: "Times New Roman", serif;
          font-size: 17px;
          margin: 15px 10px;
          color: #000;
      }

      .row {
          display: flex;
          gap: 15px;
          margin-bottom: 8px;
          padding-bottom: 5px;
      }

      .field {
          display: flex;
          align-items: center;
          min-width: 130px;
      }

      .field.wide {
          flex: 1;
      }

      .value {
          flex: 1;
          margin-left: 5px;
          border-bottom: 1px dotted #555;
          line-height: 1.2;
          color: #000;
      }
      .footer {
          margin-top: auto;
          display: flex;
          justify-content: space-between;
          align-items: flex-end;
          padding: 0 20px;
          font-family: "Times New Roman", serif;
          color: #000;
      }

      .signature-box {
          text-align: center;
          width: 30%;
      }

      .line {
          border-bottom: 1px dotted #000;
          width: 100%;
          margin: 0 auto 8px auto;
          height: 10px;
      }

      .signature-box p {
          font-size: 16px;
          font-weight: bold;
          padding-bottom: 5px;
          color: #000;
      }
    </style>
  `;
}
