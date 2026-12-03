/**
 * ID Card Template: Premium Navy-Gold — Centered Logo Design
 *
 * Layout (portrait 54mm x 85.6mm):
 *   Navy header with centered logo, school name, address.
 *   Circular student photo (gold border) bridging header and body.
 *   Clean alternating-row details table.
 *   Navy footer with gold border and principal signature.
 *
 * Print sheet: landscape A4 (297mm x 210mm), 5 cols x 2 rows = 10 cards/sheet.
 * All selectors scoped under .idc2-root to avoid leaking during html2pdf render.
 */

// -- Template Metadata -------------------------------------------------------
export const templateMeta = {
  id: "idcard_premium_navy_gold",
  label: "Premium Navy-Gold (Centered Logo)",
  type: "filled",
  orientation: "landscape",
};

// -- Main Build Function -----------------------------------------------------
export function buildHTML({
  cards, schoolName, schoolFull, schoolAddr, schoolContact,
  schoolEmail, logoSrc, regNo, estdDate, slogan, principalSignature,
}) {
  if (!cards || cards.length === 0) {
    return '<div style="padding:20px;text-align:center;color:red;">No students found to generate ID cards.</div>';
  }
  const shared = { schoolName, schoolFull, schoolAddr, schoolContact, schoolEmail, logoSrc, regNo, estdDate, slogan, principalSignature };
  const CARDS_PER_PAGE = 10;
  const pages = [];
  for (let i = 0; i < cards.length; i += CARDS_PER_PAGE) {
    const pageCards = cards.slice(i, i + CARDS_PER_PAGE);
    const isLastPage = i + CARDS_PER_PAGE >= cards.length;
    pages.push(`<div class="idc2-page" style="${isLastPage ? "" : "page-break-after:always;"}">${pageCards.map((c) => renderCard(c, shared)).join("")}</div>`);
  }
  return `<div class="idc2-root">${getStyles()}${pages.join("")}</div>`;
}

// -- Card Renderer -----------------------------------------------------------
function renderCard(card, { schoolName, schoolFull, schoolAddr, schoolContact, schoolEmail, logoSrc, regNo, estdDate, slogan, principalSignature }) {
  const detailRows = [
    ["Student ID",    card.studentId],
    ["Class",         card.className],
    ["Section",       card.sectionName],
    ["Father's Name", card.fatherName],
    ["Contact No.",   card.contactNo],
    ["Exp. Date",     card.expiryDate],
  ];
  const tableRows = detailRows.map(([label, val], idx) =>
    `<tr class="${idx % 2 === 0 ? "idc2-row-even" : "idc2-row-odd"}"><td class="idc2-td-label">${label}</td><td class="idc2-td-colon">:</td><td class="idc2-td-value">${val || ""}</td></tr>`
  ).join("");

  return `
    <div class="idc2-card">
      <header class="idc2-header">
        <div class="idc2-meta-row">
          <span>${regNo ? `Reg. No.: ${regNo}` : ""}</span>
          <span>${estdDate ? `ESTD: ${estdDate}` : ""}</span>
        </div>
        <div class="idc2-logo-wrap">
          <div class="idc2-logo-ring">${logoSrc ? `<img src="${logoSrc}" alt="Logo" crossorigin="anonymous">` : ""}</div>
        </div>
        <div class="idc2-school-block">
          <h1 class="idc2-school-name">${schoolName || ""}</h1>
          ${schoolFull ? `<h3 class="idc2-school-sub">${schoolFull}</h3>` : ""}
          ${schoolAddr ? `<p class="idc2-school-addr">${schoolAddr}</p>` : ""}
          <div class="idc2-contact-row">
            ${schoolContact ? `<span>${schoolContact}</span>` : ""}
            ${schoolContact && schoolEmail ? `<span class="idc2-dot">.</span>` : ""}
            ${schoolEmail ? `<span>${schoolEmail}</span>` : ""}
          </div>
        </div>
      </header>
      <div class="idc2-photo-wrap">
        <div class="idc2-photo-ring">${card.photo ? `<img src="${card.photo}" alt="Student Photo" crossorigin="anonymous">` : ""}</div>
      </div>
      <section class="idc2-body">
        <div class="idc2-caption">Student Identity Card</div>
        <div class="idc2-student-name">${card.name || ""}</div>
        <table class="idc2-table"><tbody>${tableRows}</tbody></table>
      </section>
      <footer class="idc2-footer">
        <div class="idc2-footer-mid">
          <div class="idc2-slogan">${slogan || ""}</div>
          <div class="idc2-sig-box">
            ${principalSignature ? `<img src="${principalSignature}" alt="Principal Signature" class="idc2-sig-img" crossorigin="anonymous">` : `<div class="idc2-sig-line"></div>`}
            <p class="idc2-sig-label">Principal Signature</p>
          </div>
        </div>
        <div class="idc2-footer-bar">If found please return it to school.</div>
      </footer>
    </div>
  `;
}

