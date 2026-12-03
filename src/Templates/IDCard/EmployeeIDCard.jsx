// /**
//  * ID Card Template: Classic curved-header design — EMPLOYEE variant
//  *
//  * FRONT: same visual language as CurvedHeaderIDCard.jsx (curved blue header, logo,
//  * school name/subtitle/address/contact, circular overlapping photo) but with
//  * employee fields instead of student fields:
//  *   - Name (prominent, bold, blue) + Designation shown as a small badge/pill
//  *     directly under the name
//  *   - Detail rows: Phone, Email, Department
//  *
//  * BACK: a second, distinct card face modeled directly on the reference
//  * "Terms & Conditions" design — a light-blue rounded pill header, a couple
//  * of bullet-point terms, a Phone/Mail/Website contact block, a signature
//  * area, and a barcode strip near the bottom.
//  *
//  * PRINTING / DUPLEX: cards are grouped into sheets of 10 (5 columns x 2
//  * rows), same as the student template. For every front sheet, a matching
//  * back sheet is emitted right after it with the COLUMN ORDER MIRRORED
//  * (rightmost front card becomes leftmost back card, etc.) — this is what
//  * makes each back line up with its own front when you print duplex on the
//  * long edge and flip the sheet over. If your print pipeline flips on the
//  * short edge instead, mirror the ROWS instead of the columns (swap the
//  * `mirrorBackRow` logic below).
//  *
//  * Card:  54mm (w) x 85.6mm (h) — portrait
//  * Sheet: landscape A4 (296mm x 209mm — 1mm under true A4 to dodge a known
//  *        html2pdf/jsPDF pagination rounding bug that spawns a blank page),
//  *        5 columns x 2 rows = 10 cards/sheet
//  */

// // ── Template Metadata ────────────────────────────────────────────────────────
// export const templateMeta = {
//   id: "idcard_curved_employee",
//   label: "Curved Header ID Card (Employee)",
//   type: "filled", // 'filled' = requires employee data
//   orientation: "landscape", // print SHEET is landscape; the card itself is portrait (54mm x 85.6mm)
//   audience: "employee",
//   sides: 2, // front + back
// };

// // ── Main Build Function ──────────────────────────────────────────────────────
// /**
//  * @param {Object}  params
//  * @param {Array}   params.cards        – Processed employee card data objects:
//  *                    { name, designation, department, phone, email, photo, employeeCode }
//  * @param {string}  params.schoolName   – Short school name (first word / display name)
//  * @param {string}  params.schoolFull   – Remaining school name text
//  * @param {string}  params.schoolAddr   – School address line
//  * @param {string}  params.schoolContact– School phone number(s)
//  * @param {string}  params.schoolEmail  – School email
//  * @param {string}  params.schoolWebsite– School website (used on the back face)
//  * @param {string}  params.logoSrc      – School logo image URL / data URI
//  * @param {string}  params.regNo        – School registration no.
//  * @param {string}  params.estdDate     – School established date/year
//  * @param {string}  params.slogan       – School slogan (front footer)
//  * @param {Array}   params.terms        – Optional array of 1-3 short terms/conditions
//  *                    strings for the back face. Falls back to sensible defaults.
//  * @returns {string} HTML fragment (NOT a full document — this gets dropped
//  *                    straight into a container's innerHTML)
//  */
// export function buildHTML({
//   cards,
//   schoolName,
//   schoolFull,
//   schoolAddr,
//   schoolContact,
//   schoolEmail,
//   schoolWebsite,
//   logoSrc,
//   regNo,
//   estdDate,
//   slogan,
//   terms,
// }) {
//   if (!cards || cards.length === 0) {
//     return `<div style="padding: 20px; text-align: center; color: red;">No employees found to generate ID cards.</div>`;
//   }

//   const shared = {
//     schoolName,
//     schoolFull,
//     schoolAddr,
//     schoolContact,
//     schoolEmail,
//     schoolWebsite,
//     logoSrc,
//     regNo,
//     estdDate,
//     slogan,
//     terms: terms && terms.length ? terms : DEFAULT_TERMS,
//   };

//   const CARDS_PER_PAGE = 10; // 5 columns x 2 rows
//   const COLS = 5;

//   const pageChunks = [];
//   for (let i = 0; i < cards.length; i += CARDS_PER_PAGE) {
//     pageChunks.push(cards.slice(i, i + CARDS_PER_PAGE));
//   }

//   const sheets = [];
//   pageChunks.forEach((pageCards, idx) => {
//     const isVeryLastSheet = idx === pageChunks.length - 1;

//     // FRONT sheet — cards in natural left-to-right order
//     sheets.push(`
//       <div class="idc-print-page" style="page-break-after:always;">
//         ${pageCards.map((card) => renderFrontCard(card, shared)).join("")}
//       </div>
//     `);

//     // BACK sheet — mirror each row's column order so it lines up with the
//     // front when the physical sheet is flipped on its long edge.
//     const mirroredRows = [];
//     for (let r = 0; r < pageCards.length; r += COLS) {
//       const row = pageCards.slice(r, r + COLS);
//       mirroredRows.push(...row.reverse());
//     }
//     sheets.push(`
//       <div class="idc-print-page" style="${isVeryLastSheet ? "" : "page-break-after:always;"}">
//         ${mirroredRows.map((card) => renderBackCard(card, shared)).join("")}
//       </div>
//     `);
//   });

