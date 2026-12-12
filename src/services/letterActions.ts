/** @file letterActions.ts — Actions on a letter card: confirm/edit facts, done/reopen, traffic light, receipt date, folder, advertising (spec H1, H2, H5, E5, A1, E9). */
import type { AmountKind, DoneReason, PaymentMethod, TrafficLight } from '../domain/types';
import { calcTrafficLight, nextTrafficLight } from '../domain/trafficLight';
import { validateReceivedOn } from '../domain/dueDate';
import { learnFolder, STANDARD_FOLDERS, SENT_FOLDER } from '../domain/folders';
import { logEvent, requireLetter, type ServiceDeps } from './deps';
import { cancelReminders, setReminders } from './reminderService';

/** German words of the done reasons. */
export const DONE_REASON_LABEL: Record<DoneReason, string> = {
  paid: 'Bezahlt',
  answered: 'Beantwortet',
  nothing_to_do: 'Nichts zu tun',
  filed: 'Nur abgelegt',
};

/** Thrown for an invalid or future receipt date. */
export class InvalidReceivedDate extends Error {
  /** Creates the error with a user-facing message. */
  constructor() {
    super('Das Datum darf nicht in der Zukunft liegen.');
    this.name = 'InvalidReceivedDate';
  }
}

/** Corrected facts from the edit sheet; dueDate null means "Keine Frist". */
export type FactsForm = { dueDate: string | null; amountValue: number | null; amountKind: AmountKind; paymentMethod: PaymentMethod };

/**
 * Marks deadline and amount as checked by the user ("Stimmt").
 * @param deps Services. @param id Letter.
 */
export const confirmFacts = async (deps: ServiceDeps, id: string): Promise<void> => {
  const l = await requireLetter(deps, id);
  await deps.repo.saveLetter({ ...l, verified: true });
  await logEvent(deps, id, 'verified', 'Frist und Betrag vom Nutzer bestätigt');
};

/**
 * Saves corrected facts, marks them verified and moves existing reminders to the new deadline.
 * @param deps Services. @param id Letter. @param f Corrected values.
 */
export const editFacts = async (deps: ServiceDeps, id: string, f: FactsForm): Promise<void> => {
  const l = await requireLetter(deps, id);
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
  await logEvent(deps, id, 'verified', 'Frist/Betrag geprüft & angepasst');
  if ((await deps.repo.listReminders(id)).length > 0) {
    await setReminders(deps, id, (await deps.repo.getSettings()).defaultReminders);
  }
};

/**
 * Marks a letter done, deletes all its reminders and logs the reason.
 * @param deps Services. @param id Letter. @param reason Chosen reason.
 */
export const markDone = async (deps: ServiceDeps, id: string, reason: DoneReason): Promise<void> => {
  const l = await requireLetter(deps, id);
  await cancelReminders(deps, id);
  await deps.repo.saveLetter({ ...l, status: 'done', doneReason: reason });
  await logEvent(deps, id, 'done', `Erledigt: ${DONE_REASON_LABEL[reason]}`);
};

/**
 * Sets a done letter back to open.
 * @param deps Services. @param id Letter.
 */
export const reopen = async (deps: ServiceDeps, id: string): Promise<void> => {
  const l = await requireLetter(deps, id);
  await deps.repo.saveLetter({ ...l, status: 'open', doneReason: null });
  await logEvent(deps, id, 'reopened', 'Wieder geöffnet');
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

/**
 * Deletes a letter with its page images and reminders.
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
