/** @file setup.test.tsx — Setup assistant: required personal data, optional signature and AI, then the scan page; resumes after a restart. */
import { screen, fireEvent, within } from '@testing-library/react-native';
import { renderApp } from '../testing/renderApp';
import { createTestDependencies } from '../../state/testing/testAppDeps';

/** Phone with an account that just signed in and has not done the setup. */
const freshAccount = async () => {
  const deps = await createTestDependencies();
  await deps.account.set({ email: 'a@b.de', provider: 'email', hash: 'h', salt: 's' });
  await deps.repo.saveSettings({ ...(await deps.repo.getSettings()), signedIn: true, lockEnabled: false });
  return deps;
};

/** Fills all required fields with valid values. */
const fillData = async () => {
  await fireEvent.changeText(screen.getByLabelText('Vorname'), 'Max');
  await fireEvent.changeText(screen.getByLabelText('Nachname'), 'Mustermann');
  await fireEvent.changeText(screen.getByLabelText('Straße und Hausnummer'), 'Musterweg 1');
  await fireEvent.changeText(screen.getByLabelText('Postleitzahl'), '10115');
  await fireEvent.changeText(screen.getByLabelText('Ort'), 'Berlin');
};

describe('setup assistant', () => {
  it('needs the consent and valid data before going on', async () => {
    const deps = await freshAccount();
    await renderApp(deps);
    expect(await screen.findByText('Schritt 1 von 3')).toBeTruthy();
    expect(screen.getByLabelText('Weiter').props.accessibilityState?.disabled).toBe(true);
    await fireEvent.press(screen.getByRole('checkbox'));
    await fireEvent.press(screen.getByLabelText('Weiter'));
    expect((await screen.findAllByText('Bitte ausfüllen.')).length).toBe(5);
    await fillData();
    await fireEvent.changeText(screen.getByLabelText('Postleitzahl'), '1234');
    await fireEvent.press(screen.getByLabelText('Weiter'));
    expect(await screen.findByText('Die Postleitzahl hat 5 Ziffern.')).toBeTruthy();
    expect((await deps.repo.getSettings()).profile.name).toBe('');
  });
  it('stores the data for letters and goes through signature and AI with "Später" to the scan page', async () => {
    const deps = await freshAccount();
    await renderApp(deps);
    await fillData();
    await fireEvent.press(await screen.findByRole('checkbox'));
    await fireEvent.press(screen.getByLabelText('Weiter'));
    expect(await screen.findByText('Schritt 2 von 3')).toBeTruthy();
    const profile = (await deps.repo.getSettings()).profile;
    expect([profile.name, profile.street, profile.city]).toEqual(['Max Mustermann', 'Musterweg 1', '10115 Berlin']);
    await fireEvent.press(screen.getByText('Später'));
    expect(await screen.findByText('Schritt 3 von 3')).toBeTruthy();
    await fireEvent.press(screen.getByText('Später'));
    expect(await screen.findByTestId('screen-scan')).toBeTruthy();
    expect((await deps.repo.getSettings()).onboardingDone).toBe(true);
    expect((await deps.repo.getSettings()).signaturePath).toBeNull();
  });
  it('stores the drawn signature', async () => {
    const deps = await freshAccount();
    await renderApp(deps);
    await fillData();
    await fireEvent.press(await screen.findByRole('checkbox'));
    await fireEvent.press(screen.getByLabelText('Weiter'));
    const pad = await screen.findByTestId('signature-pad');
    await fireEvent(pad, 'responderGrant', { nativeEvent: { locationX: 1, locationY: 2 } });
    await fireEvent(pad, 'responderMove', { nativeEvent: { locationX: 3, locationY: 4 } });
    await fireEvent.press(screen.getByLabelText('Übernehmen'));
    expect(await screen.findByText('Schritt 3 von 3')).toBeTruthy();
    expect((await deps.repo.getSettings()).signaturePath).toBe('M1.0 2.0 L3.0 4.0');
  });
  it('resumes at the first step after a restart without finishing', async () => {
    const deps = await freshAccount();
    const first = await renderApp(deps);
    await fillData();
    await first.unmount();
    await renderApp(deps);
    expect(within(await screen.findByTestId('screen-setup')).getByText('Schritt 1 von 3')).toBeTruthy();
  });
});
