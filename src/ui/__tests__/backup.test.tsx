/** @file backup.test.tsx — Automatic Google Drive backup in the profile (set up with the backup password, back up now, switch off) and restore during onboarding. */

const PASSWORD = '1234';
import { screen, fireEvent, waitFor, within } from '@testing-library/react-native';
import { renderApp, seededDeps } from '../testing/renderApp';
import { createTestDependencies, type TestAppDeps } from '../../state/testing/testAppDeps';
import { setupBackup } from '../../services/backupService';
import { makeLetter, makeSender } from '../../domain/__tests__/fixtures';
import { UserError } from '../../domain/userError';

/**
 * Starts the app and opens the profile tab.
 * @param deps Test dependencies.
 */
const openProfile = async (deps: TestAppDeps) => {
  await renderApp(deps);
  await fireEvent.press(await screen.findByLabelText('Profil'));
  await fireEvent.press(await screen.findByLabelText('Schutz'));
  return within(await screen.findByTestId('screen-profile'));
};

/** Onboarded phone with the backup already on. */
const depsWithBackup = async () => {
  const deps = await seededDeps();
  await setupBackup(deps, { provider: 'google' }, PASSWORD);
  return { deps, code: PASSWORD };
};

describe('backup in the profile', () => {
  it('sets up the backup with a password entered twice', async () => {
    const deps = await seededDeps();
    const p = await openProfile(deps);
    expect(p.getByText(/Ohne Sicherung sind deine Briefe weg/)).toBeTruthy();
    await fireEvent.press(p.getByText('Automatische Sicherung einrichten'));
    const sheet = within(await screen.findByTestId('sheet-backupPassword'));
    await fireEvent.changeText(sheet.getByLabelText('PIN'), PASSWORD);
    await fireEvent.changeText(sheet.getByLabelText('PIN wiederholen'), 'anders1234');
    await fireEvent.press(sheet.getByText('Sicherung einschalten'));
    expect(await sheet.findByText('Die PINs stimmen nicht überein.')).toBeTruthy();
    expect((await deps.repo.getSettings()).backup.enabled).toBe(false);
    await fireEvent.changeText(sheet.getByLabelText('PIN wiederholen'), PASSWORD);
    await fireEvent.press(sheet.getByText('Sicherung einschalten'));
    await waitFor(async () => expect((await deps.repo.getSettings()).backup.enabled).toBe(true));
    expect(deps.cloud.files.has('snapshot.fxb')).toBe(true);
    expect(await screen.findByText('Letzte Sicherung: 15.11.2026, 09:00')).toBeTruthy();
    expect(screen.getByText('Google-Konto: ali@example.com')).toBeTruthy();
  });
  it('sets up the backup in a WebDAV folder with its own password kept out of the settings', async () => {
    const deps = await seededDeps();
    const p = await openProfile(deps);
    await fireEvent.press(p.getByText('WebDAV'));
    await fireEvent.changeText(p.getByLabelText('Adresse des Ordners (https://…)'), 'https://x.de/dav/fux');
    await fireEvent.changeText(p.getByLabelText('Benutzer'), 'ali');
    await fireEvent.changeText(p.getByLabelText('WebDAV-Passwort'), 'dav-pw-1');
    await fireEvent.press(p.getByText('Automatische Sicherung einrichten'));
    const sheet = within(await screen.findByTestId('sheet-backupPassword'));
    await fireEvent.changeText(sheet.getByLabelText('PIN'), PASSWORD);
    await fireEvent.changeText(sheet.getByLabelText('PIN wiederholen'), PASSWORD);
    await fireEvent.press(sheet.getByText('Sicherung einschalten'));
    await waitFor(async () => expect((await deps.repo.getSettings()).backup.enabled).toBe(true));
    const settings = await deps.repo.getSettings();
    expect(settings.backup).toMatchObject({ provider: 'webdav', webdavUrl: 'https://x.de/dav/fux', webdavUser: 'ali' });
    expect(JSON.stringify(settings)).not.toContain('dav-pw-1');
    expect(deps.backupCredentials.webdavPassword).toBe('dav-pw-1');
    expect(await screen.findByText('Ziel: https://x.de/dav/fux')).toBeTruthy();
  });
  it('asks for a folder before the sync folder backup can start', async () => {
    const deps = await seededDeps();
    const p = await openProfile(deps);
    await fireEvent.press(p.getByText('Sync-Ordner'));
    await fireEvent.press(p.getByText('Automatische Sicherung einrichten'));
    expect(await p.findByText('Bitte erst Ordner, Datei oder WebDAV-Angaben wählen.')).toBeTruthy();
    await fireEvent.press(p.getByText('Ordner wählen'));
    await fireEvent.press(p.getByText('Automatische Sicherung einrichten'));
    expect(await screen.findByTestId('sheet-backupPassword')).toBeTruthy();
  });
  /** Opens the export sheet and types the PIN twice. */
  const openExportSheet = async (deps: TestAppDeps) => {
    const p = await openProfile(deps);
    await fireEvent.press(p.getByText('Als Datei exportieren'));
    const sheet = within(await screen.findByTestId('sheet-backupPassword'));
    await fireEvent.changeText(sheet.getByLabelText('PIN'), PASSWORD);
    await fireEvent.changeText(sheet.getByLabelText('PIN wiederholen'), PASSWORD);
    return sheet;
  };
  it('export_asks_target_after_pin', async () => {
    const deps = await seededDeps({ letters: [makeLetter()], senders: [makeSender()] });
    const sheet = await openExportSheet(deps);
    expect(sheet.getByText('Lokal speichern')).toBeTruthy();
    expect(sheet.getByText('Teilen')).toBeTruthy();
    expect(deps.output.calls).toEqual([]);
  });
  it('exports an encrypted file and hands it to the share sheet', async () => {
    const deps = await seededDeps({ letters: [makeLetter()], senders: [makeSender()] });
    const sheet = await openExportSheet(deps);
    await fireEvent.press(sheet.getByText('Teilen'));
    await waitFor(() => expect(deps.output.calls.some((c) => c.kind === 'share' && /FuxPost-Sicherung-\d{4}-\d{2}-\d{2}-\d{4}\.fxb$/.test(c.arg))).toBe(true));
    expect(deps.output.shareTypes).toEqual(['application/octet-stream']);
    expect((await deps.repo.getSettings()).backup.enabled).toBe(false);
  });
  it('export_done_message_after_write_only', async () => {
    const deps = await seededDeps({ letters: [makeLetter()], senders: [makeSender()] });
    deps.output.folderFiles['content://save-folder'] = ['FuxPost-Sicherung-2026-11-15-0900.fxb'];
    const sheet = await openExportSheet(deps);
    await fireEvent.press(sheet.getByText('Lokal speichern'));
    expect(await screen.findByText('Gespeichert: FuxPost-Sicherung-2026-11-15-0900 (2).fxb (Ordner: save-folder)')).toBeTruthy();
    expect(deps.output.savedFiles.map((x) => x.name)).toEqual(['FuxPost-Sicherung-2026-11-15-0900 (2).fxb']);
    expect(deps.output.savedFiles[0]?.mime).toBe('application/octet-stream');
    expect(screen.queryByTestId('sheet-backupPassword')).toBeNull();
  });
  it('export_cancel_shows_nothing', async () => {
    const deps = await seededDeps({ letters: [makeLetter()], senders: [makeSender()] });
    deps.picker.saveFolder = null;
    const sheet = await openExportSheet(deps);
    await fireEvent.press(sheet.getByText('Lokal speichern'));
    await new Promise((r) => setTimeout(r, 30));
    expect(screen.queryByText(/Gespeichert:/)).toBeNull();
    expect(screen.queryByText('Sicherungsdatei ist fertig')).toBeNull();
    expect(deps.output.savedFiles).toEqual([]);
    expect(screen.getByTestId('sheet-backupPassword')).toBeTruthy();
    expect(screen.queryByTestId('progress-dialog')).toBeNull();
  });
  it('setup_failure_shown_not_success', async () => {
    const deps = await seededDeps({ letters: [makeLetter()], senders: [makeSender()] });
    deps.cloud.upload = async () => { throw new Error('Google Drive ist voll.'); };
    const p = await openProfile(deps);
    await fireEvent.press(p.getByText('Automatische Sicherung einrichten'));
    const sheet = within(await screen.findByTestId('sheet-backupPassword'));
    await fireEvent.changeText(sheet.getByLabelText('PIN'), PASSWORD);
    await fireEvent.changeText(sheet.getByLabelText('PIN wiederholen'), PASSWORD);
    await fireEvent.press(sheet.getByText('Sicherung einschalten'));
    expect(await sheet.findByText('Google Drive ist voll.')).toBeTruthy();
    expect(screen.queryByText('Sicherung ist eingeschaltet')).toBeNull();
  });
  it('target_warning_before_replacing_an_existing_backup', async () => {
    const old = await depsWithBackup();
    const deps = await seededDeps();
    deps.cloud.files = old.deps.cloud.files;
    const p = await openProfile(deps);
    await fireEvent.press(p.getByText('Automatische Sicherung einrichten'));
    expect(await p.findByText(/Am Ziel liegt schon eine Sicherung \(Google Drive\)/)).toBeTruthy();
    expect(screen.queryByTestId('sheet-backupPassword')).toBeNull();
    await fireEvent.press(p.getByText('Abbrechen'));
    expect(p.queryByText(/Am Ziel liegt schon eine Sicherung/)).toBeNull();
    expect(screen.queryByTestId('sheet-backupPassword')).toBeNull();
    await fireEvent.press(p.getByText('Automatische Sicherung einrichten'));
    await fireEvent.press(await p.findByText('Ersetzen'));
    expect(await screen.findByTestId('sheet-backupPassword')).toBeTruthy();
  });
  it('shows a cancelled Google sign-in', async () => {
    const deps = await seededDeps();
    deps.cloud.cancelSignIn = true;
    const p = await openProfile(deps);
    await fireEvent.press(p.getByText('Automatische Sicherung einrichten'));
    expect(await screen.findByText('Anmeldung bei Google abgebrochen.')).toBeTruthy();
    expect(screen.queryByTestId('sheet-backupPassword')).toBeNull();
  });
  it('explains DEVELOPER_ERROR in plain words', async () => {
    const deps = await seededDeps();
    deps.cloud.signIn = async () => { throw new UserError('backup.developerError'); };
    const p = await openProfile(deps);
    await fireEvent.press(p.getByText('Automatische Sicherung einrichten'));
    expect(await screen.findByText(/app\.fuxpost mit dem SHA-1/)).toBeTruthy();
    expect(screen.queryByTestId('sheet-backupPassword')).toBeNull();
  });
  it('explains access_denied (Google project in test mode) with the way out', async () => {
    const deps = await seededDeps();
    deps.cloud.signIn = async () => { throw new UserError('backup.accessDenied'); };
    const p = await openProfile(deps);
    await fireEvent.press(p.getByText('Automatische Sicherung einrichten'));
    expect(await screen.findByText(/Testnutzer/)).toBeTruthy();
    expect(screen.getByText(/docs\/google-backup-setup\.md/)).toBeTruthy();
    expect(screen.queryByTestId('sheet-backupPassword')).toBeNull();
  });
  it('backs up on request and shows the last error', async () => {
    const { deps } = await depsWithBackup();
    const p = await openProfile(deps);
    deps.cloud.error = new Error('Google Drive ist voll.');
    await fireEvent.press(p.getByText('Jetzt sichern'));
    expect(await screen.findByText('Fehler: Google Drive ist voll.')).toBeTruthy();
    deps.cloud.error = null;
    await fireEvent.press(p.getByText('Jetzt sichern'));
    expect(await screen.findByText('Gesichert')).toBeTruthy();
    expect(screen.queryByText('Fehler: Google Drive ist voll.')).toBeNull();
  });
  it('switches the backup off', async () => {
    const { deps } = await depsWithBackup();
    const p = await openProfile(deps);
    await fireEvent(p.getByLabelText('Automatische Sicherung'), 'valueChange', false);
    await waitFor(async () => expect((await deps.repo.getSettings()).backup.enabled).toBe(false));
    expect(deps.backupKey.key).toBeNull();
    expect(await screen.findByText('Automatische Sicherung einrichten')).toBeTruthy();
  });
});

describe('restore during onboarding', () => {
  it('rejects a wrong password inline and restores with the right one', async () => {
    const old = await depsWithBackup();
    await old.deps.repo.saveSender(makeSender());
    await old.deps.repo.saveLetter(makeLetter());
    await setupBackup(old.deps, { provider: 'google' }, PASSWORD);

    const phone = await createTestDependencies();
    phone.cloud.files = old.deps.cloud.files;
    await renderApp(phone);
    await fireEvent.press(await screen.findByText('Backup wiederherstellen'));
    await fireEvent.changeText(await screen.findByLabelText('PIN'), '9999');
    await fireEvent.press(screen.getByText('Wiederherstellen'));
    expect(await screen.findByText('Der PIN passt nicht zu dieser Sicherung.')).toBeTruthy();
    await fireEvent.changeText(await screen.findByLabelText('PIN'), old.code);
    await fireEvent.press(screen.getByText('Wiederherstellen'));
    expect(await screen.findByText('Heute zu tun')).toBeTruthy();
    expect(await screen.findByText('1 Brief wiederhergestellt')).toBeTruthy();
    expect(await phone.repo.listLetters()).toHaveLength(1);
  });
});
