/**
 * Exam Seat Plan Template: Room Floor Layout
 *
 * Renders the bench-by-bench seating diagram for one or more rooms.
 * Supports "Blank" layout rooms (no bench grid — just a flat numbered
 * list of the students assigned there), matching PrintTab's bulk-print
 * behavior for rooms with no physical seat layout.
 *
 * Extracted so AssignStudentTab (single-room preview) and PrintTab
 * (bulk multi-room print) call the same code instead of maintaining
 * two independent copies that can drift apart.
 */

export const templateMeta = {
  id: 'room_floor_layout',
  label: 'Room Floor Layout',
  pageSize: 'a4',
  orientation: 'landscape'
};

/**
 * @param {Object} params
 * @param {Array|Object} params.roomsData - Array of { room, allocations } or a single one of those objects
 * @param {Array}  params.classOptions - Class options for resolving class labels
 * @param {Array}  params.allStudents - Full student master list
 * @param {Object} params.exam - Selected exam { label }
 * @param {Object} params.shift - Selected shift { label }
 * @param {string} [params.schoolName]
 * @param {string} [params.schoolAddress]
 * @returns {string} Complete HTML document as a string
 */
export function buildRoomFloorLayoutHTML({
  roomsData = [],
  classOptions = [],
  allStudents = [],
  exam,
  shift,
  schoolName = 'Suhani Secondary Boarding School',
  schoolAddress = 'Koteshwor-32, Kathmandu'
}) {
  const normalizedRooms = Array.isArray(roomsData) ? roomsData : [roomsData];

  const schoolNameText = schoolName;
  const schoolAddressText = schoolAddress;
  const examLabelText = exam?.label || 'Second Terminal Examination 2080';
  const shiftLabelText = shift?.label || 'Day Shift';

  const pagesHtml = normalizedRooms.map(({ room, allocations = {} }) => {
    // Resolve room class pairing label (e.g. "L.K.G - Fewa")
    const roomClassLabel = (() => {
      const cVal = room?.class_section_id?.toString();
      const match = classOptions.find(
        (c) => c.value === cVal || c.pairing_id === cVal,
      );
      if (match && match.label) return match.label.replace(/\s*-\s*/, " - ");
      const assignedClassIds = [
        ...new Set(
          Object.values(allocations)
            .filter((seat) => seat && seat.student_id)
            .map((seat) => seat.class_id)
            .filter(Boolean),
        ),
      ];
      if (assignedClassIds.length === 1) {
        const matchSingle = classOptions.find((c) => c.value === assignedClassIds[0]);
        if (matchSingle && matchSingle.label) return matchSingle.label.replace(/\s*-\s*/, " - ");
      }
      return "";
    })();

    const cleanRoomNo = room?.room_no
      ? room.room_no.replace(/Room\s*No\.?\s*/i, "").trim()
      : "1";
    const shiftName = shift?.label || "Day Shift";
    const headingMeta = [
      shiftName,
      `Room no. ${cleanRoomNo}`,
      roomClassLabel || null,
    ]
      .filter(Boolean)
      .join(" | ");

    const reportHeaderHtml = `
      <div class="report-header">
        <div class="exam-title">${examLabelText}</div>
        <div class="meta-row">${headingMeta}</div>
      </div>
    `;

    // ── Blank layout rooms have no bench grid — just list assigned students ──
    if (room?.layout_type === 'Blank') {
      const assignedStudents = Object.values(allocations)
        .filter(seat => seat && seat.student_id)
        .map(seat => {
          const student = allStudents.find(s => String(s.id) === String(seat.student_id));
          const fullClassLabel = (classOptions.find(c => c.value === seat.class_id)?.label || '').replace(' - ', '-');
          return {
            name: student ? `${student.first_name} ${student.last_name}` : 'Unknown',
            class: fullClassLabel
          };
        });

      return `
        <div class="page">
          ${reportHeaderHtml}
          <div class="blank-room-list">
            ${assignedStudents.map((s, idx) => `
              <div class="blank-room-item">${idx + 1}. ${s.name} (${s.class})</div>
            `).join('')}
          </div>
        </div>
      `;
    }

    const slotsCount = room?.students_per_bench || 3;
    const leftBenches = Array.from({ length: room?.rows_left || 0 });
    const rightBenches = Array.from({ length: room?.rows_right || 0 });
    const singleBenches = Array.from({ length: room?.rows_single || 0 });

    const getStudentAt = (side, benchNum, slot) => {
      const key = `${side}-${benchNum}-${slot}`;
      const seatData = allocations[key];
      if (!seatData || !seatData.student_id) return null;
      const s = allStudents.find(st => String(st.id) === String(seatData.student_id));
      if (!s) return null;
      const fullLabel = classOptions.find(c => c.value === seatData.class_id)?.label || '';
      const rollNoStr = s.roll_no ? ` (${s.roll_no})` : '';
      const symbolStr = s.symbol_no || s.exam_symbol ? ` [${s.symbol_no || s.exam_symbol}]` : '';
      return { name: `${s.first_name} ${s.last_name}`, classSec: `${fullLabel.replace(' - ', '-')}${rollNoStr}${symbolStr}` };
    };

    const renderBenchBlock = (side, benchNum) => `
      <div class="bench-block">
        <div class="bench-label">Bench: ${benchNum}</div>
        <div class="bench-row">
          ${Array.from({ length: slotsCount }).map((_, slot) => {
            const std = getStudentAt(side, benchNum, slot);
            return `
              <div class="student-slot">
                <div class="std-name">${std?.name || ''}</div>
                <div class="std-divider"></div>
                <div class="std-class">${std?.classSec || ''}</div>
              </div>
            `;
          }).join('<div class="vertical-divider"></div>')}
        </div>
      </div>
    `;

    return `
      <div class="page">
        ${reportHeaderHtml}
        <div class="columns-container">
          ${room?.layout_type === 'Single Side' ? `
            <div class="column">
              <div class="side-label">Single Column</div>
              ${singleBenches.map((_, i) => renderBenchBlock('single', i + 1)).join('')}
            </div>
          ` : `
            <div class="column">
              <div class="side-label">Left Column</div>
              ${leftBenches.map((_, i) => renderBenchBlock('left', i + 1)).join('')}
            </div>
            <div class="column">
              <div class="side-label">Right Column</div>
              ${rightBenches.map((_, i) => renderBenchBlock('right', (room?.rows_left || 0) + i + 1)).join('')}
            </div>
          `}
        </div>
      </div>
    `;
  }).join('');

  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <title>Room Floor Layout</title>
        <style>
          @page { size: A4 landscape; margin: 6.35mm; }
          * { box-sizing: border-box; }
          body { font-family: 'IBM Plex Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; margin: 0; padding: 0; background: #fff; color: #0f172a; }
          .page { padding: 14px 16px; background: #fff; width: 100%; page-break-after: always; }
          .page:last-child { page-break-after: avoid; }
          .report-header { text-align: center; margin-bottom: 12px; border-bottom: 1.5px solid #0f2942; padding-bottom: 6px; }
          .exam-title { font-size: 17px; font-weight: 700; color: #0f2942; margin: 0 0 3px 0; text-transform: uppercase; letter-spacing: 0.3px; }
          .meta-row { font-size: 13.5px; font-weight: 600; color: #334155; margin: 0; text-align: center; }
          .columns-container { display: flex; justify-content: space-between; gap: 20px; }
          .side-label { font-weight: bold; font-style: italic; font-size: 13px; margin-bottom: 8px; color: #333; text-align: center; }
          .column { flex: 1; display: flex; flex-direction: column; gap: 18px; }
          .bench-block { width: 100%; page-break-inside: avoid; }
          .bench-label { text-align: center; font-size: 11.5px; font-weight: bold; font-style: italic; margin-bottom: 4px; color: #555; }
          .bench-row { display: flex; align-items: stretch; border: 1.5px solid #95a5a6; border-radius: 4px; padding: 5px; background: #f8fafc; }
          .student-slot { flex: 1; text-align: center; padding: 4px; }
          .std-name { font-size: 11.5px; font-weight: bold; margin-bottom: 3px; min-height: 14px; color: #0f2942; }
          .std-divider { border-top: 1.5px solid #bdc3c7; margin: 2px 5px; }
          .std-class { font-size: 10px; font-weight: bold; color: #444; min-height: 22px; display: flex; align-items: center; justify-content: center; line-height: 1.2; }
          .vertical-divider { width: 1.5px; background: #95a5a6; margin: 0 2px; }
          .blank-room-list { column-count: 2; column-gap: 40px; font-size: 13px; margin-top: 12px; }
          .blank-room-item { margin-bottom: 5px; page-break-inside: avoid; }
        </style>
      </head>
      <body>
        ${pagesHtml}
      </body>
    </html>
  `;
}

export default {
  templateMeta,
  buildRoomFloorLayoutHTML
};
