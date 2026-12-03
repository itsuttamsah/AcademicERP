/**
 * Exam Seat Plan Template: Student Seating List
 *
 * Layout: Clean, centered Department of Examination header with
 * aligned class/section and comma-separated student names.
 * Matches institutional examination standards.
 */

export const templateMeta = {
  id: "student_seating_list",
  label: "Student Seating List",
  pageSize: "a5",
  orientation: "portrait",
};

/**
 * Builds the complete HTML string for the Student Seating List.
 * Can handle a single room or an array of rooms for bulk printing.
 *
 * @param {Object} params
 * @param {Array|Object} params.roomsData - Array of { room, allocations, students } or single room object
 * @param {Object} params.exam - Selected exam { label }
 * @param {Object} params.shift - Selected shift { label }
 * @param {Array}  params.classOptions - Class options for resolving pairing labels
 * @param {Array}  params.allStudents - Full student master list
 * @returns {string} Complete HTML document as a string
 */
export function buildStudentSeatingListHTML({
  roomsData = [],
  exam,
  shift,
  classOptions = [],
  allStudents = [],
}) {
  const normalizedRooms = Array.isArray(roomsData) ? roomsData : [roomsData];

  const examTitle = exam?.label || "Final Examination";
  const shiftName = shift?.label || "Day Shift";

  const pagesHtml = normalizedRooms
    .map((item) => {
      const room = item.room || item;
      const allocations = item.allocations || {};
      const studentsList = item.students || [];

      // Resolve room class pairing label (e.g. "L.K.G - Fewa")
      const roomClassLabel = (() => {
        const cVal = room?.class_section_id?.toString();
        const match = classOptions.find(
          (c) => c.value === cVal || c.pairing_id === cVal,
        );
        if (match && match.label) return match.label.replace(/\s*-\s*/, " - ");
        if (studentsList && studentsList.length > 0) {
          const classes = [...new Set(studentsList.map((s) => s.class).filter(Boolean))];
          if (classes.length === 1) return classes[0].replace(/\s*-\s*/, " - ");
        }
        return "";
      })();

      const cleanRoomNo = room?.room_no
        ? room.room_no.replace(/Room\s*No\.?\s*/i, "").trim()
        : "1";
      const headingMeta = [
        shiftName,
        `Room no. ${cleanRoomNo}`,
        roomClassLabel || null,
      ]
        .filter(Boolean)
        .join(" | ");

      // Group students by Class-Section
      let grouped = {};

      if (studentsList && studentsList.length > 0) {
        // If student objects are passed directly
        studentsList.forEach((s) => {
          const clsKey = s.class || "Other";
          if (!grouped[clsKey]) grouped[clsKey] = [];
          grouped[clsKey].push(s.name);
        });
      } else {
        // Build from allocations map
        Object.values(allocations)
          .filter((seat) => seat && seat.student_id)
          .forEach((seat) => {
            const student = allStudents.find(
              (s) => String(s.id) === String(seat.student_id),
            );
            const classObj = classOptions.find(
              (c) => c.value === seat.class_id,
            );
            const clsLabel = (classObj?.label || "").replace(" - ", "-");
            if (!clsLabel) return;
            if (!grouped[clsLabel]) grouped[clsLabel] = [];
            if (student) {
              grouped[clsLabel].push(
                `${student.first_name} ${student.last_name}`,
              );
            }
          });
      }

      const groupEntries = Object.entries(grouped);

      return `
      <div class="page">
        <div class="page-content">
          <div class="list-header">
            <div class="exam-title">${examTitle}</div>
            <div class="meta-info">${headingMeta}</div>
          </div>

          <div class="student-list">
            ${
              groupEntries.length === 0
                ? `
              <div style="text-align: center; color: #64748b; margin-top: 30px; font-style: italic;">
                No students allocated in this room.
              </div>
            `
                : groupEntries
                    .map(
                      ([cls, names]) => `
              <table class="class-row">
                <colgroup>
                  <col style="width: 100px;" />
                  <col style="width: 14px;" />
                  <col />
                </colgroup>
                <tr>
                  <td class="class-name">${cls}</td>
                  <td class="separator">:</td>
                  <td class="student-names">${names.join(", ")}</td>
                </tr>
              </table>
            `,
                    )
                    .join("")
            }
          </div>
        </div>
      </div>
    `;
    })
    .join("");

  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <title>Student Seating List</title>
        <style>
  @page {
    size: A5 portrait;
    margin: 6mm;
  }
  * {
    box-sizing: border-box;
  }
  body {
    font-family: 'IBM Plex Sans', Arial, Helvetica, sans-serif;
    margin: 0;
    padding: 12px;
    background: #f8fafc;
    color: #30475a;
  }
  .page {
    width: 136.5mm; /* 148.5mm - 2×6mm margin */
    min-height: 198mm; /* 210mm - 2×6mm margin */
    margin: 0 auto 16px auto;
    padding: 6mm 7mm;
    background: #fff;
    box-shadow: 0 0 0 2px #252525, 0 4px 12px rgba(0, 0, 0, 0.08);
    box-sizing: border-box;
    page-break-after: always;
  }
  .page:last-child {
    page-break-after: avoid;
    margin-bottom: 0;
  }
  @media print {
    body {
      background: #fff;
      padding: 0;
      margin: 0;
    }
    .page {
      margin: 0 auto;
      width: 100% !important;
      box-shadow: 0 0 0 2px #252525;
    }
  }
  .page-content {
    width: 100%;
  }
  .list-header {
    width: 100%;
    text-align: center;
    border-bottom: 1.5px solid #0f2942;
    padding-bottom: 6px;
    margin-bottom: 10px;
  }
  .exam-title {
    font-size: 15px;
    font-weight: 700;
    color: #0f2942;
    letter-spacing: 0.3px;
    margin: 0 0 3px 0;
  }
  .meta-info {
    font-size: 12px;
    font-weight: 600;
    color: #334155;
    margin: 0;
  }
  .student-list {
    font-size: 12px;
    line-height: 1.6;
  }
  .class-row {
    width: 100%;
    table-layout: fixed;
    border-collapse: collapse;
    margin-bottom: 6px;
  }
  .class-name {
    width: 100px;
    min-width: 85px;
    padding: 0 4px 0 0;
    font-weight: 700;
    color: #0f2942;
    font-size: 11.5px;
    word-break: break-word;
    vertical-align: baseline;
  }
  .separator {
    width: 14px;
    min-width: 14px;
    padding: 0;
    text-align: center;
    color: #0f2942;
    font-weight: 700;
    vertical-align: baseline;
    font-size: 11.5px;
  }
  .student-names {
    width: auto;
    padding: 0;
    color: #1e293b;
    font-size: 11.5px;
    line-height: 1.6;
    vertical-align: baseline;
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
  buildStudentSeatingListHTML,
};
