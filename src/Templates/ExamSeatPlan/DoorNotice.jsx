/**
 * Exam Seat Plan Template: Door Notice
 *
 * Builds the printable door notice posted outside each examination room.
 * Shows school details, exam info, room number, capacity, a class-wise
 * student allocation table (with roll-number range), and signature lines.
 *
 * Follows the same institutional design style as AttendanceSheet and
 * RoomFloorLayout: centered header, 21-px uppercase school name,
 * Monotype Corsiva italic address, black table borders.
 */

export const templateMeta = {
  id: 'door_notice',
  label: 'Door Notice',
  pageSize: 'a4',
  orientation: 'portrait',
};

/**
 * Builds the complete HTML document string for one or more Door Notices.
 *
 * @param {Object}   params
 * @param {Array}    params.roomsData         - Array of { room, allocations }
 * @param {Object}   [params.exam]            - Selected exam  { label }
 * @param {Object}   [params.shift]           - Selected shift { label }
 * @param {Array}    [params.classOptions]    - Class pairing options for label resolution
 * @param {Array}    [params.allStudents]     - Full student master list
 * @param {string}   [params.schoolName]
 * @param {string}   [params.schoolAddress]
 * @returns {string} Complete HTML document as a string
 */
export function buildDoorNoticeHTML({
  roomsData = [],
  exam,
  shift,
  classOptions = [],
  allStudents = [],
  schoolName  = 'School Name',
  schoolAddress = 'Address',
}) {
  const examLabel  = exam?.label  || 'Final Examination';
  const shiftLabel = shift?.label || 'Day Shift';

  const pagesHtml = roomsData.map(({ room, allocations = {} }) => {
    const assignedStudents = Object.values(allocations)
      .filter(seat => seat && seat.student_id)
      .map(seat => {
        const student = allStudents.find(
          s => String(s.id) === String(seat.student_id),
        );
        const fullClassLabel = (
          classOptions.find(c => c.value === seat.class_id)?.label || ''
        ).replace(' - ', '-');
        return {
          name:     student ? `${student.first_name} ${student.last_name}` : 'Unknown',
          class:    fullClassLabel,
          rollNo:   student ? student.roll_no   || '' : '',
          symbolNo: student ? student.symbol_no || student.exam_symbol || '' : '',
        };
      });

    const classGroup = {};
    assignedStudents.forEach(s => {
      if (!classGroup[s.class]) classGroup[s.class] = [];
      classGroup[s.class].push(s);
    });

    const sortedGroups = Object.entries(classGroup).sort(([a], [b]) =>
      a.localeCompare(b, undefined, { numeric: true }),
    );

    const roomNumberText = room?.room_no
      ? room.room_no.replace('Room No. ', '').replace(/^Room\s+/i, '')
      : '1';

    const tableRows = sortedGroups.map(([clsName, stds], idx) => {
      const rolls = stds
        .map(st => parseInt(st.rollNo, 10))
        .filter(n => !isNaN(n))
        .sort((a, b) => a - b);
      const rangeStr =
        rolls.length > 0
          ? `${rolls[0]} - ${rolls[rolls.length - 1]}`
          : '-';
      return `
        <tr>
          <td class="sn-td">${idx + 1}</td>
          <td class="class-td">${clsName}</td>
          <td class="allocated-td">${stds.length}</td>
          <td class="range-td">${rangeStr}</td>
        </tr>`;
    }).join('');

    const totalRow = `
      <tr class="total-row">
        <td colspan="2" class="total-label">Total</td>
        <td class="allocated-td">${assignedStudents.length}</td>
        <td class="range-td">-</td>
      </tr>`;

    return `
      <div class="page">
        <div class="notice-header">
          <div class="school-name">${schoolName}</div>
          <div class="school-address">${schoolAddress}</div>
          <div class="notice-title">EXAMINATION ROOM NOTICE</div>
          <div class="exam-meta">
            <span><strong>Exam:</strong> ${examLabel}</span>
            <span><strong>Shift:</strong> ${shiftLabel}</span>
          </div>
        </div>
        <div class="room-badge-wrap">
          <div class="room-badge-label">ROOM NUMBER</div>
          <div class="room-badge-num">${roomNumberText}</div>
          <div class="room-badge-cap">
            Capacity: ${room.capacity || assignedStudents.length} &nbsp;|&nbsp;
            Allocated: ${assignedStudents.length}
          </div>
        </div>
        <table class="door-table">
          <thead>
            <tr>
              <th class="sn-th">S.N.</th>
              <th class="class-th">Class / Section</th>
              <th class="alloc-th">Allocated Students</th>
              <th class="range-th">Roll Number Range</th>
            </tr>
          </thead>
          <tbody>
            ${tableRows || '<tr><td colspan="4" class="empty-row">No students allocated</td></tr>'}
          </tbody>
          <tfoot>
            ${totalRow}
          </tfoot>
        </table>
        <div class="sig-block">
          <div class="sig-item">
            <div class="sig-line"></div>
            <div class="sig-label">Exam In-Charge</div>
          </div>
          <div class="sig-item">
            <div class="sig-line"></div>
            <div class="sig-label">Room Invigilator</div>
          </div>
        </div>
      </div>`;
  }).join('');

  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <title>Examination Room Door Notice</title>
        <style>
          @page { size: A4 portrait; margin: 10mm 12mm; }
          * { box-sizing: border-box; }
          body {
            font-family: 'IBM Plex Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            margin: 0;
            padding: 0;
            color: #0f172a;
            background: #fff;
          }
          .page {
            width: 100%;
            padding: 6mm 8mm;
            page-break-after: always;
            border: 2px solid #252525;
          }
          .page:last-child { page-break-after: avoid; }
          .notice-header {
            text-align: center;
            border-bottom: 2px solid #0f2942;
            padding-bottom: 8px;
            margin-bottom: 10px;
          }
          .school-name {
            font-size: 22px;
            font-weight: 700;
            color: #0f2942;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            margin: 0 0 2px 0;
          }
          .school-address {
            font-size: 13.5px;
            font-family: 'Monotype Corsiva', 'Palatino Linotype', cursive, serif;
            font-style: italic;
            color: #334155;
            margin: 2px 0 6px 0;
          }
          .notice-title {
            font-size: 17px;
            font-weight: 700;
            color: #0f2942;
            letter-spacing: 1.5px;
            margin: 6px 0 4px 0;
            text-decoration: underline;
            text-underline-offset: 4px;
          }
          .exam-meta {
            display: flex;
            justify-content: center;
            gap: 32px;
            font-size: 13.5px;
            font-weight: 500;
            color: #1e293b;
            margin: 4px 0 0 0;
          }
          .room-badge-wrap {
            text-align: center;
            margin: 14px 0 16px 0;
            padding: 10px 0;
            border-top: 1px dashed #94a3b8;
            border-bottom: 1px dashed #94a3b8;
          }
          .room-badge-label {
            font-size: 11.5px;
            font-weight: 700;
            color: #64748b;
            letter-spacing: 1.5px;
            text-transform: uppercase;
            margin-bottom: 4px;
          }
          .room-badge-num {
            font-size: 52px;
            font-weight: 800;
            color: #0f2942;
            line-height: 1;
            margin: 2px 0;
          }
          .room-badge-cap {
            font-size: 13px;
            color: #475569;
            margin-top: 4px;
          }
          .door-table {
            width: 100%;
            border-collapse: collapse;
            font-size: 13.5px;
            border: 1.5px solid #000;
            margin-top: 4px;
          }
          .door-table th {
            border: 1px solid #000;
            padding: 8px 10px;
            background: #f0f0f0;
            color: #0f2942;
            font-weight: 700;
            text-align: left;
          }
          .door-table td {
            border: 1px solid #000;
            padding: 7px 10px;
            color: #1e293b;
            font-size: 13px;
          }
          .door-table tbody tr:nth-child(even) td { background: #fafafa; }
          .door-table tfoot .total-row td {
            border: 1px solid #000;
            background: #e9f0f8;
            font-weight: 700;
            font-size: 13.5px;
          }
          .sn-th, .sn-td       { width: 48px;  text-align: center !important; }
          .class-th, .class-td { font-weight: 700; color: #0f2942; }
          .alloc-th, .allocated-td { width: 160px; text-align: center !important; font-weight: 700; }
          .range-th, .range-td     { width: 180px; text-align: center !important; }
          .total-label  { text-align: right !important; font-weight: 700; color: #0f2942; padding-right: 14px !important; }
          .empty-row    { text-align: center; color: #94a3b8; font-style: italic; padding: 14px; }
          .sig-block {
            display: flex;
            justify-content: space-between;
            padding: 0 32px;
            margin-top: 52px;
          }
          .sig-item { text-align: center; }
          .sig-line {
            width: 160px;
            border-top: 1.5px solid #64748b;
            margin-bottom: 6px;
          }
          .sig-label {
            font-size: 12.5px;
            font-weight: 600;
            color: #334155;
          }
        </style>
      </head>
      <body>
        ${pagesHtml}
      </body>
    </html>
  `.trim();
}

export default {
  templateMeta,
  buildDoorNoticeHTML,
};
