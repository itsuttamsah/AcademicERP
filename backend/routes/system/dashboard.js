const express = require('express');
const router = express.Router();
const db = require('../../mysqlClient');

// AD→BS conversion using nepali-date-converter library
const _nepaliDatePkg = require('nepali-date-converter');
const NepaliDate = _nepaliDatePkg.default || _nepaliDatePkg;

function adToBS(date) {
  const nd = new NepaliDate(date);
  // getMonth() returns 0-indexed month, so +1 for 1-based
  return { year: nd.getYear(), month: nd.getMonth() + 1, day: nd.getDate() };
}


function getCurrentBSDate() {
  return adToBS(new Date());
}

// GET /api/dashboard/stats
router.get('/stats', async (req, res) => {
  try {
    const todayBS = getCurrentBSDate();

    // Accept academic_year from navbar (frontend passes as query param)
    // Falls back to DB active year if not provided
    let activeYearName = req.query.academic_year || null;
    if (!activeYearName) {
      const [[activeYearForDash]] = await db.query(
        "SELECT year_name FROM academic_years WHERE is_active = 1 LIMIT 1"
      ).catch(() => [[{ year_name: null }]]);
      activeYearName = activeYearForDash?.year_name || null;
    }
    // Check if requested year is the current active year
    const [[{ isCurrentYear }]] = await db.query(
      "SELECT COUNT(*) as isCurrentYear FROM academic_years WHERE year_name = ? AND is_active = 1",
      [activeYearName]
    ).catch(() => [[{ isCurrentYear: 0 }]]);
    // For current year: count active students only
    // For historical year: count all students who studied that year (via student_year_history)
    const [[{ totalStudents }]] = await db.query(
      activeYearName
        ? (isCurrentYear
            ? "SELECT COUNT(*) as totalStudents FROM students WHERE status = 'active' AND academic_year = ?"
            : "SELECT COUNT(*) as totalStudents FROM student_year_history WHERE academic_year = ?")
        : "SELECT COUNT(*) as totalStudents FROM students WHERE status = 'active'",
      activeYearName ? [activeYearName] : []
    ).catch(() => [[{ totalStudents: 0 }]]);

    // Total teachers (active)
    const [[{ totalTeachers }]] = await db.query(
      "SELECT COUNT(*) as totalTeachers FROM teachers WHERE status = 'active'"
    ).catch(() => [[{ totalTeachers: 0 }]]);

    // Total classes
    const [[{ totalClasses }]] = await db.query(
      "SELECT COUNT(*) as totalClasses FROM classes WHERE is_active = 1"
    ).catch(() => [[{ totalClasses: 0 }]]);

    // Total subjects
    const [[{ totalSubjects }]] = await db.query(
      "SELECT COUNT(*) as totalSubjects FROM subjects"
    ).catch(() => [[{ totalSubjects: 0 }]]);

    // Today's attendance stats (BS date)
    const todayStr = `${todayBS.year}-${String(todayBS.month).padStart(2, '0')}-${String(todayBS.day).padStart(2, '0')}`;
    console.log('[Dashboard] todayBS:', todayBS, '=> todayStr:', todayStr);

    // Get today's stats from bulk_class_attendance (latest per class/section)
    const [todayBulkRows] = await db.query(
      `SELECT class_id, section_id, present_count, absent_count
       FROM bulk_class_attendance 
       WHERE attendance_date = ?
       ORDER BY id DESC`,
      [todayStr]
    ).catch(() => [[]]);

    let presentToday = 0;
    let absentToday = 0;
    const seenClasses = new Set();

    (todayBulkRows || []).forEach(row => {
      const key = `${row.class_id}_${row.section_id || 0}`;
      if (!seenClasses.has(key)) {
        seenClasses.add(key);
        presentToday += Number(row.present_count || 0);
        absentToday += Number(row.absent_count || 0);
      }
    });

    let leaveToday = 0;

    // Attendance for last 7 days (for chart) - using only bulk_class_attendance
    const [weeklyBulkRows] = await db.query(`
      SELECT 
        attendance_date, class_id, section_id, present_count, absent_count
      FROM bulk_class_attendance
      ORDER BY attendance_date DESC, id DESC
      LIMIT 1000
    `).catch(() => [[]]);

    const mergedWeeklyMap = {};
    const seenWeekly = new Set();

    (weeklyBulkRows || []).forEach(r => {
      const date = r.attendance_date;
      const key = `${date}_${r.class_id}_${r.section_id || 0}`;
      
      if (!seenWeekly.has(key)) {
        seenWeekly.add(key);
        
        if (!mergedWeeklyMap[date]) {
          mergedWeeklyMap[date] = { attendance_date: date, present: 0, absent: 0, leave: 0, total: 0 };
        }
        
        const p = Number(r.present_count || 0);
        const a = Number(r.absent_count || 0);
        mergedWeeklyMap[date].present += p;
        mergedWeeklyMap[date].absent += a;
        mergedWeeklyMap[date].total += (p + a);
      }
    });

    const weeklyAttendance = Object.values(mergedWeeklyMap)
      .sort((a, b) => a.attendance_date.localeCompare(b.attendance_date))
      .slice(-7);

    // Students by class - use student_year_history for historical, direct join for current
    const [studentsByClass] = await db.query(
      activeYearName
        ? (isCurrentYear
            ? `SELECT c.name as class_name, COUNT(s.id) as count
               FROM classes c
               LEFT JOIN students s ON s.class_id = c.id AND s.status = 'active' AND s.academic_year = ?
               WHERE c.is_active = 1
               GROUP BY c.id, c.name
               ORDER BY c.order_no ASC`
            : `SELECT syh.class_name, COUNT(syh.id) as count
               FROM student_year_history syh
               WHERE syh.academic_year = ?
               GROUP BY syh.class_name
               ORDER BY syh.class_name ASC`)
        : `SELECT c.name as class_name, COUNT(s.id) as count
           FROM classes c
           LEFT JOIN students s ON s.class_id = c.id AND s.status = 'active'
           WHERE c.is_active = 1
           GROUP BY c.id, c.name
           ORDER BY c.order_no ASC`,
      activeYearName ? [activeYearName] : []
    ).catch(() => [[]]);

    // Student birthdays TODAY (using dob_bs field, match both month AND day)
    // dob_bs format: "2072-02-08" or "2072-02-08 05:45:00.000"
    const currentBSMonth = String(todayBS.month).padStart(2, '0');
    const currentBSDay   = String(todayBS.day).padStart(2, '0');
    console.log('[Dashboard] Birthday filter — month:', currentBSMonth, 'day:', currentBSDay);

    let studentBirthdays = [];
    let teacherBirthdays = [];

    try {
      const [sbRows] = await db.query(
        `SELECT s.id, s.first_name, s.last_name, s.middle_name,
                s.gender, s.dob_bs, s.dob_ad, s.photo, c.name as class_name, sec.name as section_name
         FROM students s
         LEFT JOIN classes c ON s.class_id = c.id
         LEFT JOIN sections sec ON s.section_id = sec.id
         WHERE s.status != 'left'
           AND s.dob_bs IS NOT NULL
           AND SUBSTRING(s.dob_bs, 6, 2) = ?
           AND LPAD(CAST(SUBSTRING(s.dob_bs, 9, 2) AS UNSIGNED), 2, '0') = ?
         ORDER BY s.first_name ASC
         LIMIT 20`,
        [currentBSMonth, currentBSDay]
      );
      studentBirthdays = sbRows.map(s => ({
        ...s,
        photo: s.photo ? `/uploads/students/${s.photo}` : null,
      }));
    } catch (err) {
      console.error('[Dashboard] studentBirthdays query error:', err.message);
    }

    try {
      const [tbRows] = await db.query(
        `SELECT id, first_name, last_name, middle_name,
                gender, dob_bs, dob_ad, photo, designation, department
         FROM teachers
         WHERE status = 'active'
           AND dob_bs IS NOT NULL
           AND SUBSTRING(dob_bs, 6, 2) = ?
           AND LPAD(CAST(SUBSTRING(dob_bs, 9, 2) AS UNSIGNED), 2, '0') = ?
         ORDER BY first_name ASC
         LIMIT 20`,
        [currentBSMonth, currentBSDay]
      );
      teacherBirthdays = tbRows.map(t => ({
        ...t,
        photo: t.photo ? `/uploads/teachers/${t.photo}` : null,
      }));
    } catch (err) {
      console.error('[Dashboard] teacherBirthdays query error:', err.message);
    }

    console.log('[Dashboard] studentBirthdays found:', studentBirthdays.length, '| teacherBirthdays found:', teacherBirthdays.length);

    // Upcoming exams (next 30 days AD)
    const [upcomingExams] = await db.query(`
      SELECT 
        es.exam_date,
        et.name as exam_type_name,
        c.name as class_name,
        sub.subject_name,
        es.start_time,
        es.end_time
      FROM exam_schedules es
      JOIN exam_types et ON es.exam_type_id = et.id
      JOIN classes c ON es.class_id = c.id
      JOIN subjects sub ON es.subject_id = sub.id
      WHERE es.exam_date BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 30 DAY)
      ORDER BY es.exam_date ASC
      LIMIT 8
    `).catch(() => [[]]);

    // Gender distribution
    const [genderDist] = await db.query(`
      SELECT gender, COUNT(*) as count
      FROM students
      WHERE status != 'left' AND gender IS NOT NULL AND gender != ''
      GROUP BY gender
    `).catch(() => [[]]);

    // Teachers gender distribution
    const [teachersGenderDist] = await db.query(`
      SELECT gender, COUNT(*) as count
      FROM teachers
      WHERE (status IS NULL OR LOWER(status) NOT IN ('left', 'inactive')) AND gender IS NOT NULL AND gender != ''
      GROUP BY gender
    `).catch(() => [[]]);

    // Recent students (last 7 days)
    const [recentStudents] = await db.query(`
      SELECT id, first_name, last_name, class_name, section_name, created_at, photo
      FROM students
      WHERE status != 'left' AND created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)
      ORDER BY created_at DESC
      LIMIT 5
    `).catch(() => [[]]);

    // School events from DB (upcoming in current BS year)
    const currentBSYear = String(todayBS.year);
    const [schoolEvents] = await db.query(`
      SELECT id, title, title_np, description, event_date_bs, event_end_date_bs, event_type, color, is_holiday
      FROM school_events
      WHERE academic_year = ? OR academic_year IS NULL
      ORDER BY event_date_bs ASC
    `, [currentBSYear]).catch(() => [[]]);

    // School info
    const [[schoolInfo]] = await db.query(
      "SELECT name, logo, slogan, banner FROM school_info LIMIT 1"
    ).catch(() => [[null]]);

    // ── Account Status (Real Fee Module Metrics) ─────────────────────────
    const [billedSumRows] = await db.query(
      `SELECT 
         COALESCE(SUM(current_fee), 0) AS total_current_fee,
         COALESCE(SUM(fine_amount), 0) AS total_fines,
         COALESCE(SUM(discount_amount), 0) AS total_bill_discounts
       FROM student_bills
       WHERE academic_year = ?`,
      [activeYearName]
    ).catch(() => [[{ total_current_fee: 0, total_fines: 0, total_bill_discounts: 0 }]]);

    const [[openingSumRow]] = await db.query(
      `SELECT COALESCE(SUM(opening_amount), 0) AS total_opening FROM student_opening_balances`
    ).catch(() => [[{ total_opening: 0 }]]);

    const [creditSumRows] = await db.query(
      `SELECT particulars, COALESCE(SUM(amount), 0) AS total_amount
       FROM fee_ledger_credits
       GROUP BY particulars`
    ).catch(() => [[]]);

    let feeCollected = 0;
    let manualDiscounts = 0;
    creditSumRows.forEach(r => {
      if (r.particulars === 'Discount') {
        manualDiscounts += Number(r.total_amount);
      } else {
        feeCollected += Number(r.total_amount);
      }
    });

    const totalBilled = Number(billedSumRows[0]?.total_current_fee || 0) + Number(billedSumRows[0]?.total_fines || 0) + Number(openingSumRow?.total_opening || 0);
    const discountGiven = Number(billedSumRows[0]?.total_bill_discounts || 0) + manualDiscounts;
    const totalDues = totalBilled;
    const feePending = Math.max(0, totalBilled - feeCollected - discountGiven);
    const collectionPct = totalBilled > 0 ? Math.min(100, Math.round((feeCollected / totalBilled) * 100)) : 0;

    const accountStatus = {
      feeCollected,
      feePending,
      discountGiven,
      totalDues,
      collectionPct,
    };

    res.json({
      totalStudents,
      totalTeachers,
      totalClasses,
      totalSubjects,
      todayBS,
      attendance: {
        present: presentToday,
        absent: absentToday,
        leave: leaveToday,
        total: presentToday + absentToday + leaveToday,
      },
      weeklyAttendance,
      studentsByClass,
      studentBirthdays,
      teacherBirthdays,
      upcomingExams,
      genderDist,
      teachersGenderDist,
      recentStudents,
      schoolEvents,
      schoolInfo,
      accountStatus,
    });
  } catch (err) {
    console.error('Dashboard stats error:', err);
    res.status(500).json({ error: 'Failed to load dashboard data' });
  }
});

