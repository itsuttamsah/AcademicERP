function normalizeRegStart(value, fallback = 1) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 1) {
    return fallback;
  }
  return Math.floor(parsed);
}

function normalizeRegPrefix(value) {
  return String(value ?? '').trim();
}

function buildRegistrationNumber({ prefix, start, currentMax = 0 }) {
  const normalizedPrefix = normalizeRegPrefix(prefix);
  const normalizedStart = normalizeRegStart(start, 1);
  const numericCurrentMax = Number.isFinite(Number(currentMax)) ? Number(currentMax) : 0;
  const nextNumber = Math.max(numericCurrentMax, normalizedStart - 1) + 1;

  if (!normalizedPrefix) {
    return String(nextNumber);
  }

  return `${normalizedPrefix}${nextNumber}`;
}

function getNextRegistrationNumber({ prefix, start, existingValues = [] }) {
  const normalizedPrefix = normalizeRegPrefix(prefix);
  const normalizedStart = normalizeRegStart(start, 1);

  let highestNumber = 0;

  for (const value of existingValues) {
    if (value === null || value === undefined || value === '') continue;
    const strValue = String(value).trim();

    let comparable = strValue;
    if (normalizedPrefix) {
      if (!strValue.startsWith(normalizedPrefix)) continue;
      comparable = strValue.slice(normalizedPrefix.length);
    }

    const match = comparable.match(/^\d+/);
    if (!match) continue;

    const numericValue = Number(match[0]);
    if (Number.isFinite(numericValue) && numericValue > highestNumber) {
      highestNumber = numericValue;
    }
  }

  return buildRegistrationNumber({ prefix: normalizedPrefix, start: normalizedStart, currentMax: highestNumber });
}

module.exports = {
  normalizeRegStart,
  normalizeRegPrefix,
  buildRegistrationNumber,
  getNextRegistrationNumber
};
