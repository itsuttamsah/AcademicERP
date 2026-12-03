/**
 * ID Card Template: Modern Navy-Gold
 * Card: 54mm x 85.6mm portrait. Sheet: landscape A4, 5 x 2 = 10 cards.
 * html2canvas-safe: wedges are CSS border-triangles (no clip-path/skew/pseudo shapes).
 * All rules scoped under .idc-print-root.
 */

export const templateMeta = {
  id: "idcard_modern_navy_gold",
  label: "Modern Navy-Gold ID Card",
  type: "filled",
  orientation: "landscape",
};

/** Await AFTER injecting markup, BEFORE html2pdf (prevents fallback fonts). */
export async function ensureFontsLoaded() {
  if (!document.fonts) return;
  try {
    await Promise.all([
      document.fonts.load("800 25px Montserrat"),
      document.fonts.load("700 10px Montserrat"),
      document.fonts.load("600 7px Montserrat"),
      document.fonts.load("500 7px Montserrat"),
      document.fonts.load('400 8px "Great Vibes"'),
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
  };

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
  },
) {
  return `
    <div class="idc-card">

      <div class="idc-topbar">
        <span>${regNo ? `Reg. No.: ${regNo}` : ""}</span>
        <span>${estdDate ? `ESTD: ${estdDate}` : ""}</span>
      </div>

      <header class="idc-head">
        <div class="idc-logo">${logoSrc ? `<img src="${logoSrc}" alt="Logo" crossorigin="anonymous">` : ""}</div>
        <div class="idc-school-text">
          <h1 class="idc-school-name">${schoolName || ""}</h1>
          <h3 class="idc-school-secondary">${schoolFull || ""}</h3>
          <p class="idc-school-address">${schoolAddr || ""}</p>
          <p class="idc-school-contact">${schoolEmail ? `Email: ${schoolEmail}` : ""}</p>
          <p class="idc-school-contact">${schoolContact ? `Phone: ${schoolContact}` : ""}</p>
        </div>
      </header>

      <section class="idc-band">
        <div class="idc-wedge idc-wedge-left-trim"></div>
        <div class="idc-wedge idc-wedge-left"></div>
        <div class="idc-wedge idc-wedge-right"></div>
        <div class="idc-photo-frame">
          ${card.photo ? `<img src="${card.photo}" alt="Student Photo" crossorigin="anonymous">` : ""}
        </div>
      </section>

      <section class="idc-info">
        <div class="idc-caption">Student Identity Card</div>
        <div class="idc-name">${card.name || ""}</div>

        <div class="idc-rows">
          <div class="idc-pill"><span class="idc-label">Student ID</span><span class="idc-colon">:</span><span class="idc-value">${card.studentId || ""}</span></div>
          <div class="idc-pill"><span class="idc-label">Class</span><span class="idc-colon">:</span><span class="idc-value">${card.className || ""}</span></div>
          <div class="idc-pill"><span class="idc-label">Section</span><span class="idc-colon">:</span><span class="idc-value">${card.sectionName || ""}</span></div>
          <div class="idc-pill"><span class="idc-label">Father's Name</span><span class="idc-colon">:</span><span class="idc-value">${card.fatherName || ""}</span></div>
          <div class="idc-pill"><span class="idc-label">Contact No.</span><span class="idc-colon">:</span><span class="idc-value">${card.contactNo || ""}</span></div>
          <div class="idc-pill"><span class="idc-label">Exp. Date</span><span class="idc-colon">:</span><span class="idc-value">${card.expiryDate || ""}</span></div>
        </div>
      </section>

      <footer class="idc-footer">
        <div class="idc-foot-row">
          <div class="idc-slogan">${slogan || ""}</div>
          <div class="idc-signature-box">
            <div class="idc-line-sign"></div>
            <p>Principal Signature</p>
          </div>
        </div>
        <div class="idc-bottombar">If found please, return it to school.</div>
      </footer>

    </div>
  `;
}

function getStyles() {
  return `
    <style>
      @import url('https://fonts.googleapis.com/css2?family=Great+Vibes&family=Montserrat:wght@500;600;700;800&display=swap');

      .idc-print-root, .idc-print-root *, .idc-print-root *::before, .idc-print-root *::after {
        box-sizing: border-box; margin: 0; padding: 0;
      }
      .idc-print-root {
        --idc-primary: #12355B;
        --idc-accent:  #D9A521;
        --idc-ink:     #22303E;
        --idc-muted:   #5A6B7F;
        --idc-pill:    #EEF1F5;
        font-family: 'Montserrat', Arial, sans-serif;
      }

      .idc-print-page {
        width: 296mm; height: 209mm;
        overflow: hidden; page-break-inside: avoid;
        display: grid;
        grid-template-columns: repeat(5, 54mm);
        grid-template-rows: repeat(2, 85.6mm);
        gap: 5mm 5mm;
        justify-content: center; align-content: center;
        background: #fff;
      }

      .idc-card {
        width: 54mm; height: 85.6mm;
        background: #FFFFFF;
        border: 1px solid #d8d8d8;
        overflow: hidden;
        display: flex; flex-direction: column;
        position: relative;
      }
      /* REMOVED: .idc-card > * { flex-shrink: 0; } which forced content to overflow */

      /* ===== TOP BAR ===== */
      .idc-topbar {
        background: var(--idc-primary); color: #fff;
        display: flex; justify-content: space-between;
        font-size: 6px; font-weight: 700;
        padding: 3px 8px;
        flex-shrink: 0;
      }

      /* ===== HEADER ===== */
      .idc-head {
        display: flex; align-items: center; gap: 1mm;
        padding: 5px 16px 4px;
        text-align:center;
        flex-shrink: 0;
      }
      .idc-logo {
        flex-shrink: 0; width: 8mm; height: 8mm;
        background: #fff; border: 1.5px solid var(--idc-accent);
        border-radius: 50%;
        display: flex; align-items: center; justify-content: center;
        overflow: hidden;
        margin-top:-28px;
      }
      .idc-logo img { width: 5.6mm; height: 5.4mm; object-fit: contain; display: block; }
      .idc-school-text { flex: 1; min-width: 0; }
      .idc-school-name {
        font-size: 27px; font-weight: 800; line-height: 0.90;
        color: var(--idc-primary); letter-spacing: 1px;
        font-family: 'Besley', 'Book Antiqua', 'Times New Roman', serif;
        display: -webkit-box;
        -webkit-line-clamp: 2; /* Limits to 2 lines max */
        -webkit-box-orient: vertical;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .idc-school-secondary {
        font-size: 5.5px; font-weight: 700; color: var(--idc-primary);
        letter-spacing: 0.2px; white-space: nowrap; margin-top: 1px;
        overflow: hidden;
        text-overflow: ellipsis;
        font-family: 'Besley', 'Book Antiqua', 'Times New Roman', serif;
      }
      .idc-school-address { 
        font-size: 6.8px; font-weight: 500; color: var(--idc-muted); font-family: "Monotype Corsiva", "Dancing Script", cursive;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .idc-school-contact { 
        font-size: 6.2px; font-weight: 500; color: var(--idc-muted); line-height: 1.5; 
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      /* ===== WEDGE BAND + PHOTO ===== */
      .idc-band { position: relative; height: 88px; margin-top:-5px; flex-shrink: 0; }
      .idc-wedge { position: absolute; top: 0; width: 0; height: 0; }
      .idc-wedge-left-trim {
        left: 0;
        border-left: 132px solid var(--idc-accent);
        border-top: 44px solid transparent;
        border-bottom: 44px solid transparent;
      }
      .idc-wedge-left {
        left: 0; top: 2px;
        border-left: 130px solid var(--idc-primary);
        border-top: 42px solid transparent;
        border-bottom: 42px solid transparent;
      }
      .idc-wedge-right {
        right: 0;
        border-right: 130px solid var(--idc-accent);
        border-top: 44px solid transparent;
        border-bottom: 44px solid transparent;
      }
      .idc-photo-frame {
        position: absolute; left: 29%; top: 7px;
        width: 70px; height: 70px;
        border: 2px solid var(--idc-accent); border-radius: 50%;
        background: #f2f2f2; overflow: hidden; z-index: 2;
      }
      .idc-photo-frame img { width: 100%; height: 100%; object-fit: cover; display: block; }

      /* ===== INFO ===== */
      .idc-info { 
        text-align: center; 
        flex-grow: 1;    /* Takes up remaining space */
        flex-shrink: 1;  /* Can shrink if content is too tall */
        min-height: 0;   /* Crucial for flex shrinking */
        display: flex; 
        flex-direction: column; 
        overflow: hidden; /* Prevents pushing footer */
      }
      .idc-caption {
        margin-top: 0px;
        font-size: 5.5px; font-weight: 600; color: #8A94A0;
        letter-spacing: 1.5px; text-transform: uppercase;
        flex-shrink: 0;
      }
      .idc-name {
        margin-top: 0px; padding: 0 3mm;
        font-size: 10.5px; font-weight: 800; color: var(--idc-primary);
        line-height: 1.2;
        flex-shrink: 0;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        text-transform: uppercase;
      }
      .idc-rows {
        margin-top: 3px; padding: 0 4mm;
        display: flex; flex-direction: column; gap: 2px;
        flex-shrink: 1;
        min-height: 0;
        overflow: hidden;
      }
      .idc-pill {
        background: var(--idc-pill); border-radius: 3px;
        padding: 2px 2.5mm;
        display: grid; grid-template-columns: 16mm 2.5mm 1fr;
        align-items: center; text-align: left;
      }
      .idc-label { 
        font-size: 6px; font-weight: 700; color: var(--idc-ink); line-height: 1.2; 
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .idc-colon { font-size: 6px; font-weight: 700; color: var(--idc-ink); }
      .idc-value { 
        font-size: 6px; font-weight: 500; color: var(--idc-ink); line-height: 1.2; 
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      /* ===== FOOTER (pinned) ===== */
      .idc-footer { 
        margin-top: auto; /* Pushes footer to the absolute bottom */
        flex-shrink: 0;   /* Ensures footer never shrinks */
      }
      .idc-foot-row {
        display: flex; justify-content: space-between; align-items: flex-end;
        padding: 2px 10px 4px;
      }
      .idc-slogan {
        font-family: "Monotype Corsiva", "Dancing Script", cursive;
        font-size: 9px; color: var(--idc-accent);
      }
      .idc-signature-box { width: 34%; text-align: center; }
      .idc-line-sign { border-bottom: 1px dotted #000; margin: 0 auto 3px auto; height: 10px; }
      .idc-signature-box p { font-size: 6px; font-weight: 600; color: var(--idc-ink); }
      .idc-bottombar {
        background: var(--idc-primary);
        border-top: 2px solid var(--idc-accent);
        color: #fff; text-align: center;
        font-size: 7px; font-weight: 600;
        padding: 2px;
      }
    </style>
  `;
}
