/** @file letterActions.test.ts — Tests the actions on a letter card (spec H1, H2, H5, E5, A1, E9, O2). */
import { decodeEvent } from '../../domain/eventText';
import '../../i18n';
import {
  confirmFacts, editFacts, markDone, reopen, cycleTrafficLight, setReceivedOn, assignFolder,
  discardAdvertising, keepAdvertising, deleteLetter, InvalidReceivedDate,
} from '../letterActions';
import { setReminders } from '../reminderService';
import { createServiceTestDeps } from '../testing/testDeps';
import { makeLetter, makeSender } from '../../domain/__tests__/fixtures';

const setup = async () => {
  const deps = await createServiceTestDeps();
  await deps.repo.saveLetter(makeLetter({ dueDate: '2026-11-25' }));
  await deps.repo.saveSender(makeSender());
  return deps;
};
const lastEvent = async (deps: Awaited<ReturnType<typeof setup>>) => {
  const events = await deps.repo.listEvents('l1');
  return events[events.length - 1];
};

describe('letter actions', () => {
  it('confirms deadline and amount', async () => {
    const deps = await setup();
    await confirmFacts(deps, 'l1');
    expect((await deps.repo.getLetter('l1'))?.verified).toBe(true);
    const e = await lastEvent(deps);
    expect(e.kind).toBe('verified');
    expect(decodeEvent(e.text, 'de')).toBe('Frist und Betrag vom Nutzer bestätigt');
    expect(e.text).toBe('event.verifiedConfirmed');
  });
  it('saves corrected facts and marks them verified', async () => {
    const deps = await setup();
    await editFacts(deps, 'l1', { dueDate: '2026-12-01', amountValue: 1234.56, amountKind: 'to_pay', paymentMethod: 'direct_debit' });
    const l = await deps.repo.getLetter('l1');
    expect(l).toMatchObject({ dueDate: '2026-12-01', dueRelativeDays: null, amountValue: 1234.56, paymentMethod: 'direct_debit', verified: true });
    expect(decodeEvent((await lastEvent(deps)).text, 'de')).toBe('Frist/Betrag geprüft & angepasst');
  });
  it('clears the amount for "Kein Betrag" and allows "Keine Frist"', async () => {
    const deps = await setup();
    await editFacts(deps, 'l1', { dueDate: null, amountValue: 50, amountKind: 'none', paymentMethod: 'transfer' });
    expect(await deps.repo.getLetter('l1')).toMatchObject({ dueDate: null, amountValue: null, paymentMethod: 'none' });
  });
  it('moves existing reminders when the deadline changes', async () => {
    const deps = await setup();
    await setReminders(deps, 'l1', { d7: false, d2: false, d0: true });
    await editFacts(deps, 'l1', { dueDate: '2026-12-01', amountValue: 187, amountKind: 'to_pay', paymentMethod: 'transfer' });
    expect(deps.notifications.scheduled.map((n) => n.at)).toContainEqual(new Date(2026, 11, 1, 8));
    expect(deps.notifications.scheduled.map((n) => n.at)).not.toContainEqual(new Date(2026, 10, 25, 8));
  });
  it('keeps the chosen reminder slots when the deadline moves', async () => {
    const deps = await setup();
    await setReminders(deps, 'l1', { d7: true, d2: false, d0: false });
    await editFacts(deps, 'l1', { dueDate: '2026-12-10', amountValue: 187, amountKind: 'to_pay', paymentMethod: 'transfer' });
    expect(deps.notifications.scheduled.map((n) => n.at)).toEqual([new Date(2026, 11, 3, 8)]);
  });
  it('saves the facts and drops stale reminders when notifications were revoked', async () => {
    const deps = await setup();
    await setReminders(deps, 'l1', { d7: true, d2: true, d0: true });
    deps.notifications.granted = false;
    await editFacts(deps, 'l1', { dueDate: '2026-12-10', amountValue: 187, amountKind: 'to_pay', paymentMethod: 'transfer' });
    expect((await deps.repo.getLetter('l1'))?.dueDate).toBe('2026-12-10');
    expect(await deps.repo.listReminders('l1')).toEqual([]);
    expect(deps.notifications.scheduled).toEqual([]);
    expect(decodeEvent((await lastEvent(deps)).text, 'de')).toBe('Erinnerungen entfernt – Mitteilungen sind nicht erlaubt');
  });
  it('marks done, cancels reminders and logs the reason', async () => {
    const deps = await setup();
    await setReminders(deps, 'l1', { d7: true, d2: true, d0: true });
    await markDone(deps, 'l1', 'paid');
    expect(await deps.repo.getLetter('l1')).toMatchObject({ status: 'done', doneReason: 'paid' });
    expect(deps.notifications.scheduled).toEqual([]);
    const done = await lastEvent(deps);
    expect(done.kind).toBe('done');
    expect(decodeEvent(done.text, 'de')).toBe('Erledigt: Bezahlt');
    expect(decodeEvent(done.text, 'fa')).not.toContain('Bezahlt');
  });
  it('reopens a done letter', async () => {
    const deps = await setup();
    await markDone(deps, 'l1', 'filed');
    await reopen(deps, 'l1');
    expect(await deps.repo.getLetter('l1')).toMatchObject({ status: 'open', doneReason: null });
    expect(decodeEvent((await lastEvent(deps)).text, 'de')).toBe('Wieder geöffnet');
  });
  it('cycles the traffic light and stores the manual choice', async () => {
    const deps = await setup();
    await deps.repo.saveLetter(makeLetter({ dueDate: '2026-11-18' }));
    expect(await cycleTrafficLight(deps, 'l1')).toBe('yellow');
    expect((await deps.repo.getLetter('l1'))?.trafficLightManual).toBe('yellow');
  });
  it('sets a valid receipt date and rejects future ones', async () => {
    const deps = await setup();
    await setReceivedOn(deps, 'l1', '2026-11-14');
    expect((await deps.repo.getLetter('l1'))?.receivedOn).toBe('2026-11-14');
    await expect(setReceivedOn(deps, 'l1', '2026-11-20')).rejects.toBeInstanceOf(InvalidReceivedDate);
  });
  it('assigns a folder and learns it for the sender', async () => {
    const deps = await setup();
    await assignFolder(deps, 'l1', 'Steuern');
    expect((await deps.repo.getLetter('l1'))?.folder).toBe('Steuern');
    expect((await deps.repo.getSender('s1'))?.defaultFolder).toBe('Steuern');
  });
  it('remembers a custom folder in the settings', async () => {
    const deps = await setup();
    await assignFolder(deps, 'l1', 'Kinder');
    await assignFolder(deps, 'l1', 'Kinder');
    expect((await deps.repo.getSettings()).customFolders).toEqual(['Kinder']);
  });
  it('discards advertising with its images', async () => {
    const deps = await setup();
    await deps.repo.savePage({ id: 'p1', letterId: 'l1', number: 1, imagePath: 'file://ad.jpg', ocrConfidence: 0.9 });
    await discardAdvertising(deps, 'l1');
    expect(await deps.repo.getLetter('l1')).toBeNull();
    expect(deps.files.deleted).toEqual(['file://ad.jpg']);
  });
  it('keeps advertising as info only', async () => {
    const deps = await setup();
    await keepAdvertising(deps, 'l1');
    expect(await deps.repo.getLetter('l1')).toMatchObject({ actionRequired: false, trafficLightManual: null, status: 'open' });
  });
  it('deletes a letter (e.g. the sample) with reminders', async () => {
    const deps = await setup();
    await setReminders(deps, 'l1', { d7: true, d2: true, d0: true });
    await deleteLetter(deps, 'l1');
    expect(await deps.repo.getLetter('l1')).toBeNull();
    expect(deps.notifications.scheduled).toEqual([]);
  });
});
