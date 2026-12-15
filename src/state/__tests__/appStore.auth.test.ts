/** @file appStore.auth.test.ts — Tests the sign-in state of the store: migration of existing phones, register, sign-out, Google outcomes and form errors. */
import { createAppStore } from '../appStore';
import { createTestDependencies } from '../testing/testAppDeps';

const PASSWORD = 'geheim123';

describe('signed-in state', () => {
  it('a fresh app is signed out and not set up', async () => {
    const deps = await createTestDependencies();
    const store = createAppStore(deps);
    await store.getState().load();
    expect(store.getState().settings.signedIn).toBe(false);
    expect(store.getState().account).toBeNull();
  });
  it('a phone set up before accounts existed counts as signed in', async () => {
    const deps = await createTestDependencies();
    await deps.repo.saveSettings({ ...(await deps.repo.getSettings()), onboardingDone: true, lockEnabled: false });
    const store = createAppStore(deps);
    await store.getState().load();
    expect(store.getState().settings.signedIn).toBe(true);
  });
  it('a set-up phone with an account but signed out stays signed out', async () => {
    const deps = await createTestDependencies();
    await deps.repo.saveSettings({ ...(await deps.repo.getSettings()), onboardingDone: true, lockEnabled: false });
    await deps.account.set({ email: 'a@b.de', provider: 'email', hash: 'h', salt: 's' });
    const store = createAppStore(deps);
    await store.getState().load();
    expect(store.getState().settings.signedIn).toBe(false);
    expect(store.getState().account).toEqual({ email: 'a@b.de', provider: 'email' });
  });
});

describe('account actions', () => {
  it('sign-out closes the session and keeps the data; Google sign-in of the same account opens it again', async () => {
    const deps = await createTestDependencies();
    const store = createAppStore(deps);
    await store.getState().load();
    expect(await store.getState().signInWithGoogle()).toEqual({ result: 'needsPassword' });
    expect(await store.getState().finishGoogleSignUp(PASSWORD)).toBeNull();
    await store.getState().createSample();
    await store.getState().signOutAccount();
    expect(store.getState().settings.signedIn).toBe(false);
    expect(store.getState().letters).toHaveLength(1);
    expect(await store.getState().signInWithGoogle()).toEqual({ result: 'signedIn' });
    expect(store.getState().settings.signedIn).toBe(true);
  });
  it('setSetupStep stores the step; it starts at name', async () => {
    const deps = await createTestDependencies();
    const store = createAppStore(deps);
    await store.getState().load();
    expect(store.getState().settings.setupStep).toBe('name');
    await store.getState().setSetupStep('address');
    expect(store.getState().settings.setupStep).toBe('address');
  });
  it('K4: Google sign-in of the known account on a set-up phone does not open the camera', async () => {
    const deps = await createTestDependencies();
    await deps.repo.saveSettings({ ...(await deps.repo.getSettings()), onboardingDone: true, lockEnabled: false });
    await deps.account.set({ email: 'ali@example.com', provider: 'google', hash: null, salt: null });
    const store = createAppStore(deps);
    await store.getState().load();
    expect(await store.getState().signInWithGoogle()).toEqual({ result: 'signedIn' });
    expect(store.getState().startOnScan).toBe(false);
  });
  it('Google: cancelled sign-in is not an error; a new account needs a backup password', async () => {
    const deps = await createTestDependencies();
    const store = createAppStore(deps);
    await store.getState().load();
    deps.cloud.cancelSignIn = true;
    expect(await store.getState().signInWithGoogle()).toEqual({ result: 'cancelled' });
    deps.cloud.cancelSignIn = false;
    expect(await store.getState().signInWithGoogle()).toEqual({ result: 'needsPassword' });
    expect(await store.getState().finishGoogleSignUp('kurz')).toBe('Das Passwort braucht mindestens 8 Zeichen.');
    expect(await store.getState().finishGoogleSignUp(PASSWORD)).toBeNull();
    expect(store.getState().settings).toMatchObject({ signedIn: true });
    expect(store.getState().settings.backup.enabled).toBe(true);
  });
  it('Google: a failing sign-in returns the error text', async () => {
    const deps = await createTestDependencies();
    const store = createAppStore(deps);
    await store.getState().load();
    deps.cloud.error = null;
    deps.cloud.signIn = async () => { throw new Error('Netz weg'); };
    expect(await store.getState().signInWithGoogle()).toEqual({ result: 'error', error: 'Netz weg' });
  });
});