//   return `<div class="idc-print-root">${getStyles()}${sheets.join("")}</div>`;
// }

// const DEFAULT_TERMS = [
//   "This card is the property of the school and must be worn visibly on campus at all times.",
//   "If found, please return this card to the school office. Loss must be reported immediately.",
// ];

// // ── FRONT Card Renderer ──────────────────────────────────────────────────────
// function renderFrontCard(
//   card,
//   {
//     schoolName,
//     schoolFull,
//     schoolAddr,
//     schoolContact,
//     schoolEmail,
//     logoSrc,
//     regNo,
//     estdDate,
//     slogan,
//   },
// ) {
//   return `
//     <div class="idc-card">

//       <header class="idc-header">
//         <div class="idc-header-row">
//           <div class="idc-reg">${regNo ? `Reg. No.: ${regNo}` : ""}</div>
//           <div class="idc-estd">${estdDate ? `ESTD: ${estdDate}` : ""}</div>
//         </div>

//         <div class="idc-school-header">
//           <div class="idc-school-logo">
//             ${logoSrc ? `<img src="${logoSrc}" alt="Logo" crossorigin="anonymous">` : ""}
//           </div>
//           <div class="idc-school-title">
//             <h1 class="idc-school-name">${schoolName || ""}</h1>
//             <h3 class="idc-school-secondary">${schoolFull || ""}</h3>
//             <p class="idc-school-address">${schoolAddr || ""}</p>
//             <div class="idc-contact-box">
//               ${schoolEmail ? `<p>Email: ${schoolEmail}</p>` : ""}
//               ${schoolContact ? `<p>Phone: ${schoolContact}</p>` : ""}
//             </div>
//           </div>
//         </div>
//       </header>

//       <section class="idc-photo-section">
//         <div class="idc-photo-frame">
//           ${card.photo ? `<img src="${card.photo}" alt="Employee Photo" crossorigin="anonymous">` : ""}
//         </div>
//       </section>

//       <section class="idc-student-info">
//         <div class="idc-title">Employee ID Card</div>
//         <div class="idc-student-name">${card.name || ""}</div>
//         ${card.designation ? `<div class="idc-designation-badge">${card.designation}</div>` : ""}

//         <div class="idc-student-details">
//           <div class="idc-detail-row">
//             <span class="idc-label">Phone</span><span class="idc-colon">:</span><span class="idc-value">${card.phone || ""}</span>
//           </div>
//           <div class="idc-detail-row">
//             <span class="idc-label">Email</span><span class="idc-colon">:</span><span class="idc-value">${card.email || ""}</span>
//           </div>
//           <div class="idc-detail-row">
//             <span class="idc-label">Department</span><span class="idc-colon">:</span><span class="idc-value">${card.department || ""}</span>
//           </div>
//         </div>
//       </section>

//       <footer class="idc-footer">
//         <div class="idc-footer-top">
//           <div class="idc-slogan">${slogan || ""}</div>
//           <div class="idc-signature-box">
//             <div class="idc-line-sign"></div>
//             <p>Principal Signature</p>
//           </div>
//         </div>
//         <div class="idc-footer-bottom">If found please, return it to school.</div>
//       </footer>

//     </div>
//   `;
// }

// // ── BACK Card Renderer ───────────────────────────────────────────────────────
// function renderBackCard(
//   card,
//   { schoolContact, schoolEmail, schoolWebsite, terms },
// ) {
//   return `
//     <div class="idc-card idc-back-card">

//       <div class="idc-back-pill-wrap">
//         <div class="idc-back-pill">TERMS AND CONDITIONS</div>
//       </div>

//       <ul class="idc-back-terms">
//         ${terms.map((t) => `<li>${t}</li>`).join("")}
//       </ul>

//       <div class="idc-back-contact">
//         <div class="idc-detail-row">
//           <span class="idc-label">Phone</span><span class="idc-colon">:</span><span class="idc-value">${schoolContact || ""}</span>
//         </div>
//         <div class="idc-detail-row">
//           <span class="idc-label">Mail</span><span class="idc-colon">:</span><span class="idc-value">${schoolEmail || ""}</span>
//         </div>
//         <div class="idc-detail-row">
//           <span class="idc-label">Website</span><span class="idc-colon">:</span><span class="idc-value">${schoolWebsite || ""}</span>
//         </div>
//       </div>

//       <div class="idc-back-signature">
//         <svg class="idc-back-sig-mark" viewBox="0 0 100 32" xmlns="http://www.w3.org/2000/svg">
//           <path d="M4 24 C 14 6, 22 6, 26 18 C 29 27, 34 20, 38 12 C 41 6, 45 10, 44 18 C 43 24, 50 22, 55 14 C 59 8, 63 8, 62 16 C 61 23, 68 20, 74 12 C 78 7, 84 9, 88 15 C 91 19, 94 17, 96 12"
//                 fill="none" stroke="#164D87" stroke-width="2" stroke-linecap="round" />
//         </svg>
//         <div class="idc-line-sign"></div>
//         <p>Principal</p>
//       </div>

//       <div class="idc-back-barcode" aria-hidden="true">
//         ${buildBarcodeBars(card.employeeCode || card.studentId || "0000000000")}
//       </div>

//     </div>
//   `;
// }

