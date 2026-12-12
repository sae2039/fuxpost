/** @file onboardingAndLock.test.tsx — Onboarding (S1) and app lock (S2). */
import { screen, fireEvent, waitFor, within } from '@testing-library/react-native';
import { renderApp, seededDeps } from '../testing/renderApp';
import { createTestDependencies } from '../../state/testing/testAppDeps';
import { createAppStore } from '../../state/appStore';

describe('S1 onboarding', () => {
  it('starts with a German welcome without language choice', async () => {
    await renderApp(await createTestDependencies());
    expect(await screen.findByText('Nie wieder eine Frist verpassen – und jeden Brief verstehen')).toBeTruthy();
    expect(screen.queryByText('Meine Sprache')).toBeNull();
  });
  it('needs the consent before going on', async () => {
    await renderApp(await createTestDependencies());
    await fireEvent.press(await screen.findByText('Weiter'));
    const next = screen.getByLabelText('Weiter');
    expect(next.props.accessibilityState?.disabled).toBe(true);
    await fireEvent.press(screen.getByRole('checkbox'));
    expect(screen.getByLabelText('Weiter').props.accessibilityState?.disabled).toBe(false);
    await fireEvent.press(screen.getByLabelText('Weiter'));
    expect(await screen.findByText('Mit Musterbrief ausprobieren')).toBeTruthy();
  });
  it('opens the sample letter and does not show onboarding again', async () => {
    const deps = await createTestDependencies();
    await renderApp(deps);
    await fireEvent.press(await screen.findByText('Weiter'));
    await fireEvent.press(screen.getByRole('checkbox'));
    await fireEvent.press(screen.getByLabelText('Weiter'));
    await fireEvent.press(await screen.findByText('Mit Musterbrief ausprobieren'));
    expect(within(await screen.findByTestId('screen-letter')).getByText('Muster: Kfz-Steuer 2027')).toBeTruthy();
    expect((await deps.repo.getSettings()).onboardingDone).toBe(true);
    await screen.unmount();
    deps.biometrics.available = false;
    await renderApp(deps);
    expect(await screen.findByText('Heute zu tun')).toBeTruthy();
  });
  it('removes the sample letter with one tap', async () => {
    const deps = await createTestDependencies();
    await renderApp(deps);
    await fireEvent.press(await screen.findByText('Weiter'));
    await fireEvent.press(screen.getByRole('checkbox'));
    await fireEvent.press(screen.getByLabelText('Weiter'));
    await fireEvent.press(await screen.findByText('Mit Musterbrief ausprobieren'));
    await fireEvent.press(await screen.findByText('Musterbrief entfernen'));
    await waitFor(async () => expect(await deps.repo.listLetters()).toEqual([]));
  });
});

describe('S2 app lock', () => {
  const withPin = async () => {
    const deps = await seededDeps({ settings: { lockEnabled: true, pinSalt: 's', pinHash: 'sha(s:1234)' } });
    deps.biometrics.succeeds = false;
    return deps;
  };
  const typePin = async (pin: string) => {
    for (const d of pin.split('')) await fireEvent.press(screen.getByLabelText(`Ziffer ${d}`));
  };
  it('stays locked with a wrong PIN', async () => {
    await renderApp(await withPin());
    expect(await screen.findByText('Fuxpost ist gesperrt')).toBeTruthy();
    await typePin('0000');
    expect(await screen.findByText('Falsche PIN')).toBeTruthy();
    expect(screen.queryByText('Heute zu tun')).toBeNull();
  });
  it('unlocks with the right PIN', async () => {
    await renderApp(await withPin());
    await screen.findByText('Fuxpost ist gesperrt');
    await typePin('1234');
    expect(await screen.findByText('Heute zu tun')).toBeTruthy();
  });
  it('unlocks with biometrics', async () => {
    const deps = await withPin();
    deps.biometrics.succeeds = true;
    await renderApp(deps);
    await fireEvent.press(await screen.findByText('Mit Face ID / Fingerabdruck entsperren'));
    expect(await screen.findByText('Heute zu tun')).toBeTruthy();
  });
  it('locks again after more than 5 minutes in the background', async () => {
    const deps = await withPin();
    const store = createAppStore(deps);
    await store.getState().load();
    expect(store.getState().locked).toBe(true);
    expect(await store.getState().unlockWithPin('1234')).toBe(true);
    store.getState().handleAppState('background');
    deps.clock.current = new Date(deps.clock.current.getTime() + 4 * 60_000);
    store.getState().handleAppState('active');
    expect(store.getState().locked).toBe(false);
    store.getState().handleAppState('background');
    deps.clock.current = new Date(deps.clock.current.getTime() + 6 * 60_000);
    store.getState().handleAppState('active');
    expect(store.getState().locked).toBe(true);
  });
  it('is not locked when the lock is off', async () => {
    const store = createAppStore(await seededDeps());
    await store.getState().load();
    expect(store.getState().locked).toBe(false);
  });
});
