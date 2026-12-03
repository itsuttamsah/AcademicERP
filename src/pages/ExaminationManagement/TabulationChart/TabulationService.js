/**
 * TabulationService.js
 * Handles the logic for calculating student academic results based on Exam Setup configurations.
 */

export const calculateTabulation = (config, students, markSetups, examMarks, grades, divisions, attendanceData = []) => {
  const {
    noOfDecimal = 0,
    rankAsAll = 'PercentageWise',
    gpaFormula = 'AverageOfSubjectGPA',
    conditionAll = { formula1: 'None', result1: 'Fail', formula2: 'None', result2: 'Pass' },
    resultPass = 'PASS',
    resultFail = 'FAIL',
    absentSymbol = 'AB',
    withheldSymbol = 'W'
  } = config;

  // 1. Create a subject list from markSetups.details
  const subjectList = markSetups?.details || [];

  const attList = Array.isArray(attendanceData)
    ? attendanceData
    : (attendanceData && Array.isArray(attendanceData.students) ? attendanceData.students : []);
  const metaWorking = (!Array.isArray(attendanceData) && attendanceData?.meta?.working_days) || 0;

  // 2. Process each student
  const results = students.map(student => {
    // Attendance Lookup
    const attRecord = attList.find(a => String(a.student_id) === String(student.id)) || {};
    const presentDays = attRecord.present_days !== undefined && attRecord.present_days !== null
      ? parseInt(attRecord.present_days) || 0
      : (attRecord.presentDays !== undefined ? parseInt(attRecord.presentDays) || 0 : 0);
    const workingDays = attRecord.working_days !== undefined && attRecord.working_days !== null
      ? parseInt(attRecord.working_days) || 0
      : (metaWorking || (attRecord.workingDays ? parseInt(attRecord.workingDays) || 0 : 0));
    const absentDays = attRecord.absent_days !== undefined && attRecord.absent_days !== null
      ? parseInt(attRecord.absent_days) || 0
      : Math.max(0, workingDays - presentDays);
    const attStr = workingDays ? `${presentDays}/${workingDays}` : String(presentDays);

    // Filter marks for this student
    const studentMarks = examMarks.filter(m => String(m.student_id) === String(student.id));

    let totalFullMarks = 0;
    let totalPassMarks = 0;
    let totalObtainedMarks = 0;
    let totalGPA = 0;
    let failCount = 0;
    let subjectCount = 0;
    let isAbsentAny = false;
    let isWithheld = false;

    const subjectResults = subjectList.map(sub => {
      // Find mark for this specific subject setup (link by setup_detail_id)
      const mark = studentMarks.find(m => String(m.setup_detail_id) === String(sub.id)) || {};

      const th = parseFloat(mark.obtain_th) || 0;
      const pr = parseFloat(mark.obtain_pr) || 0;
      const graceTh = parseFloat(mark.grace_th) || 0;
      const gracePr = parseFloat(mark.grace_pr) || 0;

      const subTotal = th + pr + graceTh + gracePr;
      const subFM = (parseFloat(sub.full_th) || 0) + (parseFloat(sub.full_pr) || 0);
      const subPM = (parseFloat(sub.pass_th) || 0) + (parseFloat(sub.pass_pr) || 0);

      // Detect whether a real mark entry exists for this student + subject
      const hasEntry = Object.keys(mark).length > 0;

      // Check for absence
      const isAb = mark.is_absent === 1 || mark.is_absent_th === 1 || mark.is_absent_pr === 1
        || mark.obtain_th === absentSymbol || mark.obtain_pr === absentSymbol;
      if (isAb) isAbsentAny = true;

      // Grade calculation for subject
      const subPercent = subFM > 0 ? (subTotal / subFM) * 100 : 0;
      const subGrade = findGrade(subPercent, grades);

      totalFullMarks += subFM;
      totalPassMarks += subPM;
      totalObtainedMarks += subTotal;
      totalGPA += subGrade?.grade_point || 0;
      subjectCount++;

      // Fail condition: no entry, absent, or marks below pass mark → always Fail
      let isFail = false;
      if (!hasEntry) {
        isFail = true; // No marks entered at all = Fail
      } else if (isAb) {
        isFail = true; // Absent in any exam component = Fail
      } else if (subTotal < subPM) {
        isFail = true;
      }

      if (isFail) failCount++;

      return {
        subject_id: sub.id,
        name: sub.subject_name,
        th, pr, graceTh, gracePr,
        full_th: parseFloat(sub.full_th) || '',
        full_pr: parseFloat(sub.full_pr) || '',
        pass_th: parseFloat(sub.pass_th) || '',
        pass_pr: parseFloat(sub.pass_pr) || '',
        full_marks: subFM,
        pass_marks: subPM,
        total: subTotal,
        percent: subPercent,
        grade: subGrade?.name || '',
        gp: subGrade?.grade_point || 0,
        isFail,
        isAb
      };
    });

    const overallPercent = totalFullMarks > 0 ? (totalObtainedMarks / totalFullMarks) * 100 : 0;
    const overallGPA = gpaFormula === 'AverageOfSubjectGPA'
      ? (subjectCount > 0 ? totalGPA / subjectCount : 0)
      : (totalFullMarks > 0 ? (totalObtainedMarks / totalFullMarks) * 4 : 0);

    const overallGrade = findGrade(overallPercent, grades);
    const overallDivision = findDivision(overallPercent, divisions);

    // Final Result Status
    let resultStatus = resultPass;
    if (failCount > 0) resultStatus = resultFail;
    if (isWithheld) resultStatus = withheldSymbol;

    return {
      student_id: student.id,
      name: `${student.first_name || ''} ${student.last_name || ''}`.trim(),
      roll_no: student.roll_no || '',
      reg_no: student.registration_no || '',
      section_id: student.section_id,
      subjectResults,
      totalFullMarks,
      totalPassMarks,
      totalObtainedMarks,
      overallPercent: overallPercent.toFixed(noOfDecimal),
      overallGPA: overallGPA.toFixed(noOfDecimal),
      overallGrade: overallGrade?.name || '',
      overallDivision: overallDivision?.name || '',
      resultStatus,
      failCount,
      presentDays,
      workingDays,
      absentDays,
      present_days: presentDays,
      working_days: workingDays,
      absent_days: absentDays,
      attendance: String(presentDays ?? 0),
    };
  });

  // 3. Rank & Metric Calculation
  calculateRanks(results, rankAsAll, 'classRank', config, resultFail);

  const sectionIds = [...new Set(results.map(r => r.section_id))];
  sectionIds.forEach(sid => {
    const sectionResults = results.filter(r => String(r.section_id) === String(sid));
    calculateRanks(sectionResults, rankAsAll, 'sectionRank', config, resultFail);
    sectionResults.forEach(r => r.totalInSection = sectionResults.length);
  });

  results.forEach(r => {
    r.totalInClass = results.length;
    // Calculate Highest for each subject
    r.subjectResults.forEach(sr => {
      const allMarksForSub = results.map(other =>
        other.subjectResults.find(s => s.subject_id === sr.subject_id)?.total || 0
      );
      sr.highestInClass = Math.max(...allMarksForSub);
    });
  });

  // 4. Display order: by roll number, ascending. This is purely cosmetic —
  // classRank/sectionRank were already computed above by merit and are
  // unaffected by how the rows are ordered here.
  results.sort((a, b) => {
    const rollA = parseInt(a.roll_no, 10);
    const rollB = parseInt(b.roll_no, 10);
    const aIsNum = !isNaN(rollA);
    const bIsNum = !isNaN(rollB);
    if (aIsNum && bIsNum) return rollA - rollB;
    if (aIsNum) return -1;   // numeric roll numbers sort before non-numeric ones
    if (bIsNum) return 1;
    return String(a.roll_no || '').localeCompare(String(b.roll_no || ''));
  });

  return results;
};