// GET /api/dashboard/class-attendance
router.get('/class-attendance', async (req, res) => {
  try {
    const todayBS = getCurrentBSDate();
    const todayStr = `${todayBS.year}-${String(todayBS.month).padStart(2, '0')}-${String(todayBS.day).padStart(2, '0')}`;

    // Query bulk_class_attendance for today
    const [bulkRows] = await db.query(
      "SELECT class_id, section_id, present_count, absent_count FROM bulk_class_attendance WHERE attendance_date = ? ORDER BY id DESC",
      [todayStr]
    ).catch(() => [[]]);

    let bulkPresent = 0;
    let bulkAbsent = 0;
    const seenClasses = new Set();

    (bulkRows || []).forEach(row => {
      const key = `${row.class_id}_${row.section_id || 0}`;
      if (!seenClasses.has(key)) {
        seenClasses.add(key);
        bulkPresent += Number(row.present_count || 0);
        bulkAbsent += Number(row.absent_count || 0);
      }
    });

    // Use only bulk_class_attendance
    const present = bulkPresent;
    const absent  = bulkAbsent;

    res.json({ present, absent });
  } catch (err) {
    console.error('Dashboard class-attendance error:', err);
    res.status(500).json({ error: 'Failed to load class attendance' });
  }
});

// GET /api/dashboard/events — all events for a given BS year
router.get('/events', async (req, res) => {
  const { year } = req.query;
  try {
    const [rows] = await db.query(
      'SELECT * FROM school_events WHERE academic_year = ? ORDER BY event_date_bs ASC',
      [year || new Date().getFullYear() + 57]
    ).catch(() => [[]]);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch events' });
  }
});

