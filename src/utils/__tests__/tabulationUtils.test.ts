import { describe, it, expect } from 'vitest';
import { getSubjectFullMarks, getSubjectPassMarks } from '../tabulationUtils';

describe('tabulation subject totals', () => {
  it('uses full_th/full_pr values when present', () => {
    const subject = { full_th: 40, full_pr: 10, pass_th: 20, pass_pr: 5 };

    expect(getSubjectFullMarks(subject)).toBe(50);
    expect(getSubjectPassMarks(subject)).toBe(25);
  });

  it('falls back to full_marks/pass_marks aliases', () => {
    const subject = { full_marks: 75, pass_marks: 30 };

    expect(getSubjectFullMarks(subject)).toBe(75);
    expect(getSubjectPassMarks(subject)).toBe(30);
  });
});