// // Purely decorative barcode: deterministic bar widths derived from the
// // employee code so the same person always gets the same-looking pattern.
// // This is NOT a scannable barcode (no real Code128/EAN encoding) — it's a
// // print-visual placeholder matching the reference design.
// function buildBarcodeBars(seedStr) {
//   const bars = [];
//   const chars = String(seedStr).split("");
//   const len = 34;
//   for (let i = 0; i < len; i++) {
//     const c = chars[i % (chars.length || 1)] || "0";
//     const code = c.charCodeAt(0);
//     const wide = code % 3 === 0;
//     bars.push(`<span style="width:${wide ? 2 : 1}px;"></span>`);
//   }
//   return bars.join("");
// }

// // ── Styles ───────────────────────────────────────────────────────────────────
// function getStyles() {
//   return `
//     <style>
//       @import url('https://fonts.googleapis.com/css2?family=Besley:wght@700;800;900&family=Merriweather:ital,opsz,wght@0,18..144,300..900;1,18..144,300..900&display=swap');

//       .idc-print-root, .idc-print-root *, .idc-print-root *::before, .idc-print-root *::after {
//         box-sizing: border-box;
//         margin: 0;
//         padding: 0;
//       }

//       .idc-print-root {
//         --idc-primary:#164D87;
//         --idc-primary-light:#4FD3E5;
//         --idc-pill-bg:#DCEEFB;
//         font-family: Arial, sans-serif;
//       }

//       .idc-print-page {
//         width: 296mm;
//         height: 209mm;
//         overflow: hidden;
//         page-break-inside: avoid;
//         display: grid;
//         grid-template-columns: repeat(5, 54mm);
//         grid-template-rows: repeat(2, 85.6mm);
//         gap: 5mm 5mm;
//         justify-content: center;
//         align-content: center;
//         background: #fff;
//       }

//       .idc-card {
//         width: 54mm;
//         height: 85.6mm;
//         background: #FFFFFF;
//         position: relative;
//         border: 1px solid #d8d8d8;
//         overflow: hidden;
//         display: flex;
//         flex-direction: column;
//       }

//       /* ===== FRONT: HEADER ===== */
//       .idc-header {
//         position: relative;
//         width: 100%;
//         background: var(--idc-primary);
//         overflow: hidden;
//         padding: 6px 8px 34px;
//         margin-bottom: 2px;
//         flex-shrink: 0;
//       }
//       .idc-header::after {
//         content: "";
//         position: absolute;
//         left: -10%;
//         bottom: -62px;
//         width: 120%;
//         height: 72px;
//         background: #FFFFFF;
//         border-radius: 50%;
//         z-index: 1;
//       }
//       .idc-header::before {
//         content: "";
//         position: absolute;
//         left: -10%;
//         bottom: -66px;
//         width: 120%;
//         height: 86px;
//         background: linear-gradient(90deg, var(--idc-primary) 0%, var(--idc-primary-light) 100%);
//         border-radius: 50%;
//         z-index: 0;
//       }

//       .idc-header-row {
//         display: flex;
//         justify-content: space-between;
//         align-items: center;
//         color: #FFFFFF;
//         font-family: 'Times New Roman', Times, serif;
//         font-size: 6px;
//         font-weight: 700;
//         padding: 4px 0;
//         position: relative;
//         z-index: 2;
//       }

//       .idc-school-header {
//         display: flex;
//         flex-direction: row;
//         align-items: flex-start;
//         gap: 0.2mm;
//         margin-top: 2px;
//         padding: 0 1mm;
//         position: relative;
//         z-index: 2;
//       }

//       .idc-school-logo {
//         flex-shrink: 0;
//         background: white;
//         border-radius: 50px;
//         padding: 2px;
//         height: 9mm;
//         width: 9mm;
//         display: flex;
//         align-items: center;
//         justify-content: center;
//       }
//       .idc-school-logo img {
//         width: 6.5mm;
//         height: 6.5mm;
//         object-fit: contain;
//         display: block;
//       }

//       .idc-school-title {
//         flex: 1;
//         text-align: center;
//         color: #FFFFFF;
//         font-weight: 900;
//         min-width: 0;
//       }
//       .idc-school-name {
//         font-family: 'Besley', serif;
//         font-size: 27px;
//         line-height: 1;
//         display: -webkit-box;
//         -webkit-line-clamp: 2;
//         -webkit-box-orient: vertical;
//         overflow: hidden;
//         text-overflow: ellipsis;
//       }
//       .idc-school-secondary {
//         font-family: 'Besley', serif;
//         font-size: 5.8px;
//         font-weight: 700;
//         letter-spacing: -0.1px;
//         text-align: center;
//         margin-top: 1px;
//         white-space: nowrap;
//         overflow: hidden;
//         text-overflow: ellipsis;
//       }
//       .idc-school-address {
//         font-size: 6.8px;
//         font-family: "Monotype Corsiva", cursive;
//         font-weight: 100;
//         white-space: nowrap;
//         overflow: hidden;
//         text-overflow: ellipsis;
//         margin-top: 1px;
//       }
//       .idc-contact-box {
//         font-size: 6.4px;
//         line-height: 1.4;
//         font-family: "Merriweather", serif;
//         font-weight: 100;
//         margin-top: -1px;
//       }
//       .idc-contact-box p {
//         white-space: nowrap;
//         overflow: hidden;
//         text-overflow: ellipsis;
//       }

