// backend/routes/tabulation.js
const express = require('express');
const router = express.Router();
const db = require('../../mysqlClient');

// ─── helpers ─────────────────────────────────────────────────────────────────

function resolveGrade(percent, bands) {
  if (percent === null || percent === undefined || isNaN(percent)) return null;
  return bands.find(g => percent >= Number(g.min_percent) && percent <= Number(g.max_percent)) || null;
}

function resolveDivision(percent, bands) {
  if (percent === null || percent === undefined || isNaN(percent)) return null;
  return bands.find(d => percent >= Number(d.min_percent) && percent <= Number(d.max_percent)) || null;
}

// Competition ranking (ties share a rank; the next distinct value skips ranks
// accordingly, e.g. 1,1,3,4). Ranks by percentage — students with no marks
// (percentage === null) are excluded from ranking (rank left null).
function assignRanks(items, totalKey, rankKey, config) {
  const showRankForFail = config?.showRankForFail !== false;
  
  // Only rank if they have percentage AND (showRankForFail is true OR they passed)
  const ranked = items.filter(i => 
    i.percentage !== null && 
    i.percentage !== undefined && 
    (showRankForFail || (i.result !== 'Fail' && i.result !== 'FAIL'))
  );
  const sorted = [...ranked].sort((a, b) => b.percentage - a.percentage);
  let currentRank = 1;
  sorted.forEach((item, idx) => {
    if (idx > 0 && sorted[idx - 1].percentage !== item.percentage) {
      currentRank = idx + 1;
    }
    item[rankKey] = currentRank;
  });
  items.forEach(item => {
    item[totalKey] = items.length;
    if (item.percentage === null || item.percentage === undefined || (!showRankForFail && (item.result === 'Fail' || item.result === 'FAIL'))) {
      item[rankKey] = '-';
    }
  });
}

async function findMaster(class_id, sec, exam_id) {
  let [rows] = await db.query(
    `SELECT * FROM mark_setup_masters
     WHERE class_id = ? AND (section_id = ? OR (section_id IS NULL AND ? IS NULL)) AND exam_type_id = ?`,
    [class_id, sec, sec, exam_id]
  );
  if (!rows.length) {
    [rows] = await db.query(
      `SELECT * FROM mark_setup_masters WHERE class_id = ? AND section_id IS NULL AND exam_type_id = ?`,
      [class_id, exam_id]
    );
  }
  return rows[0] || null;
}

function computeStudentResult(student, subjectResults, gradeBands) {
  let totalObtained = 0, totalFull = 0;
  let creditPointSum = 0, creditSum = 0;
  let hasFailedSubject = false, hasAnyMarks = false, hasAbsentSubject = false;

  subjectResults.forEach(sub => {
    // Any absent flag means student is absent in that subject → counts as Fail
    if (sub.is_absent_th || sub.is_absent_pr) {
      hasAbsentSubject = true;
      hasFailedSubject = true;
      totalFull += sub.full_marks || 0;
    } else if (sub.obtained !== null && sub.obtained !== undefined) {
      hasAnyMarks = true;
      totalObtained += sub.obtained;
      totalFull += sub.full_marks;
      if (sub.result === 'Fail') hasFailedSubject = true;
      if (sub.grade_point !== null && sub.credit > 0) {
        creditPointSum += sub.grade_point * sub.credit;
        creditSum += sub.credit;
      }
    } else {
      // No marks entered → treat as Fail
      hasFailedSubject = true;
      totalFull += sub.full_marks || 0;
    }
  });

  const hasParticipated = hasAnyMarks || hasAbsentSubject;
  const overallPercent = totalFull > 0 ? (totalObtained / totalFull) * 100 : 0;
  const overallGradeBand = hasAnyMarks ? resolveGrade(overallPercent, gradeBands) : null;
  const gpa = creditSum > 0 ? Number((creditPointSum / creditSum).toFixed(2)) : null;

  return {
    student_id: student.id,
    first_name: student.first_name,
    last_name: student.last_name,
    roll_no: student.roll_no,
    registration_no: student.registration_no,
    symbol_no: student.symbol_no,
    subjects: subjectResults,
    total_obtained: Number(totalObtained.toFixed(2)),
    total_full: totalFull,
    percentage: hasAnyMarks ? Number(overallPercent.toFixed(2)) : null,
    gpa,
    overall_grade: overallGradeBand ? overallGradeBand.name : (hasAnyMarks ? 'NG' : '-'),
    // No marks / absent in any subject → Fail
    result: hasFailedSubject ? 'Fail' : (hasAnyMarks ? 'Pass' : 'Fail'),
  };
}

