/** @file pinFlow.test.tsx — One backup PIN: sign-in without PIN or words, PIN for a new account, PIN question for an existing backup, archive animation while restoring, forgotten PIN (with and without local data). */
import { screen, fireEvent, waitFor } from '@testing-library/react-native';
import { renderApp, seededDeps } from '../testing/renderApp';
import { createTestDependencies } from '../../state/testing/testAppDeps';
import { setupBackup, restoreBackup } from '../../services/backupService';
import { WrongBackupPassword } from '../../domain/backupCrypto';
import { makeLetter, makeSender } from '../../domain/__tests__/fixtures';

const PIN = '1234';

/** Phone that already made a backup with one letter. */
const oldPhone = async () => {
  const old = await seededDeps();
  await old.repo.saveSender(makeSender());
  await old.repo.saveLetter(makeLetter());
  await setupBackup(old, { provider: 'google' }, PIN);
  return old;
};

/** New phone that sees the old phone's Google Drive. */
const newPhoneWithCloud = async () => {
  const old = await oldPhone();
  const phone = await createTestDependencies();
  phone.cloud.files = old.cloud.files;
  return { old, phone };
};

/**
 * Types a PIN into the two fields.
 * @param pin First entry. @param repeat Second entry.
 */
const typeTwice = async (pin: string, repeat: string) => {
  await fireEvent.changeText(await screen.findByLabelText('PIN'), pin);
  await fireEvent.changeText(screen.getByLabelText('PIN wiederholen'), repeat);
};

describe('S1 first start', () => {
  it('shows_google_first_without_digit_pad_words_or_pin_field', async () => {
    await renderApp(await createTestDependencies());
    expect(await screen.findByText('Willkommen bei Fuxpost')).toBeTruthy();
    expect(screen.queryByLabelText('Ziffer 1')).toBeNull();
    expect(screen.queryByTestId('recovery-word')).toBeNull();
    expect(screen.queryByLabelText('PIN')).toBeNull();
  });
});

describe('K2 new Google account', () => {
  it('asks_for_the_pin_twice_and_goes_on_to_the_setup', async () => {
    const deps = await createTestDependencies();
    await renderApp(deps);
    await fireEvent.press(await screen.findByText('Mit Google anmelden'));
    expect(await screen.findByText('PIN festlegen')).toBeTruthy();
    await typeTwice('12', '12');
    await fireEvent.press(screen.getByText('Weiter'));
    expect(await screen.findByText('Der PIN muss aus genau 4 Ziffern bestehen.')).toBeTruthy();
    await typeTwice('1234', '1243');
    await fireEvent.press(screen.getByText('Weiter'));
    expect(await screen.findByText('Die PINs stimmen nicht überein.')).toBeTruthy();
    await typeTwice('1234', '1234');
    await fireEvent.press(screen.getByText('Weiter'));
    expect(await screen.findByText('Wie heißt du?')).toBeTruthy();
    expect((await deps.repo.getSettings()).backup.enabled).toBe(true);
  });
});

describe('K1 S2 existing backup', () => {
  it('asks_for_the_pin_and_shows_the_archive_search_while_restoring', async () => {
    const { phone } = await newPhoneWithCloud();
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    const download = phone.cloud.download.bind(phone.cloud);
    phone.cloud.download = async (name: string) => { await gate; return download(name); };
    await renderApp(phone);
    await fireEvent.press(await screen.findByText('Mit Google anmelden'));
    expect(await screen.findByText(/liegt eine Fuxpost-Sicherung/)).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('PIN'), PIN);
    await fireEvent.press(screen.getByText('Wiederherstellen'));
    expect(await screen.findByTestId('screen-archive-search')).toBeTruthy();
    expect(screen.queryByTestId('recovery-word')).toBeNull();
    release();
    expect(await screen.findByText('Heute zu tun')).toBeTruthy();
    expect(await phone.repo.listLetters()).toHaveLength(1);
  });
  it('a_wrong_pin_shows_an_error_and_changes_nothing', async () => {
    const { phone } = await newPhoneWithCloud();
    await renderApp(phone);
    await fireEvent.press(await screen.findByText('Mit Google anmelden'));
    await fireEvent.changeText(await screen.findByLabelText('PIN'), '9999');
    await fireEvent.press(screen.getByText('Wiederherstellen'));
    expect(await screen.findByText('Der PIN passt nicht zu dieser Sicherung.')).toBeTruthy();
    expect(await phone.repo.listLetters()).toEqual([]);
  });
});