// POST /api/dashboard/events — add new event
router.post('/events', async (req, res) => {
  try {
    const { title, title_np, description, event_date_bs, event_end_date_bs, event_type, color, is_holiday, academic_year } = req.body;
    const [result] = await db.query(
      'INSERT INTO school_events (title,title_np,description,event_date_bs,event_end_date_bs,event_type,color,is_holiday,academic_year) VALUES (?,?,?,?,?,?,?,?,?)',
      [title, title_np, description, event_date_bs, event_end_date_bs || null, event_type || 'general', color || '#0583ad', is_holiday ? 1 : 0, academic_year]
    );
    res.json({ id: result.insertId, message: 'Event created' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to create event' });
  }
});

// DELETE /api/dashboard/events/:id
router.delete('/events/:id', async (req, res) => {
  try {
    await db.query('DELETE FROM school_events WHERE id = ?', [req.params.id]);
    res.json({ message: 'Deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete event' });
  }
});

// GET /api/dashboard/exam-dashboard
router.get('/exam-dashboard', async (req, res) => {
  const { exam_type_id, academic_year } = req.query;
  if (!exam_type_id) {
    return res.status(400).json({ error: 'exam_type_id required' });
  }

  try {
    const yearParam = academic_year || '';
    
    // 1. Schedules
    const [schedules] = await db.query(
      `SELECT es.id, es.exam_date, es.start_time, es.end_time, s.subject_name, c.name as class_name
       FROM exam_schedules es
       JOIN subjects s ON es.subject_id = s.id
       JOIN classes c ON es.class_id = c.id
       WHERE es.exam_type_id = ? AND es.academic_year = ?
       ORDER BY es.exam_date ASC`,
      [exam_type_id, yearParam]
    );

    // 2. Total classes with schedules for this exam
    const [scheduledClasses] = await db.query(
      `SELECT DISTINCT class_id FROM exam_schedules WHERE exam_type_id = ? AND academic_year = ?`,
      [exam_type_id, yearParam]
    );
    const classIds = scheduledClasses.map(c => c.class_id);

    // 3. Total active students in these classes
    let totalExaminees = 0;
    const classStudentCounts = {};
    if (classIds.length > 0) {
      const [students] = await db.query(
        `SELECT st.class_id, COUNT(*) as count 
         FROM students st 
         WHERE st.class_id IN (?) AND (st.status != 'left' OR st.status IS NULL)
         GROUP BY st.class_id`,
        [classIds]
      );
      students.forEach(s => {
        totalExaminees += s.count;
        classStudentCounts[s.class_id] = { total: s.count, allocated: 0 };
      });
    }

    // 4. Allocated Students
    let allocatedCount = 0;
    const [allocationsRows] = await db.query(
      `SELECT era.allocations, er.class_section_id 
       FROM exam_room_allocations era
       JOIN exam_rooms er ON era.room_id = er.id
       WHERE er.exam_id = ?`,
      [exam_type_id]
    );

    const allocatedStudentIds = new Set();
    allocationsRows.forEach(row => {
      const allocations = typeof row.allocations === 'string' ? JSON.parse(row.allocations) : (row.allocations || {});
      Object.values(allocations).forEach(seat => {
        if (seat.student_id) {
          allocatedStudentIds.add(seat.student_id);
        }
      });
    });
    allocatedCount = allocatedStudentIds.size;

    // Optional: breakdown by class if needed, but for now we just use global counts.
    // Wait, getting class breakdown of allocated students is hard because we only have student_id.
    // We can query the students table to find their class.
    let classBreakdown = [];
    if (allocatedStudentIds.size > 0) {
      const idsArray = Array.from(allocatedStudentIds);
      const [allocStudents] = await db.query(
        `SELECT class_id, COUNT(*) as count FROM students WHERE id IN (?) GROUP BY class_id`,
        [idsArray]
      );
      allocStudents.forEach(s => {
        if (classStudentCounts[s.class_id]) {
          classStudentCounts[s.class_id].allocated = s.count;
        }
      });
    }

    if (classIds.length > 0) {
      const [classNames] = await db.query(`SELECT id, name FROM classes WHERE id IN (?)`, [classIds]);
      classBreakdown = classNames.map(c => ({
        class_name: c.name,
        total: classStudentCounts[c.id]?.total || 0,
        allocated: classStudentCounts[c.id]?.allocated || 0,
        unallocated: (classStudentCounts[c.id]?.total || 0) - (classStudentCounts[c.id]?.allocated || 0)
      }));
    }

    const finalExaminees = Math.max(totalExaminees, allocatedCount);
    res.json({
      total_schedules: schedules.length,
      upcoming_schedules: schedules.slice(0, 5), // Next 5 exams
      total_examinees: finalExaminees,
      allocated_count: allocatedCount,
      unallocated_count: Math.max(0, finalExaminees - allocatedCount),
      class_breakdown: classBreakdown
    });

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/dashboard/exam-class-sections
router.get('/exam-class-sections', async (req, res) => {
  const { exam_type_id, academic_year } = req.query;
  if (!exam_type_id) {
    return res.status(400).json({ error: 'exam_type_id required' });
  }

  try {
    const yearParam = academic_year || '';

    // 1. Fetch shifts
    const [shifts] = await db.query('SELECT id, name FROM exam_shifts');

    // 2. Fetch classes and sections
    const [classes] = await db.query('SELECT id, name FROM classes');
    const [sections] = await db.query('SELECT id, name FROM sections');

    const classMap = {};
    classes.forEach(c => { classMap[c.id] = c.name; });
    const secMap = {};
    sections.forEach(s => { secMap[s.id] = s.name; });

    // 3. Fetch active/valid students in this academic year
    const [students] = await db.query(
      `SELECT id, roll_no, first_name, middle_name, last_name, class_id, section_id 
       FROM students 
       WHERE academic_year = ? AND (status != 'left' OR status IS NULL)`,
      [yearParam]
    );

    // 4. Fetch exam rooms for this exam
    const [rooms] = await db.query(
      'SELECT id, room_no, shift_id FROM exam_rooms WHERE exam_id = ?',
      [exam_type_id]
    );

    const roomMap = {};
    rooms.forEach(r => {
      roomMap[r.id] = { room_no: r.room_no, shift_id: r.shift_id };
    });

    const roomIds = rooms.map(r => r.id);
    let allocationsRows = [];
    if (roomIds.length > 0) {
      [allocationsRows] = await db.query(
        'SELECT room_id, allocations FROM exam_room_allocations WHERE room_id IN (?)',
        [roomIds]
      );
    }

    // Map student_id to allocation details
    const studentAllocMap = {};
    allocationsRows.forEach(row => {
      const roomInfo = roomMap[row.room_id];
      if (!roomInfo) return;

      const allocations = typeof row.allocations === 'string' ? JSON.parse(row.allocations) : (row.allocations || {});
      Object.entries(allocations).forEach(([seatKey, seat]) => {
        if (seat.student_id) {
          studentAllocMap[seat.student_id] = {
            room_no: roomInfo.room_no,
            bench_no: seatKey,
            shift_id: roomInfo.shift_id
          };
        }
      });
    });

    // 5. Fetch schedules to map class-sections to shifts
    const [schedules] = await db.query(
      `SELECT DISTINCT class_id, section_id, shift_id 
       FROM exam_schedules 
       WHERE exam_type_id = ? AND academic_year = ?`,
      [exam_type_id, yearParam]
    );

    const scheduleShiftMap = {};
    schedules.forEach(s => {
      const key = `${s.class_id}_${s.section_id || 0}`;
      scheduleShiftMap[key] = s.shift_id;
    });

    // 6. Group students by class-section
    const classSectionGroups = {};
    students.forEach(student => {
      const classId = student.class_id;
      const sectionId = student.section_id || 0;
      const key = `${classId}_${sectionId}`;

      if (!classSectionGroups[key]) {
        classSectionGroups[key] = {
          class_id: classId,
          section_id: student.section_id,
          class_name: classMap[classId] || `Class ${classId}`,
          section_name: secMap[student.section_id] || '',
          students: []
        };
      }

      // Check if student is allocated
      const alloc = studentAllocMap[student.id];
      const fullName = [student.first_name, student.middle_name, student.last_name]
        .filter(Boolean)
        .join(' ');

      classSectionGroups[key].students.push({
        id: student.id,
        roll_no: student.roll_no || '—',
        fullName,
        status: alloc ? 'Allocated' : 'Not Allocated',
        room_no: alloc ? `Room No. ${alloc.room_no}` : '—',
        bench_no: alloc ? formatBenchNo(alloc.bench_no) : '—',
        shift_id: alloc ? alloc.shift_id : (scheduleShiftMap[key] || null)
      });
    });

    // Helper: format seat key (e.g. left-1-0 to L-1-0)
    function formatBenchNo(key) {
      if (!key) return '—';
      const parts = key.split('-');
      if (parts.length > 0) {
        const side = parts[0].charAt(0).toUpperCase();
        return `${side}-${parts.slice(1).join('-')}`;
      }
      return key;
    }

    // 7. Group class-sections by shift
    const shiftGroups = {};
    shifts.forEach(s => {
      shiftGroups[s.id] = {
        shift_id: s.id,
        shift_name: s.name,
        class_sections: []
      };
    });

    // Add an 'Unscheduled / Other' group
    const UNSCHEDULED_KEY = 'unscheduled';
    shiftGroups[UNSCHEDULED_KEY] = {
      shift_id: null,
      shift_name: 'Unassigned Shift',
      class_sections: []
    };

    Object.values(classSectionGroups).forEach(group => {
      let determinedShiftId = null;
      
      const schedKey = `${group.class_id}_${group.section_id || 0}`;
      if (scheduleShiftMap[schedKey]) {
        determinedShiftId = scheduleShiftMap[schedKey];
      } else {
        const shiftCounts = {};
        group.students.forEach(s => {
          if (s.shift_id) {
            shiftCounts[s.shift_id] = (shiftCounts[s.shift_id] || 0) + 1;
          }
        });
        const sortedShifts = Object.entries(shiftCounts).sort((a, b) => b[1] - a[1]);
        if (sortedShifts.length > 0) {
          determinedShiftId = Number(sortedShifts[0][0]);
        }
      }

      let allocatedCount = 0;
      group.students.forEach(s => {
        if (s.status === 'Allocated') allocatedCount++;
      });

      const processedGroup = {
        class_id: group.class_id,
        section_id: group.section_id,
        class_name: group.class_name,
        section_name: group.section_name,
        allocated_count: allocatedCount,
        unallocated_count: group.students.length - allocatedCount,
        total_students: group.students.length,
        students: group.students.sort((a, b) => {
          const aRoll = parseInt(a.roll_no) || 0;
          const bRoll = parseInt(b.roll_no) || 0;
          if (aRoll && bRoll) return aRoll - bRoll;
          return String(a.roll_no).localeCompare(String(b.roll_no));
        })
      };

      if (determinedShiftId && shiftGroups[determinedShiftId]) {
        shiftGroups[determinedShiftId].class_sections.push(processedGroup);
      } else {
        shiftGroups[UNSCHEDULED_KEY].class_sections.push(processedGroup);
      }
    });

    const result = Object.values(shiftGroups).filter(group => {
      if (group.shift_id === null) {
        return group.class_sections.length > 0;
      }
      return true;
    });

    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
