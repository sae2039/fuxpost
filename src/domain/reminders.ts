/** @file reminders.ts — Reminder times, push texts and the daily summary (spec H4, H7, P6). */
import type { Letter, ReminderDefaults } from './types';
import { addDays, daysBetween } from './dates';
import { calcDueDate } from './dueDate';
import { formatEuro } from './amount';
import { isOpen } from './todaySort';
import { translate } from '../i18n/translate';
import type { Language } from '../i18n/languages';

const REMINDER_HOUR = 8;

/** Quick reminders offered for letters without deadline. */
export type QuickReminderKind = 'tomorrow' | 'in3days' | 'in1week';

/**
 * Returns the given day at 08:00 local time.
 * @param d Calendar day.
 */
const atReminderHour = (d: Date): Date => new Date(d.getFullYear(), d.getMonth(), d.getDate(), REMINDER_HOUR, 0, 0);

/**
 * Computes the switched-on reminder times (7 days, 2 days, due day at 08:00), skipping past ones.
 * @param due Deadline. @param opts Switched-on slots. @param now Current time.
 */
export const reminderSlots = (due: Date, opts: ReminderDefaults, now: Date): Date[] => {
  const offsets: [boolean, number][] = [[opts.d7, -7], [opts.d2, -2], [opts.d0, 0]];
  return offsets
    .filter(([on]) => on)
    .map(([, offset]) => atReminderHour(addDays(due, offset)))
    .filter((at) => at.getTime() > now.getTime());
};

/**
 * Computes a quick reminder time at 08:00.
 * @param kind Chosen chip. @param now Current time.
 */
export const quickReminder = (kind: QuickReminderKind, now: Date): Date => {
  const days = { tomorrow: 1, in3days: 3, in1week: 7 }[kind];
  return atReminderHour(addDays(now, days));
};

/**
 * Builds the push text; with lock-screen privacy the euro amount is left out.
 * @param l Letter. @param due Deadline. @param today Day the push fires. @param hideAmounts Lock-screen privacy on. @param lang Language of the text.
 */
export const pushText = (l: Letter, due: Date, today: Date, hideAmounts: boolean, lang: Language = 'de'): string => {
  const days = daysBetween(today, due);
  const base = days <= 0 ? translate(lang, 'push.today', { title: l.title }) : days === 1 ? translate(lang, 'push.tomorrow', { title: l.title }) : translate(lang, 'push.inDays', { days, title: l.title });
  if (hideAmounts || !l.amountValue || l.amountKind !== 'to_pay') return base;
  return `${base} · ${formatEuro(l.amountValue)}`;
};

/**
 * Builds the daily summary line ("3 Briefe offen, 2 mit Frist").
 * @param letters All letters. @param lang Language of the text.
 */
export const dailySummary = (letters: Letter[], lang: Language = 'de'): string => {
  const open = letters.filter(isOpen);
  const due = open.filter((l) => calcDueDate(l) !== null).length;
  return open.length === 1 ? translate(lang, 'summary.dailyOne', { due }) : translate(lang, 'summary.daily', { open: open.length, due });
};