const findGrade = (percent, grades) => {
  // Sorting grades descending by min_percent ensures we catch the highest applicable grade
  const sortedGrades = [...grades].sort((a, b) => b.min_percent - a.min_percent);
  return sortedGrades.find(g => percent >= g.min_percent && percent <= g.max_percent) || null;
};

const findDivision = (percent, divisions) => {
  const sortedDivisions = [...divisions].sort((a, b) => b.min_percent - a.min_percent);
  return sortedDivisions.find(d => percent >= d.min_percent && percent <= d.max_percent) || null;
};

const calculateRanks = (items, sortBy, rankKey, config, resultFail) => {
  const showRankForFail = config?.showRankForFail !== false; // defaults to true if not set

  // Separate items into rankable and non-rankable
  const rankableItems = items.filter(i => showRankForFail || i.resultStatus !== resultFail);
  const nonRankableItems = items.filter(i => !showRankForFail && i.resultStatus === resultFail);

  const sorted = [...rankableItems].sort((a, b) => {
    if (sortBy === 'PercentageWise') return parseFloat(b.overallPercent) - parseFloat(a.overallPercent);
    if (sortBy === 'GPAWise') return parseFloat(b.overallGPA) - parseFloat(a.overallGPA);
    return parseFloat(b.totalObtainedMarks) - parseFloat(a.totalObtainedMarks);
  });

  let currentRank = 1;
  sorted.forEach((item, index) => {
    if (index > 0) {
      const prev = sorted[index - 1];
      const currentVal = sortBy === 'PercentageWise' ? parseFloat(item.overallPercent) : (sortBy === 'GPAWise' ? parseFloat(item.overallGPA) : item.totalObtainedMarks);
      const prevVal = sortBy === 'PercentageWise' ? parseFloat(prev.overallPercent) : (sortBy === 'GPAWise' ? parseFloat(prev.overallGPA) : prev.totalObtainedMarks);
      if (currentVal !== prevVal) {
        currentRank = index + 1;
      }
    }
    const originalItem = items.find(i => i.student_id === item.student_id);
    if (originalItem) originalItem[rankKey] = currentRank;
  });

  nonRankableItems.forEach(item => {
    const originalItem = items.find(i => i.student_id === item.student_id);
    if (originalItem) originalItem[rankKey] = '-';
  });
};