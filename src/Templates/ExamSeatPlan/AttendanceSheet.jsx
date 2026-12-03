/**
 * Exam Seat Plan Template: Attendance Sheet
 *
 * Builds the printable attendance register for one examination room.
 */

export const templateMeta = {
  id: 'attendance_sheet',
  label: 'Attendance Sheet',
  pageSize: 'a4',
  orientation: 'landscape'
};

export function buildAttendanceSheetHTML({
  // NEW: pass an array to print attendance sheets for several rooms in one
  // document — each entry: { room, students, roomLabel, dates }.
  // `dates` may be omitted per-room if it's the same across all rooms; in
  // that case pass the top-level `dates` prop and it will be used as the
  // default for any room that doesn't specify its own.
  roomsData = [],
  // Legacy / single-room props (still supported so existing callers don't
  // need to change):
  students,
  dates = [],
  room,
  roomLabel = '',
  exam,
  shift,
  schoolName = 'Suhani Secondary Boarding School',
  schoolAddress = 'Koteshwor-32, Kathmandu',
  adToBs = value => value
}) {
  const normalizedRooms = roomsData.length > 0
    ? roomsData
    : [{ room, students: students || [], roomLabel, dates }];

  const examTitle = exam?.label || 'Final Examination';
  const shiftTitle = shift?.label || 'Day Shift';
  const studentsPerPage = 20;

  const pageBlocks = normalizedRooms.map(entry => {
    const roomNumber = entry.room?.room_no
      ? entry.room.room_no.replace('Room No. ', '').replace(/^Room\s+/i, '')
      : '1';
    const entryRoomLabel = entry.roomLabel || '';
    const entryDates = (entry.dates && entry.dates.length > 0) ? entry.dates : dates;
    const entryStudents = entry.students || [];

    const groupMap = {};
    entryStudents.forEach(student => {
      const className = student.class || 'Other';
      if (!groupMap[className]) groupMap[className] = [];
      groupMap[className].push(student);
    });

    const sortedStudents = Object.entries(groupMap)
      .sort(([first], [second]) => first.localeCompare(second, undefined, { numeric: true }))
      .flatMap(([, classStudents]) => [...classStudents].sort((first, second) => {
        const firstRoll = parseInt(first.rollNo, 10);
        const secondRoll = parseInt(second.rollNo, 10);
        if (!isNaN(firstRoll) && !isNaN(secondRoll)) return firstRoll - secondRoll;
        return String(first.rollNo || '').localeCompare(String(second.rollNo || ''));
      }));

    const dateHeaders = entryDates
      .map(date => `<th class="date-col">${adToBs(date)}</th>`)
      .join('');
    const emptyDateCells = entryDates
      .map(() => '<td class="date-cell"></td>')
      .join('');

    const header = `
      <colgroup>
        <col class="sn-col" />
        <col class="name-col" />
        <col class="class-col" />
        <col class="roll-col" />
        <col class="symbol-col" />
        ${entryDates.map(() => '<col class="date-col" />').join('')}
      </colgroup>
      <thead>
        <tr>
          <th class="sn-col">S.N</th>
          <th class="name-col">Name of Student</th>
          <th class="class-col">Class</th>
          <th class="roll-col">Roll No.</th>
          <th class="symbol-col">Symbol No.</th>
          ${dateHeaders}
        </tr>
      </thead>`;

    const pages = [];
    for (let index = 0; index < sortedStudents.length; index += studentsPerPage) {
      pages.push(sortedStudents.slice(index, index + studentsPerPage));
    }

    return pages.map((pageStudents, pageIndex) => {
      const rows = pageStudents.map((student, index) => `
        <tr>
          <td class="sn-td">${pageIndex * studentsPerPage + index + 1}</td>
          <td class="name-td">${student.name}</td>
          <td class="class-td">${student.class}</td>
          <td class="roll-td">${student.rollNo || ''}</td>
          <td class="symbol-td">${student.symbolNo || ''}</td>
          ${emptyDateCells}
        </tr>`).join('');

      const pageLabel = pages.length > 1
        ? `<span class="page-num">Page ${pageIndex + 1} of ${pages.length}</span>`
        : '';

      return `
        <div class="page">
          <div class="report-header">
            <div class="school-name">${schoolName}</div>
            <div class="school-address">${schoolAddress}</div>
            <div class="exam-title">${examTitle}</div>
            <div class="report-title">Student Attendance Record</div>
          </div>
          <div class="meta-row">
            <span>Room no. ${roomNumber}${entryRoomLabel ? ` | ${entryRoomLabel}` : ''} &nbsp;|&nbsp; Shift: ${shiftTitle}</span>
            ${pageLabel}
          </div>
          <table>
            ${header}
            <tbody>${rows}</tbody>
          </table>
        </div>`;
    }).join('');
  }).join('');

  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <title>Student Attendance Record</title>
        <style>
          @page { size: A4 landscape; margin: 8mm 6.35mm; }
          * { box-sizing: border-box; }
          body {
            font-family: 'IBM Plex Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            margin: 0;
            padding: 16px;
            background: #f8fafc;
            color: #30475a;
          }
          .page {
            width: 277mm;
            max-width: 100%;
            margin: 0 auto 20px auto;
            background: #fff;
            padding: 4mm 5mm;
            border: 2px solid #252525;
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
            page-break-after: always;
          }
          .page:last-child { page-break-after: avoid; margin-bottom: 0; }
          @media print {
            body {
              background: #fff;
              padding: 0;
              margin: 0;
            }
            .page {
              margin: 0 auto;
              box-shadow: none;
              border: 2px solid #252525;
            }
          }
          .report-header {
            text-align: center;
            margin-bottom: 8px;
            border-bottom: 1.5px solid #0f2942;
            padding-bottom: 6px;
          }
          .school-name {
            font-size: 21px;
            font-weight: 700;
            color: #0f2942;
            margin: 0 0 2px 0;
            text-transform: uppercase;
            letter-spacing: 0.5px;
          }
          .school-address {
            font-size: 13.5px;
            font-family: 'Monotype Corsiva', 'Palatino Linotype', cursive, serif;
            font-style: italic;
            color: #30475a;
            margin: 2px 0;
          }
          .exam-title {
            font-size: 16px;
            font-weight: 700;
            color: #0f2942;
            margin: 4px 0 2px 0;
          }
          .report-title {
            font-size: 15px;
            font-weight: 700;
            color: #0f2942;
            margin: 2px 0 0 0;
            text-decoration: underline;
            text-underline-offset: 3px;
          }
          .meta-row {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin: 5px 0 5px 0;
            font-size: 12.5px;
            font-weight: 700;
            color: #0f2942;
          }
          .page-num {
            font-size: 11.5px;
            font-weight: 500;
            color: #64748b;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            font-size: 12.5px;
            table-layout: fixed;
            border: 1.5px solid #000;
          }
          thead {
            display: table-header-group;
          }
          col.sn-col    { width: 34px; }
          col.name-col  { width: 165px; }
          col.class-col { width: 95px; }
          col.roll-col  { width: 46px; }
          col.symbol-col{ width: 72px; }
          col.date-col  { width: 65px; }
          th {
            border: 1px solid #000;
            padding: 5px 4px;
            text-align: center;
            background: #f0f0f0;
            color: #0f2942;
            font-weight: 700;
            font-size: 11.5px;
            white-space: normal;
            word-break: break-word;
            line-height: 1.2;
          }
          td {
            border: 1px solid #000;
            padding: 4px 3px;
            text-align: center;
            height: 24px;
            color: #30475a;
            font-size: 12px;
            vertical-align: middle;
          }
          tbody tr { page-break-inside: avoid; }
          tbody tr:nth-child(even) td { background: #fafafa; }
          .name-col, .name-td {
            text-align: left;
            padding-left: 7px;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
            font-weight: 500;
          }
          .class-col, .class-td {
            text-align: left;
            padding-left: 5px;
            white-space: normal;
            overflow-wrap: break-word;
            word-break: break-word;
            line-height: 1.2;
          }
          .roll-col,   .roll-td   { text-align: center; }
          .symbol-col, .symbol-td { text-align: center; white-space: normal; }
          .sn-col,     .sn-td     { text-align: center; }
          .date-col  { font-size: 10.5px; text-align: center; white-space: normal; word-break: break-word; }
          .date-cell { }
        </style>
      </head>
      <body>${pageBlocks}</body>
    </html>
  `.trim();
}

export default {
  templateMeta,
  buildAttendanceSheetHTML
};