/**
 * ID Card Template: Classic curved-header design
 *
 * ── ORIENTATION FIX (this revision) ─────────────────────────────────────
 * The card is a standard PORTRAIT student ID card — 54mm wide x 85.6mm
 * tall — not landscape. An earlier revision of this file mistakenly used
 * landscape dimensions (85.6mm wide x 54mm tall), which only gave the
 * content a 54mm-tall budget to work with. That's why shrinking fonts
 * still clipped the address line, squashed the photo, and cut off the
 * footer bar entirely — the content genuinely needed ~85.6mm of height
 * (portrait), not 54mm (landscape), no matter how small the text got.
 *
 * Card:  54mm (w) x 85.6mm (h) — portrait
 * Sheet: landscape A4 (297mm x 210mm), 5 columns x 2 rows = 10 cards/sheet
 *        (5 x 54mm = 270mm wide, fits in 297mm;
 *         2 x 85.6mm = 171.2mm tall, fits in 210mm)
 *
 * IMPORTANT — style scoping: html2pdf clones this markup (including its
 * <style> block) into the live document before rendering it to canvas, so
 * any bare `*` / `body` selector here would apply to the ENTIRE app for the
 * moment the PDF is generated (that was the "page flashes a different
 * design" bug). Every rule below is scoped under `.idc-print-root` so
 * nothing ever leaks outside the card markup itself.
 */

// ── Template Metadata ────────────────────────────────────────────────────────
export const templateMeta = {
  id: "idcard_classic_curved_v1",
  label: "Classic Curved Header ID Card v1",
  type: "filled", // 'filled' = requires student data
  orientation: "landscape", // print SHEET is landscape; the card itself is portrait (54mm x 85.6mm)
};

// ── Main Build Function ──────────────────────────────────────────────────────
/**
 * @param {Object}  params
 * @param {Array}   params.cards      – Processed student card data objects
 * @param {string}  params.schoolName – Short school name (first word / display name)
 * @param {string}  params.schoolFull – Remaining school name text
 * @param {string}  params.schoolAddr – School address line
 * @param {string}  params.schoolContact – School phone number(s)
 * @param {string}  params.schoolEmail   – School email
 * @param {string}  params.logoSrc    – School logo image URL / data URI
 * @param {string}  params.regNo     – School registration no.
 * @param {string}  params.estdDate  – School established date/year
 * @param {string}  params.slogan    – School slogan (footer)
 * @returns {string} HTML fragment (NOT a full document — this gets dropped
 *                    straight into a container's innerHTML)
 */
export function buildHTML({
  cards,
  schoolName,
  schoolFull,
  schoolAddr,
  schoolContact,
  schoolEmail,
  logoSrc,
  regNo,
  estdDate,
  slogan,
  principalSignature,
}) {
  if (!cards || cards.length === 0) {
    return `<div style="padding: 20px; text-align: center; color: red;">No students found to generate ID cards.</div>`;
  }

  const shared = {
    schoolName,
    schoolFull,
    schoolAddr,
    schoolContact,
    schoolEmail,
    logoSrc,
    regNo,
    estdDate,
    slogan,
    principalSignature,
  };

  // ── Group cards into pages of 10 (5 columns x 2 rows) ──
  const CARDS_PER_PAGE = 10;
  const pages = [];
  for (let i = 0; i < cards.length; i += CARDS_PER_PAGE) {
    const pageCards = cards.slice(i, i + CARDS_PER_PAGE);
    const isLastPage = i + CARDS_PER_PAGE >= cards.length;
    pages.push(`
      <div class="idc-print-page" style="${isLastPage ? "" : "page-break-after:always;"}">
        ${pageCards.map((card) => renderCard(card, shared)).join("")}
      </div>
    `);
  }

  return `<div class="idc-print-root">${getStyles()}${pages.join("")}</div>`;
}

