/** @file reminderService.ts — Schedules and cancels local deadline reminders and logs them in the timeline (spec H4). */
import { UserError } from '../domain/userError';
import type { ReminderDefaults } from '../domain/types';
import { calcDueDate } from '../domain/dueDate';
import { reminderSlots, quickReminder, pushText, type QuickReminderKind } from '../domain/reminders';
import { formatGerman, formatGermanShort } from '../domain/dates';
import { logEvent, requireLetter, type ServiceDeps } from './deps';
import { encodeEvent } from '../domain/eventText';
import { translate } from '../i18n/translate';
import { resolveLanguage } from '../i18n/languages';

const NOTIFICATION_TITLE = 'Fuxpost';

/** Thrown when the user refused notifications. */
export class NotificationPermissionDenied extends UserError {
  /** Creates the error with a user-facing message. */
  constructor() {
    super('error.notificationsDenied');
    this.name = 'NotificationPermissionDenied';
  }
}

/**
 * Asks for notification permission in context, throws when refused.
 * @param deps Services.
 */
const ensurePermission = async (deps: ServiceDeps): Promise<void> => {
  if (!(await deps.notifications.requestPermission())) throw new NotificationPermissionDenied();
};

/**
 * Cancels all scheduled notifications of a letter and removes their rows.
 * @param deps Services. @param letterId Letter.
 */
export const cancelReminders = async (deps: ServiceDeps, letterId: string): Promise<void> => {
  for (const r of await deps.repo.listReminders(letterId)) await deps.notifications.cancel(r.notificationId);
  await deps.repo.deleteReminders(letterId);
};

/**
 * Schedules one notification and stores its row.
 * @param deps Services. @param letterId Letter. @param at Time. @param body Push text.
 */
const scheduleOne = async (deps: ServiceDeps, letterId: string, at: Date, body: string): Promise<void> => {
  const notificationId = await deps.notifications.schedule(at, NOTIFICATION_TITLE, body, letterId);
  await deps.repo.saveReminder({ id: deps.ids.next(), letterId, at: at.toISOString(), channel: 'push', notificationId });
};

/**
 * Replaces the reminders of a letter with the switched-on slots; returns the planned times.
 * @param deps Services. @param letterId Letter. @param opts Switched-on slots (7 days, 2 days, due day).
 */
export const setReminders = async (deps: ServiceDeps, letterId: string, opts: ReminderDefaults): Promise<Date[]> => {
  const letter = await requireLetter(deps, letterId);
  const due = calcDueDate(letter);
  await ensurePermission(deps);
  await cancelReminders(deps, letterId);
  const settings = await deps.repo.getSettings();
  const slots = due ? reminderSlots(due, opts, deps.clock.now()) : [];
  for (const at of slots) await scheduleOne(deps, letterId, at, pushText(letter, due as Date, at, settings.hideAmountsOnLockScreen, resolveLanguage(settings.language, deps.locale)));
  await logEvent(deps, letterId, 'reminder', slots.length > 0 ? encodeEvent('event.reminderActive', { dates: slots.map(formatGermanShort).join(', ') }) : encodeEvent('event.reminderNone'));
  return slots;
};

/**
 * Schedules a quick reminder for a letter without deadline.
 * @param deps Services. @param letterId Letter. @param kind Chosen chip.
 */
export const setQuickReminder = async (deps: ServiceDeps, letterId: string, kind: QuickReminderKind): Promise<Date> => {
  const letter = await requireLetter(deps, letterId);
  await ensurePermission(deps);
  const at = quickReminder(kind, deps.clock.now());
  await scheduleOne(deps, letterId, at, translate(resolveLanguage((await deps.repo.getSettings()).language, deps.locale), 'push.reminder', { title: letter.title }));
  await logEvent(deps, letterId, 'reminder', encodeEvent('event.reminderSet', { date: formatGerman(at) }));
  return at;
};