//       /* ===== FRONT: PHOTO ===== */
//       .idc-photo-section {
//         position: relative;
//         margin-top: -25px;
//         z-index: 2;
//         display: flex;
//         justify-content: center;
//         flex-shrink: 0;
//       }
//       .idc-photo-frame {
//         border-radius: 50%;
//         border: 1px solid rgb(232, 227, 227);
//         display: flex;
//         justify-content: center;
//         align-items: center;
//         height: 74px;
//         width: 74px;
//         overflow: hidden;
//         background: #f2f2f2;
//         box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
//       }
//       .idc-photo-frame img {
//         height: 74px;
//         width: 74px;
//         display: block;
//         object-fit: cover;
//       }

//       /* ===== FRONT: EMPLOYEE INFO ===== */
//       .idc-student-info {
//         text-align: center;
//         flex-grow: 1;
//         flex-shrink: 1;
//         min-height: 0;
//         display: flex;
//         flex-direction: column;
//         overflow: hidden;
//       }
//       .idc-title {
//         font-family: "Merriweather", serif;
//         font-size: 8px;
//         font-weight: 600;
//         margin-top: 2px;
//         text-transform: uppercase;
//         flex-shrink: 0;
//       }
//       .idc-student-name {
//         text-align: center;
//         font-family: "Merriweather", serif;
//         line-height: 1.2;
//         font-size: 11px;
//         font-weight: 700;
//         margin-top: 2px;
//         color: var(--idc-primary);
//         padding: 0 4mm;
//         white-space: nowrap;
//         overflow: hidden;
//         text-overflow: ellipsis;
//         flex-shrink: 0;
//         text-transform: uppercase;
//       }
//       .idc-designation-badge {
//         display: inline-block;
//         margin: 2px auto 0;
//         padding: 1.5px 8px;
//         background: var(--idc-pill-bg);
//         color: var(--idc-primary);
//         font-family: "Merriweather", serif;
//         font-size: 6.4px;
//         font-weight: 700;
//         border-radius: 20px;
//         text-transform: uppercase;
//         letter-spacing: 0.2px;
//         white-space: nowrap;
//         overflow: hidden;
//         text-overflow: ellipsis;
//         max-width: 42mm;
//         flex-shrink: 0;
//       }

//       .idc-student-details {
//         margin-top: 2.5mm;
//         display: flex;
//         flex-direction: column;
//         gap: 1mm;
//         font-family: "Merriweather", serif;
//         padding: 0 5mm;
//         flex-shrink: 1;
//         min-height: 0;
//         overflow: hidden;
//       }
//       .idc-detail-row {
//         display: grid;
//         grid-template-columns: 18mm 3mm 1fr;
//         align-items: center;
//       }
//       .idc-label {
//         font-size: 7.2px;
//         font-weight: 600;
//         color: #222;
//         text-align: left;
//         white-space: nowrap;
//         overflow: hidden;
//         text-overflow: ellipsis;
//       }
//       .idc-colon { font-size: 7.2px; font-weight: 700; color: #222; text-align: center; }
//       .idc-value {
//         font-size: 7.2px;
//         font-weight: 500;
//         color: #222;
//         text-align: left;
//         white-space: nowrap;
//         overflow: hidden;
//         text-overflow: ellipsis;
//       }

//       /* ===== FRONT: FOOTER ===== */
//       .idc-footer {
//         display: flex;
//         flex-direction: column;
//         margin-top: auto;
//         flex-shrink: 0;
//       }
//       .idc-footer-top {
//         display: flex;
//         flex-direction: row;
//         align-items: flex-end;
//         padding: 0 10px;
//         justify-content: space-between;
//       }
//       .idc-slogan {
//         display: flex;
//         justify-content: center;
//         align-items: center;
//         font-size: 7px;
//         text-align: center;
//         font-family: "Monotype Corsiva", cursive;
//         font-weight: 580;
//       }
//       .idc-signature-box { text-align: center; width: 34%; }
//       .idc-line-sign {
//         border-bottom: 1px dotted #000;
//         width: 100%;
//         margin: 0 auto 3px auto;
//         height: 10px;
//       }
//       .idc-signature-box p { font-size: 6px; padding-bottom: 1px; }

//       .idc-footer-bottom {
//         text-align: center;
//         font-family: "Merriweather", serif;
//         font-size: 7px;
//         margin-top: 4px;
//         background: var(--idc-primary);
//         color: #fff;
//         padding: 3px;
//         border-top-left-radius: 4px;
//         border-top-right-radius: 4px;
//       }

//       /* ===== BACK CARD ===== */
//       .idc-back-card {
//         padding: 6mm 4mm 5mm;
//         align-items: stretch;
//       }

//       .idc-back-pill-wrap {
//         display: flex;
//         justify-content: center;
//         flex-shrink: 0;
//       }
//       .idc-back-pill {
//         background: var(--idc-pill-bg);
//         color: var(--idc-primary);
//         font-family: "Merriweather", serif;
//         font-weight: 700;
//         font-size: 8px;
//         letter-spacing: 0.3px;
//         text-transform: uppercase;
//         padding: 4px 10px;
//         border-radius: 20px;
//         text-align: center;
//       }

