/**
 * Nepali Calendar (Bikram Sambat) Utility
 * Accurate AD ↔ BS conversion with proper month-day reference data.
 * Reference anchor: 2000-01-01 BS = 1943-04-14 AD
 */

// ─── Month Names ──────────────────────────────────────────────────────────────

export const BS_MONTH_NAMES_EN = [
  'Baisakh', 'Jestha', 'Ashadh', 'Shrawan', 'Bhadra', 'Ashwin',
  'Kartik', 'Mangsir', 'Poush', 'Magh', 'Falgun', 'Chaitra',
];

export const BS_MONTH_NAMES_NP = [
  'वैशाख', 'जेठ', 'असार', 'साउन', 'भदौ', 'असोज',
  'कार्तिक', 'मंसिर', 'पुस', 'माघ', 'फागुन', 'चैत',
];

export const BS_DAY_NAMES_EN = ['आइत', 'सोम', 'मंगल', 'बुध', 'बिही', 'शुक्र', 'शनि'];
export const BS_DAY_NAMES_SHORT = ['आइत', 'सोम', 'मंगल', 'बुध', 'बिही', 'शुक्र', 'शनि'];

// Nepali digits
const NP_DIGITS = ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९'];
export const toNepaliNum = (n: number): string =>
  String(n).split('').map(d => NP_DIGITS[parseInt(d)] ?? d).join('');

