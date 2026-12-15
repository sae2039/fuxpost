/** @file deleteAccount.test.tsx — "Konto löschen": warning, confirmation with finger, Face ID or PIN, and nothing deleted without it. */
import { screen, fireEvent, waitFor, within } from '@testing-library/react-native';
import { renderApp, seededDeps } from '../testing/renderApp';
import { makeLetter, makeSender } from '../../domain/__tests__/fixtures';
import { setupLock } from '../../services/keyService';

/** Signed-in phone with a Google account and one letter; opens the profile tab "Konto". */
const openAccount = async (setup?: (deps: Awaited<ReturnType<typeof seededDeps>>) => Promise<void>) => {
  const deps = await seededDeps({ letters: [makeLetter()], senders: [makeSender()] });
  await deps.account.set({ email: 'ali@example.com', provider: 'google', hash: null, salt: null });
  await setup?.(deps);
  await renderApp(deps);
  await fireEvent.press(await screen.findByLabelText('Profil'));
  return { deps, p: within(await screen.findByTestId('screen-profile')) };
};

describe('K1 K2 account deletion', () => {
  it('warning_text', async () => {
    const { p } = await openAccount();
    await fireEvent.press(p.getByText('Konto löschen'));
    expect(await p.findByText(/für immer gelöscht/)).toBeTruthy();
    expect(p.getByText(/in der Cloud/)).toBeTruthy();
  });
  it('cancel_keeps_data', async () => {
    const { deps, p } = await openAccount();
    await fireEvent.press(p.getByText('Konto löschen'));
    await fireEvent.press(await p.findByText('Abbrechen'));
    expect(p.queryByText(/für immer gelöscht/)).toBeNull();
    expect(await deps.repo.listLetters()).toHaveLength(1);
  });
  it('confirm_with_biometrics_deletes', async () => {
    const { deps, p } = await openAccount(async (d) => { d.biometrics.succeeds = true; });
    await fireEvent.press(p.getByText('Konto löschen'));
    await fireEvent.press(await p.findByText('Für immer löschen'));
    expect(await screen.findByText('Willkommen bei Fuxpost')).toBeTruthy();
    expect(await deps.repo.listLetters()).toEqual([]);
    expect(deps.account.account).toBeNull();
  });
  it('biometrics_denied_nothing_deleted', async () => {
    const { deps, p } = await openAccount(async (d) => { d.biometrics.succeeds = false; });
    await fireEvent.press(p.getByText('Konto löschen'));
    await fireEvent.press(await p.findByText('Für immer löschen'));
    await waitFor(() => expect(deps.biometrics.succeeds).toBe(false));
    expect(await deps.repo.listLetters()).toHaveLength(1);
    expect(deps.account.account).not.toBeNull();
  });
  it('confirm_with_pin_deletes', async () => {
    const { deps, p } = await openAccount(async (d) => {
      d.biometrics.available = false;
      await setupLock(d, '1234', d.dataKey);
    });
    await fireEvent.press(p.getByText('Konto löschen'));
    await fireEvent.press(await p.findByText('Für immer löschen'));
    await fireEvent.changeText(await p.findByLabelText('PIN eingeben'), '0000');
    await fireEvent.press(p.getByText('Bestätigen'));
    expect(await deps.repo.listLetters()).toHaveLength(1);
    await fireEvent.changeText(p.getByLabelText('PIN eingeben'), '1234');
    await fireEvent.press(p.getByText('Bestätigen'));
    expect(await screen.findByText('Willkommen bei Fuxpost')).toBeTruthy();
    expect(await deps.repo.listLetters()).toEqual([]);
  });
  it('old_wipe_button_gone_when_an_account_exists', async () => {
    const { p } = await openAccount();
    await fireEvent.press(await screen.findByLabelText('Schutz'));
    expect(p.queryByText('Alle Daten löschen')).toBeNull();
  });
});
