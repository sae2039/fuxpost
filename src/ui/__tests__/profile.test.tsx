/** @file profile.test.tsx — Profile tab (F1): profile data, signature pad, switches, app lock PIN, delete all data. */
import { translate } from '../../i18n/translate';
import '../../i18n';
import { screen, fireEvent, waitFor, within } from '@testing-library/react-native';
import { renderApp, seededDeps } from '../testing/renderApp';
import { makeLetter, makeSender } from '../../domain/__tests__/fixtures';
import { strokesToPath } from '../components/SignaturePad';

/**
 * Starts the app and opens the profile tab.
 * @param deps Test dependencies.
 */
const openProfile = async (deps: Awaited<ReturnType<typeof seededDeps>>, tab: 'Konto' | 'App' | 'KI' | 'Schutz' = 'Konto') => {
  await renderApp(deps);
  await fireEvent.press(await screen.findByLabelText('Profil'));
  await fireEvent.press(await screen.findByLabelText(tab));
  return within(await screen.findByTestId('screen-profile'));
};

describe('strokesToPath', () => {
  it('turns strokes into an SVG path', () => {
    expect(strokesToPath([[[0, 0], [10, 5]]])).toBe('M0.0 0.0 L10.0 5.0');
    expect(strokesToPath([[[1, 2]], [[3, 4], [5, 6]]])).toBe('M1.0 2.0 M3.0 4.0 L5.0 6.0');
    expect(strokesToPath([])).toBe('');
  });
});

describe('F1 profile', () => {
  it('saves the profile and keeps it after a restart', async () => {
    const deps = await seededDeps();
    const p = await openProfile(deps);
    await fireEvent.changeText(p.getByLabelText('Vorname'), 'Ali');
    await fireEvent.changeText(p.getByLabelText('Nachname'), 'E.');
    await fireEvent.changeText(p.getByLabelText('Straße und Hausnummer'), 'Musterstraße 1');
    await fireEvent.changeText(p.getByLabelText('Postleitzahl'), '40822');
    await fireEvent.changeText(p.getByLabelText('Ort'), 'Mettmann');
    await fireEvent.changeText(p.getByLabelText('E-Mail'), 'ali@example.de');
    await fireEvent.press(p.getByText('Profil speichern'));
    await waitFor(async () => expect((await deps.repo.getSettings()).profile.city).toBe('40822 Mettmann'));
    expect((await deps.repo.getSettings()).profile.name).toBe('Ali E.');
    await screen.unmount();
    const again = await openProfile(deps);
    expect(again.getByLabelText('Vorname').props.value).toBe('Ali');
    expect(again.getByLabelText('Ort').props.value).toBe('Mettmann');
  });

  it('shows an old one-line profile as separate fields', async () => {
    const deps = await seededDeps({ settings: { profile: { firstName: '', lastName: '', zip: '', place: '', name: 'Max Mustermann', street: 'A 1', city: '10115 Berlin', email: '', phone: '' } } });
    const p = await openProfile(deps);
    expect(p.getByLabelText('Vorname').props.value).toBe('Max');
    expect(p.getByLabelText('Nachname').props.value).toBe('Mustermann');
    expect(p.getByLabelText('Postleitzahl').props.value).toBe('10115');
    expect(p.getByLabelText('Ort').props.value).toBe('Berlin');
  });

  it('does not save a profile with a wrong postal code', async () => {
    const deps = await seededDeps();
    const p = await openProfile(deps);
    await fireEvent.changeText(p.getByLabelText('Vorname'), 'Ali');
    await fireEvent.changeText(p.getByLabelText('Nachname'), 'E.');
    await fireEvent.changeText(p.getByLabelText('Straße und Hausnummer'), 'Musterstraße 1');
    await fireEvent.changeText(p.getByLabelText('Postleitzahl'), '1234');
    await fireEvent.changeText(p.getByLabelText('Ort'), 'Mettmann');
    await fireEvent.press(p.getByText('Profil speichern'));
    expect(await p.findByText('Die Postleitzahl hat 5 Ziffern.')).toBeTruthy();
    expect((await deps.repo.getSettings()).profile.zip).toBe('');
  });

  it('shows the account and signs out to the sign-in page, data stay', async () => {
    const deps = await seededDeps();
    await deps.account.set({ email: 'ali@example.com', provider: 'google', hash: null, salt: null });
    const p = await openProfile(deps);
    expect(p.getByText('Angemeldet als ali@example.com')).toBeTruthy();
    await fireEvent.press(p.getByText('Abmelden'));
    expect(await screen.findByTestId('screen-auth')).toBeTruthy();
    expect((await deps.repo.getSettings()).onboardingDone).toBe(true);
  });

  it('draws, clears and stores the signature', async () => {
    const deps = await seededDeps();
    const p = await openProfile(deps);
    await fireEvent.press(p.getByText('Unterschrift zeichnen'));
    const sheet = within(await screen.findByTestId('sheet-signature'));
    const pad = sheet.getByTestId('signature-pad');
    expect(sheet.getByLabelText('Übernehmen').props.accessibilityState?.disabled).toBe(true);
    await fireEvent(pad, 'responderGrant', { nativeEvent: { locationX: 1, locationY: 2 } });
    await fireEvent(pad, 'responderMove', { nativeEvent: { locationX: 3, locationY: 4 } });
    await fireEvent.press(sheet.getByText('Löschen'));
    expect(sheet.getByLabelText('Übernehmen').props.accessibilityState?.disabled).toBe(true);
    await fireEvent(pad, 'responderGrant', { nativeEvent: { locationX: 0, locationY: 0 } });
    await fireEvent(pad, 'responderMove', { nativeEvent: { locationX: 10, locationY: 5 } });
    await fireEvent.press(sheet.getByLabelText('Übernehmen'));
    await waitFor(async () => expect((await deps.repo.getSettings()).signaturePath).toBe('M0.0 0.0 L10.0 5.0'));
  });

  it('writes every switch to the settings', async () => {
    const deps = await seededDeps();
    const p = await openProfile(deps, 'App');
    await fireEvent(p.getByLabelText('Dunkler Modus'), 'valueChange', true);
    await fireEvent(p.getByLabelText('7 Tage vorher'), 'valueChange', false);
    await fireEvent.press(p.getByLabelText('Schutz'));
    await fireEvent(p.getByLabelText('Datenschutz-Modus'), 'valueChange', false);
    await fireEvent(p.getByLabelText('Beträge auf Sperrbildschirm ausblenden'), 'valueChange', true);
    await waitFor(async () => {
      const s = await deps.repo.getSettings();
      expect(s.theme).toBe('dark');
      expect(s.defaultReminders).toEqual({ d7: false, d2: true, d0: true });
      expect(s.privacyMode).toBe(false);
      expect(s.hideAmountsOnLockScreen).toBe(true);
    });
  });

  it('explains the privacy mode with placeholders', async () => {
    const p = await openProfile(await seededDeps(), 'Schutz');
    expect(p.getByText('Name, Anschrift und sensible Nummern vor dem Senden auf dem Handy durch Platzhalter ersetzen')).toBeTruthy();
  });

  it('asks for the PIN twice when the lock is switched on without PIN', async () => {
    const deps = await seededDeps();
    const p = await openProfile(deps, 'Schutz');
    await fireEvent(p.getByLabelText('App-Sperre'), 'valueChange', true);
    await fireEvent.changeText(await p.findByLabelText('Neue PIN'), '1234');
    await fireEvent.changeText(p.getByLabelText('PIN wiederholen'), '1243');
    await fireEvent.press(p.getByText('PIN speichern'));
    expect(await p.findByText('Die PINs stimmen nicht überein.')).toBeTruthy();
    await fireEvent.changeText(p.getByLabelText('PIN wiederholen'), '1234');
    await fireEvent.press(p.getByText('PIN speichern'));
    await waitFor(async () => {
      const s = await deps.repo.getSettings();
      expect(s.lockEnabled).toBe(true);
      expect(s.pinHash).toBe('sha(salt1:1234)');
    });
  });

  it('deletes all data only after the second confirmation', async () => {
    const deps = await seededDeps({ letters: [makeLetter()], senders: [makeSender()] });
    const p = await openProfile(deps, 'Schutz');
    await fireEvent.press(p.getByText('Alle Daten löschen'));
    expect(await deps.repo.listLetters()).toHaveLength(1);
    await fireEvent.press(await p.findByText('Endgültig löschen'));
    expect(await screen.findByText('Willkommen bei Fuxpost')).toBeTruthy();
    expect(await deps.repo.listLetters()).toEqual([]);
  });
});