//       .idc-back-terms {
//         margin-top: 4mm;
//         padding-left: 3.5mm;
//         display: flex;
//         flex-direction: column;
//         gap: 2.5mm;
//         flex-shrink: 0;
//       }
//       .idc-back-terms li {
//         font-family: "Merriweather", serif;
//         font-size: 6.6px;
//         line-height: 1.45;
//         color: #333;
//         text-align: left;
//       }
//       .idc-back-terms li::marker { color: var(--idc-primary); }

//       .idc-back-contact {
//         margin-top: auto;
//         padding-top: 4mm;
//         display: flex;
//         flex-direction: column;
//         gap: 1.6mm;
//         flex-shrink: 0;
//       }
//       .idc-back-contact .idc-label,
//       .idc-back-contact .idc-value,
//       .idc-back-contact .idc-colon { font-size: 7px; }
//       .idc-back-contact .idc-detail-row { grid-template-columns: 15mm 3mm 1fr; }

//       .idc-back-signature {
//         margin-top: 4mm;
//         width: 60%;
//         margin-left: auto;
//         text-align: center;
//         flex-shrink: 0;
//       }
//       .idc-back-sig-mark {
//         width: 100%;
//         height: 22px;
//         display: block;
//       }
//       .idc-back-signature .idc-line-sign { margin-top: 2px; }
//       .idc-back-signature p { font-size: 6.5px; font-weight: 700; color: #222; }

//       .idc-back-barcode {
//         margin-top: 4mm;
//         height: 18px;
//         display: flex;
//         align-items: stretch;
//         justify-content: center;
//         flex-shrink: 0;
//       }
//       .idc-back-barcode span {
//         display: block;
//         height: 100%;
//         background: #111;
//         margin-right: 1px;
//       }
//       .idc-back-barcode span:last-child { margin-right: 0; }
//     </style>
//   `;
// }

/**
 * ID Card Template: "Corporate Hexagon Premium — Dual Side Professional ID"
 * Front: layered blue header + gold accent + glossy hexagon photo + name/role + fields.
 * Back : gold-ruled terms, dates, framed QR, script signature.
 * Card: 54mm x 85.6mm portrait. Front+Back as a side-by-side pair (fold & laminate).
 * Sheet: landscape A4, 2 x 2 pairs = 4 staff/page.
 * html2canvas-safe except the hexagon photo (clip-path polygon — html2canvas 1.4+).
 * All rules scoped under .idc-print-root.
 *
 * Card fields expected (employee shape):
 *   { photo, name, employeeId, designation, department, contactNo, email, joiningDate, expiryDate, qrSrc }
 */

export const templateMeta = {
  id: "idcard_corporate_hexagon_premium",
  label: "Corporate Hexagon Premium ID",
  type: "filled",
  orientation: "landscape",
};

/** Await AFTER injecting markup, BEFORE html2pdf (prevents fallback fonts). */
export async function ensureFontsLoaded() {
  if (!document.fonts) return;
  try {
    await Promise.all([
      document.fonts.load("700 13px Poppins"),
      document.fonts.load("600 9px Poppins"),
      document.fonts.load("700 7px Poppins"),
      document.fonts.load("600 6.5px Poppins"),
      document.fonts.load("500 6.5px Poppins"),
      document.fonts.load('400 13px "Great Vibes"'),
    ]);
    await document.fonts.ready;
  } catch (e) {
    /* silent fallback */
  }
}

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
  terms,
  principalSignature,
}) {
  if (!cards || cards.length === 0) {
    return `<div style="padding: 20px; text-align: center; color: red;">No staff found to generate ID cards.</div>`;
  }

  const defaultTerms = [
    "This card is the property of the organization and must be carried by the holder at all times.",
    "It is non-transferable and must be surrendered upon termination of employment.",
    "If found, please return to the nearest office or the HR department.",
  ];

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
    terms: (terms && terms.length ? terms : defaultTerms).slice(0, 3),
    principalSignature,
  };

  const CARDS_PER_PAGE = 4; // 2 x 2 front+back pairs per A4 landscape sheet
  const pages = [];
  for (let i = 0; i < cards.length; i += CARDS_PER_PAGE) {
    const pageCards = cards.slice(i, i + CARDS_PER_PAGE);
    const isLastPage = i + CARDS_PER_PAGE >= cards.length;
    pages.push(`
      <div class="idc-print-page" style="${isLastPage ? "" : "page-break-after:always;"}">
        ${pageCards.map((card) => renderPair(card, shared)).join("")}
      </div>
    `);
  }
  return `<div class="idc-print-root">${getStyles()}${pages.join("")}</div>`;
}

/* ============ FRONT + BACK PAIR ============ */
function renderPair(card, shared) {
  return `<div class="idc-pair">${renderFront(card, shared)}${renderBack(card, shared)}</div>`;
}

