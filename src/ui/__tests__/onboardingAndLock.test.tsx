/** @file onboardingAndLock.test.tsx — Onboarding (S1) and app lock (S2). */
import { screen, fireEvent, waitFor, within } from '@testing-library/react-native';
import { renderApp, seededDeps } from '../testing/renderApp';
import { createTestDependencies } from '../../state/testing/testAppDeps';
import { createAppStore } from '../../state/appStore';

describe('S1 start', () => {
  it('starts with the sign-in page and a language button', async () => {
    await renderApp(await createTestDependencies());
    expect(await screen.findByText('Willkommen bei Fuxpost')).toBeTruthy();
    expect(screen.getByLabelText('Sprache wählen')).toBeTruthy();
    expect(screen.getByTestId('screen-auth')).toBeTruthy();
  });
  it('stays signed in on the next start and does not show the sign-in again', async () => {
    const deps = await createTestDependencies();
    deps.biometrics.available = false;
    await renderApp(deps);
    await fireEvent.press(await screen.findByText('Mit Google anmelden'));
    await fireEvent.changeText(await screen.findByLabelText('Sicherungspasswort'), '1234');
    await fireEvent.changeText(screen.getByLabelText('Passwort wiederholen'), '1234');
    await fireEvent.press(screen.getByText('Weiter'));
    expect(await screen.findByTestId('screen-setup')).toBeTruthy();
    await deps.repo.saveSettings({ ...(await deps.repo.getSettings()), onboardingDone: true, lockEnabled: false });
    await screen.unmount();
    await renderApp(deps);
    expect(await screen.findByText('Heute zu tun')).toBeTruthy();
    expect(screen.queryByTestId('screen-auth')).toBeNull();
  });
});

describe('S2 app lock', () => {
  /** Phone whose last activity was six minutes ago, so it starts locked. */
  const locked = async () => {
    const deps = await seededDeps({ settings: { lockEnabled: true, lastActiveAt: new Date(2026, 10, 15, 9, 0, 0).getTime() - 6 * 60_000 } });
    deps.biometrics.succeeds = false;
    return deps;
  };
  it('has no PIN keypad and stays locked when the system authentication fails', async () => {
    await renderApp(await locked());
    expect(await screen.findByText('Fuxpost ist gesperrt')).toBeTruthy();
    expect(screen.queryByLabelText('Ziffer 1')).toBeNull();
    await fireEvent.press(screen.getByText('Entsperren'));
    expect(screen.queryByText('Heute zu tun')).toBeNull();
  });
  it('unlocks with the system authentication', async () => {
    const deps = await locked();
    deps.biometrics.succeeds = true;
    await renderApp(deps);
    await fireEvent.press(await screen.findByText('Entsperren'));
    expect(await screen.findByText('Heute zu tun')).toBeTruthy();
  });
  it('is not locked when the lock is off', async () => {
    const store = createAppStore(await seededDeps());
    await store.getState().load();
    expect(store.getState().locked).toBe(false);
  });
});