// ── Card Renderer ────────────────────────────────────────────────────────────
function renderCard(
  card,
  {
    schoolName,
    schoolFull,
    schoolAddr,
    schoolContact,
    schoolEmail,
    logoSrc,
    regNo,
    estdDate,
    slogan,
    principalSignature,
  },
) {
  return `
    <div class="idc-card">

      <header class="idc-header">
        <div class="idc-header-row">
          <div class="idc-reg">${regNo ? `Reg. No.: ${regNo}` : ""}</div>
          <div class="idc-estd">${estdDate ? `ESTD: ${estdDate}` : ""}</div>
        </div>

        <div class="idc-school-header">
          <div class="idc-school-logo">
            ${logoSrc ? `<img src="${logoSrc}" alt="Logo" crossorigin="anonymous">` : ""}
          </div>
          <div class="idc-school-title">
            <h1 class="idc-school-name">${schoolName || ""}</h1>
            <h3 class="idc-school-secondary">${schoolFull || ""}</h3>
            <p class="idc-school-address">${schoolAddr || ""}</p>
            <div class="idc-contact-box">
              ${schoolEmail ? `<p>Email: ${schoolEmail}</p>` : ""}
              ${schoolContact ? `<p>Phone: ${schoolContact}</p>` : ""}
            </div>
          </div>
        </div>
      </header>

      <section class="idc-photo-section">
        <div class="idc-photo-frame">
          ${card.photo ? `<img src="${card.photo}" alt="Student Photo" crossorigin="anonymous">` : ""}
        </div>
      </section>

      <section class="idc-student-info">
        <div class="idc-title">Identity Card</div>
        <div class="idc-student-name">${card.name || ""}</div>

        <div class="idc-student-details">
          <div class="idc-detail-row">
            <span class="idc-label">Student ID</span><span class="idc-colon">:</span><span class="idc-value">${card.studentId || ""}</span>
          </div>
          <div class="idc-detail-row">
            <span class="idc-label">Class</span><span class="idc-colon">:</span><span class="idc-value">${card.className || ""}</span>
          </div>
          <div class="idc-detail-row">
            <span class="idc-label">Section</span><span class="idc-colon">:</span><span class="idc-value">${card.sectionName || ""}</span>
          </div>
          <div class="idc-detail-row">
            <span class="idc-label">Father's Name</span><span class="idc-colon">:</span><span class="idc-value">${card.fatherName || ""}</span>
          </div>
          <div class="idc-detail-row">
            <span class="idc-label">Contact No.</span><span class="idc-colon">:</span><span class="idc-value">${card.contactNo || ""}</span>
          </div>
          <div class="idc-detail-row">
            <span class="idc-label">Exp. Date</span><span class="idc-colon">:</span><span class="idc-value">${card.expiryDate || ""}</span>
          </div>
        </div>
      </section>

      <footer class="idc-footer">
        <div class="idc-footer-top">
          <div class="idc-slogan">${slogan || ""}</div>
          <div class="idc-signature-box">
            ${
              principalSignature
                ? `<img src="${principalSignature}" alt="Principal Signature" class="idc-principal-sig-img" crossorigin="anonymous" />`
                : ``
            }
            <div class="idc-line-sign"></div>
            <p>Principal Signature</p>
          </div>
        </div>
        <div class="idc-footer-bottom">If found please, return it to school.</div>
      </footer>

    </div>
  `;
}