// ─── GET /api/tabulation  (Normal – single exam) ──────────────────────────────
router.get('/', async (req, res) => {
  let { class_id, section_id, exam_id, student_id } = req.query;
  if (!exam_id || (!class_id && !student_id))
    return res.status(400).json({ error: 'exam_id and (class_id or student_id) are required' });

  try {
    // If student_id is provided, automatically resolve student's class and section if missing
    if (student_id) {
      const [stFound] = await db.query(
        `SELECT id, class_id, section_id FROM students WHERE id = ? OR registration_no = ? OR symbol_no = ? LIMIT 1`,
        [student_id, student_id, student_id]
      );
      if (stFound.length > 0) {
        if (!class_id) class_id = stFound[0].class_id;
        if (!section_id && stFound[0].section_id) section_id = stFound[0].section_id;
      }
    }

    const sec = (!section_id || section_id === 'null' || section_id === '') ? null : section_id;

    // Fetch General Config for absentSymbol
    let absentSymbol = 'AB';
    let config = {};
    const [configRows] = await db.query('SELECT config_json FROM exam_setup_config WHERE id = 1');
    if (configRows.length > 0) {
      try {
        config = JSON.parse(configRows[0].config_json);
        if (config.absentSymbol) absentSymbol = config.absentSymbol;
      } catch (e) { /* ignore invalid JSON */ }
    }

    const master = await findMaster(class_id, sec, exam_id);
    if (!master)
      return res.json({ master: null, subjects: [], students: [], message: 'No mark setup found. Configure under Mark Setup first.' });

    // Fetch all masters for this class and exam to support multi-section & class-wide calculations
    const [allMasters] = await db.query(
      `SELECT * FROM mark_setup_masters WHERE class_id = ? AND exam_type_id = ?`,
      [class_id, exam_id]
    );
    const masterIds = allMasters.length > 0 ? allMasters.map(m => m.id) : [master.id];

    // Fetch subjects for all resolved masters
    const [allDetails] = await db.query(
      `SELECT * FROM mark_setup_details WHERE master_id IN (${masterIds.map(() => '?').join(',')}) AND is_included = 1 ORDER BY id ASC`,
      masterIds
    );
    const subjectsByMaster = {};
    allDetails.forEach(d => {
      if (!subjectsByMaster[d.master_id]) subjectsByMaster[d.master_id] = [];
      subjectsByMaster[d.master_id].push(d);
    });

    // Resolve details for the requested master to return to frontend
    const [subjects] = await db.query(
      `SELECT * FROM mark_setup_details WHERE master_id = ? AND is_included = 1 ORDER BY id ASC`,
      [master.id]
    );

    // Fetch all students of the class
    const [students] = await db.query(
      `SELECT st.id, st.first_name, st.last_name, st.roll_no, st.registration_no, st.symbol_no,
              st.section_id, sec.name AS section_name, st.father_name, st.dob_bs,
              att.working_days, att.present_days, att.absent_days
       FROM students st
       LEFT JOIN sections sec ON st.section_id = sec.id
       LEFT JOIN exam_attendance_summary att ON att.student_id = st.id AND att.exam_id = ? AND att.class_id = st.class_id
       WHERE st.class_id = ?
       ORDER BY CAST(st.roll_no AS UNSIGNED) ASC, st.roll_no ASC`,
      [exam_id, class_id]
    );

    // Fetch all entries for all masters of the class
    const [entries] = await db.query(
      `SELECT * FROM mark_entries WHERE master_id IN (${masterIds.map(() => '?').join(',')})`,
      masterIds
    );
    const entryMap = {};
    entries.forEach(e => {
      if (!entryMap[e.student_id]) entryMap[e.student_id] = {};
      entryMap[e.student_id][e.setup_detail_id] = e;
    });

    const [gradeBands] = await db.query(
      `SELECT * FROM exam_grades WHERE is_active = 1 AND (class_id = ? OR class_id IS NULL) ORDER BY (class_id IS NULL) ASC, min_percent DESC`,
      [class_id]
    );

    const [divisionBands] = await db.query(
      `SELECT * FROM exam_divisions WHERE is_active = 1 AND (class_id = ? OR class_id IS NULL) ORDER BY (class_id IS NULL) ASC, min_percent DESC`,
      [class_id]
    );

    // Fetch teacher's remarks
    const remarksMap = {};
    try {
      const [remarkRows] = await db.query(
        `SELECT student_id, comment FROM student_exam_remarks WHERE class_id = ? AND exam_id = ?`,
        [class_id, exam_id]
      );
      if (Array.isArray(remarkRows)) {
        remarkRows.forEach(rmk => {
          if (rmk.student_id) remarksMap[rmk.student_id] = rmk.comment || '';
        });
      }
    } catch (err) {
      // ignore
    }

    const masterMap = {};
    let classMaster = null;
    allMasters.forEach(m => {
      if (m.section_id) masterMap[m.section_id] = m;
      else classMaster = m;
    });

    let results = students.map(student => {
      const sMaster = masterMap[student.section_id] || classMaster || master;
      const sSubjects = sMaster ? (subjectsByMaster[sMaster.id] || subjects) : subjects;
      const studentEntries = entryMap[student.id] || {};

      const subjectResults = sSubjects.map(subj => {
        const entry = studentEntries[subj.id];
        const isAbsentTh = entry?.is_absent_th === 1 || entry?.is_absent_th === '1';
        const isAbsentPr = entry?.is_absent_pr === 1 || entry?.is_absent_pr === '1';
        const obtainTh = isAbsentTh ? null : (entry?.obtain_th !== null && entry?.obtain_th !== undefined ? Number(entry.obtain_th) : null);
        const obtainPr = isAbsentPr ? null : (entry?.obtain_pr !== null && entry?.obtain_pr !== undefined ? Number(entry.obtain_pr) : null);
        const graceTh = entry?.grace_th ? Number(entry.grace_th) : 0;
        const gracePr = entry?.grace_pr ? Number(entry.grace_pr) : 0;
        const fullMarks = Number(subj.full_th || 0) + Number(subj.full_pr || 0);
        const passTh = Number(subj.pass_th || 0);
        const passPr = Number(subj.pass_pr || 0);
        const credit = Number(subj.credit_th || 0) + Number(subj.credit_pr || 0);
        const hasEntry = obtainTh !== null || obtainPr !== null;
        const obtained = hasEntry ? (obtainTh || 0) + (obtainPr || 0) + graceTh + gracePr : null;
        const percent = hasEntry && fullMarks > 0 ? (obtained / fullMarks) * 100 : 0;
        const thPass = !subj.has_th || passTh === 0 || ((obtainTh || 0) + graceTh) >= passTh;
        const prPass = !subj.has_pr || passPr === 0 || ((obtainPr || 0) + gracePr) >= passPr;
        const subjectPassed = hasEntry ? (thPass && prPass && !isAbsentTh && !isAbsentPr) : (isAbsentTh || isAbsentPr ? false : null);
        const gradeBand = hasEntry ? resolveGrade(percent, gradeBands) : null;
        return {
          setup_detail_id: subj.id,
          subject_name: subj.subject_name,
          subject_type: subj.subject_type,
          full_th: subj.full_th,
          full_pr: subj.full_pr,
          pass_th: subj.pass_th,
          pass_pr: subj.pass_pr,
          full_marks: fullMarks,
          credit,
          obtain_th: obtainTh,
          obtain_pr: obtainPr,
          is_absent_th: isAbsentTh,
          is_absent_pr: isAbsentPr,
          grace_th: graceTh,
          grace_pr: gracePr,
          obtained: (isAbsentTh || isAbsentPr) && !hasEntry ? null : obtained,
          percent: hasEntry ? Number(percent.toFixed(2)) : null,
          grade: gradeBand ? gradeBand.name : (hasEntry ? 'NG' : '-'),
          grade_point: gradeBand ? Number(gradeBand.grade_point) : (hasEntry ? 0 : null),
          result: (isAbsentTh || isAbsentPr) ? 'Fail' : (subjectPassed === null ? '-' : (subjectPassed ? 'Pass' : 'Fail')),
        };
      });

      const gpaFormula = (config && config.gpaFormula) || 'AverageOfSubjectGPA';
      const r = computeStudentResult(student, subjectResults, gradeBands, gpaFormula);
      r.id = student.id;
      r.section_id = student.section_id;
      r.section_name = student.section_name || '';
      r.father_name = student.father_name || '';
      r.dob_bs = student.dob_bs || '';
      r.working_days = student.working_days;
      r.present_days = student.present_days;
      r.absent_days = student.absent_days;
      r.attendance = student.present_days !== null && student.present_days !== undefined ? student.present_days : 0;
      r.remarks = remarksMap[student.id] || '';
      r.comment = remarksMap[student.id] || '';
      r.teacher_remarks = remarksMap[student.id] || '';
      const divisionBand = r.percentage !== null ? resolveDivision(r.percentage, divisionBands) : null;
      r.division = divisionBand ? divisionBand.name : (r.percentage !== null ? 'NG' : '-');

      // Map display values for absent (strings like AB) AFTER calculations are completed
      r.subjects = r.subjects.map((sub, sIdx) => {
        const subjObj = sSubjects[sIdx] || sub;
        const isAbsentAll = (subjObj.has_th ? sub.is_absent_th : true) && (subjObj.has_pr ? sub.is_absent_pr : true);
        return {
          ...sub,
          obtain_th: sub.is_absent_th ? absentSymbol : sub.obtain_th,
          obtain_pr: sub.is_absent_pr ? absentSymbol : sub.obtain_pr,
          obtained: isAbsentAll ? absentSymbol : sub.obtained,
        };
      });

      return r;
    });

    // ── Rank & highest — class-wide ──────────────────────────────────────────
    assignRanks(results, 'total_in_class', 'rank_in_class', config);
    const classHighest = Math.max(0, ...results.map(r => r.total_obtained));
    const classHighestGPA = Math.max(0, ...results.map(r => r.gpa || 0));
    results.forEach(r => { 
      r.highest_in_class = classHighest; 
      r.highest_gpa_in_class = classHighestGPA;
    });

    // ── Rank & highest — section-wide ────────────────────────────────────────
    const sectionIds = [...new Set(results.map(r => String(r.section_id)))];
    sectionIds.forEach(sid => {
      const group = results.filter(r => String(r.section_id) === sid);
      assignRanks(group, 'total_in_section', 'rank_in_section', config);
      const sectionHighest = Math.max(0, ...group.map(r => r.total_obtained));
      const sectionHighestGPA = Math.max(0, ...group.map(r => r.gpa || 0));
      group.forEach(r => { 
        r.highest_in_section = sectionHighest; 
        r.highest_gpa_in_section = sectionHighestGPA;
      });
    });

    // ── Highest per subject (class-wide) ─────────────────────────────────────
    const highestSubjectClass = {};
    results.forEach(r => {
      r.subjects.forEach(sub => {
        if (sub.obtained !== null && sub.obtained !== undefined && sub.obtained !== absentSymbol) {
          if (highestSubjectClass[sub.setup_detail_id] === undefined || sub.obtained > highestSubjectClass[sub.setup_detail_id]) {
            highestSubjectClass[sub.setup_detail_id] = sub.obtained;
          }
        }
      });
    });
    
    results.forEach(r => {
      r.subjects.forEach(sub => {
        sub.highest_in_class = highestSubjectClass[sub.setup_detail_id] ?? null;
      });
    });

    if (student_id) {
      const targetStr = String(student_id).trim();
      results = results.filter(r =>
        String(r.id || '').trim() === targetStr ||
        String(r.student_id || '').trim() === targetStr ||
        String(r.registration_no || '').trim() === targetStr ||
        String(r.symbol_no || '').trim() === targetStr
      );
    } else if (sec) {
      results = results.filter(r => String(r.section_id) === String(sec));
    }

    // Fetch Exam Name
    let exam_name = '';
    const [examRows] = await db.query('SELECT display_name, name FROM exam_types WHERE id = ?', [exam_id]);
    if (examRows.length > 0) {
      exam_name = examRows[0].display_name || examRows[0].name;
    }

    // Fetch Class Name
    let class_name = '';
    const [classRows] = await db.query('SELECT name FROM classes WHERE id = ?', [class_id]);
    if (classRows.length > 0) {
      class_name = classRows[0].name;
    }

    // Fetch School Info
    const [[schoolInfo]] = await db.query("SELECT * FROM school_info LIMIT 1").catch(() => [[null]]);
    const school_info = schoolInfo || {};
    
    // Fetch Gen Config
    let gen_config = {};
    const [genConfigRows] = await db.query('SELECT config_json FROM exam_setup_config WHERE id = 1');
    if (genConfigRows.length > 0) {
      try {
        gen_config = JSON.parse(genConfigRows[0].config_json);
      } catch(e) {}
    }

    res.json({ master, subjects, students: results, exam_name, class_name, school_info, gen_config });
  } catch (err) {
    next(err);
  }
});

