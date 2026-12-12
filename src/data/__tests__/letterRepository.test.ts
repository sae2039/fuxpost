/** @file letterRepository.test.ts — Tests the SQL repository against real SQLite (sql.js). */
import { openSqlJsDatabase } from '../testing/sqlJsDatabase';
import { migrate } from '../migrations';
import { LetterRepository } from '../letterRepository';
import { makeLetter, makeSender } from '../../domain/__tests__/fixtures';

const setup = async () => {
  const db = await openSqlJsDatabase();
  await migrate(db);
  return new LetterRepository(db);
};

describe('LetterRepository', () => {
  it('round-trips a letter including booleans and nulls', async () => {
    const repo = await setup();
    const l = makeLetter({ verified: true, iban: null, trafficLightManual: 'green' });
    await repo.saveLetter(l);
    expect(await repo.getLetter('l1')).toEqual(l);
    await repo.saveLetter({ ...l, title: 'Neu' });
    expect((await repo.listLetters()).map((x) => x.title)).toEqual(['Neu']);
  });
  it('returns null for unknown ids', async () => {
    const repo = await setup();
    expect(await repo.getLetter('nope')).toBeNull();
    expect(await repo.getSender('nope')).toBeNull();
  });
  it('stores senders and finds them by name', async () => {
    const repo = await setup();
    await repo.saveSender(makeSender({ defaultFolder: 'Steuern' }));
    expect((await repo.findSenderByName('Hauptzollamt Düsseldorf'))?.defaultFolder).toBe('Steuern');
    expect(await repo.listSenders()).toHaveLength(1);
  });
  it('keeps events in insertion order', async () => {
    const repo = await setup();
    await repo.addEvent({ id: 'e1', letterId: 'l1', date: '2026-11-12', kind: 'received', text: 'a' });
    await repo.addEvent({ id: 'e2', letterId: 'l1', date: '2026-11-12', kind: 'verified', text: 'b' });
    expect((await repo.listEvents('l1')).map((e) => e.text)).toEqual(['a', 'b']);
  });
  it('deletes a letter with its pages, events and reminders', async () => {
    const repo = await setup();
    await repo.saveLetter(makeLetter());
    await repo.savePage({ id: 'p1', letterId: 'l1', number: 1, imagePath: 'file://a.jpg', ocrConfidence: 0.9 });
    await repo.addEvent({ id: 'e1', letterId: 'l1', date: '2026-11-12', kind: 'received', text: 'a' });
    await repo.saveReminder({ id: 'r1', letterId: 'l1', at: '2026-11-18T08:00:00', channel: 'push', notificationId: 'n1' });
    await repo.deleteLetter('l1');
    expect(await repo.listLetters()).toEqual([]);
    expect(await repo.listPages('l1')).toEqual([]);
    expect(await repo.listEvents('l1')).toEqual([]);
    expect(await repo.listReminders('l1')).toEqual([]);
  });
  it('deletes reminders of one letter', async () => {
    const repo = await setup();
    await repo.saveReminder({ id: 'r1', letterId: 'l1', at: '2026-11-18T08:00:00', channel: 'push', notificationId: 'n1' });
    await repo.saveReminder({ id: 'r2', letterId: 'l2', at: '2026-11-18T08:00:00', channel: 'push', notificationId: 'n2' });
    await repo.deleteReminders('l1');
    expect(await repo.listReminders('l1')).toEqual([]);
    expect(await repo.listAllReminders()).toHaveLength(1);
  });
  it('lists pages in page order', async () => {
    const repo = await setup();
    await repo.savePage({ id: 'p2', letterId: 'l1', number: 2, imagePath: 'b', ocrConfidence: 0.9 });
    await repo.savePage({ id: 'p1', letterId: 'l1', number: 1, imagePath: 'a', ocrConfidence: 0.8 });
    expect((await repo.listPages('l1')).map((p) => p.imagePath)).toEqual(['a', 'b']);
  });
  it('gives default settings when none are stored', async () => {
    const repo = await setup();
    const s = await repo.getSettings();
    expect(s).toMatchObject({ onboardingDone: false, theme: 'light', lockEnabled: true, privacyMode: true, hideAmountsOnLockScreen: false, pushEnabled: true, defaultReminders: { d7: true, d2: true, d0: true } });
    expect(s.profile.name).toBe('');
    await repo.saveSettings({ ...s, theme: 'dark' });
    expect((await repo.getSettings()).theme).toBe('dark');
  });
  it('stores sent drafts newest first', async () => {
    const repo = await setup();
    await repo.saveSentDraft({ id: 'd1', letterId: null, way: 'pdf', to: 'A', subject: 'S1', body: 'B', sentAt: '2026-11-15T09:00:00' });
    await repo.saveSentDraft({ id: 'd2', letterId: 'l1', way: 'print', to: 'B', subject: 'S2', body: 'B', sentAt: '2026-11-16T09:00:00' });
    expect((await repo.listSentDrafts()).map((d) => d.id)).toEqual(['d2', 'd1']);
  });
  it('wipes everything', async () => {
    const repo = await setup();
    await repo.saveLetter(makeLetter());
    await repo.saveSender(makeSender());
    await repo.saveSettings({ ...(await repo.getSettings()), onboardingDone: true });
    await repo.wipeAll();
    expect(await repo.listLetters()).toEqual([]);
    expect(await repo.listSenders()).toEqual([]);
    expect((await repo.getSettings()).onboardingDone).toBe(false);
  });
});
