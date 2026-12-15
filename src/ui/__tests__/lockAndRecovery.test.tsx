/** @file lockAndRecovery.test.tsx — Recovery key after the PIN setup, "PIN vergessen?" with the 24 words, the 30-second wait after five wrong PINs. */
import { screen, fireEvent, waitFor, within } from '@testing-library/react-native';
import { renderApp, seededDeps } from '../testing/renderApp';
import { setupLock } from '../../services/keyService';
import { createAppStore } from '../../state/appStore';

/** Phone with the lock on, PIN 1234 and the lock keys in place. */
const lockedPhone = async () => {
  const deps = await seededDeps({ settings: { lockEnabled: true, pinSalt: 's', pinHash: 'sha(s:1234)' } });
  deps.biometrics.succeeds = false;
  const lock = await setupLock(deps, '1234', deps.dataKey);
  return { deps, words: lock.recoveryWords };
};

const typePin = async (pin: string) => {
  for (const d of pin.split('')) await fireEvent.press(screen.getByLabelText(`Ziffer ${d}`));
};

describe('PIN recovery', () => {
  it('recovery_key_shown_once', async () => {
    const deps = await seededDeps({ settings: { lockEnabled: false } });
    await renderApp(deps);
    await fireEvent.press(await screen.findByLabelText('Profil'));
    await fireEvent.press(await screen.findByLabelText('Schutz'));
    const p = within(await screen.findByTestId('screen-profile'));
    await fireEvent(p.getByLabelText('App-Sperre'), 'valueChange', true);
    await fireEvent.changeText(await p.findByLabelText('Neue PIN'), '1234');
    await fireEvent.changeText(p.getByLabelText('PIN wiederholen'), '1234');
    await fireEvent.press(p.getByText('PIN speichern'));
    expect(await screen.findByText('Dein Wiederherstellungsschlüssel')).toBeTruthy();
    expect(screen.getAllByTestId('recovery-word')).toHaveLength(24);
    await fireEvent.press(screen.getByText('Weiter'));
    expect(screen.getByText('Dein Wiederherstellungsschlüssel')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Ich habe sie gesichert'));
    await fireEvent.press(screen.getByText('Weiter'));
    await waitFor(() => expect(screen.queryByText('Dein Wiederherstellungsschlüssel')).toBeNull());
  });
  it('forgot_pin_with_words', async () => {
    const { deps, words } = await lockedPhone();
    await renderApp(deps);
    await fireEvent.press(await screen.findByText('PIN vergessen?'));
    await fireEvent.changeText(screen.getByLabelText('24 Wörter oder Sicherungspasswort'), words.join(' '));
    await fireEvent.changeText(screen.getByLabelText('Neue PIN (4 Ziffern)'), '4321');
    await fireEvent.press(screen.getByText('PIN setzen'));
    expect(await screen.findByText('Dein Wiederherstellungsschlüssel')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Ich habe sie gesichert'));
    await fireEvent.press(screen.getByText('Weiter'));
    expect(await screen.findByText('Heute zu tun')).toBeTruthy();
    const store = createAppStore(deps);
    await store.getState().load();
    expect(await store.getState().unlockWithPin('1234')).toBe(false);
    expect(await store.getState().unlockWithPin('4321')).toBe(true);
  });
  it('wrong_words_error', async () => {
    const { deps, words } = await lockedPhone();
    await renderApp(deps);
    await fireEvent.press(await screen.findByText('PIN vergessen?'));
    await fireEvent.changeText(screen.getByLabelText('24 Wörter oder Sicherungspasswort'), [...words.slice(1), 'zzzzzz'].join(' '));
    await fireEvent.changeText(screen.getByLabelText('Neue PIN (4 Ziffern)'), '4321');
    await fireEvent.press(screen.getByText('PIN setzen'));
    expect(await screen.findByText(/Wiederherstellungsschlüssel ist ungültig/)).toBeTruthy();
    expect(screen.queryByText('Heute zu tun')).toBeNull();
  });
  it('five_wrong_pins_message', async () => {
    const { deps } = await lockedPhone();
    await renderApp(deps);
    await screen.findByText('Fuxpost ist gesperrt');
    for (let i = 0; i < 5; i += 1) {
      await typePin('0000');
      await waitFor(() => expect((deps.dataKeyStore.value?.attempts ?? 0) + (deps.dataKeyStore.value?.lockedUntil ? 5 : 0)).toBe(i + 1), { timeout: 20000 });
    }
    expect(await screen.findByText('Zu viele Versuche. Bitte warte 30 Sekunden.')).toBeTruthy();
    await typePin('1234');
    expect(screen.queryByText('Heute zu tun')).toBeNull();
  });
});
