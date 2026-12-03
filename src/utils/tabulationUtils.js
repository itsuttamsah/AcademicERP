const readNumber = (value) => {
  if (value === null || value === undefined || value === '') return 0;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

export const getSubjectFullMarks = (subject = {}) => {
  const explicitTotal = readNumber(subject.full_marks ?? subject.fullMarks ?? subject.total_full ?? subject.totalFull ?? subject.fullMark ?? subject.full_mark ?? subject.totalFullMarks);
  if (explicitTotal > 0) return explicitTotal;

  return readNumber(subject.full_th ?? subject.fullTh ?? 0) + readNumber(subject.full_pr ?? subject.fullPr ?? 0);
};

export const getSubjectPassMarks = (subject = {}) => {
  const explicitTotal = readNumber(subject.pass_marks ?? subject.passMarks ?? subject.pass_mark ?? subject.passMark ?? subject.total_pass ?? subject.totalPass);
  if (explicitTotal > 0) return explicitTotal;

  return readNumber(subject.pass_th ?? subject.passTh ?? 0) + readNumber(subject.pass_pr ?? subject.passPr ?? 0);
};
