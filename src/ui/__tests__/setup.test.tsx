/** @file setup.test.tsx — Setup assistant: one question per page (name, address, signature, privacy, AI, start), progress, back keeps values, resumes after a restart. */
import { screen, fireEvent } from '@testing-library/react-native';
import { renderApp } from '../testing/renderApp';
import { createTestDependencies } from '../../state/testing/testAppDeps';
import type { SetupStep } from '../../domain/types';

/**
 * Phone with a Google account that just signed in and has not done the setup.
 * @param setupStep Page the setup stopped at.
 */
const freshAccount = async (setupStep: SetupStep = 'name') => {
  const deps = await createTestDependencies();
  await deps.account.set({ email: 'a@b.de', provider: 'google', hash: null, salt: null });
  await deps.repo.saveSettings({ ...(await deps.repo.getSettings()), signedIn: true, lockEnabled: false, setupStep });
  return deps;
};

/** Types first and last name. */
const fillName = async (first = 'Max', last = 'Mustermann') => {
  await fireEvent.changeText(screen.getByLabelText('Vorname'), first);
  await fireEvent.changeText(screen.getByLabelText('Nachname'), last);
};

/** Types a valid address. */
const fillAddress = async (zip = '10115') => {
  await fireEvent.changeText(screen.getByLabelText('Straße und Hausnummer'), 'Musterweg 1');
  await fireEvent.changeText(screen.getByLabelText('Postleitzahl'), zip);
  await fireEvent.changeText(screen.getByLabelText('Ort'), 'Berlin');
};

describe('name page', () => {
  it('asks_only_for_the_name_with_progress_and_no_back_arrow', async () => {
    await renderApp(await freshAccount());
    expect(await screen.findByText('Wie heißt du?')).toBeTruthy();
    expect(screen.getByText('Schritt 1 von 6')).toBeTruthy();
    expect(screen.queryByLabelText('Straße und Hausnummer')).toBeNull();
    expect(screen.queryByLabelText('Zurück')).toBeNull();
  });
  it('marks_empty_name_fields_and_stays', async () => {
    await renderApp(await freshAccount());
    await fireEvent.press(await screen.findByLabelText('Weiter'));
    expect((await screen.findAllByText('Bitte ausfüllen.')).length).toBe(2);
    expect(screen.getByText('Wie heißt du?')).toBeTruthy();
  });
});

describe('address page', () => {
  it('checks_the_postal_code_and_stores_name_and_address', async () => {
    const deps = await freshAccount();
    await renderApp(deps);
    await fillName();
    await fireEvent.press(await screen.findByLabelText('Weiter'));
    expect(await screen.findByText('Wo wohnst du?')).toBeTruthy();
    expect(screen.getByText('Schritt 2 von 6')).toBeTruthy();
    await fillAddress('123');
    await fireEvent.press(screen.getByLabelText('Weiter'));
    expect(await screen.findByText('Die Postleitzahl hat 5 Ziffern.')).toBeTruthy();
    await fillAddress();
    await fireEvent.press(screen.getByLabelText('Weiter'));
    expect(await screen.findByText('Schritt 3 von 6')).toBeTruthy();
    const profile = (await deps.repo.getSettings()).profile;
    expect([profile.name, profile.street, profile.city]).toEqual(['Max Mustermann', 'Musterweg 1', '10115 Berlin']);
  });
  it('later_skips_without_storing_the_address', async () => {
    const deps = await freshAccount();
    await renderApp(deps);
    await fillName();
    await fireEvent.press(await screen.findByLabelText('Weiter'));
    await fireEvent.changeText(await screen.findByLabelText('Ort'), 'Bonn');
    await fireEvent.press(screen.getByText('Später'));
    expect(await screen.findByText('Schritt 3 von 6')).toBeTruthy();
    const profile = (await deps.repo.getSettings()).profile;
    expect([profile.name, profile.street, profile.city]).toEqual(['Max Mustermann', '', '']);
  });
  it('back_keeps_the_typed_values', async () => {
    await renderApp(await freshAccount());
    await fillName('Eva', 'Beispiel');
    await fireEvent.press(await screen.findByLabelText('Weiter'));
    await fireEvent.press(await screen.findByLabelText('Zurück'));
    expect((await screen.findByLabelText('Vorname')).props.value).toBe('Eva');
    expect(screen.getByLabelText('Nachname').props.value).toBe('Beispiel');
  });
});