describe('explanation language', () => {
  it('erklaerungssprache_waehlen_app_bleibt_deutsch', async () => {
    const deps = await seededDeps();
    await renderApp(deps);
    await fireEvent.press(await screen.findByLabelText('Profil'));
    await fireEvent.press(await screen.findByLabelText('App'));
    const picker = within(await screen.findByTestId('picker-explanationLanguage'));
    await fireEvent.press(picker.getByLabelText('فارسی'));
    await waitFor(async () => expect((await deps.repo.getSettings()).explanationLanguage).toBe('fa'));
    expect((await deps.repo.getSettings()).language).toBeNull();
  });
  it('ohne_wahl_wie_app_sprache', async () => {
    const deps = await seededDeps({ settings: { language: 'fa' } });
    await renderApp(deps);
    await fireEvent.press(await screen.findByLabelText(translate('fa', 'tab.profile')));
    await fireEvent.press(await screen.findByLabelText(translate('fa', 'profile.tabApp')));
    const picker = within(await screen.findByTestId('picker-explanationLanguage'));
    expect(picker.getByLabelText('فارسی').props.accessibilityState?.selected).toBe(true);
  });
});

describe('Fuxi gallery', () => {
  it('opens from the profile, shows 15 variants and copies / saves the SVG', async () => {
    const deps = await seededDeps();
    const p = await openProfile(deps, 'App');
    await fireEvent.press(p.getByText('Fuxi-Galerie'));
    const g = within(await screen.findByTestId('screen-fuxi-gallery'));
    expect(g.getAllByText('SVG kopieren')).toHaveLength(15);
    await fireEvent.press(g.getByLabelText('1. Postbote unterwegs: SVG kopieren'));
    await waitFor(() => expect(deps.output.calls.some((c) => c.kind === 'copy' && c.arg.startsWith('<svg'))).toBe(true));
    await fireEvent.press(g.getByLabelText('15. App-Icon: als .svg-Datei speichern'));
    await waitFor(() => expect(deps.output.calls.some((c) => c.kind === 'svg' && c.arg.startsWith('fuxi-appicon|<svg'))).toBe(true));
  });
});
