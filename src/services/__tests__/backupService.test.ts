/** @file backupService.test.ts — Tests the automatic encrypted Google Drive backup: setup, backup runs, restore on a new phone, switching off. */
import { setupBackup, runBackup, restoreBackup, restoreFromMirror, disableBackup, exportBackup, importBackup, cloudHasBackup, NoBackupFound } from '../backupService';
import { WrongBackupPassword } from '../../domain/backupCrypto';
import { unpackBundle } from '../../domain/backupBundle';
import type { ProviderConfig } from '../../platform/ports';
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

const PASSWORD = '1234';
const GOOGLE: ProviderConfig = { provider: 'google' };

/** Sets up the backup on a phone (Google Drive) and returns the password. */
const setUp = async (deps: TestServiceDeps, config: ProviderConfig = GOOGLE) => {
  await setupBackup(deps, config, PASSWORD);
  return PASSWORD;
};

/** Cloud file name of a page image: key tag (first two salt bytes in hex) in the name. */
const pageName = async (deps: TestServiceDeps, pageId: string): Promise<string> => `page-${pageId}.${((await deps.repo.getSettings()).backup.salt ?? '').slice(0, 4)}.fxb`;

/** Fresh phone that shares the same Google Drive folder as the given one. */
const newPhoneSharing = async (old: TestServiceDeps) => {
  const deps = await createServiceTestDeps();
  deps.cloud.files = old.cloud.files;
  return deps;
};

describe('signed out', () => {
  it('no_backup_when_signed_out: an account that is signed out is not backed up', async () => {
    const deps = await phoneWithData();
    await setUp(deps);
    await deps.account.set({ email: 'a@b.de', provider: 'google', hash: null, salt: null });
    await deps.repo.saveSettings({ ...(await deps.repo.getSettings()), signedIn: false });
    deps.cloud.uploads = [];
    expect(await runBackup(deps)).toBe('off');
    expect(deps.cloud.uploads).toEqual([]);
  });
});

describe('backup setup', () => {
  it('rejects a PIN that is not four digits before touching the cloud', async () => {
    const deps = await phoneWithData();
    await expect(setupBackup(deps, GOOGLE, '123')).rejects.toMatchObject({ key: 'auth.pinInvalid' });
    expect(deps.cloud.signedIn).toBe(false);
    expect((await deps.repo.getSettings()).backup.enabled).toBe(false);
  });
  it('switches on, runs the first backup and keeps the key and salt', async () => {
    const deps = await phoneWithData();
    await setUp(deps);
    const s = (await deps.repo.getSettings()).backup;
    expect(s).toMatchObject({ enabled: true, account: 'ali@example.com', provider: 'google', lastError: null });
    expect(s.salt).toMatch(/^[0-9a-f]{32}$/);
    expect(s.lastBackupAt).toBe(new Date(2026, 10, 15, 9).toISOString());
    expect([...deps.cloud.files.keys()].sort()).toEqual([await pageName(deps, 'p1'), 'snapshot.fxb']);
    expect(deps.backupKey.key).toHaveLength(32);
  });
  it('writes the chosen WebDAV target to the settings and the password only to the credential store', async () => {
    const deps = await phoneWithData();
    await setUp(deps, { provider: 'webdav', webdavUrl: 'https://x.de/dav', webdavUser: 'ali', webdavPassword: 'dav-pw-1' });
    expect(deps.cloud.used).toMatchObject({ provider: 'webdav', webdavUrl: 'https://x.de/dav', webdavUser: 'ali', webdavPassword: 'dav-pw-1' });
    const settings = await deps.repo.getSettings();
    expect(settings.backup).toMatchObject({ provider: 'webdav', webdavUrl: 'https://x.de/dav', webdavUser: 'ali' });
    expect(JSON.stringify(settings)).not.toContain('dav-pw-1');
    expect(deps.backupCredentials.webdavPassword).toBe('dav-pw-1');
  });
  it('reports whether the cloud already holds a backup', async () => {
    const old = await phoneWithData();
    await setUp(old);
    expect(await cloudHasBackup(await newPhoneSharing(old), GOOGLE)).toBe(true);
    expect(await cloudHasBackup(await createServiceTestDeps(), GOOGLE)).toBe(false);
  });
});