function renderFront(card, { schoolName, schoolFull, logoSrc }) {
  return `
    <div class="idc-card">
      <!-- Layered geometric header -->
      <div class="idc-front-header">
        <div class="idc-fh-base"></div>
        <div class="idc-fh-facet"></div>
        <div class="idc-fh-glow"></div>
        <div class="idc-fh-gold"></div>

        <div class="idc-fh-brand">
          <div class="idc-fh-logo">${logoSrc ? `<img src="${logoSrc}" alt="Logo" crossorigin="anonymous">` : ""}</div>
          <div class="idc-fh-text">
            <h1 class="idc-fh-name">${schoolName || ""}</h1>
            <p class="idc-fh-tag">${schoolFull || ""}</p>
          </div>
        </div>
      </div>

      <!-- Glossy gold-rimmed hexagon photo -->
      <div class="idc-hex-wrap">
        <div class="idc-hex-shadow"></div>
        <div class="idc-hex-ring">
          <div class="idc-hex-photo">
            ${card.photo ? `<img src="${card.photo}" alt="Staff Photo" crossorigin="anonymous">` : ""}
          </div>
          <div class="idc-hex-gloss"></div>
        </div>
      </div>

      <div class="idc-name">${card.name || ""}</div>
      <div class="idc-role">${card.designation || ""}</div>
      <div class="idc-divider"><span class="idc-divider-diamond"></span></div>

      <section class="idc-fields">
        <div class="idc-field"><span class="idc-label">Emp No</span><span class="idc-colon">:</span><span class="idc-value">${card.employeeId || ""}</span></div>
        <div class="idc-field"><span class="idc-label">Department</span><span class="idc-colon">:</span><span class="idc-value">${card.department || ""}</span></div>
        <div class="idc-field"><span class="idc-label">Mail</span><span class="idc-colon">:</span><span class="idc-value">${card.email || ""}</span></div>
        <div class="idc-field"><span class="idc-label">Phone</span><span class="idc-colon">:</span><span class="idc-value">${card.contactNo || ""}</span></div>
      </section>

      <div class="idc-front-bar"></div>
    </div>
  `;
}

function renderBack(card, { schoolName, schoolFull, logoSrc, terms, principalSignature }) {
  return `
    <div class="idc-card">
      <div class="idc-back-header">
        <div class="idc-bh-base"></div>
        <div class="idc-bh-facet"></div>
        <div class="idc-bh-gold"></div>
        <div class="idc-bh-title">TERMS AND CONDITIONS</div>
      </div>

      <section class="idc-terms">
        ${terms
          .map(
            (t) => `
          <div class="idc-term">
            <span class="idc-bullet"></span>
            <p>${t}</p>
          </div>`,
          )
          .join("")}
      </section>

      <div class="idc-gold-rule"></div>

      <section class="idc-dates">
        <div class="idc-drow"><span class="idc-dlabel">Joined Date</span><span class="idc-colon">:</span><span class="idc-dvalue">${card.joiningDate || "DD/MM/YYYY"}</span></div>
        <div class="idc-drow"><span class="idc-dlabel">Expire Date</span><span class="idc-colon">:</span><span class="idc-dvalue">${card.expiryDate || "DD/MM/YYYY"}</span></div>
      </section>

      ${
        card.qrSrc
          ? `
      <div class="idc-qr-box">
        <img src="${card.qrSrc}" alt="QR" crossorigin="anonymous">
      </div>`
          : ""
      }

      <footer class="idc-back-foot">
        <div class="idc-back-logo">
          ${logoSrc ? `<img src="${logoSrc}" alt="Logo" crossorigin="anonymous">` : ""}
          <div class="idc-back-logo-text">
            <strong>${schoolName || ""}</strong>
            <span>${schoolFull || ""}</span>
          </div>
        </div>
        <div class="idc-sign-box">
          ${
            principalSignature
              ? `<img src="${principalSignature}" alt="Principal Signature" class="idc-principal-sig-img" crossorigin="anonymous" />`
              : `<div class="idc-sign-script">Signature</div>`
          }
          <div class="idc-line-sign"></div>
          <p>Principal Signature</p>
        </div>
      </footer>
    </div>
  `;
}