// -- Styles ------------------------------------------------------------------
function getStyles() {
  return `
    <style>
      @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700;800;900&family=Inter:wght@400;500;600;700&display=swap');

      .idc2-root, .idc2-root *, .idc2-root *::before, .idc2-root *::after { box-sizing:border-box; margin:0; padding:0; }
      .idc2-root {
        --navy:#12355B; --navy2:#1A4577;
        --gold:#C9922A; --gold2:#E8B84B;
        --ink:#1A2B3C; --muted:#4A637C;
        --even:#EAF2FB; --odd:#FFFFFF;
        font-family:'Inter',Arial,sans-serif;
      }

      .idc2-page {
        width:296mm; height:209mm;
        overflow:hidden; page-break-inside:avoid;
        display:grid;
        grid-template-columns:repeat(5,54mm);
        grid-template-rows:repeat(2,85.6mm);
        gap:4mm 5mm;
        justify-content:center; align-content:center;
        background:#fff;
      }

      .idc2-card {
        width:54mm; height:85.6mm;
        background:#fff;
        border:1px solid #c5cdd6;
        border-radius:3px;
        overflow:hidden;
        display:flex; flex-direction:column;
        position:relative;
      }

      .idc2-header {
        background:linear-gradient(160deg,var(--navy) 0%,var(--navy2) 100%);
        padding:4px 6px 26px;
        flex-shrink:0; text-align:center; position:relative;
      }
      .idc2-header::after {
        content:""; position:absolute; left:0; right:0; bottom:0; height:2px;
        background:linear-gradient(90deg,var(--gold) 0%,var(--gold2) 50%,var(--gold) 100%);
      }

      .idc2-meta-row {
        display:flex; justify-content:space-between;
        font-size:5px; font-weight:700;
        color:rgba(255,255,255,0.70); letter-spacing:0.2px; padding:0 1px;
      }

      .idc2-logo-wrap { display:flex; justify-content:center; margin-top:2px; }
      .idc2-logo-ring {
        width:11mm; height:11mm; border-radius:50%;
        background:#fff; border:1.5px solid var(--gold2);
        box-shadow:0 0 0 1.5px rgba(201,146,42,0.30);
        display:flex; align-items:center; justify-content:center; overflow:hidden;
      }
      .idc2-logo-ring img { width:8mm; height:8mm; object-fit:contain; display:block; }

      .idc2-school-block { margin-top:2px; color:#fff; }
      .idc2-school-name {
        font-family:'Playfair Display',serif;
        font-size:15px; font-weight:900; line-height:1.0; color:#fff;
        display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical;
        overflow:hidden; text-overflow:ellipsis;
      }
      .idc2-school-sub {
        font-family:'Playfair Display',serif;
        font-size:4.8px; font-weight:700; color:var(--gold2);
        margin-top:0.5px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;
        letter-spacing:0.3px;
      }
      .idc2-school-addr {
        font-size:5.2px; color:rgba(255,255,255,0.78); margin-top:1px;
        white-space:nowrap; overflow:hidden; text-overflow:ellipsis; font-style:italic;
      }
      .idc2-contact-row {
        display:flex; justify-content:center;
        font-size:4.8px; color:rgba(255,255,255,0.68);
        gap:2px; margin-top:0.5px; white-space:nowrap; overflow:hidden;
      }
      .idc2-dot { color:var(--gold2); }

      .idc2-photo-wrap {
        display:flex; justify-content:center;
        margin-top:-17px; flex-shrink:0; z-index:2; position:relative;
      }
      .idc2-photo-ring {
        width:17mm; height:17mm; border-radius:50%;
        border:2px solid var(--gold);
        box-shadow:0 0 0 2px #fff,0 2px 8px rgba(0,0,0,0.18);
        background:#e8ecef; overflow:hidden;
        display:flex; align-items:center; justify-content:center;
      }
      .idc2-photo-ring img { width:100%; height:100%; object-fit:cover; display:block; }

      .idc2-body {
        flex-grow:1; flex-shrink:1; min-height:0;
        display:flex; flex-direction:column; align-items:center;
        overflow:hidden; padding:0 3mm;
      }
      .idc2-caption {
        font-size:5px; font-weight:700; color:var(--muted);
        letter-spacing:1px; text-transform:uppercase;
        margin-top:2px; flex-shrink:0;
      }
      .idc2-student-name {
        font-family:'Playfair Display',serif;
        font-size:9.5px; font-weight:800; color:var(--navy);
        line-height:1.1; text-align:center; text-transform:uppercase;
        white-space:nowrap; overflow:hidden; text-overflow:ellipsis;
        width:100%; flex-shrink:0; margin-top:1px;
      }

      .idc2-table { width:100%; border-collapse:collapse; margin-top:2px; flex-shrink:1; min-height:0; overflow:hidden; }
      .idc2-row-even { background:var(--even); }
      .idc2-row-odd  { background:var(--odd); }
      .idc2-td-label {
        font-size:6px; font-weight:700; color:var(--navy);
        padding:1.5px 3px 1.5px 4px; width:17mm;
        white-space:nowrap; overflow:hidden; text-overflow:ellipsis;
        border-right:1px solid #d0dcea;
      }
      .idc2-td-colon { font-size:6px; font-weight:700; color:var(--navy); padding:1.5px 2px; text-align:center; width:3mm; }
      .idc2-td-value {
        font-size:6px; font-weight:500; color:var(--ink);
        padding:1.5px 3px 1.5px 2px;
        white-space:nowrap; overflow:hidden; text-overflow:ellipsis;
      }

      .idc2-footer { flex-shrink:0; margin-top:auto; }
      .idc2-footer-mid { display:flex; justify-content:space-between; align-items:flex-end; padding:2px 6px 2px; }
      .idc2-slogan {
        font-size:6px; font-style:italic; color:var(--gold); font-weight:600;
        max-width:55%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;
        font-family:"Monotype Corsiva",cursive;
      }
      .idc2-sig-box { text-align:center; width:38%; }
      .idc2-sig-img { max-height:13px; max-width:100%; object-fit:contain; display:block; margin:0 auto -1px; }
      .idc2-sig-line { border-bottom:1px dotted #555; height:10px; width:100%; }
      .idc2-sig-label { font-size:4.8px; color:var(--ink); font-weight:600; padding-top:1px; }
      .idc2-footer-bar {
        background:var(--navy); border-top:1.5px solid var(--gold);
        color:#fff; text-align:center;
        font-size:5.8px; font-weight:600; padding:2px 4px; letter-spacing:0.2px;
      }
    </style>
  `;
}
