/**
 * Exam Seat Plan Template: Desk Stickers
 *
 * Prints one small sticker per allocated student (3 columns x 4 rows per
 * page), grouped by room so a room's stickers never split awkwardly with
 * another room's on the same page.
 *
 * Extracted so AssignStudentTab (single-room preview) and PrintTab
 * (bulk multi-room print) call the same code instead of maintaining
 * two independent copies that can drift apart.
 */

export const templateMeta = {
  id: 'desk_stickers',
  label: 'Desk Stickers',
  pageSize: 'a4',
  orientation: 'portrait'
};

/**
 * @param {Object} params
 * @param {Array|Object} params.roomsData - Array of { room, students } or a single one of those objects.
 *   Each `students` entry needs: { name, class, rollNo, symbolNo }.
 * @param {Object} params.exam - Selected exam { label }
 * @param {string} [params.schoolName]
 * @returns {string} Complete HTML document as a string
 */
export function buildDeskStickersHTML({
  roomsData = [],
  exam,
  schoolName = 'Suhani Secondary Boarding School'
}) {
  const normalizedRooms = Array.isArray(roomsData) ? roomsData : [roomsData];

  const schoolNameText = schoolName;
  const examLabelText = exam?.label || 'Second Terminal Examination 2080';
  const stickersPerPage = 12; // 3 cols x 4 rows

  const pagesHtml = normalizedRooms.map(({ room, students = [] }) => {
    const roomNumberText = room?.room_no ? room.room_no.replace('Room No. ', '') : 'Room 1';
    let roomPagesHtml = '';

    for (let i = 0; i < students.length; i += stickersPerPage) {
      const pageCards = students.slice(i, i + stickersPerPage);
      roomPagesHtml += `
        <div class="page stickers-page">
          <div class="stickers-grid">
            ${pageCards.map(s => `
              <div class="sticker-card">
                <div class="sticker-school">${schoolNameText}</div>
                <div class="sticker-exam">${examLabelText}</div>
                <div class="sticker-name">${s.name}</div>
                <div class="sticker-row">
                  <span><strong>Class:</strong> ${s.class}</span>
                  <span><strong>Roll:</strong> ${s.rollNo || '-'}</span>
                </div>
                <div class="sticker-row">
                  <span><strong>Room:</strong> ${roomNumberText}</span>
                  <span><strong>Symbol:</strong> ${s.symbolNo ? '#' + s.symbolNo : '-'}</span>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    }
    return roomPagesHtml;
  }).join('');

  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <title>Desk Stickers — ${examLabelText}</title>
        <style>
          @page { size: A4 portrait; margin: 8mm; }
          * { box-sizing: border-box; }
          body { font-family: 'IBM Plex Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; margin: 0; padding: 0; color: #0f172a; }
          .stickers-page { width: 100%; page-break-after: always; }
          .stickers-page:last-child { page-break-after: avoid; }
          .stickers-grid { display: grid; grid-template-columns: repeat(3, 1fr); grid-auto-rows: minmax(55mm, auto); gap: 5mm; }
          .sticker-card { border: 1.5px dashed #0284c7; border-radius: 6px; padding: 8px; display: flex; flex-direction: column; justify-content: space-between; font-size: 11px; background: #f8fafc; overflow: hidden; page-break-inside: avoid; }
          .sticker-school { font-size: 10.5px; font-weight: 800; color: #0369a1; text-transform: uppercase; text-align: center; word-break: break-word; overflow-wrap: break-word; white-space: normal; }
          .sticker-exam { font-size: 9.5px; color: #64748b; text-align: center; border-bottom: 1px solid #cbd5e1; padding-bottom: 3px; margin-bottom: 3px; word-break: break-word; }
          .sticker-name { font-size: 13px; font-weight: 800; color: #0f172a; text-align: center; margin: 4px 0; word-break: break-word; }
          .sticker-row { display: flex; justify-content: space-between; font-size: 10.5px; color: #334155; padding: 1px 4px; }
        </style>
      </head>
      <body>${pagesHtml}</body>
    </html>
  `;
}

export default {
  templateMeta,
  buildDeskStickersHTML
};
