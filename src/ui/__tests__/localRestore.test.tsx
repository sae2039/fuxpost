/** @file localRestore.test.tsx — After a reinstall the app finds the local backup first (A5) and otherwise offers the cloud sign-in (A6). */
import { screen, fireEvent } from '@testing-library/react-native';
import { renderApp } from '../testing/renderApp';
import { createTestDependencies } from '../../state/testing/testAppDeps';
import { setupBackup } from '../../services/backupService';
import { makeLetter, makeSender } from '../../domain/__tests__/fixtures';

/** Old phone with one letter and a backup; returns its mirror files. */
const oldPhoneMirror = async () => {
  const old = await createTestDependencies();
  await old.repo.saveSettings({ ...(await old.repo.getSettings()), signedIn: true, onboardingDone: true });
  await old.repo.saveSender(makeSender());
  await old.repo.saveLetter(makeLetter());
  await setupBackup(old, { provider: 'google' }, 'geheim123');
  return old.mirror.files;
};

describe('A5 A6 reinstall', () => {
  it('local_backup_found_and_restored_with_password', async () => {
    const fresh = await createTestDependencies();
    fresh.mirror.files = new Map(await oldPhoneMirror());
    await renderApp(fresh);
    expect(await screen.findByTestId('screen-local-restore')).toBeTruthy();
    expect(screen.queryByTestId('screen-auth')).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('24 Wörter oder Sicherungspasswort'), 'geheim123');
    await fireEvent.press(screen.getByText('Wiederherstellen'));
    expect(await screen.findByText('Heute zu tun')).toBeTruthy();
    expect(await fresh.repo.listLetters()).toHaveLength(1);
  });
  it('wrong_password_keeps_the_page_with_an_error', async () => {
    const fresh = await createTestDependencies();
    fresh.mirror.files = new Map(await oldPhoneMirror());
    await renderApp(fresh);
    await fireEvent.changeText(await screen.findByLabelText('24 Wörter oder Sicherungspasswort'), 'falsch1234');
    await fireEvent.press(screen.getByText('Wiederherstellen'));
    expect(await screen.findByText('Das Sicherungspasswort passt nicht zu dieser Sicherung.')).toBeTruthy();
    expect(await fresh.repo.listLetters()).toHaveLength(0);
  });
  it('without_local_data_the_cloud_sign_in_shows', async () => {
    await renderApp(await createTestDependencies());
    expect(await screen.findByTestId('screen-auth')).toBeTruthy();
    expect(screen.queryByTestId('screen-local-restore')).toBeNull();
  });
  it('skip_goes_to_the_sign_in', async () => {
    const fresh = await createTestDependencies();
    fresh.mirror.files = new Map(await oldPhoneMirror());
    await renderApp(fresh);
    await fireEvent.press(await screen.findByText('Abbrechen'));
    expect(await screen.findByTestId('screen-auth')).toBeTruthy();
  });
});
