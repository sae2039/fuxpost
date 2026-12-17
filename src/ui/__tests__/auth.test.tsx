/** @file auth.test.tsx — Sign-in page: only Google, language button, restore link, new account with name prefill, restore on a new phone. */
import { screen, fireEvent, waitFor, within } from '@testing-library/react-native';
import { renderApp, seededDeps } from '../testing/renderApp';
import { createTestDependencies } from '../../state/testing/testAppDeps';
import { setupBackup, exportBackup } from '../../services/backupService';
import { makeLetter, makeSender } from '../../domain/__tests__/fixtures';

const PASSWORD = '1234';

describe('sign-in page', () => {
  it('shows_only_google_and_the_restore_link', async () => {
    await renderApp(await createTestDependencies());
    expect(await screen.findByText('Willkommen bei Fuxpost')).toBeTruthy();
    expect(screen.getByLabelText('Mit Google anmelden')).toBeTruthy();
    expect(screen.getByText('Backup wiederherstellen')).toBeTruthy();
    expect(screen.queryByLabelText('E-Mail')).toBeNull();
    expect(screen.queryByText('Registrieren')).toBeNull();
    expect(screen.queryByText('Microsoft', { exact: false })).toBeNull();
  });
  it('switches_the_whole_page_with_the_language_button', async () => {
    await renderApp(await createTestDependencies());
    await fireEvent.press(await screen.findByLabelText('Sprache wählen'));
    await fireEvent.press(await screen.findByText('English'));
    await fireEvent.press(screen.getByLabelText('Close'));
    expect(await screen.findByText('Welcome to Fuxpost')).toBeTruthy();
    expect(screen.getByLabelText('Sign in with Google')).toBeTruthy();
  });
  it('opens_the_restore_page_with_the_link_and_goes_back', async () => {
    await renderApp(await createTestDependencies());
    await fireEvent.press(await screen.findByText('Backup wiederherstellen'));
    expect(await screen.findByTestId('screen-restore')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Zurück'));
    expect(await screen.findByTestId('screen-auth')).toBeTruthy();
  });
});

describe('Google', () => {
  it('asks a new account for a backup password, then starts the setup with the backup on', async () => {
    const deps = await createTestDependencies();
    await renderApp(deps);
    await fireEvent.press(await screen.findByText('Mit Google anmelden'));
    expect(await screen.findByText('PIN festlegen')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('PIN'), PASSWORD);
    await fireEvent.changeText(screen.getByLabelText('PIN wiederholen'), PASSWORD);
    await fireEvent.press(screen.getByText('Weiter'));
    expect(await screen.findByText('Wie heißt du?')).toBeTruthy();
    expect(screen.getByLabelText('Vorname').props.value).toBe('Ali');
    expect(screen.getByLabelText('Nachname').props.value).toBe('Eskandary');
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
    await fireEvent.changeText(screen.getByLabelText('PIN'), PASSWORD);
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
    const bytes = old.files.contents.get((await exportBackup(old, PASSWORD)).path) as Uint8Array;
    const phone = await createTestDependencies();
    phone.picker.backupFile = { name: 'FuxPost-Sicherung-2026-11-15-0900.fxb', bytes };
    await renderApp(phone);
    await fireEvent.press(await screen.findByText('Backup wiederherstellen'));
    const page = within(await screen.findByTestId('screen-restore'));
    await fireEvent.press(page.getByText('Datei'));
    await fireEvent.changeText(page.getByLabelText('PIN'), PASSWORD);
    await fireEvent.press(page.getByText('Wiederherstellen'));
    expect(await page.findByText('Bitte erst Ordner, Datei oder WebDAV-Angaben wählen.')).toBeTruthy();
    await fireEvent.press(page.getByText('Sicherungsdatei wählen'));
    await fireEvent.press(page.getByText('Wiederherstellen'));
    expect(await screen.findByText('Heute zu tun')).toBeTruthy();
    expect(await phone.repo.listLetters()).toHaveLength(1);
  });
});

describe('restore: only real backup files, offline ways, forgotten PIN', () => {
  /** Old phone with one letter; returns its exported file. */
  const exportedFile = async () => {
    const old = await seededDeps();
    await old.repo.saveSender(makeSender());
    await old.repo.saveLetter(makeLetter());
    const name = (await exportBackup(old, PASSWORD)).path;
    return { old, bytes: old.files.contents.get(name) as Uint8Array };
  };
  /** Opens the restore page on a fresh phone. */
  const openRestore = async (phone: Awaited<ReturnType<typeof createTestDependencies>>) => {
    await renderApp(phone);
    await fireEvent.press(await screen.findByText('Backup wiederherstellen'));
    return within(await screen.findByTestId('screen-restore'));
  };

  it('file_pick_rejects_non_bundle_and_forgets_the_earlier_choice', async () => {
    const { bytes } = await exportedFile();
    const phone = await createTestDependencies();
    const page = await openRestore(phone);
    await fireEvent.press(page.getByText('Datei'));
    phone.picker.backupFile = { name: 'FuxPost-Sicherung-2026-11-15-0900.fxb', bytes };
    await fireEvent.press(page.getByText('Sicherungsdatei wählen'));
    expect(await page.findByText('Datei ist gewählt')).toBeTruthy();
    phone.picker.backupFile = { name: 'Urlaub.jpg', bytes };
    await fireEvent.press(page.getByText('Datei ist gewählt'));
    expect(await page.findByText('Das ist keine Fuxpost-Sicherungsdatei.')).toBeTruthy();
    expect(page.getByText('Sicherungsdatei wählen')).toBeTruthy();
    await fireEvent.changeText(page.getByLabelText('PIN'), PASSWORD);
    await fireEvent.press(page.getByText('Wiederherstellen'));
    expect(await page.findByText('Bitte erst Ordner, Datei oder WebDAV-Angaben wählen.')).toBeTruthy();
    expect(await phone.repo.listLetters()).toHaveLength(0);
    phone.picker.backupFile = { name: 'kaputt.fxb', bytes: new Uint8Array([1, 2, 3]) };
    await fireEvent.press(page.getByText('Sicherungsdatei wählen'));
    expect(await page.findByText('Das ist keine Fuxpost-Sicherungsdatei.')).toBeTruthy();
  });
  it('restore_screen_offline_shows_file_and_local_copy', async () => {
    const old = await seededDeps();
    await old.repo.saveSender(makeSender());
    await old.repo.saveLetter(makeLetter());
    await setupBackup(old, { provider: 'google' }, PASSWORD);
    const phone = await createTestDependencies();
    phone.network.online = false;
    phone.mirror.files = new Map(old.mirror.files);
    const page = await openRestore(phone);
    expect(page.getByText('Datei')).toBeTruthy();
    await fireEvent.press(await page.findByText('Kopie auf diesem Handy'));
    await fireEvent.changeText(page.getByLabelText('PIN'), PASSWORD);
    await fireEvent.press(page.getByText('Wiederherstellen'));
    expect(await screen.findByText('Heute zu tun')).toBeTruthy();
    expect(await phone.repo.listLetters()).toHaveLength(1);
  });
  it('forgot_pin_link_only_for_cloud_ways_and_names_the_target', async () => {
    const phone = await createTestDependencies();
    const page = await openRestore(phone);
    expect(page.getByText('PIN vergessen?')).toBeTruthy();
    await fireEvent.press(page.getByText('Datei'));
    expect(page.queryByText('PIN vergessen?')).toBeNull();
    await fireEvent.press(page.getByText('WebDAV'));
    await fireEvent.press(page.getByText('PIN vergessen?'));
    expect(await screen.findByText('Betroffene Sicherung: WebDAV')).toBeTruthy();
  });
});
