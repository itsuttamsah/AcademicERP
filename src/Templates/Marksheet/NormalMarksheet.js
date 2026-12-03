/**
 * Marksheet Template: Normal (Standard Report Card)
 *
 * Layout      : One A4 portrait page per student
 * Fonts       : Besley, Lora, Times New Roman (loaded via Google Fonts)
 * Design      : Matches Normal_Marksheet.html / Normal_Marksheet.css exactly.
 * Config      : Reads General Configuration from /api/exam-setup/general-config
 *               and conditionally renders:
 *               - Rank rows (showRankForFail, showRankInMarksheet)
 *               - Division row (showDivisionForFail)
 *               - GPA / Grade Point row (showGradePointInMarksheet)
 *               - Comment / Remarks box (allowSubjectwiseComment)
 *               - QR Code (showQRCode)
 *               - Student Photo (showStudentPhoto)
 *               - Result / Pass / Fail symbols (resultPass, resultFail, etc.)
 *               - Fail star marks on obtained columns (failStarTH, failStarPR)
 *               - No. of decimal places (noOfDecimal)
 */

// ── Template Metadata ─────────────────────────────────────────────────────────
export const templateMeta = {
  id: "marksheet_normal",
  label: "Normal Marksheet",
  type: "filled",
  orientation: "portrait",
};

// ── Default General Config (used as fallback when API is unreachable) ─────────
const DEFAULT_CONFIG = {
  showRankForFail: false,
  showDivisionForFail: false,
  allowSubjectwiseComment: false,
  showStudentPhoto: false,
  showQRCode: false,
  showRankInMarksheet: true,
  showGradePointInMarksheet: true,
  resultPass: "PASS",
  resultFail: "FAIL",
  resultPassGrace: "PASS",
  absentSymbol: "AB",
  withheldSymbol: "W",
  noOfDecimal: 0,
  failStarTH: false,
  failStarPR: false,
  failStarBOTH: false,
  divisionType: "PercentageWise",
};