describe('A3 local backup only', () => {
  it('asks_the_same_pin_question_and_restores_from_the_mirror', async () => {
    const old = await oldPhone();
    const phone = await createTestDependencies();
    phone.mirror.files = new Map(old.mirror.files);
    await renderApp(phone);
    await fireEvent.press(await screen.findByText('Mit Google anmelden'));
    await fireEvent.changeText(await screen.findByLabelText('PIN'), PIN);
    await fireEvent.press(screen.getByText('Wiederherstellen'));
    expect(await screen.findByText('Heute zu tun')).toBeTruthy();
    expect(await phone.repo.listLetters()).toHaveLength(1);
  });
});

describe('K3 forgotten PIN with local data', () => {
  /** Signed-out phone that still holds its data and its backup. */
  const signedOutPhone = async () => {
    const deps = await oldPhone();
    await deps.account.set({ email: 'ali@example.com', provider: 'google', hash: null, salt: null });
    await deps.repo.saveSettings({ ...(await deps.repo.getSettings()), signedIn: false });
    return deps;
  };
  const openForgot = async () => {
    await fireEvent.press(await screen.findByText('Backup wiederherstellen'));
    await fireEvent.press(await screen.findByText('PIN vergessen?'));
  };
  it('stays_when_the_system_confirmation_is_refused', async () => {
    const deps = await signedOutPhone();
    deps.biometrics.succeeds = false;
    await renderApp(deps);
    await openForgot();
    await typeTwice('4321', '4321');
    await fireEvent.press(screen.getByText('PIN neu setzen'));
    expect(await screen.findByText('Nicht bestätigt. Der PIN wurde nicht geändert.')).toBeTruthy();
    const probe = await createTestDependencies();
    probe.cloud.files = deps.cloud.files;
    expect(await restoreBackup(probe, { provider: 'google' }, PIN)).toEqual({ letters: 1 });
  });
  it('sets_a_new_pin_and_keeps_the_data_after_the_confirmation', async () => {
    const deps = await signedOutPhone();
    deps.biometrics.succeeds = true;
    await renderApp(deps);
    await openForgot();
    await typeTwice('4321', '4321');
    await fireEvent.press(screen.getByText('PIN neu setzen'));
    await waitFor(async () => {
      const probe = await createTestDependencies();
      probe.cloud.files = deps.cloud.files;
      expect(await restoreBackup(probe, { provider: 'google' }, '4321')).toEqual({ letters: 1 });
    });
    expect(await screen.findByText('Heute zu tun')).toBeTruthy();
    expect(await deps.repo.listLetters()).toHaveLength(1);
  });
});

describe('K4 forgotten PIN on a new phone', () => {
  it('warns_deletes_the_old_backup_and_starts_fresh_with_a_new_pin', async () => {
    const { phone } = await newPhoneWithCloud();
    await renderApp(phone);
    await fireEvent.press(await screen.findByText('Mit Google anmelden'));
    await fireEvent.press(await screen.findByText('PIN vergessen?'));
    expect(await screen.findByText(/nicht wiederhergestellt/)).toBeTruthy();
    await fireEvent.press(screen.getByText('Sicherung löschen'));
    await typeTwice('4321', '4321');
    await fireEvent.press(screen.getByText('PIN neu setzen'));
    expect(await screen.findByText('Wie heißt du?')).toBeTruthy();
    const probe = await createTestDependencies();
    probe.cloud.files = phone.cloud.files;
    await expect(restoreBackup(probe, { provider: 'google' }, PIN)).rejects.toBeInstanceOf(WrongBackupPassword);
  });
});
