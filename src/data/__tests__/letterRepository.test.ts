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

describe('old data', () => {
  it('migrate_runs_twice', async () => {
    const db = await openSqlJsDatabase();
    await migrate(db);
    await expect(migrate(db)).resolves.toBeUndefined();
  });
  it('old_draft_row_reads_din5008', async () => {
    const db = await openSqlJsDatabase();
    await db.execute('CREATE TABLE drafts (id TEXT PRIMARY KEY, letter_id TEXT, way TEXT NOT NULL, recipient TEXT NOT NULL, subject TEXT NOT NULL, body TEXT NOT NULL, sent_at TEXT NOT NULL)');
    await db.execute("INSERT INTO drafts VALUES ('d1', NULL, 'pdf', 'A', 'B', 'C', '2026-11-15T09:00:00.000Z')");
    await migrate(db);
    const repo = new LetterRepository(db);
    expect((await repo.listSentDrafts())[0]).toMatchObject({ id: 'd1', layout: 'din5008' });
    await repo.saveSentDraft({ id: 'd2', letterId: null, way: 'print', to: 'X', subject: 'Y', body: 'Z', sentAt: '2026-11-16T09:00:00.000Z', layout: 'modern' });
    expect((await repo.listSentDrafts())[0]).toMatchObject({ id: 'd2', layout: 'modern' });
  });
  it('old_letter_json_gets_new_fields', async () => {
    const db = await openSqlJsDatabase();
    await migrate(db);
    const old: Record<string, unknown> = { ...makeLetter() };
    for (const k of ['letterLanguage', 'explanationNative', 'todoNative', 'nativeLanguage']) delete old[k];
    await db.execute('INSERT INTO letters (id, sender_id, status, data) VALUES (?, ?, ?, ?)', ['l1', 's1', 'open', JSON.stringify(old)]);
    const repo = new LetterRepository(db);
    expect(await repo.getLetter('l1')).toMatchObject({ letterLanguage: 'de', explanationNative: null, todoNative: null, nativeLanguage: null });
    expect((await repo.listLetters())[0].letterLanguage).toBe('de');
  });
  it('old_settings_get_language_and_layout', async () => {
    const db = await openSqlJsDatabase();
    await migrate(db);
    await db.execute('INSERT INTO settings (id, data) VALUES (1, ?)', [JSON.stringify({ onboardingDone: true })]);
    expect(await new LetterRepository(db).getSettings()).toMatchObject({ onboardingDone: true, language: null, letterLayout: 'din5008', paper: { size: 'a4', orientation: 'portrait' } });
  });
});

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
    await repo.saveSentDraft({ id: 'd1', letterId: null, way: 'pdf', to: 'A', subject: 'S1', body: 'B', sentAt: '2026-11-15T09:00:00', layout: 'din5008' });
    await repo.saveSentDraft({ id: 'd2', letterId: 'l1', way: 'print', to: 'B', subject: 'S2', body: 'B', sentAt: '2026-11-16T09:00:00', layout: 'din5008' });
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