describe('signature, privacy, AI, start', () => {
  it('stores_the_drawn_signature_and_goes_on', async () => {
    const deps = await freshAccount('signature');
    await renderApp(deps);
    expect(await screen.findByText('Schritt 3 von 6')).toBeTruthy();
    const pad = await screen.findByTestId('signature-pad');
    await fireEvent(pad, 'responderGrant', { nativeEvent: { locationX: 1, locationY: 2 } });
    await fireEvent(pad, 'responderMove', { nativeEvent: { locationX: 3, locationY: 4 } });
    await fireEvent.press(screen.getByLabelText('Übernehmen'));
    expect(await screen.findByText('Schritt 4 von 6')).toBeTruthy();
    expect((await deps.repo.getSettings()).signaturePath).toBe('M1.0 2.0 L3.0 4.0');
  });
  it('privacy_needs_the_checkbox', async () => {
    await renderApp(await freshAccount('privacy'));
    expect(await screen.findByText('Deine Daten gehören dir')).toBeTruthy();
    expect(screen.getByLabelText('Weiter').props.accessibilityState?.disabled).toBe(true);
    await fireEvent.press(screen.getByRole('checkbox'));
    expect(screen.getByLabelText('Weiter').props.accessibilityState?.disabled).toBe(false);
    await fireEvent.press(screen.getByLabelText('Weiter'));
    expect(await screen.findByText('Schritt 5 von 6')).toBeTruthy();
  });
  it('resumes_at_the_stored_page_after_a_restart', async () => {
    const deps = await freshAccount();
    const first = await renderApp(deps);
    await fillName();
    await fireEvent.press(await screen.findByLabelText('Weiter'));
    expect(await screen.findByText('Wo wohnst du?')).toBeTruthy();
    await first.unmount();
    await renderApp(deps);
    expect(await screen.findByText('Wo wohnst du?')).toBeTruthy();
    expect(screen.getByText('Schritt 2 von 6')).toBeTruthy();
  });
  it('the_last_page_finishes_the_setup_and_opens_the_scan_page', async () => {
    const deps = await freshAccount('ai');
    await renderApp(deps);
    await fireEvent.press(await screen.findByText('Später'));
    expect(await screen.findByText('Alles bereit')).toBeTruthy();
    expect(screen.getByText('Schritt 6 von 6')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText("Los geht's"));
    expect(await screen.findByTestId('screen-scan')).toBeTruthy();
    const s = await deps.repo.getSettings();
    expect([s.onboardingDone, s.setupStep]).toEqual([true, 'name']);
  });
  it('an_unknown_stored_page_starts_at_the_name', async () => {
    const deps = await freshAccount();
    await deps.repo.saveSettings({ ...(await deps.repo.getSettings()), setupStep: 'x' as SetupStep });
    await renderApp(deps);
    expect(await screen.findByText('Wie heißt du?')).toBeTruthy();
  });
});

describe('whole setup', () => {
  it('goes_from_the_name_to_the_scan_page_with_the_profile_stored', async () => {
    const deps = await freshAccount();
    await renderApp(deps);
    await fillName();
    await fireEvent.press(await screen.findByLabelText('Weiter'));
    await fillAddress();
    await fireEvent.press(await screen.findByLabelText('Weiter'));
    await fireEvent.press(await screen.findByText('Später'));
    await fireEvent.press(await screen.findByRole('checkbox'));
    await fireEvent.press(screen.getByLabelText('Weiter'));
    await fireEvent.press(await screen.findByText('Später'));
    await fireEvent.press(await screen.findByLabelText("Los geht's"));
    expect(await screen.findByTestId('screen-scan')).toBeTruthy();
    expect((await deps.repo.getSettings()).profile.name).toBe('Max Mustermann');
  });
});
