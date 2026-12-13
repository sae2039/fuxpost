/** @file auth.test.tsx — Sign-in page: e-mail registration and sign-in, errors, Google, restore on a new phone, sign-out. */
import { screen, fireEvent, waitFor, within } from '@testing-library/react-native';
import { renderApp, seededDeps } from '../testing/renderApp';
import { createTestDependencies } from '../../state/testing/testAppDeps';
import { setupBackup, exportBackup } from '../../services/backupService';
import { register, signOut } from '../../services/accountService';
import { makeLetter, makeSender } from '../../domain/__tests__/fixtures';

const PASSWORD = 'geheim123';

/**
 * Fills e-mail and password on the sign-in page.
 * @param email E-mail. @param password Password.
 */
const fill = async (email: string, password: string) => {
  await fireEvent.changeText(await screen.findByLabelText('E-Mail'), email);
  await fireEvent.changeText(screen.getByLabelText('Passwort'), password);
};

describe('registering', () => {
  it('shows the errors for e-mail, short password and different repeat', async () => {
    const deps = await createTestDependencies();
    await renderApp(deps);
    await fireEvent.press(await screen.findByText('Noch kein Konto? Registrieren'));
    await fill('abc', PASSWORD);
    await fireEvent.changeText(screen.getByLabelText('Passwort wiederholen'), PASSWORD);
    await fireEvent.press(screen.getByText('Registrieren'));
    expect(await screen.findByText('Bitte eine gültige E-Mail-Adresse eingeben.')).toBeTruthy();
    await fill('a@b.de', '1234567');
    await fireEvent.changeText(screen.getByLabelText('Passwort wiederholen'), '1234567');
    await fireEvent.press(screen.getByText('Registrieren'));
    expect(await screen.findByText('Das Passwort braucht mindestens 8 Zeichen.')).toBeTruthy();
    await fill('a@b.de', PASSWORD);
    await fireEvent.changeText(screen.getByLabelText('Passwort wiederholen'), 'anders1234');
    await fireEvent.press(screen.getByText('Registrieren'));
    expect(await screen.findByText('Die Passwörter sind nicht gleich.')).toBeTruthy();
    expect(deps.account.account).toBeNull();
  });
  it('creates the account and opens the setup', async () => {
    const deps = await createTestDependencies();
    await renderApp(deps);
    await fireEvent.press(await screen.findByText('Noch kein Konto? Registrieren'));
    await fill('A@B.de', PASSWORD);
    await fireEvent.changeText(screen.getByLabelText('Passwort wiederholen'), PASSWORD);
    await fireEvent.press(screen.getByText('Registrieren'));
    expect(await screen.findByTestId('screen-setup')).toBeTruthy();
    expect(deps.account.account?.email).toBe('a@b.de');
  });
});

describe('signing in', () => {
  it('rejects a wrong password, accepts the right one and shows the app', async () => {
    const deps = await seededDeps({ settings: { signedIn: false } });
    await register(deps, 'a@b.de', PASSWORD);
    await signOut(deps);
    await renderApp(deps);
    await fill('a@b.de', 'falsch12345');
    await fireEvent.press(screen.getByText('Anmelden'));
    expect(await screen.findByText('E-Mail oder Passwort stimmen nicht.')).toBeTruthy();
    await fill('a@b.de', PASSWORD);
    await fireEvent.press(screen.getByText('Anmelden'));
    expect(await screen.findByTestId('screen-scan')).toBeTruthy();
  });
});

describe('Google', () => {
  it('asks a new account for a backup password, then starts the setup with the backup on', async () => {
    const deps = await createTestDependencies();
    await renderApp(deps);
    await fireEvent.press(await screen.findByText('Mit Google anmelden'));
    expect(await screen.findByText('Sicherungspasswort vergeben')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Sicherungspasswort'), PASSWORD);
    await fireEvent.changeText(screen.getByLabelText('Passwort wiederholen'), PASSWORD);
    await fireEvent.press(screen.getByText('Weiter'));
    expect(await screen.findByTestId('screen-setup')).toBeTruthy();
    expect((await deps.repo.getSettings()).backup).toMatchObject({ enabled: true, provider: 'google' });
  });
  it('a cancelled Google sign-in shows nothing wrong', async () => {
    const deps = await createTestDependencies();
    deps.cloud.cancelSignIn = true;
    await renderApp(deps);
    await fireEvent.press(await screen.findByText('Mit Google anmelden'));
    await waitFor(() => expect(deps.cloud.signedIn).toBe(false));
    expect(screen.queryByText('Anmeldung bei Google abgebrochen.')).toBeNull();
    expect(screen.getByTestId('screen-auth')).toBeTruthy();
  });
  it('a Google account with a backup goes to the restore with the password prompt', async () => {
    const old = await seededDeps();
    await old.repo.saveSender(makeSender());
    await old.repo.saveLetter(makeLetter());
    await setupBackup(old, { provider: 'google' }, PASSWORD);
    const phone = await createTestDependencies();
    phone.cloud.files = old.cloud.files;
    await renderApp(phone);
    await fireEvent.press(await screen.findByText('Mit Google anmelden'));
    expect(await screen.findByText(/liegt eine Fuxpost-Sicherung/)).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Sicherungspasswort'), PASSWORD);
    await fireEvent.press(screen.getByText('Wiederherstellen'));
    expect(await screen.findByText('Heute zu tun')).toBeTruthy();
    expect(await phone.repo.listLetters()).toHaveLength(1);
  });
});

describe('restore from a file', () => {
  it('restores from an exported backup file with the file password', async () => {
    const old = await seededDeps();
    await old.repo.saveSender(makeSender());
    await old.repo.saveLetter(makeLetter());
    const bytes = old.files.contents.get(await exportBackup(old, PASSWORD)) as Uint8Array;
    const phone = await createTestDependencies();
    phone.picker.backupFile = bytes;
    await renderApp(phone);
    await fireEvent.press(await screen.findByText('Aus Sicherung wiederherstellen'));
    const page = within(await screen.findByTestId('screen-restore'));
    await fireEvent.press(page.getByText('Datei'));
    await fireEvent.changeText(page.getByLabelText('Sicherungspasswort'), PASSWORD);
    await fireEvent.press(page.getByText('Wiederherstellen'));
    expect(await page.findByText('Bitte erst Ordner, Datei oder WebDAV-Angaben wählen.')).toBeTruthy();
    await fireEvent.press(page.getByText('Sicherungsdatei wählen'));
    await fireEvent.press(page.getByText('Wiederherstellen'));
    expect(await screen.findByText('Heute zu tun')).toBeTruthy();
    expect(await phone.repo.listLetters()).toHaveLength(1);
  });
});
