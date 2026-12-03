/**
 * Admit Card Template: Form Admit Card
 *
 * Layout: 2 Admit Cards per A4 Portrait page (blank fields, dates auto-filled, subjects blank)
 */

export const templateMeta = {
    id: 'form_admit_card',
    label: 'Form Admit Card',
    type: 'blank',
    orientation: 'portrait',
};

export function buildHTML({ schoolName, schoolFull, schoolAddr, schoolContact, schoolEmail, examName, logoSrc, scheduleData = [], adToBs }) {

    const sortedSchedule = [...scheduleData].sort((a, b) => new Date(a.exam_date) - new Date(b.exam_date));

    const shiftName = sortedSchedule[0]?.shift_name || '';
    const startTime = sortedSchedule[0]?.start_time?.substring(0, 5) || '';

    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

    const getDayName = (dateStr) => {
        if (!dateStr) return '';
        const d = new Date(dateStr);
        if (isNaN(d.getTime())) return '';
        return days[d.getDay()];
    };

    const getFormattedDate = (dateStr) => {
        if (!dateStr) return '';
        const bsDate = adToBs ? adToBs(dateStr) : dateStr;
        const dayName = getDayName(dateStr);
        return `${bsDate} - ${dayName}`;
    };

    const rowCount = Math.max(Math.ceil(sortedSchedule.length / 2), 4);
    let routineRowsHTML = '';
    for (let i = 0; i < rowCount; i++) {
        const item1 = sortedSchedule[i * 2];
        const item2 = sortedSchedule[i * 2 + 1];
        const date1 = item1 ? getFormattedDate(item1.exam_date) : '';
        const date2 = item2 ? getFormattedDate(item2.exam_date) : '';
        routineRowsHTML += `
      <tr>
        <td class="data-cell">${date1}</td>
        <td class="data-cell"></td>
        <td class="data-cell">${date2}</td>
        <td class="data-cell"></td>
      </tr>`;
    }

    const logoHTML = logoSrc ? `<img src="${logoSrc}" alt="school-logo">` : '';

    const admitCard = () => `
    <div class="admitCard">
      <div class="heading">
        <div class="school-logo">${logoHTML}</div>
        <div class="school-info">
          <div class="school-info-left">
            <h1 class="school-name">${schoolName}</h1>
            <h4 class="school-secondary">${schoolFull}</h4>
          </div>
          <div class="line"></div>
          <div class="school-info-right">
            <p class="school-address">${schoolAddr}</p>
            ${schoolContact ? `<p class="school-contact">Phone: ${schoolContact}</p>` : ''}
            ${schoolEmail ? `<p class="school-gmail">Gmail: ${schoolEmail}</p>` : ''}
          </div>
        </div>
      </div>
      <hr class="center-line">
      <div class="title">
        <h3 class="exam-name">${examName}</h3>
        <h3 class="form-title">Admit Card</h3>
      </div>

      <div class="student-info">
        <div class="two-col">

          <!-- LEFT COLUMN (flex: 3) -->
          <div class="col-left">
            <div class="si-row">
              <span class="label" style="width:100px">Student Name</span>
              <span class="colon">:</span>
              <span class="fill-line"></span>
            </div>
            <div class="si-row">
              <span class="label" style="width:45px">Class</span>
              <span class="colon">:</span>
              <span class="fill-line"></span>
              <span class="label" style="width:58px; margin-left:10px">Section</span>
              <span class="colon">:</span>
              <span class="fill-line"></span>
            </div>
            <div class="si-row">
              <span class="label" style="width:105px">Father's Name</span>
              <span class="colon">:</span>
              <span class="fill-line"></span>
            </div>
            <div class="si-row">
              <span class="label" style="width:60px">District</span>
              <span class="colon">:</span>
              <span class="fill-line"></span>
              <span class="label" style="width:35px; margin-left:10px">Tole</span>
              <span class="colon">:</span>
              <span class="fill-line"></span>
            </div>
          </div>

          <!-- RIGHT COLUMN (flex: 2) -->
          <div class="col-right">
            <div class="si-row">
              <span class="label" style="width:50px">DOB</span>
              <span class="colon">:</span>
              <span class="fill-line"></span>
            </div>
            <div class="si-row">
              <span class="label" style="width:55px">Roll No.</span>
              <span class="colon">:</span>
              <span class="fill-line"></span>
            </div>
            <div class="si-row">
              <span class="label" style="width:75px">Contact No.</span>
              <span class="colon">:</span>
              <span class="fill-line"></span>
            </div>
            <div class="si-row">
              <span class="label" style="width:60px">Ward No.</span>
              <span class="colon">:</span>
              <span class="fill-line"></span>
            </div>
          </div>

        </div>
      </div>

      <div class="routine">
        <table>
          <tr>
            <th>Date</th>
            <th>Subjects</th>
            <th>Date</th>
            <th>Subjects</th>
          </tr>
          ${routineRowsHTML}
        </table>
        <div class="footer">
          <div class="signature-box">
            <div class="line-sign"></div>
            <p>Date</p>
          </div>
          <div class="signature-box">
            <div class="line-sign"></div>
            <p>School Seal</p>
          </div>
          <div class="signature-box">
            <div class="line-sign"></div>
            <p>Principal Signature</p>
          </div>
        </div>
      </div>
    </div>`;

    const page = `
    <div class="admitCard-Layout">
      ${admitCard()}
      ${admitCard()}
    </div>`;

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Form Admit Card</title>
  <link href="https://fonts.googleapis.com/css2?family=Besley:wght@700&display=swap" rel="stylesheet">
  ${getStyles()}
</head>
<body>${page}</body>
</html>`.trim();
}

function getStyles() {
    return `<style>
    * {
      padding: 0;
      margin: 0;
      box-sizing: border-box;
    }

    @page {
      size: A4;
      margin: 0 5px;
    }

    body {
      background-color: #f3f3f3;
      font-family: "Times New Roman", serif;
      padding: 20px 0;
    }

    .admitCard-Layout {
      width: 794px;
      margin: auto;
      display: flex;
      flex-direction: column;
      gap: 20px;
      padding: 20px;
      background-color: #f9f8f8;
    }

    .admitCard {
      background-color: #f3f3f3;
      border: 1px solid #000;
      padding-bottom: 10px;
      display: flex;
      flex-direction: column;
    }

    /* HEADER */
    .heading {
      padding-top: 5px;
      display: flex;
      align-items: center;
    }

    .school-logo {
      width: 130px;
      display: flex;
      justify-content: center;
      align-items: center;
      padding-left: 35px;
    }

    .school-logo img {
      width: 88px;
      height: 78px;
      object-fit: contain;
    }

    .school-info {
      flex: 1;
      display: flex;
      align-items: center;
      gap: 10px;
    }

    .school-info-left {
      flex: 1.4;
      text-align: center;
      margin-right: 5px;
    }

    .school-name {
      font-family: 'Besley', serif;
      font-size: 60px;
      line-height: 1;
    }

    .school-secondary {
      font-family: 'Besley', serif;
      font-size: 16px;
      margin-top: -4px;
    }

    .line {
      width: 1px;
      height: 65px;
      background-color: #555;
      margin-top: 8px;
    }

    .school-info-right {
      flex: 1.2;
      text-align: center;
      font-family: Cambria, Cochin, Georgia, Times, 'Times New Roman', serif;
      line-height: 1.4;
      padding-right: 40px;
      padding-top: 5px;
    }

    .school-address {
      font-size: 20px;
      font-family: "Monotype Corsiva", cursive;
    }

    .school-contact,
    .school-gmail {
      font-size: 13px;
    }

    /* DIVIDER */
    .center-line {
      width: 93%;
      margin: 3px auto 0;
      border: none;
      border-top: 1px solid #454545;
    }

    /* TITLE */
    .title {
      text-align: center;
      margin-top: 1px;
    }

    .exam-name {
      font-family: Cambria, Cochin, Georgia, Times, 'Times New Roman', serif;
      font-size: 18px;
      font-weight: bold;
    }

    .form-title {
      text-decoration: underline;
      text-transform: uppercase;
      margin-top: 1px;
      font-size: 18px;
    }

    /* STUDENT INFO — two column layout */
    .student-info {
      font-family: "Times New Roman", serif;
      font-size: 14px;
      margin: 8px 15px 8px;
      color: #000;
    }

    .two-col {
      display: flex;
      align-items: stretch;
      gap: 0;
    }

    .col-left {
      flex: 3;
      display: flex;
      flex-direction: column;
      gap: 9px;
      padding-right: 10px;
    }

    .col-right {
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 9px;
      padding-left: 4px;
    }

    .si-row {
      display: flex;
      align-items: center;
    }

    .colon {
      font-weight: bold;
      margin-right: 4px;
      flex-shrink: 0;
    }

    .label {
      font-weight: bold;
      white-space: nowrap;
      flex-shrink: 0;
    }

    .fill-line {
      flex: 1;
      border-bottom: 1px dotted #000;
      height: 14px;
      margin-left: 4px;
      transform: translateY(-2px);
      min-width: 20px;
    }

    /* ROUTINE TABLE */
    .routine {
      flex: 1;
      display: flex;
      flex-direction: column;
      padding: 0 15px 15px;
      margin-top: -4px;
    }

    .routine table {
      width: 100%;
      border-collapse: collapse;
      background: #fff;
      font-size: 14px;
      table-layout: fixed;
    }

    .routine table,
    .routine th,
    .routine td {
      border: 1px solid #000;
    }

    .routine th {
      font-weight: bold;
      background: #f7f7f7;
      padding: 7px 10px;
      text-align: center;
      vertical-align: middle;
    }

    /* Data rows — tall enough to write in */
    .data-cell {
      height: 32px;
      padding: 4px 8px;
      text-align: center;
      vertical-align: middle;
      font-size: 13px;
    }

    /* FOOTER */
    .footer {
      margin-top: 8px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      padding: 30px 10px 0;
      font-family: "Times New Roman", serif;
      color: #000;
    }

    .signature-box {
      text-align: center;
      width: 22%;
    }

    .line-sign {
      border-bottom: 1px dotted #000;
      width: 100%;
      margin: 0 auto 4px;
      height: 10px;
    }

    .signature-box p {
      font-size: 14px;
      font-weight: bold;
    }

    /* PRINT */
    @media print {
      body {
        background: #fff;
        padding: 0;
      }
      .admitCard-Layout {
        width: 100%;
        gap: 10px;
      }
      .admitCard {
        border: 1px solid #000;
        page-break-inside: avoid;
      }
    }
  </style>`;
}