// ─── BS Month-Days Reference Data (1970–2095 BS) ─────────────────────────────
// Each row: [year, days in Baisakh..Chaitra]
// Source: Official Nepal Calendar data
const BS_YEAR_MONTHS: Record<number, number[]> = {
  1970: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  1971: [31, 31, 32, 31, 32, 30, 30, 29, 30, 29, 30, 30],
  1972: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 30],
  1973: [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  1974: [31, 31, 32, 30, 31, 31, 30, 29, 30, 29, 30, 30],
  1975: [31, 31, 32, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  1976: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  1977: [30, 32, 31, 32, 31, 31, 29, 30, 29, 30, 29, 31],
  1978: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  1979: [31, 31, 32, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  1980: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  1981: [31, 31, 31, 32, 31, 31, 29, 30, 30, 29, 30, 30],
  1982: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  1983: [31, 31, 32, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  1984: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  1985: [31, 31, 31, 32, 31, 31, 29, 30, 30, 29, 30, 30],
  1986: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  1987: [31, 32, 31, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  1988: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  1989: [31, 31, 31, 32, 31, 31, 30, 29, 30, 29, 30, 30],
  1990: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  1991: [31, 32, 31, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  1992: [31, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  1993: [31, 31, 31, 32, 31, 31, 30, 29, 30, 29, 30, 30],
  1994: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  1995: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 30],
  1996: [31, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  1997: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  1998: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  1999: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  2000: [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  2001: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2002: [31, 31, 32, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  2003: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  2004: [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  2005: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2006: [31, 31, 32, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  2007: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  2008: [31, 31, 31, 32, 31, 31, 29, 30, 30, 29, 29, 31],
  2009: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2010: [31, 31, 32, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  2011: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  2012: [31, 31, 31, 32, 31, 31, 29, 30, 30, 29, 30, 30],
  2013: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2014: [31, 31, 32, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  2015: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  2016: [31, 31, 31, 32, 31, 31, 29, 30, 30, 29, 30, 30],
  2017: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2018: [31, 32, 31, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  2019: [31, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  2020: [31, 31, 31, 32, 31, 31, 30, 29, 30, 29, 30, 30],
  2021: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2022: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 30],
  2023: [31, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  2024: [31, 31, 31, 32, 31, 31, 30, 29, 30, 29, 30, 30],
  2025: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2026: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  2027: [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  2028: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2029: [31, 31, 32, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  2030: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  2031: [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  2032: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2033: [31, 31, 32, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  2034: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  2035: [30, 32, 31, 32, 31, 31, 29, 30, 30, 29, 29, 31],
  2036: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2037: [31, 31, 32, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  2038: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  2039: [31, 31, 31, 32, 31, 31, 29, 30, 30, 29, 30, 30],
  2040: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2041: [31, 31, 32, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  2042: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  2043: [31, 31, 31, 32, 31, 31, 29, 30, 30, 29, 30, 30],
  2044: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2045: [31, 32, 31, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  2046: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  2047: [31, 31, 31, 32, 31, 31, 30, 29, 30, 29, 30, 30],
  2048: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2049: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 30],
  2050: [31, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  2051: [31, 31, 31, 32, 31, 31, 30, 29, 30, 29, 30, 30],
  2052: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2053: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 30],
  2054: [31, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  2055: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2056: [31, 31, 32, 31, 32, 30, 30, 29, 30, 29, 30, 30],
  2057: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  2058: [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  2059: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2060: [31, 31, 32, 32, 31, 30, 30, 29, 29, 30, 30, 30],
  2061: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  2062: [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  2063: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2064: [31, 31, 32, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  2065: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  2066: [31, 31, 31, 32, 31, 31, 29, 30, 30, 29, 29, 31],
  2067: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2068: [31, 31, 32, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  2069: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  2070: [31, 31, 31, 32, 31, 31, 29, 30, 30, 29, 30, 30],
  2071: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2072: [31, 32, 31, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  2073: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  2074: [31, 31, 31, 32, 31, 31, 30, 29, 30, 29, 30, 30],
  2075: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2076: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 30],
  2077: [31, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  2078: [31, 31, 31, 32, 31, 31, 30, 29, 30, 29, 30, 30],
  2079: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2080: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 30],
  2081: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 30],
  2082: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2083: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 30],
  2084: [31, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  2085: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2086: [31, 31, 32, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  2087: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  2088: [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  2089: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2090: [31, 31, 32, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  2091: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  2092: [31, 31, 32, 32, 31, 30, 30, 30, 29, 30, 30, 30],
  2093: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2094: [31, 32, 31, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  2095: [31, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
};

// Reference: 1970-01-01 BS = 1913-04-13 AD (Sunday)
// We use: 2000-01-01 BS = 1943-04-14 AD as a more recent anchor
// Best reference: 2081-01-01 BS = 2024-04-13 AD

export interface BSDate { year: number; month: number; day: number; }

/**
 * Convert AD (Gregorian) date to BS (Bikram Sambat)
 */
export function adToBS(adDate: Date): BSDate {
  // Anchor: 2081-01-01 BS = 2024-04-13 AD (UTC midnight)
  const anchorAD = new Date(Date.UTC(2024, 3, 13)); // April 13, 2024 UTC
  const anchorBS: BSDate = { year: 2081, month: 1, day: 1 };
  // Use UTC midnight for the input date to avoid timezone shifts
  const utcDate = new Date(Date.UTC(adDate.getFullYear(), adDate.getMonth(), adDate.getDate()));

  // Calculate difference in days from anchor using UTC timestamps
  const msPerDay = 86400000;
  const diffDays = Math.floor((utcDate.getTime() - anchorAD.getTime()) / msPerDay);

  if (diffDays === 0) return { ...anchorBS };

  let { year, month, day } = anchorBS;

  if (diffDays > 0) {
    let remaining = diffDays;
    while (remaining > 0) {
      const daysInMonth = getDaysInBSMonth(year, month);
      const daysLeft = daysInMonth - day;
      if (remaining <= daysLeft) {
        day += remaining;
        remaining = 0;
      } else {
        remaining -= daysLeft + 1;
        day = 1;
        month++;
        if (month > 12) { month = 1; year++; }
      }
    }
  } else {
    let remaining = -diffDays;
    while (remaining > 0) {
      if (remaining < day) {
        day -= remaining;
        remaining = 0;
      } else {
        remaining -= day;
        month--;
        if (month < 1) { month = 12; year--; }
        day = getDaysInBSMonth(year, month);
      }
    }
  }

  return { year, month, day };
}

/**
 * Convert BS date to AD (Gregorian)
 */
export function bsToAD(bs: BSDate): Date {
  // Anchor: 2081-01-01 BS = 2024-04-13 AD (UTC midnight)
  const anchorAD = new Date(Date.UTC(2024, 3, 13)); // April 13, 2024 UTC
  const anchorBS: BSDate = { year: 2081, month: 1, day: 1 };

  // Count total days from anchor to target BS date
  let totalDays = 0;
  let { year, month, day } = anchorBS;

  if (bs.year > anchorBS.year ||
      (bs.year === anchorBS.year && bs.month > anchorBS.month) ||
      (bs.year === anchorBS.year && bs.month === anchorBS.month && bs.day >= anchorBS.day)) {
    // Forward
    while (year < bs.year || month < bs.month || day < bs.day) {
      if (year === bs.year && month === bs.month && day === bs.day) break;
      totalDays++;
      day++;
      if (day > getDaysInBSMonth(year, month)) {
        day = 1;
        month++;
        if (month > 12) { month = 1; year++; }
      }
    }
  } else {
    // Backward
    while (year > bs.year || month > bs.month || day > bs.day) {
      if (year === bs.year && month === bs.month && day === bs.day) break;
      totalDays--;
      day--;
      if (day < 1) {
        month--;
        if (month < 1) { month = 12; year--; }
        day = getDaysInBSMonth(year, month);
      }
    }
  }

  const result = new Date(anchorAD.getTime() + totalDays * 86400000);
  return result;
}

/**
 * Get number of days in a BS month
 */
export function getDaysInBSMonth(year: number, month: number): number {
  const data = BS_YEAR_MONTHS[year];
  if (data) return data[month - 1];
  // Fallback for years not in table
  const defaults = [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 30];
  return defaults[month - 1];
}

/**
 * Get today's BS date
 */
export function todayBS(): BSDate {
  return adToBS(new Date());
}

/**
 * Format a BS date as a string
 * e.g. "२०८३ असार १४" or "2083-03-14"
 */
export function formatBSDate(bs: BSDate, options?: { nepali?: boolean; short?: boolean }): string {
  const { nepali = false, short = false } = options ?? {};
  const monthName = nepali
    ? BS_MONTH_NAMES_NP[bs.month - 1]
    : (short ? BS_MONTH_NAMES_EN[bs.month - 1].slice(0, 3) : BS_MONTH_NAMES_EN[bs.month - 1]);
  const year = nepali ? toNepaliNum(bs.year) : bs.year;
  const day = nepali ? toNepaliNum(bs.day) : bs.day;
  return nepali ? `${year} ${monthName} ${day}` : `${day} ${monthName} ${year}`;
}

/**
 * Get day of week for a BS date (0=Sun, 1=Mon, ..., 6=Sat)
 */
export function getDayOfWeekBS(bs: BSDate): number {
  return bsToAD(bs).getDay();
}

/**
 * Get first day of week for a BS month (0=Sun..6=Sat)
 */
export function getFirstDayOfWeekBS(year: number, month: number): number {
  return getDayOfWeekBS({ year, month, day: 1 });
}

/**
 * Parse dob_bs from database format "2072-02-08 05:45:00.000" → BSDate
 */
export function parseBSDateString(s: string | null | undefined): BSDate | null {
  if (!s) return null;
  const parts = s.split(' ')[0].split('-');
  if (parts.length < 3) return null;
  return {
    year: parseInt(parts[0]),
    month: parseInt(parts[1]),
    day: parseInt(parts[2]),
  };
}

/**
 * Determine if a BS birthday falls in a given BS month
 */
export function isBirthdayThisMonth(dobBS: string | null | undefined, currentBSMonth: number): boolean {
  const parsed = parseBSDateString(dobBS);
  if (!parsed) return false;
  // Compare month only (birthday repeats every year)
  return parsed.month === currentBSMonth;
}

/**
 * Format dob_bs for display in birthday lists
 */
export function formatBirthday(dobBS: string | null | undefined): string {
  const parsed = parseBSDateString(dobBS);
  if (!parsed) return '';
  return `${toNepaliNum(parsed.day)} ${BS_MONTH_NAMES_NP[parsed.month - 1]}`;
}