function getStyles() {
  return `
    <style>
      @import url('https://fonts.googleapis.com/css2?family=Poppins:wght@500;600;700&family=Great+Vibes&display=swap');

      .idc-print-root, .idc-print-root *, .idc-print-root *::before, .idc-print-root *::after {
        box-sizing: border-box; margin: 0; padding: 0;
      }
      .idc-print-root {
        --idc-blue: #1E3A8A;
        --idc-blue-dk: #13245C;
        --idc-blue-lt: #3B5BDB;
        --idc-gold: #C9A24B;
        --idc-gold-lt: #E7CE86;
        --idc-ink: #232A36;
        --idc-muted: #6B7280;
        font-family: 'Poppins', Arial, sans-serif;
      }

      .idc-print-page {
        width: 296mm; height: 209mm;
        overflow: hidden; page-break-inside: avoid;
        display: grid;
        grid-template-columns: repeat(2, auto);
        grid-template-rows: repeat(2, auto);
        gap: 6mm 8mm;
        justify-content: center; align-content: center;
        background: #fff;
      }

      .idc-pair { display: flex; gap: 4mm; }

      .idc-card {
        width: 54mm; height: 85.6mm;
        background: #FFFFFF;
        border: 1px solid #d6dae0;
        border-radius: 2.5mm;
        overflow: hidden;
        display: flex; flex-direction: column;
        position: relative;
        box-shadow: 0 1px 3px rgba(19, 36, 92, 0.08);
      }
      .idc-card > * { flex-shrink: 0; }

      /* ================= FRONT HEADER (layered) ================= */
      .idc-front-header {
        position: relative;
        height: 41mm;
        overflow: hidden;
      }
      .idc-fh-base {
        position: absolute; inset: 0;
        background: linear-gradient(150deg, var(--idc-blue-lt) 0%, var(--idc-blue) 48%, var(--idc-blue-dk) 100%);
      }
      .idc-fh-facet {
        position: absolute; top: 0; right: -10mm; width: 60mm; height: 41mm;
        background: linear-gradient(120deg, rgba(255,255,255,0.14) 0%, rgba(255,255,255,0) 60%);
        transform-origin: top right;
      }
      .idc-fh-glow {
        position: absolute; left: -8mm; top: -10mm; width: 34mm; height: 34mm;
        background: radial-gradient(circle, rgba(201,162,75,0.35) 0%, rgba(201,162,75,0) 70%);
      }
      .idc-fh-gold {
        position: absolute; left: 0; right: 0; bottom: 0; height: 2.5px;
        background: linear-gradient(90deg, var(--idc-gold) 0%, var(--idc-gold-lt) 50%, var(--idc-gold) 100%);
      }
      .idc-fh-brand {
        position: relative; z-index: 2;
        display: flex; align-items: center; gap: 2.5mm;
        padding: 8px 7px 0;
        color: #fff;
      }
      .idc-fh-logo {
        flex-shrink: 0; width: 9.5mm; height: 9.5mm;
        background: rgba(255,255,255,0.16);
        border: 1.5px solid var(--idc-gold-lt);
        border-radius: 7px;
        display: flex; align-items: center; justify-content: center; overflow: hidden;
        box-shadow: 0 1px 4px rgba(0,0,0,0.25);
      }
      .idc-fh-logo img { width: 7.6mm; height: 7.6mm; object-fit: contain; display: block; }
      .idc-fh-text { flex: 1; min-width: 0; }
      .idc-fh-name {
        font-size: 11.5px; font-weight: 700; line-height: 1.08;
        text-transform: uppercase; letter-spacing: 0.5px;
        text-shadow: 0 1px 2px rgba(0,0,0,0.25);
        overflow: hidden; text-overflow: ellipsis;
      }
      .idc-fh-tag {
        margin-top: 1.5px;
        font-size: 5.6px; font-weight: 600; letter-spacing: 1px;
        text-transform: uppercase; color: var(--idc-gold-lt);
        white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
      }

      /* ================= HEXAGON PHOTO (glossy + gold rim) ================= */
      .idc-hex-wrap {
        position: relative; z-index: 3;
        margin-top: -16.5mm;
        height: 31mm;
        display: flex; justify-content: center; align-items: flex-start;
      }
      .idc-hex-shadow {
        position: absolute; top: 3mm; left: 50%; transform: translateX(-50%);
        width: 27mm; height: 27mm;
        background: radial-gradient(circle, rgba(19,36,92,0.28) 0%, rgba(19,36,92,0) 68%);
        clip-path: polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%);
      }
      .idc-hex-ring {
        position: relative;
        width: 30mm; height: 30mm;
        background: linear-gradient(150deg, var(--idc-gold-lt) 0%, var(--idc-gold) 55%, #A9842F 100%);
        padding: 2.5px;
        clip-path: polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%);
        display: flex; align-items: center; justify-content: center;
      }
      .idc-hex-photo {
        position: relative;
        width: 100%; height: 100%;
        background: #dfe3ea;
        clip-path: polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%);
        overflow: hidden;
      }
      .idc-hex-photo img { width: 100%; height: 100%; object-fit: cover; display: block; }
      .idc-hex-gloss {
        position: absolute; top: 0; left: 0; right: 0; height: 45%;
        background: linear-gradient(180deg, rgba(255,255,255,0.45) 0%, rgba(255,255,255,0) 100%);
        clip-path: polygon(50% 0%, 100% 25%, 100% 40%, 0% 40%, 0% 25%);
        pointer-events: none;
      }

      /* ================= NAME / ROLE / DIVIDER ================= */
      .idc-name {
        margin-top: 1px; padding: 0 3mm; text-align: center;
        font-size: 12.5px; font-weight: 700; color: var(--idc-ink);
        line-height: 1.12; letter-spacing: 0.2px;
      }
      .idc-role {
        margin-top: 1px; text-align: center;
        font-size: 6.8px; font-weight: 600; color: var(--idc-blue);
        letter-spacing: 1.2px; text-transform: uppercase;
      }
      .idc-divider {
        margin: 4px auto 0;
        width: 30mm; height: 6px;
        display: flex; align-items: center; justify-content: center;
        position: relative;
      }
      .idc-divider::before, .idc-divider-line {
        content: ''; position: absolute; top: 50%; width: 11mm; height: 1px;
        background: linear-gradient(90deg, rgba(201,162,75,0) 0%, var(--idc-gold) 100%);
      }
      .idc-divider::before { left: 0; }
      .idc-divider-line { right: 0; transform: scaleX(-1); }
      .idc-divider-diamond {
        width: 5px; height: 5px; background: var(--idc-gold);
        transform: rotate(45deg); z-index: 1;
        box-shadow: 0 0 0 2px #fff, 0 0 0 3px rgba(201,162,75,0.4);
      }

      /* ================= FIELDS ================= */
      .idc-fields {
        margin-top: 3px; padding: 0 6mm;
        display: flex; flex-direction: column;
      }
      .idc-field {
        display: grid; grid-template-columns: 16mm 3mm 1fr;
        align-items: center; padding: 2.4px 0;
        border-bottom: 1px solid #EEF1F5;
      }
      .idc-field:last-child { border-bottom: none; }
      .idc-label { font-size: 6.8px; font-weight: 600; color: var(--idc-muted); }
      .idc-colon { font-size: 6.8px; font-weight: 600; color: var(--idc-muted); }
      .idc-value {
        font-size: 7px; font-weight: 600; color: var(--idc-ink);
        overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
      }

      .idc-front-bar {
        margin-top: auto;
        height: 4mm;
        background: linear-gradient(90deg, var(--idc-blue-dk) 0%, var(--idc-blue) 50%, var(--idc-blue-lt) 100%);
        position: relative;
      }
      .idc-front-bar::after {
        content: ''; position: absolute; left: 0; right: 0; top: 0; height: 1.5px;
        background: linear-gradient(90deg, var(--idc-gold) 0%, var(--idc-gold-lt) 50%, var(--idc-gold) 100%);
      }

      /* ================= BACK ================= */
      .idc-back-header {
        position: relative;
        height: 13.5mm;
        overflow: hidden;
        display: flex; align-items: center; justify-content: center;
      }
      .idc-bh-base {
        position: absolute; inset: 0;
        background: linear-gradient(150deg, var(--idc-blue-lt) 0%, var(--idc-blue) 50%, var(--idc-blue-dk) 100%);
      }
      .idc-bh-facet {
        position: absolute; top: 0; right: -8mm; width: 40mm; height: 13.5mm;
        background: linear-gradient(120deg, rgba(255,255,255,0.14) 0%, rgba(255,255,255,0) 60%);
      }
      .idc-bh-gold {
        position: absolute; left: 0; right: 0; bottom: 0; height: 2px;
        background: linear-gradient(90deg, var(--idc-gold) 0%, var(--idc-gold-lt) 50%, var(--idc-gold) 100%);
      }
      .idc-bh-title {
        position: relative; z-index: 1;
        color: #fff; font-size: 7.5px; font-weight: 700;
        letter-spacing: 1.4px; text-transform: uppercase;
        text-shadow: 0 1px 2px rgba(0,0,0,0.25);
      }

      .idc-terms {
        margin-top: 5px; padding: 0 5mm;
        display: flex; flex-direction: column; gap: 4px;
      }
      .idc-term { display: flex; gap: 5px; align-items: flex-start; }
      .idc-bullet {
        width: 4.5px; height: 4.5px; border-radius: 50%;
        background: linear-gradient(150deg, var(--idc-gold-lt), var(--idc-gold));
        margin-top: 2.5px; flex-shrink: 0;
        box-shadow: 0 0 0 1.5px rgba(201,162,75,0.25);
      }
      .idc-term p { font-size: 5.8px; font-weight: 400; color: var(--idc-muted); line-height: 1.5; }

      .idc-gold-rule {
        margin: 5px 6mm 0;
        height: 1px;
        background: linear-gradient(90deg, rgba(201,162,75,0) 0%, var(--idc-gold) 50%, rgba(201,162,75,0) 100%);
      }

      .idc-dates {
        margin: 5px auto 0; width: 42mm;
        display: flex; flex-direction: column; gap: 2.5px;
      }
      .idc-drow { display: grid; grid-template-columns: 16mm 3mm 1fr; align-items: center; }
      .idc-dlabel { font-size: 6.4px; font-weight: 700; color: var(--idc-blue); }
      .idc-dvalue { font-size: 6.6px; font-weight: 600; color: var(--idc-ink); }

      .idc-qr-box {
        margin: 6px auto 0;
        width: 23mm; height: 23mm;
        border: 1.5px solid var(--idc-gold);
        border-radius: 4px;
        padding: 2px; background: #fff;
        box-shadow: 0 2px 6px rgba(19,36,92,0.12);
      }
      .idc-qr-box img { width: 100%; height: 100%; display: block; }

      .idc-back-foot {
        margin-top: auto;
        padding: 5px 5mm 6px;
        display: flex; justify-content: space-between; align-items: flex-end;
        border-top: 1px solid #E3E7EC;
      }
      .idc-back-logo { display: flex; align-items: center; gap: 2mm; max-width: 56%; }
      .idc-back-logo img { width: 18px; height: 18px; object-fit: contain; flex-shrink: 0; }
      .idc-back-logo-text strong {
        display: block; font-size: 6.5px; font-weight: 700; color: var(--idc-blue);
        text-transform: uppercase; line-height: 1.2;
      }
      .idc-back-logo-text span {
        display: block; font-size: 5px; font-weight: 500; color: var(--idc-muted);
        letter-spacing: 0.4px; text-transform: uppercase;
      }
      .idc-sign-box { width: 40%; text-align: center; }
      .idc-sign-script {
        font-family: 'Great Vibes', cursive;
        font-size: 13px; color: var(--idc-blue); line-height: 1; margin-bottom: 0;
      }
      .idc-principal-sig-img {
        max-height: 18px;
        max-width: 100%;
        object-fit: contain;
        display: block;
        margin: 0 auto;
      }
      .idc-line-sign { border-bottom: 1px solid var(--idc-ink); height: 2px; margin-bottom: 2px; }
      .idc-sign-box p { font-size: 6px; font-weight: 600; color: var(--idc-ink); letter-spacing: 0.3px; }
    </style>
  `;
}
