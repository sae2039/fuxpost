/** @file holidays.ts — German nationwide public holidays, used for the weekend/holiday deadline hint (spec H1). */
import { addDays } from './dates';

/**
 * Computes Easter Sunday with the anonymous Gregorian algorithm.
 * @param year Four-digit year.
 */
export const easterSunday = (year: number): Date => {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const dayOfMonth = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, dayOfMonth);
};

/**
 * Lists all nationwide holidays of a year as "M-D" keys.
 * @param year Four-digit year.
 */
const holidayKeys = (year: number): Set<string> => {
  const easter = easterSunday(year);
  const movable = [-2, 1, 39, 50].map((offset) => addDays(easter, offset));
  const keys = ['1-1', '5-1', '10-3', '12-25', '12-26'];
  movable.forEach((d) => keys.push(`${d.getMonth() + 1}-${d.getDate()}`));
  return new Set(keys);
};

/**
 * Tells whether a date is a public holiday in all German states.
 * @param d Date to check.
 */
export const isNationalHoliday = (d: Date): boolean =>
  holidayKeys(d.getFullYear()).has(`${d.getMonth() + 1}-${d.getDate()}`);