// ─── GET /api/tabulation/aggregate  (multiple exam_ids combined) ─────────────
// Query: class_id, section_id, exam_ids (comma-separated list of exam_type ids), student_id
router.get('/aggregate', async (req, res) => {
  const { class_id, section_id, exam_ids, student_id } = req.query;
  if (!class_id || !exam_ids || !student_id)
    return res.status(400).json({ error: 'class_id, exam_ids, and student_id are required' });

  const examIdList = String(exam_ids).split(',').map(s => s.trim()).filter(Boolean);
  if (!examIdList.length)
    return res.status(400).json({ error: 'At least one exam_id is required' });

  try {
    const sec = (!section_id || section_id === 'null' || section_id === '') ? null : section_id;

    // Find masters for each exam
    const masters = [];
    for (const eid of examIdList) {
      const m = await findMaster(class_id, sec, eid);
      if (m) masters.push({ ...m, _exam_id: eid });
    }
    if (!masters.length)
      return res.json({ subjects: [], students: [], message: 'No mark setup found for the selected exams.' });

    // Gather subjects for each master; merge by subject_name (case-insensitive)
    // subjectMap: lowercase_name → { subject_name, credit, full_marks_per_exam: {master_id: fullmarks}, pass_marks_per_exam }
    const subjectMap = {}; // key = subject_name.toLowerCase()
    const masterSubjects = {}; // master_id → array of detail rows
    for (const master of masters) {
      const [details] = await db.query(
        `SELECT * FROM mark_setup_details WHERE master_id = ? AND is_included = 1 ORDER BY id ASC`,
        [master.id]
      );
      masterSubjects[master.id] = details;
      details.forEach(d => {
        const key = d.subject_name.trim().toLowerCase();
        if (!subjectMap[key]) {
          subjectMap[key] = {
            subject_name: d.subject_name,
            subject_type: d.subject_type,
            credit: Number(d.credit_th || 0) + Number(d.credit_pr || 0),
            total_full: 0,
            exams: [],
          };
        }
        const fm = Number(d.full_th || 0) + Number(d.full_pr || 0);
        subjectMap[key].total_full += fm;
        subjectMap[key].exams.push({ master_id: master.id, detail_id: d.id, full_marks: fm, pass_th: Number(d.pass_th || 0), pass_pr: Number(d.pass_pr || 0), has_th: d.has_th, has_pr: d.has_pr, full_th: d.full_th, full_pr: d.full_pr });
      });
    }
    const mergedSubjects = Object.values(subjectMap);

    // Students
    const [students] = await db.query(
      `SELECT st.id, st.first_name, st.last_name, st.roll_no, st.registration_no, st.symbol_no,
              st.section_id, sec.name AS section_name, st.father_name, st.dob_bs
       FROM students st
       LEFT JOIN sections sec ON st.section_id = sec.id
       WHERE st.class_id = ? ORDER BY CAST(st.roll_no AS UNSIGNED) ASC, st.roll_no ASC`,
      [class_id]
    );

    // All entries across all masters
    const masterIds = masters.map(m => m.id);
    const [entries] = await db.query(
      `SELECT * FROM mark_entries WHERE master_id IN (${masterIds.map(() => '?').join(',')})`,
      masterIds
    );
    // entryMap: master_id → student_id → detail_id → entry
    const entryMap = {};
    entries.forEach(e => {
      if (!entryMap[e.master_id]) entryMap[e.master_id] = {};
      if (!entryMap[e.master_id][e.student_id]) entryMap[e.master_id][e.student_id] = {};
      entryMap[e.master_id][e.student_id][e.setup_detail_id] = e;
    });

    const [gradeBands] = await db.query(
      `SELECT * FROM exam_grades WHERE is_active = 1 AND (class_id = ? OR class_id IS NULL) ORDER BY (class_id IS NULL) ASC, min_percent DESC`,
      [class_id]
    );
    const [divisionBands] = await db.query(
      `SELECT * FROM exam_divisions WHERE is_active = 1 AND (class_id = ? OR class_id IS NULL) ORDER BY (class_id IS NULL) ASC, min_percent DESC`,
      [class_id]
    );

    let results = students.map(student => {
      const subjectResults = mergedSubjects.map(subj => {
        let totalObtained = 0;
        let totalFull = subj.total_full;
        let hasEntry = false;
        let hasFailed = false;

        subj.exams.forEach(ex => {
          const entry = entryMap[ex.master_id]?.[student.id]?.[ex.detail_id];
          const obtTh = entry?.obtain_th !== null && entry?.obtain_th !== undefined ? Number(entry.obtain_th) : null;
          const obtPr = entry?.obtain_pr !== null && entry?.obtain_pr !== undefined ? Number(entry.obtain_pr) : null;
          const grTh = entry?.grace_th ? Number(entry.grace_th) : 0;
          const grPr = entry?.grace_pr ? Number(entry.grace_pr) : 0;
          if (obtTh !== null || obtPr !== null) {
            hasEntry = true;
            totalObtained += (obtTh || 0) + (obtPr || 0) + grTh + grPr;
            const thPass = !ex.has_th || ex.pass_th === 0 || ((obtTh || 0) + grTh) >= ex.pass_th;
            const prPass = !ex.has_pr || ex.pass_pr === 0 || ((obtPr || 0) + grPr) >= ex.pass_pr;
            if (!thPass || !prPass) hasFailed = true;
          }
        });

        const percent = hasEntry && totalFull > 0 ? (totalObtained / totalFull) * 100 : 0;
        const gradeBand = hasEntry ? resolveGrade(percent, gradeBands) : null;

        return {
          subject_name: subj.subject_name,
          subject_type: subj.subject_type,
          full_marks: totalFull,
          credit: subj.credit,
          obtained: hasEntry ? Number(totalObtained.toFixed(2)) : null,
          percent: hasEntry ? Number(percent.toFixed(2)) : null,
          grade: gradeBand ? gradeBand.name : (hasEntry ? 'NG' : '-'),
          grade_point: gradeBand ? Number(gradeBand.grade_point) : (hasEntry ? 0 : null),
          result: !hasEntry ? '-' : (hasFailed ? 'Fail' : 'Pass'),
        };
      });
      const r = computeStudentResult(student, subjectResults, gradeBands);
      r.id = student.id;
      r.section_id = student.section_id;
      r.section_name = student.section_name || '';
      r.father_name = student.father_name || '';
      r.dob_bs = student.dob_bs || '';
      const divisionBand = r.percentage !== null ? resolveDivision(r.percentage, divisionBands) : null;
      r.division = divisionBand ? divisionBand.name : (r.percentage !== null ? 'NG' : '-');
      return r;
    });

    // ── Rank & highest — class-wide (Aggregate) ──────────────────────────────
    assignRanks(results, 'total_in_class', 'rank_in_class');
    const classHighest = Math.max(0, ...results.map(r => r.total_obtained));
    const classHighestGPA = Math.max(0, ...results.map(r => r.gpa || 0));
    results.forEach(r => { 
      r.highest_in_class = classHighest; 
      r.highest_gpa_in_class = classHighestGPA;
    });

    // ── Rank & highest — section-wide (Aggregate) ────────────────────────────
    const sectionIds = [...new Set(results.map(r => String(r.section_id)))];
    sectionIds.forEach(sid => {
      const group = results.filter(r => String(r.section_id) === sid);
      assignRanks(group, 'total_in_section', 'rank_in_section');
      const sectionHighest = Math.max(0, ...group.map(r => r.total_obtained));
      const sectionHighestGPA = Math.max(0, ...group.map(r => r.gpa || 0));
      group.forEach(r => { 
        r.highest_in_section = sectionHighest; 
        r.highest_gpa_in_section = sectionHighestGPA;
      });
    });

    // ── Highest per subject (class-wide) — Aggregate ─────────────────────────
    const highestSubjectClass = {};
    results.forEach(r => {
      r.subjects.forEach(sub => {
        if (sub.obtained !== null && sub.obtained !== undefined) {
          if (highestSubjectClass[sub.subject_name] === undefined || sub.obtained > highestSubjectClass[sub.subject_name]) {
            highestSubjectClass[sub.subject_name] = sub.obtained;
          }
        }
      });
    });
    results.forEach(r => {
      r.subjects.forEach(sub => {
        sub.highest_in_class = highestSubjectClass[sub.subject_name] ?? null;
      });
    });

    // We may have fetched the whole class purely to compute class-wide rank —
    // trim the response back down to the originally-requested section, if any.
    if (sec) {
      results = results.filter(r => String(r.section_id) === String(sec));
    }

    if (student_id) {
      const targetStr = String(student_id).trim();
      results = results.filter(r =>
        String(r.id || '').trim() === targetStr ||
        String(r.registration_no || '').trim() === targetStr ||
        String(r.symbol_no || '').trim() === targetStr ||
        String(r.student_id || '').trim() === targetStr
      );
    }

    const [[school_info]] = await db.query("SELECT * FROM school_info LIMIT 1").catch(() => [[null]]);
    const [[examObj]] = await db.query("SELECT name FROM exam_types WHERE id = ?", [exam_id]).catch(() => [[null]]);
    const [[classObj]] = await db.query("SELECT name FROM classes WHERE id = ?", [class_id]).catch(() => [[null]]);

    res.json({
      subjects: mergedSubjects,
      students: results,
      exam_count: masters.length,
      school_info: school_info || null,
      exam_name: examObj?.name || 'Examination',
      class_name: classObj?.name || 'Class',
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;