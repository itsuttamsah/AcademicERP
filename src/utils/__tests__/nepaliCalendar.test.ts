import { describe, it, expect } from 'vitest';
import { adToBS } from '../nepaliCalendar';

function formatBS(dateObj: { year: number; month: number; day: number }) {
  return `${dateObj.year}-${String(dateObj.month).padStart(2, '0')}-${String(dateObj.day).padStart(2, '0')}`;
}

describe('nepaliCalendar date conversion', () => {
  it('converts known date June 21 2026 to BS', () => {
    const adDate = new Date('2026-06-21T00:00:00Z');
    const bs = adToBS(adDate);
    expect(formatBS(bs)).toBe('2083-03-07');
  });

  it('converts anchor date April 13 2024 to BS', () => {
    const adDate = new Date('2024-04-13T00:00:00Z');
    const bs = adToBS(adDate);
    expect(formatBS(bs)).toBe('2081-01-01');
  });
});
