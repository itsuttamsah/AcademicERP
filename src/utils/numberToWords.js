// Converts a rupee amount into words using the Nepali/Indian numbering
// system (Thousand / Lakh / Crore), e.g. 152500.50 ->
// "One Lakh Fifty Two Thousand Five Hundred Rupees and Fifty Paisa Only"
// Used on printed fee receipts.

const ONES = [
  '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
  'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
  'Seventeen', 'Eighteen', 'Nineteen'
];
const TENS = [
  '', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'
];

function twoDigitWords(n) {
  if (n < 20) return ONES[n];
  const t = Math.floor(n / 10);
  const o = n % 10;
  return `${TENS[t]}${o ? ' ' + ONES[o] : ''}`;
}

function threeDigitWords(n) {
  const h = Math.floor(n / 100);
  const rest = n % 100;
  let out = '';
  if (h) out += `${ONES[h]} Hundred`;
  if (rest) out += `${out ? ' ' : ''}${twoDigitWords(rest)}`;
  return out;
}

export function numberToWordsNPR(amount) {
  const num = Math.abs(Number(amount) || 0);
  const rupees = Math.floor(num);
  const paisa = Math.round((num - rupees) * 100);

  if (rupees === 0 && paisa === 0) return 'Zero Rupees Only';

  let n = rupees;
  const crore = Math.floor(n / 10000000); n %= 10000000;
  const lakh = Math.floor(n / 100000); n %= 100000;
  const thousand = Math.floor(n / 1000); n %= 1000;
  const hundred = n;

  const parts = [];
  if (crore) parts.push(`${threeDigitWords(crore)} Crore`);
  if (lakh) parts.push(`${threeDigitWords(lakh)} Lakh`);
  if (thousand) parts.push(`${threeDigitWords(thousand)} Thousand`);
  if (hundred) parts.push(threeDigitWords(hundred));

  let words = parts.length ? parts.join(' ') : 'Zero';
  words += ' Rupees';
  if (paisa) words += ` and ${threeDigitWords(paisa)} Paisa`;
  return `${words} Only`;
}

export default numberToWordsNPR;
