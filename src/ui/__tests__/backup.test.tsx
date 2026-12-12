/** @file backup.test.tsx — Automatic Google Drive backup in the profile (set up with the 12-word code, back up now, switch off) and restore during onboarding. */
import { screen, fireEvent, waitFor, within } from '@testing-library/react-native';
import { renderApp, seededDeps } from '../testing/renderApp';
import { createTestDependencies, type TestAppDeps } from '../../state/testing/testAppDeps';
import { startBackupSetup, confirmBackupSetup } from '../../services/backupService';
import { makeLetter, makeSender } from '../../domain/__tests__/fixtures';
import { UserError } from '../../domain/userError';

/**
 * Starts the app and opens the profile tab.
 * @param deps Test dependencies.
 */
const openProfile = async (deps: TestAppDeps) => {
  await renderApp(deps);
  await fireEvent.press(await screen.findByLabelText('Profil'));
  return within(await screen.findByTestId('screen-profile'));
};

/** Onboarded phone with the backup already on. */
const depsWithBackup = async () => {
  const deps = await seededDeps();
  const setup = await startBackupSetup(deps);
  await confirmBackupSetup(deps, setup);
  return { deps, code: setup.code };
};

describe('backup in the profile', () => {
  it('sets up the backup only after the 12 words were confirmed', async () => {
    const deps = await seededDeps();
    const p = await openProfile(deps);
    expect(p.getByText(/Ohne Sicherung sind deine Briefe weg/)).toBeTruthy();
    await fireEvent.press(p.getByText('Automatische Sicherung einrichten'));
    const sheet = within(await screen.findByTestId('sheet-backupCode'));
    expect(sheet.getByText('ali@example.com')).toBeTruthy();
    for (let i = 1; i <= 12; i += 1) expect(sheet.getByLabelText(`Wort ${i}`)).toBeTruthy();
    expect(sheet.getByLabelText('Sicherung einschalten').props.accessibilityState?.disabled).toBe(true);
    await fireEvent.press(sheet.getByRole('checkbox'));
    await fireEvent.press(sheet.getByLabelText('Sicherung einschalten'));
    await waitFor(async () => expect((await deps.repo.getSettings()).backup.enabled).toBe(true));
    expect(deps.cloud.files.has('snapshot.fxb')).toBe(true);
    expect(await screen.findByText('Letzte Sicherung: 15.11.2026, 09:00')).toBeTruthy();
    expect(screen.getByText('Google-Konto: ali@example.com')).toBeTruthy();
  });
  it('warns that an existing backup will be replaced', async () => {
    const old = await depsWithBackup();
    const deps = await seededDeps();
    deps.cloud.files = old.deps.cloud.files;
    const p = await openProfile(deps);
    await fireEvent.press(p.getByText('Automatische Sicherung einrichten'));
    expect(await screen.findByText(/gibt es schon eine Fuxpost-Sicherung/)).toBeTruthy();
  });
  it('shows a cancelled Google sign-in', async () => {
    const deps = await seededDeps();
    deps.cloud.cancelSignIn = true;
    const p = await openProfile(deps);
    await fireEvent.press(p.getByText('Automatische Sicherung einrichten'));
    expect(await screen.findByText('Anmeldung bei Google abgebrochen.')).toBeTruthy();
    expect(screen.queryByTestId('sheet-backupCode')).toBeNull();
  });
  it('explains DEVELOPER_ERROR in plain words', async () => {
    const deps = await seededDeps();
    deps.cloud.signIn = async () => { throw new UserError('backup.developerError'); };
    const p = await openProfile(deps);
    await fireEvent.press(p.getByText('Automatische Sicherung einrichten'));
    expect(await screen.findByText(/app\.fuxpost mit dem SHA-1/)).toBeTruthy();
    expect(screen.queryByTestId('sheet-backupCode')).toBeNull();
  });
  it('explains access_denied (Google project in test mode) with the way out', async () => {
    const deps = await seededDeps();
    deps.cloud.signIn = async () => { throw new UserError('backup.accessDenied'); };
    const p = await openProfile(deps);
    await fireEvent.press(p.getByText('Automatische Sicherung einrichten'));
    expect(await screen.findByText(/Testnutzer/)).toBeTruthy();
    expect(screen.getByText(/docs\/google-backup-setup\.md/)).toBeTruthy();
    expect(screen.queryByTestId('sheet-backupCode')).toBeNull();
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
  it('rejects a wrong code inline and restores with the right one', async () => {
    const old = await depsWithBackup();
    await old.deps.repo.saveSender(makeSender());
    await old.deps.repo.saveLetter(makeLetter());
    await confirmBackupSetup(old.deps, { code: old.code, account: 'ali@example.com', existingBackup: true });

    const phone = await createTestDependencies();
    phone.cloud.files = old.deps.cloud.files;
    await renderApp(phone);
    await fireEvent.press(await screen.findByText('Aus Sicherung wiederherstellen'));
    const field = await screen.findByLabelText('Wiederherstellungscode (12 Wörter)');
    await fireEvent.changeText(field, 'eins zwei drei');
    await fireEvent.press(screen.getByText('Wiederherstellen'));
    expect(await screen.findByText('Bitte die 12 Wörter des Wiederherstellungscodes vollständig und richtig eingeben.')).toBeTruthy();
    await fireEvent.changeText(field, old.code);
    await fireEvent.press(screen.getByText('Wiederherstellen'));
    expect(await screen.findByText('Heute zu tun')).toBeTruthy();
    expect(await screen.findByText('1 Brief wiederhergestellt')).toBeTruthy();
    expect(await phone.repo.listLetters()).toHaveLength(1);
  });
});