describe('runBackup', () => {
  it('uploads files of format 2 that all carry the same salt', async () => {
    const deps = await phoneWithData();
    await setUp(deps);
    const salts = new Set([...deps.cloud.files.values()].map((d) => { expect(d[0]).toBe(2); return Buffer.from(d.slice(1, 17)).toString('hex'); }));
    expect(salts.size).toBe(1);
    expect([...salts][0]).toBe((await deps.repo.getSettings()).backup.salt);
  });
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
    const name = await pageName(deps, 'p1');
    expect(deps.cloud.uploads.filter((n) => n === name)).toHaveLength(1);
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
  it('paper_und_vorlage_im_backup', async () => {
    const old = await phoneWithData();
    await old.repo.saveSettings({ ...(await old.repo.getSettings()), letterLayout: 'magazin', paper: { size: 'a3', orientation: 'landscape' } });
    const pw = await setUp(old);
    const phone = await newPhoneSharing(old);
    await restoreBackup(phone, GOOGLE, pw);
    expect(await phone.repo.getSettings()).toMatchObject({ letterLayout: 'magazin', paper: { size: 'a3', orientation: 'landscape' } });
  });
  it('sicherung_mit_standardpapier_ersetzt_das_papier_des_neuen_handys', async () => {
    const old = await phoneWithData();
    const pw = await setUp(old);
    const phone = await newPhoneSharing(old);
    await phone.repo.saveSettings({ ...(await phone.repo.getSettings()), paper: { size: 'a3', orientation: 'landscape' } });
    await restoreBackup(phone, GOOGLE, pw);
    expect((await phone.repo.getSettings()).paper).toEqual({ size: 'a4', orientation: 'portrait' });
  });
  it('brings back letters, timeline, pages, profile, account and future reminders on a new phone', async () => {
    const old = await phoneWithData();
    await old.account.set({ email: 'ali@example.com', provider: 'email', hash: 'x', salt: 'y' });
    await old.repo.saveSettings({ ...(await old.repo.getSettings()), signedIn: true });
    const pw = await setUp(old);
    const phone = await newPhoneSharing(old);
    await restoreBackup(phone, GOOGLE, pw);
    expect((await phone.repo.listLetters()).map((l) => l.title)).toEqual(['Kfz-Steuer 2027']);
    expect((await phone.repo.listSenders()).map((s) => s.name)).toEqual(['Hauptzollamt Düsseldorf']);
    expect(await phone.repo.listEvents('l1')).toEqual(await old.repo.listEvents('l1'));
    const pages = await phone.repo.listPages('l1');
    expect(pages).toHaveLength(1);
    expect(new TextDecoder().decode(await phone.files.read(pages[0].imagePath))).toBe('bild:file://p1.jpg');
    const settings = await phone.repo.getSettings();
    expect(settings.profile.name).toBe('Ali E.');
    expect(settings.onboardingDone).toBe(true);
    expect(settings.signedIn).toBe(true);
    expect(settings.backup).toMatchObject({ enabled: true, account: 'ali@example.com', provider: 'google' });
    expect(phone.account.account).toMatchObject({ email: 'ali@example.com', provider: 'email' });
    expect(phone.account.account?.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(phone.notifications.scheduled.map((n) => n.at)).toEqual([new Date(2026, 10, 18, 8), new Date(2026, 10, 23, 8), new Date(2026, 10, 25, 8)]);
    expect(phone.backupKey.key).toEqual(old.backupKey.key);
  });
  it('restores a Google account without a password hash', async () => {
    const old = await phoneWithData();
    await old.account.set({ email: 'ali@example.com', provider: 'google', hash: null, salt: null });
    await old.repo.saveSettings({ ...(await old.repo.getSettings()), signedIn: true });
    const pw = await setUp(old);
    const phone = await newPhoneSharing(old);
    await restoreBackup(phone, GOOGLE, pw);
    expect(phone.account.account).toEqual({ email: 'ali@example.com', provider: 'google', hash: null, salt: null });
  });
  it('schluessel_kommt_mit_dem_backup_zurueck_aber_nie_in_die_einstellungen', async () => {
    const old = await phoneWithData();
    await old.aiKey.set('geheim-123');
    await old.repo.saveSettings({ ...(await old.repo.getSettings()), aiConnection: { provider: 'openai', model: 'gpt-4.1-mini', baseUrl: null } });
    const pw = await setUp(old);
    const phone = await newPhoneSharing(old);
    await restoreBackup(phone, GOOGLE, pw);
    const restored = await phone.repo.getSettings();
    expect(JSON.stringify(restored)).not.toContain('geheim-123');
    expect(phone.aiKey.value).toBe('geheim-123');
  });
  it('verbindung_ohne_schluessel_wird_nicht_uebernommen', async () => {
    const old = await phoneWithData();
    await old.aiKey.set('geheim-123');
    await old.repo.saveSettings({ ...(await old.repo.getSettings()), aiConnection: { provider: 'openai', model: 'gpt-4.1-mini', baseUrl: null } });
    old.aiKey.value = null;
    const pw = await setUp(old);
    const phone = await newPhoneSharing(old);
    await restoreBackup(phone, GOOGLE, pw);
    expect((await phone.repo.getSettings()).aiConnection).toBeNull();
  });
  it('eigener_server_ohne_schluessel_bleibt', async () => {
    const old = await phoneWithData();
    const server = { provider: 'custom' as const, model: 'llama3.1', baseUrl: 'http://192.168.0.10:11434/v1' };
    await old.repo.saveSettings({ ...(await old.repo.getSettings()), aiConnection: server });
    const pw = await setUp(old);
    const phone = await newPhoneSharing(old);
    await restoreBackup(phone, GOOGLE, pw);
    expect((await phone.repo.getSettings()).aiConnection).toEqual(server);
  });
  it('rejects a wrong password and keeps the phone unchanged', async () => {
    const old = await phoneWithData();
    await setUp(old);
    const phone = await newPhoneSharing(old);
    await phone.repo.saveLetter(makeLetter({ id: 'local', title: 'Lokaler Brief' }));
    await phone.account.set({ email: 'lokal@example.com', provider: 'email', hash: 'h', salt: 's' });
    await expect(restoreBackup(phone, GOOGLE, 'falsch12345')).rejects.toBeInstanceOf(WrongBackupPassword);
    expect((await phone.repo.listLetters()).map((l) => l.title)).toEqual(['Lokaler Brief']);
    expect(phone.account.account?.email).toBe('lokal@example.com');
  });
  it('says so when the cloud has no backup', async () => {
    const phone = await createServiceTestDeps();
    await expect(restoreBackup(phone, GOOGLE, PASSWORD)).rejects.toBeInstanceOf(NoBackupFound);
  });
});

describe('export and import', () => {
  it('round-trips through one encrypted file; the automatic backup stays off', async () => {
    const old = await phoneWithData();
    const { path } = await exportBackup(old, PASSWORD);
    const bytes = old.files.contents.get(path) as Uint8Array;
    expect(unpackBundle(bytes).map((f) => f.name).sort()).toEqual([expect.stringMatching(/^page-p1\.[0-9a-f]{4}\.fxb$/), 'snapshot.fxb']);
    expect(new TextDecoder('latin1').decode(bytes)).not.toContain('Kfz-Steuer');
    const phone = await createServiceTestDeps();
    expect((await importBackup(phone, bytes, PASSWORD)).letters).toBe(1);
    expect((await phone.repo.getSettings()).backup.enabled).toBe(false);
    expect((await phone.repo.getSettings()).signedIn).toBe(true);
    expect(await phone.repo.listPages('l1')).toHaveLength(1);
  });
  it('rejects a wrong password and a file that is no backup', async () => {
    const old = await phoneWithData();
    const bytes = old.files.contents.get((await exportBackup(old, PASSWORD)).path) as Uint8Array;
    const phone = await createServiceTestDeps();
    await expect(importBackup(phone, bytes, 'falsch12345')).rejects.toBeInstanceOf(WrongBackupPassword);
    await expect(importBackup(phone, new Uint8Array([1, 2, 3]), PASSWORD)).rejects.toMatchObject({ key: 'backup.bundleInvalid' });
  });
  it('needs a PIN of 4 digits', async () => {
    await expect(exportBackup(await phoneWithData(), 'kurz')).rejects.toMatchObject({ key: 'auth.pinInvalid' });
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

describe('KI-Verbindung im Backup', () => {
  /** Phone with a connection and key, backed up with the PIN. */
  const phoneWithAi = async (conn: { provider: 'openai' | 'custom'; model: string; baseUrl: string | null }, key: string | null) => {
    const deps = await phoneWithData();
    await deps.repo.saveSettings({ ...(await deps.repo.getSettings()), aiConnection: conn });
    deps.aiKey.value = key;
    await setUp(deps);
    return deps;
  };
  /** Empty phone that holds the mirror of the old one. */
  const reinstalled = async (old: TestServiceDeps) => {
    const fresh = await createServiceTestDeps();
    fresh.mirror.files = new Map(old.mirror.files);
    return fresh;
  };

  it('stellt_schluessel_und_verbindung_wieder_her', async () => {
    const old = await phoneWithAi({ provider: 'openai', model: 'gpt-5.4-mini', baseUrl: null }, 'sk-geheim');
    const fresh = await reinstalled(old);
    await restoreFromMirror(fresh, PASSWORD);
    expect(fresh.aiKey.value).toBe('sk-geheim');
    expect((await fresh.repo.getSettings()).aiConnection).toEqual({ provider: 'openai', model: 'gpt-5.4-mini', baseUrl: null });
  });
  it('schluessel_nur_verschluesselt_im_backup', async () => {
    const old = await phoneWithAi({ provider: 'openai', model: 'gpt-5.4-mini', baseUrl: null }, 'sk-geheim');
    for (const data of [...old.cloud.files.values(), ...old.mirror.files.values()]) expect(new TextDecoder().decode(data)).not.toContain('sk-geheim');
  });
  it('eigener_server_ohne_schluessel_behaelt_base_url', async () => {
    const old = await phoneWithAi({ provider: 'custom', model: 'llama3', baseUrl: 'http://192.168.1.5:11434/v1' }, null);
    const fresh = await reinstalled(old);
    fresh.aiKey.value = 'alter-schluessel-des-neuen-handys';
    await restoreFromMirror(fresh, PASSWORD);
    expect((await fresh.repo.getSettings()).aiConnection).toEqual({ provider: 'custom', model: 'llama3', baseUrl: 'http://192.168.1.5:11434/v1' });
    expect(fresh.aiKey.value).toBeNull();
  });
  it('altes_backup_ohne_schluesselfeld_wird_wiederhergestellt', async () => {
    const old = await phoneWithData();
    await setUp(old);
    const fresh = await reinstalled(old);
    fresh.aiKey.value = null;
    await expect(restoreFromMirror(fresh, PASSWORD)).resolves.toEqual({ letters: 1 });
    expect(fresh.aiKey.value).toBeNull();
  });
});

describe('Fortschritt der Wiederherstellung', () => {
  it('meldet_dateien_dann_datenbank', async () => {
    const old = await phoneWithData();
    await setUp(old);
    const fresh = await newPhoneSharing(old);
    const stages: string[] = [];
    await restoreBackup(fresh, GOOGLE, PASSWORD, (stage) => stages.push(stage));
    expect(stages).toEqual(['files', 'database']);
  });
  it('mirror_und_datei_melden_ebenfalls', async () => {
    const old = await phoneWithData();
    await setUp(old);
    const fresh = await createServiceTestDeps();
    fresh.mirror.files = new Map(old.mirror.files);
    const stages: string[] = [];
    await restoreFromMirror(fresh, PASSWORD, (stage) => stages.push(stage));
    expect(stages).toEqual(['files', 'database']);
  });
});
