/** @file letterActions.ts — Actions on a letter card: confirm/edit facts, done/reopen, traffic light, receipt date, folder, advertising (spec H1, H2, H5, E5, A1, E9). */
import { UserError } from '../domain/userError';
import { encodeEvent } from '../domain/eventText';
import type { MessageKey } from '../i18n/translate';
import type { AmountKind, DoneReason, PaymentMethod, ReminderDefaults, TrafficLight } from '../domain/types';
import { calcTrafficLight, nextTrafficLight } from '../domain/trafficLight';
import { calcDueDate, validateReceivedOn } from '../domain/dueDate';
import { daysBetween } from '../domain/dates';
import { learnFolder, STANDARD_FOLDERS, SENT_FOLDER } from '../domain/folders';
import { logEvent, requireLetter, type ServiceDeps } from './deps';
import { cancelReminders, setReminders, NotificationPermissionDenied } from './reminderService';

/** Message keys of the words of the done reasons. */
export const DONE_REASON_KEY: Record<DoneReason, MessageKey> = {
  paid: 'done.paid',
  answered: 'done.answered',
  nothing_to_do: 'done.nothingToDo',
  filed: 'done.filed',
};

/** Thrown for an invalid or future receipt date. */
export class InvalidReceivedDate extends UserError {
  /** Creates the error with a user-facing message. */
  constructor() {
    super('error.futureDate');
    this.name = 'InvalidReceivedDate';
  }
}

/** Corrected facts from the edit sheet; dueDate null means "Keine Frist". */
type FactsForm = { dueDate: string | null; amountValue: number | null; amountKind: AmountKind; paymentMethod: PaymentMethod };

/**
 * Marks deadline and amount as checked by the user ("Stimmt").
 * @param deps Services. @param id Letter.
 */
export const confirmFacts = async (deps: ServiceDeps, id: string): Promise<void> => {
  const l = await requireLetter(deps, id);
  await deps.repo.saveLetter({ ...l, verified: true });
  await logEvent(deps, id, 'verified', encodeEvent('event.verifiedConfirmed'));
};

/**
 * Saves corrected facts, marks them verified and moves existing reminders to the new deadline.
 * @param deps Services. @param id Letter. @param f Corrected values.
 */
export const editFacts = async (deps: ServiceDeps, id: string, f: FactsForm): Promise<void> => {
  const l = await requireLetter(deps, id);
  const chosenSlots = await currentSlots(deps, id, calcDueDate(l));
  const noAmount = f.amountKind === 'none';
  await deps.repo.saveLetter({
    ...l,
    dueDate: f.dueDate,
    dueRelativeDays: null,
    amountValue: noAmount ? null : f.amountValue,
    amountKind: f.amountKind,
    paymentMethod: noAmount ? 'none' : f.paymentMethod,
    verified: true,
  });
  await logEvent(deps, id, 'verified', encodeEvent('event.verifiedAdjusted'));
  if (!chosenSlots) return;
  try {
    await setReminders(deps, id, chosenSlots);
  } catch (e) {
    if (!(e instanceof NotificationPermissionDenied)) throw e;
    await cancelReminders(deps, id);
    await logEvent(deps, id, 'reminder', encodeEvent('event.reminderRemoved'));
  }
};

/**
 * Reads which deadline slots (7 days, 2 days, due day) the letter's reminders use now.
 * Returns null when there is nothing to move: no reminders, no old deadline or only quick reminders.
 * @param deps Services. @param id Letter. @param oldDue Deadline before the edit.
 */
const currentSlots = async (deps: ServiceDeps, id: string, oldDue: Date | null): Promise<ReminderDefaults | null> => {
  const reminders = await deps.repo.listReminders(id);
  if (!oldDue || reminders.length === 0) return null;
  const before = new Set(reminders.map((r) => daysBetween(new Date(r.at), oldDue)));
  const slots = { d7: before.has(7), d2: before.has(2), d0: before.has(0) };
  return slots.d7 || slots.d2 || slots.d0 ? slots : null;
};

/**
 * Marks a letter done, deletes all its reminders and logs the reason.
 * @param deps Services. @param id Letter. @param reason Chosen reason.
 */
export const markDone = async (deps: ServiceDeps, id: string, reason: DoneReason): Promise<void> => {
  const l = await requireLetter(deps, id);
  await cancelReminders(deps, id);
  await deps.repo.saveLetter({ ...l, status: 'done', doneReason: reason });
  await logEvent(deps, id, 'done', encodeEvent('event.done', { reasonKey: DONE_REASON_KEY[reason] }));
};

