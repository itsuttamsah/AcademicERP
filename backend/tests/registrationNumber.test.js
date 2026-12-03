const { buildRegistrationNumber, getNextRegistrationNumber } = require('../utils/registrationNumber');

describe('registration number generation', () => {
  it('builds a prefixed registration number from the configured start value', () => {
    expect(buildRegistrationNumber({ prefix: 'SPS-', start: 101, currentMax: 0 })).toBe('SPS-101');
    expect(buildRegistrationNumber({ prefix: 'STD', start: 500, currentMax: 0 })).toBe('STD500');
  });

  it('continues from the highest numeric value already in the database', () => {
    expect(buildRegistrationNumber({ prefix: 'SPS-', start: 101, currentMax: 150 })).toBe('SPS-151');
  });

  it('falls back to pure numeric registration numbers when no prefix is configured', () => {
    expect(buildRegistrationNumber({ prefix: '', start: 1, currentMax: 0 })).toBe('1');
    expect(buildRegistrationNumber({ prefix: '', start: 10, currentMax: 11 })).toBe('12');
  });

  it('calculates the next registration number from a list of existing values', () => {
    const values = ['SPS-101', 'SPS-102', 'SPS-150', 'STD-500'];
    expect(getNextRegistrationNumber({ prefix: 'SPS-', start: 101, existingValues: values })).toBe('SPS-151');
    expect(getNextRegistrationNumber({ prefix: '', start: 1, existingValues: ['10', '12', '15'] })).toBe('16');
  });
});