// ── Fetch General Configuration from backend ─────────────────────────────────
async function fetchGeneralConfig(apiUrl) {
  try {
    if (!apiUrl) return DEFAULT_CONFIG;
    const token = localStorage.getItem("erp_token");
    const res = await fetch(`${apiUrl}/api/exam-setup/general-config`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    // Guard: only parse if response is OK AND content is JSON
    // (a misconfigured server or SPA fallback returns HTML with status 200)
    const contentType = res.headers.get("content-type") || "";
    if (res.ok && contentType.includes("application/json")) {
      const data = await res.json();
      if (data && Object.keys(data).length > 0) {
        return { ...DEFAULT_CONFIG, ...data };
      }
    }
  } catch (e) {
    // Silently fall back — the marksheet still works with safe defaults
    console.warn("GeneralConfig fetch failed, using defaults:", e.message);
  }
  return DEFAULT_CONFIG;
}

// ── Styles (mirrors Normal_Marksheet.css exactly, scoped to .a4-page) ────────
function getStyles() {
  return `
    @import url('https://fonts.googleapis.com/css2?family=Besley:wght@700&family=Cinzel:wght@700&family=Libre+Baskerville:wght@700&family=Lora:wght@400;700&display=swap');
    
    @page { size: A4 portrait; margin: 0; }

    /* Scoped reset — avoids polluting the live app DOM */
    .a4-page,
    .a4-page * { margin: 0; padding: 0; box-sizing: border-box; }

    /* ==========================
       A4 PAPER
    ========================== */
    .a4-page {
        width: 210mm;
        height: 297mm;
        min-height: 297mm;
        background: #fff;
        padding: 6.35mm;
        box-sizing: border-box;
        box-shadow: 0 0 10px rgba(0,0,0,.2);
        font-family: "Times New Roman", serif;
    }

    .marksheet {
        width: 100%;
        height: 100%;
        min-height: 100%;
        border: 2px solid #000;
        padding: 5px;
        position: relative;
        display: flex;
        flex-direction: column;
    }

    /* ==========================
       HEADER
    ========================== */
    .heading {
        display: flex;
        align-items: center;
    }

    .school-logo {
        width: 115px;
        display: flex;
        justify-content: center;
        align-items: center;
    }

    .school-logo img {
        width: 80px;
        height: 70px;
        object-fit: contain;
    }
    .school-logo-placeholder {
      width: 90px;
      height: 90px;
      border: 1px solid #ccc;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 10px;
      color: #999;
    }

    /* Student photo in header (optional) */
    .student-photo {
      width: 80px;
      height: 90px;
      border: 1px solid #555;
      object-fit: cover;
      margin-left: auto;
      margin-right: 4px;
    }
    .student-photo-placeholder {
      width: 80px;
      height: 90px;
      border: 1px solid #555;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 9px;
      color: #aaa;
      margin-left: auto;
      margin-right: 4px;
    }

    .school-info {
        flex: 1;
        display: flex;
        align-items: center;
        gap: 12px;
    }

    .school-info-left {
        flex: 1.4;
        text-align: center;
        margin-right: 10px;
    }
    .school-name {
        font-family: 'Besley', serif;
        font-size: 65px;
        line-height: 1;
        margin-bottom: 18px;
        text-transform: uppercase;
    }
    .school-secondary {
        font-family: 'Besley', serif;
        font-size: 13.2px;
        margin-top: -23px;
        text-transform: uppercase;
    }
    .center-line {
        width: 1px;
        height: 74px;
        background: #555;
        margin-top: 5px;
    }
    .school-info-right {
        flex: 1.2;
        text-align: center;
        font-family: 'Lora', serif;
        line-height: 1.3;
        padding-right: 20px;
    }

    .school-address {
        font-size: 21px;
        font-family: "Monotype Corsiva", cursive;
        padding-top: 7px;
        margin-bottom: -2px;
    }

    .school-phone,
    .school-website,
    .school-gmail {
        font-size: 13px;
        font-family: Cambria, Cochin, Georgia, Times, 'Times New Roman', serif;
    }

    .divider {
        width: 94%;
        margin: 1px auto 0;
        border: none;
        border-top: 1px solid #545353;
    }

    .marksheet-heading {
        text-align: center;
    }
    .marksheet-heading .exam-type {
        font-family: 'Besley', serif;
    }

    .report-title {
        font-family: Cambria, Cochin, Georgia, Times, 'Times New Roman', serif;
        font-size: 24px;
        margin-top: -5px;
    }

    /* ==========================
       STUDENT INFO
    ========================== */
    .student-info {
        margin: 8px 20px -15px 20px;
        font-family: "Times New Roman", serif;
        font-size: 17px;
    }

    .info-row {
        display: flex;
        gap: 22px;
        margin-bottom: 4px;
    }

    .info-main {
        display: flex;
        flex: 1;
        gap: 22px;
    }

    .info-side {
        display: flex;
        align-items: center;
        width: auto;
        min-width: 200px;
    }

    .info-field {
        display: flex;
        align-items: center;
        flex: 1;
    }

    .info-field.wide {
        flex: 3;
    }

    .info-field.medium {
        flex: 1.3;
    }

    .info-field.small {
        flex: 0.8;
    }

    .label {
        font-weight: bold;
        white-space: nowrap;
        margin-right: 6px;
    }

    .label::after {
        content: " :";
    }

    .value {
        flex: 1;
        border-bottom: 1px dotted #000;
        min-height: 24px;
        padding: 0 5px 2px;
        font-size: 18px;
        display: flex;
        align-items: flex-end;
    }

    /* ==========================
       MARKS TABLE
    ========================== */
    .marks-table {
        margin: 15px 20px;
    }

    .marks-table table {
        width: 100%;
        border-collapse: collapse;
        table-layout: fixed;
        border: 1px solid #000;
        font-family: "Times New Roman", serif;
        margin-top:10px;
    }

    .marks-table th {
        border: 1px solid #000;
        text-align: center;
        padding: 4px;
        font-size: 16px;
        font-weight: bold;
    }

    .marks-table td {
        border-left: 1px solid #000;
        border-right: 1px solid #000;
        border-top: none;
        border-bottom: none;
        text-align: center;
        padding: 3px 4px;
        font-size: 15px;
    }

    .subject {
        text-align: left;
        padding-left: 20px;
    }

    .a4-page tbody tr {
        height: 26px;
    }

    /* Grand total row */
    .grand-total td {
        border-top: 1px solid #000;
        border-bottom: 1px solid #000;
        font-weight: bold;
        text-align: center;
    }

    .subject-name {
        text-align: left;
    }

    .marks-table tbody td:nth-child(2) {
        text-align: left;
        padding-left: 15px;
    }

    /* Fail star on marks */
    .fail-star { color: #c00; font-weight: bold; }

    /*==========================
    FOOTER
    ===========================*/
    .report-footer {
        display: grid;
        grid-template-columns: 37% 61%;
        gap: 8px;
        margin: 0px 20px;
    }

    /* Left */
    .remarks-box {
        height: 160px;
        border: 1px solid #000;
        padding: 6px;
        font-size: 15px;
    }

    .issue-section {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-top: 2px;
        
    }

    .date-value {
        text-align: center;
        font-size: 15px;
    }

    .date-line {
        width: 120px;
        border-bottom: 1px dotted #000;
        margin: 4px auto;
    }

    .issue-date strong {
        font-size: 16px;
        text-align: center;
        margin-left:10px;
    }

    .qr-box img {
        width: 75px;
        height: 75px;
    }
    .qr-placeholder {
      width: 75px;
      height: 75px;
      border: 1px solid #ccc;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 9px;
      color: #aaa;
    }

    /* Right Tables */
    .result-table,
    .attendance-table {
        width: 100%;
        border-collapse: collapse;
        margin-bottom: 5px;
        table-layout: fixed;
    }

    .result-table td,
    .result-table th,
    .attendance-table td,
    .attendance-table th {
        border: 1px solid #000;
        padding: 5px;
        text-align: center;
        font-size: 14px;
    }

    .result-table th {
        white-space: nowrap;
    }

    .attendance-table th {
        font-weight: bold;
    }

    /*==========================
    SIGNATURES
    ===========================*/
    .signature-section {
        margin: 95px 20px 0;
        display: flex;
        justify-content: space-between;
    }

    .signature {
        width: 180px;
        text-align: center;
    }

    .sign-line {
        border-top: 1px dotted #000;
        margin-bottom: 8px;
    }

    .signature p {
        font-size: 16px;
    }
  `;
}

// ── Format decimal helper ─────────────────────────────────────────────────────
function fmt(value, decimals = 0) {
  if (value === null || value === undefined || value === "") return "";
  const n = parseFloat(value);
  if (isNaN(n)) return value;
  return decimals > 0 ? n.toFixed(decimals) : Math.round(n).toString();
}

// ── Determine result symbol based on config ───────────────────────────────────
function getResultSymbol(isFail, isAbsent, isWithheld, cfg) {
  if (isAbsent) return cfg.resultAbsent || cfg.absentSymbol || "AB";
  if (isWithheld) return cfg.resultWithheld || cfg.withheldSymbol || "W";
  return isFail ? cfg.resultFail || "FAIL" : cfg.resultPass || "PASS";
}

// ── Per-student page HTML ─────────────────────────────────────────────────────
function buildStudentPage(
  student,
  schoolInfo,
  examName,
  issueDate,
  cfg,
  isLastPage,
) {
  const {
    name,
    className,
    sectionName,
    rollNo,
    fathersName,
    dob,
    studentId,
    classId,
    subjects = [],
    totalFull,
    totalPass,
    totalObtained,
    percentage,
    schoolDays,
    presentDays,
    absentDays,
    rankInSection,
    outOfSection,
    rankInClass,
    outOfClass,
    highestInClass,
    highestInSection,
    highestGpaInClass,
    highestGpaInSection,
    division: studentDivision,
    gpa,
    photoUrl,
    qrUrl,
    lowestInClass,
    overallResult,
  } = student;

  const dec = parseInt(cfg.noOfDecimal) || 0;

  // Determine pass / fail / not-attempted.
  // Prefer the backend-computed overall result ('-' | 'Pass' | 'Fail') over
  // re-deriving it from `subjects` — an empty/no-marks-entered subjects array
  // was previously defaulting to isFail = false, which showed "PASS" on every
  // marksheet even when nothing had been entered yet.
  const hasOverallResult =
    overallResult !== undefined && overallResult !== null;
  const noMarksEntered =
    overallResult === "-" || (!hasOverallResult && subjects.length === 0);
  const isFail = hasOverallResult
    ? overallResult === "Fail"
    : subjects.some((s) => s.result === "Fail" || s.result === "FAIL");
  const resultSymbol = noMarksEntered
    ? "-"
    : getResultSymbol(isFail, false, false, cfg);

  // Division: blank for fail students if showDivisionForFail is false
  const divisionValue =
    !isFail || cfg.showDivisionForFail ? (studentDivision ?? "-") : "";

  // Rank: blank for fail students if showRankForFail is false
  const showRankRow = cfg.showRankInMarksheet;
  const rankInSectionDisplay =
    !isFail || cfg.showRankForFail ? (rankInSection ?? "-") : "";
  const rankInClassDisplay =
    !isFail || cfg.showRankForFail ? (rankInClass ?? "-") : "";

  // GPA / Grade Point
  const showGPA = cfg.showGradePointInMarksheet;

  // School logo
  const logoSrc = schoolInfo?.document_logo || schoolInfo?.logo || "";

  // School name split
  const rawName = schoolInfo?.name || "";
  const nameParts = rawName.trim().split(/\s+/);
  const bigName = nameParts[0] || "";
  const restName = nameParts.slice(1).join(" ");

  const address = schoolInfo?.address || "";
  const phone = schoolInfo?.phone || "";
  const email = schoolInfo?.email || "";
  const website = schoolInfo?.website || "";

  // Fail star logic
  let shouldStarTH = cfg.failStarTH || cfg.failStarBOTH;
  let shouldStarPR = cfg.failStarPR || cfg.failStarBOTH;

  if (cfg.failStarClasswise && cfg.failStarClasswiseData && classId) {
    const classCfg = cfg.failStarClasswiseData[classId];
    if (classCfg) {
      shouldStarTH = classCfg.th || classCfg.both;
      shouldStarPR = classCfg.pr || classCfg.both;
    }
  }

  function starredTH(sub) {
    if (!shouldStarTH) return fmt(sub.obtain_th ?? sub.obtained ?? "", dec);
    const failed =
      sub.result === "Fail" ||
      sub.result === "FAIL" ||
      (sub.obtain_th !== null &&
        sub.obtain_th !== undefined &&
        sub.pass_th !== null &&
        sub.obtain_th < sub.pass_th);
    const val = fmt(sub.obtain_th ?? sub.obtained ?? "", dec);
    return val !== "" && failed
      ? `<span class="fail-star">${val}*</span>`
      : val;
  }

  function starredPR(sub) {
    if (!shouldStarPR) return fmt(sub.obtain_pr ?? "", dec);
    const failed =
      sub.obtain_pr !== null &&
      sub.obtain_pr !== undefined &&
      sub.pass_pr !== null &&
      sub.obtain_pr < sub.pass_pr;
    const val = fmt(sub.obtain_pr ?? "", dec);
    return val !== "" && failed
      ? `<span class="fail-star">${val}*</span>`
      : val;
  }

  // Padding rows (always 13-subject capacity)
  const MIN_ROWS = 13;
  const padCount = Math.max(0, MIN_ROWS - subjects.length);

  let calculatedTotalPass = 0;

  const subjectRows = subjects
    .map((sub, i) => {
      // If a subject has no PR marks, keep it blank instead of showing 0
      // fmt(value, 0) strips decimal places: 100.00 → 100, 40.00 → 40
      const fullPr =
        sub.full_pr !== null &&
        sub.full_pr !== undefined &&
        parseFloat(sub.full_pr) > 0
          ? fmt(sub.full_pr, 0)
          : "";
      const passPr =
        sub.pass_pr !== null &&
        sub.pass_pr !== undefined &&
        parseFloat(sub.pass_pr) > 0
          ? fmt(sub.pass_pr, 0)
          : "";

      // Accumulate total pass
      calculatedTotalPass +=
        (parseFloat(sub.pass_th) || 0) + (parseFloat(sub.pass_pr) || 0);

      return `
    <tr>
      <td>${i + 1}</td>
      <td class="subject subject-name">${sub.subject_name || ""}</td>
      <td>${fmt(sub.full_th, 0)}</td>
      <td>${fullPr}</td>
      <td>${fmt(sub.pass_th, 0)}</td>
      <td>${passPr}</td>
      <td>${starredTH(sub)}</td>
      <td>${starredPR(sub)}</td>
      <td>${fmt(sub.obtained ?? "", dec)}</td>
      <td>${sub.highest_in_class ?? ""}</td>
    </tr>`;
    })
    .join("");

  const padRows = Array.from(
    { length: padCount },
    () => `
    <tr>
      <td></td><td class="subject subject-name"></td><td></td><td></td><td></td>
      <td></td><td></td><td></td><td></td><td></td>
    </tr>`,
  ).join("");

  // ── Student Photo (conditional) ────────────────────────────────────────────
  const photoHTML = cfg.showStudentPhoto
    ? photoUrl
      ? `<img class="student-photo" src="${photoUrl}" alt="Student Photo" crossorigin="anonymous">`
      : `<div class="student-photo-placeholder">PHOTO</div>`
    : "";

  // ── Remarks box: display Teacher's Remarks ─────────────
  const studentRemark = (
    student.remarks ||
    student.comment ||
    student.teacherRemarks ||
    student.teacher_remarks ||
    ""
  ).trim();

  const remarksHTML = `
    <div class="remarks-box">
      <div style="font-weight: bold; margin-bottom: 3px; font-size: 14px;">Remarks:</div>
      <div style="font-style: italic; font-size: 13px; color: #1e293b; line-height: 1.35; word-break: break-word; white-space: pre-wrap;">${studentRemark}</div>
    </div>
  `;

  // ── Result table rows (conditional) ───────────────────────────────────────
  // Always show: Result, Percentage, HM in Section, Out of Section, HG in Class, Out of Class, HM in Class
  // Division row: always present but value may be blank for fail students
  // Rank rows: only shown if showRankInMarksheet is true; value blank for fail if showRankForFail=false

  return `
    <div class="a4-page" style="${isLastPage ? "" : "page-break-after:always;"}">
      <div class="marksheet">

        <!-- HEADER -->
        <div class="heading">
          <div class="school-logo">
            ${
              logoSrc
                ? `<img src="${logoSrc}" alt="School Logo" crossorigin="anonymous">`
                : `<div class="school-logo-placeholder">LOGO</div>`
            }
          </div>
          <div class="school-info">
            <div class="school-info-left">
              <h1 class="school-name">${bigName}</h1>
              <h3 class="school-secondary">${restName}</h3>
            </div>
            <div class="center-line"></div>
            <div class="school-info-right">
              <p class="school-address">${address}</p>
              ${phone ? `<p class="school-phone">Phone: <span>${phone}</span></p>` : ""}
              ${email ? `<p class="school-gmail">Gmail: <span>${email}</span></p>` : ""}
              ${website ? `<p class="school-website">Website: <span>${website}</span></p>` : ""}
            </div>
          </div>
          ${photoHTML}
        </div>

        <hr class="divider">

        <!-- TITLE -->
        <div class="marksheet-heading">
          <h3 class="exam-type">${examName}</h3>
          <h3 class="report-title">REPORT-CARD</h3>
        </div>

        <!-- STUDENT INFO -->
        <div class="student-info">
          <div class="info-row">
            <div class="info-main">
              <div class="info-field wide">
                <span class="label">Student's Name</span>
                <span class="value">${name || ""}</span>
              </div>
            </div>
            <div class="info-side">
              <span class="label">Student ID</span>
              <span class="value">${studentId ?? ""}</span>
            </div>
          </div>

          <div class="info-row">
            <div class="info-main">
              <div class="info-field">
                <span class="label">Class</span>
                <span class="value">${className || ""}</span>
              </div>
              <div class="info-field">
                <span class="label">Section</span>
                <span class="value">${sectionName || ""}</span>
              </div>
            </div>
            <div class="info-side">
              <span class="label">Roll No.</span>
              <span class="value">${rollNo ?? ""}</span>
            </div>
          </div>

          <div class="info-row">
            <div class="info-main">
              <div class="info-field wide">
                <span class="label">Father's Name</span>
                <span class="value">${fathersName || ""}</span>
              </div>
            </div>
            <div class="info-side">
              <span class="label">Date of Birth</span>
              <span class="value">${dob || ""}</span>
            </div>
          </div>
        </div>

        <!-- MARKS TABLE -->
        <div class="marks-table">
          <table>
            <colgroup>
              <col style="width:6%">
              <col style="width:32%">
              <col style="width:8%">
              <col style="width:8%">
              <col style="width:8%">
              <col style="width:8%">
              <col style="width:8%">
              <col style="width:8%">
              <col style="width:10%">
              <col style="width:12%">
            </colgroup>
            <thead>
              <tr>
                <th rowspan="2">S.N</th>
                <th rowspan="2">SUBJECTS</th>
                <th colspan="2">FULL MARKS</th>
                <th colspan="2">PASS MARKS</th>
                <th colspan="2">OBTAINED MARKS</th>
                <th rowspan="2">TOTAL</th>
                <th rowspan="2">Highest<br>in Class</th>
              </tr>
              <tr>
                <th>TH</th><th>PR</th>
                <th>TH</th><th>PR</th>
                <th>TH</th><th>PR</th>
              </tr>
            </thead>
            <tbody>
              ${subjectRows}
              ${padRows}
              <tr class="grand-total">
                <td colspan="2">GRAND TOTAL</td>
                <td colspan="2" style="text-align: center;">${fmt(totalFull, dec)}</td>
                <td colspan="2" style="text-align: center;">${fmt(calculatedTotalPass, dec)}</td>
                <td colspan="2"></td>
                <td style="text-align: center;">${fmt(totalObtained, dec)}</td>
                <td></td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- FOOTER -->
        <div class="report-footer">

          <!-- Left Panel -->
          <div class="left-panel">
            ${remarksHTML}
            <div class="issue-section">
              <div class="issue-date">
                <div class="date-value">${issueDate || ""}</div>
                <div class="date-line"></div>
                <strong>Date of Issue</strong>
              </div>
              ${cfg.showQRCode ? (qrUrl ? `<div class="qr-box"><img src="${qrUrl}" alt="QR Code" crossorigin="anonymous"></div>` : `<div class="qr-placeholder">QR Code</div>`) : ""}
            </div>
          </div>

          <!-- Right Panel -->
          <div class="right-panel">
            <table class="result-table">
              <colgroup>
                <col style="width:26%">
                <col style="width:20%">
                <col style="width:30%">
                <col style="width:24%">
              </colgroup>
              <tr>
                <th>Result</th>
                <td>${resultSymbol}</td>
                <th>HG in Section</th>
                <td>${highestInSection !== undefined && highestInSection !== null ? fmt(highestInSection, dec) : "-"}</td>
              </tr>
              <tr>
                <th>Percentage</th>
                <td>${percentage !== null && percentage !== undefined ? fmt(percentage, dec) + "%" : "-"}</td>
                <th>Rank in Section</th>
                <td>${showRankRow ? rankInSectionDisplay : ""}</td>
              </tr>
              <tr>
                <th>Division</th>
                <td>${divisionValue}</td>
                <th>Out of Section</th>
                <td>${outOfSection ?? "-"}</td>
              </tr>
              <tr>
                <th>HG in Class</th>
                <td>${highestGpaInClass !== undefined && highestGpaInClass !== null ? fmt(highestGpaInClass, 2) : gpa !== undefined && gpa !== null ? fmt(gpa, 2) : "-"}</td>
                <th>Rank in Class</th>
                <td>${showRankRow ? rankInClassDisplay : ""}</td>
              </tr>
              <tr>
                <th>HM in Class</th>
                <td>${highestInClass ?? "-"}</td>
                <th>Out of Class</th>
                <td>${outOfClass ?? "-"}</td>
              </tr>
            </table>

            <table class="attendance-table">
              <tr>
                <th>School Days</th>
                <th>Present Days</th>
                <th>Absent Days</th>
              </tr>
              <tr>
                <td>${schoolDays ?? "0"}</td>
                <td>${presentDays ?? "0"}</td>
                <td>${absentDays ?? "0"}</td>
              </tr>
            </table>
          </div>
        </div>

        <!-- SIGNATURES -->
        <div class="signature-section">
          <div class="signature"><div class="sign-line"></div><p>Class Teacher</p></div>
          <div class="signature"><div class="sign-line"></div><p>School Seal</p></div>
          <div class="signature"><div class="sign-line"></div><p>Principal</p></div>
        </div>

      </div>
    </div>`;
}

// ── Main Build Function ───────────────────────────────────────────────────────
/**
 * Synchronous — MarkSheetPage.jsx pre-fetches General Config and passes it
 * in as `genConfig`. If not supplied, DEFAULT_CONFIG safe defaults are used.
 *
 * @param {Object}  params
 * @param {Array}   params.students   – Array of student result objects from /api/tabulation
 * @param {Object}  params.schoolInfo – From ScheduleContext
 * @param {string}  params.examName   – e.g. "First Terminal Examination 2083"
 * @param {string}  params.issueDate  – BS date string for Date of Issue
 * @param {Object}  [params.genConfig]– Pre-fetched General Config (passed from MarkSheetPage)
 */
export function buildHTML({
  students = [],
  schoolInfo = {},
  examName = "",
  issueDate = "",
  genConfig = null,
  examId = "",
}) {
  // Merge with defaults so every key is guaranteed to exist
  const cfg = { ...DEFAULT_CONFIG, ...(genConfig || {}), examId };

  const pages = students
    .map((student, idx) =>
      buildStudentPage(
        student,
        schoolInfo,
        examName,
        issueDate,
        cfg,
        idx === students.length - 1,
      ),
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <style>
    ${getStyles()}
    body {
      margin: 0;
      padding: 20px 0;
      background: #334155;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 24px;
    }
  </style>
</head>
<body>
  ${pages}
</body>
</html>`;
}
