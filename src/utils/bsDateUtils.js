// BS (Bikram Sambat) Utility for Date Conversions and Month Lengths
// Uses nepali-date-converter (2000-2090 BS) with static fallback table
import _nepaliDatePkg from 'nepali-date-converter';
const NepaliDate = _nepaliDatePkg?.default || _nepaliDatePkg;

export const BS_MONTH_NAMES = [
  "Baisakh", "Jestha", "Ashadh", "Shrawan", "Bhadra", "Ashwin",
  "Kartik", "Mangsir", "Poush", "Magh", "Falgun", "Chaitra"
];

export const BS_MONTH_NAMES_NEP = [
  "वैशाख", "जेठ", "असार", "साउन", "भदौ", "असोज",
  "कार्तिक", "मंसिर", "पुस", "माघ", "फागुन", "चैत"
];

// Reference data for days in each month per year (2080-2089 BS)
const bsMonthDays = {
  2080: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 30],
  2081: [31, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  2082: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2083: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2084: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  2085: [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  2086: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2087: [31, 31, 32, 31, 31, 31, 30, 30, 29, 30, 30, 30],
  2088: [30, 31, 32, 32, 30, 31, 30, 30, 29, 30, 30, 30],
  2089: [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 30, 30],
};

export const getDaysInBSMonth = (year, month) => {
  const y = Number(year);
  const m = Number(month);
  if (bsMonthDays[y] && m >= 1 && m <= 12) {
    return bsMonthDays[y][m - 1];
  }
  try {
    const cur = new NepaliDate(y, m - 1, 1);
    const next = m === 12 ? new NepaliDate(y + 1, 0, 1) : new NepaliDate(y, m, 1);
    return Math.round((next.toJsDate() - cur.toJsDate()) / 86400000);
  } catch (_) {
    const defaults = [31, 32, 31, 32, 31, 30, 30, 30, 29, 30, 30, 30];
    return defaults[m - 1] || 30;
  }
};

export const getDayOfWeek = (year, month, day) => {
  try {
    const nd = new NepaliDate(Number(year), Number(month) - 1, Number(day));
    return nd.getDay(); // 0 = Sunday, 6 = Saturday
  } catch (_) {
    return 0;
  }
};
