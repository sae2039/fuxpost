/** @file backupService.test.ts — Tests the automatic encrypted Google Drive backup: setup, backup runs, restore on a new phone, switching off. */
import { startBackupSetup, confirmBackupSetup, runBackup, restoreBackup, disableBackup, InvalidRecoveryCode, NoBackupFound } from '../backupService';
import { WrongRecoveryCode, createRecoveryCode } from '../../domain/recoveryCode';
import { setReminders } from '../reminderService';
import { createServiceTestDeps, type TestServiceDeps } from '../testing/testDeps';
import { makeLetter, makeSender } from '../../domain/__tests__/fixtures';

/** Phone with one letter, its page, a reminder and a profile. */
const phoneWithData = async () => {
  const deps = await createServiceTestDeps();
  await deps.repo.saveSender(makeSender());
  await deps.repo.saveLetter(makeLetter({ dueDate: '2026-11-25' }));
  await deps.repo.savePage({ id: 'p1', letterId: 'l1', number: 1, imagePath: 'file://p1.jpg', ocrConfidence: 0.9 });
  await deps.repo.addEvent({ id: 'e1', letterId: 'l1', date: '2026-11-15', kind: 'received', text: 'Gescannt (Kamera)' });
  await deps.repo.saveSettings({ ...(await deps.repo.getSettings()), onboardingDone: true, profile: { firstName: '', lastName: '', zip: '', place: '', name: 'Ali E.', street: 'Musterstraße 1', city: '40822 Mettmann', email: '', phone: '' } });
  await setReminders(deps, 'l1', { d7: true, d2: true, d0: true });
  return deps;
};

/** Sets up the backup on a phone and returns the recovery code. */
const setUp = async (deps: TestServiceDeps) => {
  const setup = await startBackupSetup(deps);
  await confirmBackupSetup(deps, setup);
  return setup.code;
};

/** Fresh phone that shares the same Google Drive folder as the given one. */
const newPhoneSharing = async (old: TestServiceDeps) => {
  const deps = await createServiceTestDeps();
  deps.cloud.files = old.cloud.files;
  return deps;
};

describe('backup setup', () => {
  it('signs in and shows a 12-word code without storing anything yet', async () => {
    const deps = await phoneWithData();
    const setup = await startBackupSetup(deps);
    expect(setup.account).toBe('ali@example.com');
    expect(setup.code.split(' ')).toHaveLength(12);
    expect(setup.existingBackup).toBe(false);
    expect(deps.backupKey.key).toBeNull();
    expect((await deps.repo.getSettings()).backup.enabled).toBe(false);
  });
  it('warns when the Drive already holds a backup', async () => {
    const old = await phoneWithData();
    await setUp(old);
    expect((await startBackupSetup(await newPhoneSharing(old))).existingBackup).toBe(true);
  });
  it('switches on after confirming and runs the first backup', async () => {
    const deps = await phoneWithData();
    await setUp(deps);
    const s = (await deps.repo.getSettings()).backup;
    expect(s).toMatchObject({ enabled: true, account: 'ali@example.com', lastError: null });
    expect(s.lastBackupAt).toBe(new Date(2026, 10, 15, 9).toISOString());
    expect([...deps.cloud.files.keys()].sort()).toEqual(['page-p1.fxb', 'snapshot.fxb']);
    expect(deps.backupKey.key).toHaveLength(32);
  });
});

describe('runBackup', () => {
  it('uploads only encrypted data', async () => {
    const deps = await phoneWithData();
    await setUp(deps);
    for (const data of deps.cloud.files.values()) {
      const text = new TextDecoder().decode(data);
      expect(text).not.toContain('Kfz-Steuer');
      expect(text).not.toContain('Ali E.');
      expect(text).not.toContain('bild:');
    }
  });
  it('uploads each page image once and removes images of deleted letters', async () => {
    const deps = await phoneWithData();
    await setUp(deps);
    await runBackup(deps);
    expect(deps.cloud.uploads.filter((n) => n === 'page-p1.fxb')).toHaveLength(1);
    await deps.repo.deleteLetter('l1');
    await runBackup(deps);
    expect([...deps.cloud.files.keys()]).toEqual(['snapshot.fxb']);
  });
  it('does nothing while switched off', async () => {
    const deps = await phoneWithData();
    expect(await runBackup(deps)).toBe('off');
    expect(deps.cloud.uploads).toEqual([]);
  });
  it('waits while offline', async () => {
    const deps = await phoneWithData();
    await setUp(deps);
    deps.network.online = false;
    expect(await runBackup(deps)).toBe('offline');
  });
  it('keeps the error for the profile and never throws', async () => {
    const deps = await phoneWithData();
    await setUp(deps);
    deps.cloud.error = new Error('Google Drive ist voll.');
    expect(await runBackup(deps)).toBe('failed');
    expect((await deps.repo.getSettings()).backup.lastError).toBe('Google Drive ist voll.');
  });
  it('skips a page image that is gone instead of failing', async () => {
    const deps = await phoneWithData();
    deps.files.missing.add('file://p1.jpg');
    await setUp(deps);
    expect([...deps.cloud.files.keys()]).toEqual(['snapshot.fxb']);
    expect((await deps.repo.getSettings()).backup.lastError).toBeNull();
  });
});

