// Shared logic for the Marks Entry tabs (Class-wise, Student-wise, Subject-wise, Teacher-wise).
// Extracted because all four tabs independently re-implemented the identical
// mark-validation, absent/fail-coloring, and keyboard-navigation logic.
// This file changes NO behavior — every function here is a byte-for-byte
// extraction of what each tab already did locally.

/**
 * Whether a keystroke should be accepted into a marks input field.
 * Accepts: empty, "A"/"AB" (absent code, case-insensitive), and numbers
 * (decimals allowed only when showDecimals is true).
 */
export function isValidMarksInput(val, showDecimals) {
  if (val === '') return true;
  if (/^(a|ab)$/i.test(val)) return true;
  return showDecimals ? /^\d*\.?\d*$/.test(val) : /^\d*$/.test(val);
}

export function isAbsentValue(val) {
  return /^(a|ab)$/i.test(val || '');
}

/**
 * Whether an obtained-marks value represents a fail, given the pass mark
 * for that subject. Absent values are never "fail" (they're their own state).
 */
export function isFailValue(val, passMark) {
  if (isAbsentValue(val)) return false;
  if (val === '' || val === null || val === undefined) return false;
  return parseFloat(val) < (passMark || 0);
}

/**
 * Guards a raw input change against the subject's full marks cap.
 * Returns the value to store, or null if the change should be rejected
 * (caller should simply not update state when null is returned).
 */
export function guardMarksInput(rawVal, { showDecimals, fullMark, preserveCase = false }) {
  if (!isValidMarksInput(rawVal, showDecimals)) return null;
  const isAb = isAbsentValue(rawVal);
  if (!isAb && rawVal !== '' && !isNaN(rawVal) && parseFloat(rawVal) > (fullMark || Infinity)) return null;
  return preserveCase ? rawVal : rawVal.toUpperCase();
}

/** Text color + weight for a marks cell, based on absent/fail state. */
export function marksCellStyle(val, passMark) {
  const absent = isAbsentValue(val);
  const fail = isFailValue(val, passMark);
  return {
    color: absent ? '#d97706' : (fail ? '#ef4444' : '#334155'),
    fontWeight: absent ? '700' : '400',
  };
}

/**
 * Enter-key navigation between `.marks-input` cells within the same <tbody>.
 * `columnFocus` true = move across the row first, then down; false = move
 * down the same column first, then across.
 */
export function handleMarksKeyDown(e, columnFocus) {
  if (e.key !== 'Enter') return;
  e.preventDefault();

  const currentInput = e.target;
  const tbody = currentInput.closest('tbody');
  if (!tbody) return;

  const allInputs = Array.from(tbody.querySelectorAll('.marks-input')).filter(inp => !inp.disabled);
  const currentIndex = allInputs.indexOf(currentInput);
  if (currentIndex === -1) return;

  let nextInput = null;
  const currentRow = currentInput.closest('tr');
  const rowInputs = Array.from(currentRow.querySelectorAll('.marks-input')).filter(inp => !inp.disabled);
  const posInRow = rowInputs.indexOf(currentInput);

  if (columnFocus) {
    nextInput = posInRow < rowInputs.length - 1 ? rowInputs[posInRow + 1] : (allInputs[currentIndex + 1] || null);
  } else {
    const colsPerRow = rowInputs.length;
    const targetIndex = currentIndex - posInRow + colsPerRow + posInRow;
    nextInput = allInputs[targetIndex] || null;
  }

  if (nextInput) {
    nextInput.focus();
    nextInput.select();
  }
}