// ── Styles ───────────────────────────────────────────────────────────────────
// Every selector is scoped under `.idc-print-root` (see the note at the top
// of this file for why that matters).
//
// SIZE BUDGET (card is now 85.6mm tall x 54mm wide ≈ 324px x 204px @96dpi):
//   header   ≈ 34mm  (curved blue block, reg/estd row, logo, titles, contact)
//   photo    ≈ 14mm  net visible height after the -mm overlap with header
//   info     ≈ 30mm  (title, name, 6 detail rows — roomy like the mockup)
//   footer   ≈  8mm  (slogan/signature row + return-to-school bar)
function getStyles() {
  return `
    <style>
      @import url('https://fonts.googleapis.com/css2?family=Besley:wght@700;800;900&family=Merriweather:ital,opsz,wght@0,18..144,300..900;1,18..144,300..900&display=swap');

      .idc-print-root, .idc-print-root *, .idc-print-root *::before, .idc-print-root *::after {
        box-sizing: border-box;
        margin: 0;
        padding: 0;
      }

      .idc-print-root {
        --idc-primary:#164D87;
        --idc-primary-light:#4FD3E5;
        font-family: Arial, sans-serif;
      }

      .idc-print-page {
        width: 296mm;
        height: 209mm;
        overflow: hidden;
        page-break-inside: avoid;
        display: grid;
        grid-template-columns: repeat(5, 54mm);
        grid-template-rows: repeat(2, 85.6mm);
        gap: 5mm 5mm;
        justify-content: center;
        align-content: center;
        background: #fff;
      }

      .idc-card {
        width: 54mm;
        height: 85.6mm;
        background: #FFFFFF;
        position: relative;
        border: 1px solid #d8d8d8;
        overflow: hidden;
        display: flex;
        flex-direction: column;
      }

      /* ===== HEADER ===== */
      .idc-header {
        position: relative;
        width: 100%;
        background: var(--idc-primary);
        overflow: hidden;
        padding: 6px 8px 34px;
        margin-bottom: 2px;
        flex-shrink: 0;
      }
      .idc-header::after {
        content: "";
        position: absolute;
        left: -10%;
        bottom: -62px;
        width: 120%;
        height: 72px;
        background: #FFFFFF;
        border-radius: 50%;
        z-index: 1;
      }
      .idc-header::before {
        content: "";
        position: absolute;
        left: -10%;
        bottom: -66px;
        width: 120%;
        height: 86px;
        background: linear-gradient(90deg, var(--idc-primary) 0%, var(--idc-primary-light) 100%);
        border-radius: 50%;
        z-index: 0;
      }

      .idc-header-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        color: #FFFFFF;
        font-family: 'Times New Roman', Times, serif;
        font-size: 6px;
        font-weight: 700;
        padding: 4px 0;
        position: relative;
        z-index: 2; /* Ensures text renders above the white curve */
      }

      .idc-school-header {
        display: flex;
        flex-direction: row;
        align-items: flex-start;
        gap: 0.2mm;
        margin-top: 2px;
        padding:0 1mm;
        position: relative;
        z-index: 2; /* Ensures text renders above the white curve */
      }

      .idc-school-logo {
        flex-shrink: 0;
        background: white;
        border-radius: 50px;
        padding: 2px;
        height:9mm;
        width:9mm;
        display:flex;
        align-items:center;
        justify-content:center;
      }
      .idc-school-logo img {
        width: 6.5mm;
        height: 6.5mm;
        object-fit: contain;
        display: block;
      }

      .idc-school-title {
        flex: 1;
        text-align: center;
        color: #FFFFFF;
        font-weight: 900;
        min-width: 0; /* Crucial for text-overflow to work correctly inside flex item */
      }
      .idc-school-name {
        font-family: 'Besley', serif;
        font-size: 27.5px;
        line-height: 1;
        display: -webkit-box;
        -webkit-line-clamp: 2; /* Limits to 2 lines max so it never pushes the footer out */
        -webkit-box-orient: vertical;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .idc-school-secondary {
        font-family: 'Besley', serif;
        font-size: 5.8px;
        font-weight: 700;
        letter-spacing: -0.1px;
        text-align: center;
        margin-top: 1px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .idc-school-address {
        font-size: 6.8px;
        font-family: "Monotype Corsiva", cursive;
        font-weight: 100;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        margin-top:1px;
      }
      .idc-contact-box {
        font-size: 6.4px;
        line-height: 1.4;
        font-family: "Merriweather", serif;
        font-weight: 100;
        margin-top: -1px;
      }
      .idc-contact-box p {
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      /* ===== PHOTO ===== */
      .idc-photo-section {
        position: relative;
        margin-top: -25px;
        z-index: 2;
        display: flex;
        justify-content: center;
        flex-shrink: 0;
      }
      .idc-photo-frame {
        border-radius: 50%;
        border: 1px solid rgb(232, 227, 227);
        display: flex;
        justify-content: center;
        align-items: center;
        height: 74px;
        width: 74px;
        overflow: hidden;
        background: #f2f2f2;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
      }
      .idc-photo-frame img {
        height: 74px;
        width: 74px;
        display: block;
        object-fit: cover;
      }

      /* ===== STUDENT INFO ===== */
      .idc-student-info { 
        text-align: center;
        flex-grow: 1;
        flex-shrink: 1;
        min-height: 0; /* Crucial for flex items to shrink properly */
        display: flex;
        flex-direction: column;
        overflow: hidden; /* Prevents pushing the footer down */
      }
      .idc-title {
        font-family: "Merriweather", serif;
        font-size: 8px;
        font-weight: 600;
        margin-top: 2px;
        text-transform: uppercase;
        flex-shrink: 0;
      }
      .idc-student-name {
        text-align: center;
        font-family: "Merriweather", serif;
        line-height: 1.2;
        font-size: 11px;
        font-weight: 700;
        margin-top: 2px;
        color: var(--idc-primary);
        padding: 0 4mm;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        flex-shrink: 0;
        text-transform:uppercase;
      }

      .idc-student-details {
        margin-top: 2mm;
        display: flex;
        flex-direction: column;
        gap: 0.3mm;
        font-family: "Merriweather", serif;
        padding: 0 5mm;
        flex-shrink: 1;
        min-height: 0;
        overflow: hidden;
      }
      .idc-detail-row {
        display: grid;
        grid-template-columns: 18mm 3mm 1fr; /* Adjusted label width to give value more room */
        align-items: center;
      }
      .idc-label { 
        font-size: 7.2px; 
        font-weight: 600; 
        color: #222; 
        text-align: left; 
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .idc-colon { font-size: 7.2px; font-weight: 700; color: #222; text-align: center; }
      .idc-value { 
        font-size: 7.2px; 
        font-weight: 500; 
        color: #222; 
        text-align: left; 
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      /* ===== FOOTER ===== */
      .idc-footer { 
        display: flex; 
        flex-direction: column; 
        margin-top: auto; /* Pushes footer to the absolute bottom */
        flex-shrink: 0;   /* Ensures footer never shrinks or gets pushed out */
      }
      .idc-footer-top {
        display: flex;
        flex-direction: row;
        align-items: flex-end;
        padding: 0 10px;
        justify-content: space-between;
      }
      .idc-slogan {
        display: flex;
        justify-content: center;
        align-items: center;
        font-size: 7px;
        text-align: center;
        font-family: "Monotype Corsiva", cursive;
        font-weight: 580;
      }
      .idc-signature-box { text-align: center; width: 34%; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; }
      .idc-principal-sig-img {
        max-height: 18px;
        max-width: 100%;
        object-fit: contain;
        display: block;
        margin: 0 auto -2px auto;
      }
      .idc-line-sign {
        border-bottom: 1px dotted #000;
        width: 100%;
        margin: 0 auto 2px auto;
        height: 2px;
      }
      .idc-signature-box p { font-size: 6px; padding-bottom: 1px; }

      .idc-footer-bottom {
        text-align: center;
        font-family: "Merriweather", serif;
        font-size: 7px;
        margin-top: 4px;
        background: var(--idc-primary);
        color: #fff;
        padding: 3px;
        border-top-left-radius: 4px;
        border-top-right-radius: 4px;
      }
    </style>
  `;
}