describe('restoreBackup', () => {
  it('brings back letters, timeline, pages, profile and future reminders on a new phone', async () => {
    const old = await phoneWithData();
    const code = await setUp(old);
    const phone = await newPhoneSharing(old);
    await restoreBackup(phone, code);
    expect((await phone.repo.listLetters()).map((l) => l.title)).toEqual(['Kfz-Steuer 2027']);
    expect((await phone.repo.listSenders()).map((s) => s.name)).toEqual(['Hauptzollamt Düsseldorf']);
    expect(await phone.repo.listEvents('l1')).toEqual(await old.repo.listEvents('l1'));
    const pages = await phone.repo.listPages('l1');
    expect(pages).toHaveLength(1);
    expect(new TextDecoder().decode(await phone.files.read(pages[0].imagePath))).toBe('bild:file://p1.jpg');
    const settings = await phone.repo.getSettings();
    expect(settings.profile.name).toBe('Ali E.');
    expect(settings.onboardingDone).toBe(true);
    expect(settings.backup).toMatchObject({ enabled: true, account: 'ali@example.com' });
    expect(phone.notifications.scheduled.map((n) => n.at)).toEqual([new Date(2026, 10, 18, 8), new Date(2026, 10, 23, 8), new Date(2026, 10, 25, 8)]);
    expect(phone.backupKey.key).toEqual(old.backupKey.key);
  });
  it('accepts the code with capitals and extra spaces', async () => {
    const old = await phoneWithData();
    const code = await setUp(old);
    const phone = await newPhoneSharing(old);
    await restoreBackup(phone, `  ${code.toUpperCase().replace(/ /g, '   ')} `);
    expect(await phone.repo.listLetters()).toHaveLength(1);
  });
  it('schluessel_nicht_im_backup', async () => {
    const old = await phoneWithData();
    await old.aiKey.set('geheim-123');
    await old.repo.saveSettings({ ...(await old.repo.getSettings()), aiConnection: { provider: 'openai', model: 'gpt-4.1-mini', baseUrl: null } });
    const code = await setUp(old);
    const phone = await newPhoneSharing(old);
    await restoreBackup(phone, code);
    const restored = await phone.repo.getSettings();
    expect(JSON.stringify(restored)).not.toContain('geheim-123');
    expect(phone.aiKey.value).toBeNull();
  });
  it('verbindung_ohne_schluessel_wird_nicht_uebernommen', async () => {
    const old = await phoneWithData();
    await old.aiKey.set('geheim-123');
    await old.repo.saveSettings({ ...(await old.repo.getSettings()), aiConnection: { provider: 'openai', model: 'gpt-4.1-mini', baseUrl: null } });
    const code = await setUp(old);
    const phone = await newPhoneSharing(old);
    await restoreBackup(phone, code);
    expect((await phone.repo.getSettings()).aiConnection).toBeNull();
  });
  it('eigener_server_ohne_schluessel_bleibt', async () => {
    const old = await phoneWithData();
    const server = { provider: 'custom' as const, model: 'llama3.1', baseUrl: 'http://192.168.0.10:11434/v1' };
    await old.repo.saveSettings({ ...(await old.repo.getSettings()), aiConnection: server });
    const code = await setUp(old);
    const phone = await newPhoneSharing(old);
    await restoreBackup(phone, code);
    expect((await phone.repo.getSettings()).aiConnection).toEqual(server);
  });
  it('rejects a malformed code before signing in', async () => {
    const phone = await createServiceTestDeps();
    await expect(restoreBackup(phone, 'eins zwei drei')).rejects.toBeInstanceOf(InvalidRecoveryCode);
    expect(phone.cloud.signedIn).toBe(false);
  });
  it('rejects a valid but wrong code and keeps the phone unchanged', async () => {
    const old = await phoneWithData();
    await setUp(old);
    const phone = await newPhoneSharing(old);
    await phone.repo.saveLetter(makeLetter({ id: 'local', title: 'Lokaler Brief' }));
    await expect(restoreBackup(phone, createRecoveryCode(new Uint8Array(16).fill(200)))).rejects.toBeInstanceOf(WrongRecoveryCode);
    expect((await phone.repo.listLetters()).map((l) => l.title)).toEqual(['Lokaler Brief']);
  });
  it('says so when the Google account has no backup', async () => {
    const phone = await createServiceTestDeps();
    await expect(restoreBackup(phone, createRecoveryCode(new Uint8Array(16).fill(1)))).rejects.toBeInstanceOf(NoBackupFound);
  });
});

describe('disableBackup', () => {
  it('forgets the key and stops backing up but leaves the Drive copy', async () => {
    const deps = await phoneWithData();
    await setUp(deps);
    await disableBackup(deps);
    expect(deps.backupKey.key).toBeNull();
    expect((await deps.repo.getSettings()).backup.enabled).toBe(false);
    expect(await runBackup(deps)).toBe('off');
    expect(deps.cloud.files.has('snapshot.fxb')).toBe(true);
  });
});
