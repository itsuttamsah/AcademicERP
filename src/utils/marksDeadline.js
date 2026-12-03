import NepaliDate from 'nepali-date-converter';

const parseDeadline = (dateValue, timeValue, dateStyle) => {
  if (!dateValue) return null;
  const [year, month, day] = String(dateValue).replace(/\//g, '-').split('-').map(Number);
  const [hours = 23, minutes = 59] = String(timeValue || '23:59').split(':').map(Number);
  if (![year, month, day, hours, minutes].every(Number.isFinite)) return null;

  if (dateStyle === 'A.D.' || dateStyle === 'AD') {
    return new Date(year, month - 1, day, hours, minutes, 59, 999);
  }

  const adDate = new NepaliDate(`${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`).toJsDate();
  return new Date(adDate.getFullYear(), adDate.getMonth(), adDate.getDate(), hours, minutes, 59, 999);
};

export const getMarksDeadline = (exam, role, schoolInfo) => {
  if (!exam) return null;
  const isTeacher = role === 'teacher';
  const date = isTeacher ? exam.teacher_deadline_date : exam.admin_deadline_date;
  const time = isTeacher ? exam.teacher_deadline_time : exam.admin_deadline_time;
  const deadline = parseDeadline(date, time, schoolInfo?.base_date_style);
  return deadline && Date.now() > deadline.getTime() ? deadline : null;
};

export const isMarksEntryLocked = (exam, role, schoolInfo) => Boolean(getMarksDeadline(exam, role, schoolInfo));
