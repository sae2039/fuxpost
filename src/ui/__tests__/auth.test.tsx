/** @file auth.test.tsx — Sign-in page: e-mail registration and sign-in, errors, Google, restore on a new phone, sign-out. */
import { screen, fireEvent, waitFor, within } from '@testing-library/react-native';
import { renderApp, seededDeps } from '../testing/renderApp';
import { createTestDependencies } from '../../state/testing/testAppDeps';
import { setupBackup, exportBackup } from '../../services/backupService';
import { makeLetter, makeSender } from '../../domain/__tests__/fixtures';

const PASSWORD = 'geheim123';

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