/**
 * Sets a done letter back to open.
 * @param deps Services. @param id Letter.
 */
export const reopen = async (deps: ServiceDeps, id: string): Promise<void> => {
  const l = await requireLetter(deps, id);
  await deps.repo.saveLetter({ ...l, status: 'open', doneReason: null });
  await logEvent(deps, id, 'reopened', encodeEvent('event.reopened'));
};

/**
 * Switches the traffic light to the next colour and stores it as manual choice.
 * @param deps Services. @param id Letter.
 */
export const cycleTrafficLight = async (deps: ServiceDeps, id: string): Promise<TrafficLight> => {
  const l = await requireLetter(deps, id);
  const next = nextTrafficLight(calcTrafficLight(l, deps.clock.now()));
  await deps.repo.saveLetter({ ...l, trafficLightManual: next });
  return next;
};

/**
 * Sets the day the letter arrived, which moves a relative deadline.
 * @param deps Services. @param id Letter. @param iso Receipt date.
 */
export const setReceivedOn = async (deps: ServiceDeps, id: string, iso: string): Promise<void> => {
  if (!validateReceivedOn(iso, deps.clock.now())) throw new InvalidReceivedDate();
  const l = await requireLetter(deps, id);
  await deps.repo.saveLetter({ ...l, receivedOn: iso });
};

/**
 * Puts a letter into a folder, learns it for the sender and remembers custom folders.
 * @param deps Services. @param id Letter. @param folder Chosen folder.
 */
export const assignFolder = async (deps: ServiceDeps, id: string, folder: string): Promise<void> => {
  const name = folder.trim();
  const l = await requireLetter(deps, id);
  await deps.repo.saveLetter({ ...l, folder: name });
  const sender = await deps.repo.getSender(l.senderId);
  if (sender) await deps.repo.saveSender(learnFolder(sender, name));
  const settings = await deps.repo.getSettings();
  if (![...STANDARD_FOLDERS, SENT_FOLDER, ...settings.customFolders].includes(name)) {
    await deps.repo.saveSettings({ ...settings, customFolders: [...settings.customFolders, name] });
  }
};

/** Thrown when the title or the sender of a letter is saved empty. */
class InvalidLetterDetails extends UserError {
  /** Creates the error with a user-facing message. */
  constructor() {
    super('error.emptyDetails');
    this.name = 'InvalidLetterDetails';
  }
}

/** Title, sender name and todo of a letter as the user corrects them. */
type DetailsForm = { title: string; todo: string; senderName: string };

/**
 * Changes title, todo and sender of a letter; a known sender name (any case) is reused, otherwise a new sender is created.
 * @param deps Services. @param id Letter. @param f New values.
 */
export const editLetterDetails = async (deps: ServiceDeps, id: string, f: DetailsForm): Promise<void> => {
  const title = f.title.trim();
  const name = f.senderName.trim();
  if (!title || !name) throw new InvalidLetterDetails();
  const l = await requireLetter(deps, id);
  const current = await deps.repo.getSender(l.senderId);
  const known = current?.name === name ? current : await deps.repo.findSenderByName(name);
  const sender = known ?? { id: deps.ids.next(), name, shortName: name.split(/\s+/).map((w) => w[0] ?? '').join('').slice(0, 3).toUpperCase(), address: '', reference: null, defaultFolder: null };
  if (!known) await deps.repo.saveSender(sender);
  const todo = f.todo.trim();
  await deps.repo.saveLetter({ ...l, title, todo, todoNative: todo === l.todo ? l.todoNative : null, senderId: sender.id });
  await logEvent(deps, id, 'verified', encodeEvent('event.detailsChanged'));
};

/**
 * Deletes a letter with its page images, reminders, replies and unsent drafts.
 * @param deps Services. @param id Letter.
 */
export const deleteLetter = async (deps: ServiceDeps, id: string): Promise<void> => {
  for (const p of await deps.repo.listPages(id)) await deps.files.delete(p.imagePath);
  await cancelReminders(deps, id);
  await deps.repo.deleteLetter(id);
};

/**
 * Throws away recognised advertising completely ("Wegwerfen").
 * @param deps Services. @param id Letter.
 */
export const discardAdvertising = (deps: ServiceDeps, id: string): Promise<void> => deleteLetter(deps, id);

/**
 * Keeps advertising as information only ("Trotzdem behalten").
 * @param deps Services. @param id Letter.
 */
export const keepAdvertising = async (deps: ServiceDeps, id: string): Promise<void> => {
  const l = await requireLetter(deps, id);
  await deps.repo.saveLetter({ ...l, actionRequired: false, trafficLightManual: null, status: 'open' });
};
