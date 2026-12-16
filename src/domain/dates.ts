/** @file dates.ts — Local-date helpers and German date formatting used across the app. */
import { translate, type MessageKey } from '../i18n/translate';
import type { Language } from '../i18n/languages';

const MS_PER_DAY = 86_400_000;

/**
 * Pads a number to two digits ("7" → "07").
 * @param n Number to pad.
 */
const pad2 = (n: number): string => String(n).padStart(2, '0');

/**
 * Parses an ISO date (YYYY-MM-DD) as local midnight.
 * @param s ISO date string.
 */
export const parseIsoDate = (s: string): Date => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};

/**
 * Formats a date as ISO date (YYYY-MM-DD) in local time.
 * @param d Date to format.
 */
export const toIsoDate = (d: Date): string => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

/**
 * Returns a new date shifted by whole calendar days (DST-safe).
 * @param d Start date. @param n Days to add (may be negative).
 */
export const addDays = (d: Date, n: number): Date => {
  const x = new Date(d.getTime());
  x.setDate(x.getDate() + n);
  return x;
};

/**
 * Removes the time of day, keeping the local calendar date.
 * @param d Date with time.
 */
export const startOfDay = (d: Date): Date => new Date(d.getFullYear(), d.getMonth(), d.getDate());

/**
 * Counts calendar days from one date to another (time of day ignored).
 * @param from Start date. @param to End date.
 */
export const daysBetween = (from: Date, to: Date): number =>
  Math.round((startOfDay(to).getTime() - startOfDay(from).getTime()) / MS_PER_DAY);

/**
 * Formats a date as "18.11.2026".
 * @param d Date to format.
 */
export const formatGerman = (d: Date): string => `${pad2(d.getDate())}.${pad2(d.getMonth() + 1)}.${d.getFullYear()}`;

/**
 * Formats a date as "18.11." (timeline style).
 * @param d Date to format.
 */
export const formatGermanShort = (d: Date): string => `${pad2(d.getDate())}.${pad2(d.getMonth() + 1)}.`;

/**
 * Returns the short weekday ("Mi." in German).
 * @param d Date. @param lang Language of the name.
 */
export const weekdayShort = (d: Date, lang: Language = 'de'): string => translate(lang, `weekday.${d.getDay()}` as MessageKey);

/**
 * Formats a time as "08:00".
 * @param d Date with time.
 */
export const formatTime = (d: Date): string => `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;

/**
 * Formats a date with weekday as on the letter card ("Mi., 18.11.2026").
 * @param d Date. @param lang Language of the weekday.
 */
export const formatWeekdayDate = (d: Date, lang: Language = 'de'): string => `${weekdayShort(d, lang)}, ${formatGerman(d)}`;

/**
 * Parses a date typed as TT.MM.JJJJ into ISO; returns null for impossible dates.
 * @param s User input.
 */
export const parseGermanDate = (s: string): string | null => {
  const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(s.trim());
  if (!m) return null;
  const d = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  if (d.getDate() !== Number(m[1]) || d.getMonth() !== Number(m[2]) - 1) return null;
  return toIsoDate(d);
};

/**
 * Describes the remaining days until a deadline.
 * @param days Days left (negative = overdue). @param lang Language of the text.
 */
export const relativeDueText = (days: number, lang: Language = 'de'): string => {
  if (days < 0) return translate(lang, 'due.overdue', { days: Math.abs(days) });
  if (days === 0) return translate(lang, 'due.today');
  if (days === 1) return translate(lang, 'due.tomorrow');
  return translate(lang, 'due.inDays', { days });
};
