/** @file dueDate.ts — Deadline calculation (fixed and relative to receipt) and legal hints (spec H1). */
import type { Letter, LetterType } from './types';
import { addDays, parseIsoDate, toIsoDate, startOfDay } from './dates';
import { isNationalHoliday } from './holidays';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Letter types with an official notice where the 4-day delivery fiction applies. */
const OFFICIAL_NOTICE_TYPES: LetterType[] = ['assessment', 'hearing'];

/**
 * Computes the effective deadline: fixed date, else receipt date + relative days, else null.
 * @param l Letter fields that define the deadline.
 */
export const calcDueDate = (l: Pick<Letter, 'dueDate' | 'dueRelativeDays' | 'receivedOn'>): Date | null => {
  if (l.dueDate) return parseIsoDate(l.dueDate);
  if (l.dueRelativeDays !== null) return addDays(parseIsoDate(l.receivedOn), l.dueRelativeDays);
  return null;
};

/**
 * Computes which legal hints to show under a deadline (never moves the date itself).
 * @param due Deadline. @param letterType Kind of letter. @param isRelative Whether the deadline counts from receipt.
 */
export const dueHints = (due: Date, letterType: LetterType, isRelative: boolean): { weekendOrHoliday: boolean; deliveryFiction: boolean } => ({
  weekendOrHoliday: due.getDay() === 0 || due.getDay() === 6 || isNationalHoliday(due),
  deliveryFiction: isRelative && OFFICIAL_NOTICE_TYPES.includes(letterType),
});

/**
 * Maps the receipt shortcut buttons ("Heute", "Gestern", "Vorgestern") to an ISO date.
 * @param kind Pressed shortcut. @param today Current date.
 */
export const receivedShortcut = (kind: 'today' | 'yesterday' | 'day_before', today: Date): string => {
  const offset = { today: 0, yesterday: -1, day_before: -2 }[kind];
  return toIsoDate(addDays(today, offset));
};

/**
 * Checks a user-chosen receipt date: valid ISO date and not in the future.
 * @param iso Chosen date. @param today Current date.
 */
export const validateReceivedOn = (iso: string, today: Date): boolean => {
  if (!ISO_DATE.test(iso)) return false;
  const d = parseIsoDate(iso);
  if (Number.isNaN(d.getTime()) || toIsoDate(d) !== iso) return false;
  return d.getTime() <= startOfDay(today).getTime();
};
