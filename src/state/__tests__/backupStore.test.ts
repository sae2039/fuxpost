/** @file backupStore.test.ts — Tests when the store backs up on its own (after changes, debounced; when the app goes to the background) and the restore action. */
import { createAppStore } from '../appStore';
import { createTestDependencies, type TestAppDeps } from '../testing/testAppDeps';
import { setupBackup, restoreFromMirror } from '../../services/backupService';

const PASSWORD = '1234';

const DELAY = 20;

/**
 * Waits real milliseconds.
 * @param ms Duration.
 */
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Onboarded phone with the backup switched on; returns deps and the backup password. */
const phoneWithBackup = async (): Promise<{ deps: TestAppDeps; code: string }> => {
  const deps = await createTestDependencies();
  await deps.repo.saveSettings({ ...(await deps.repo.getSettings()), onboardingDone: true, lockEnabled: false });
  await setupBackup(deps, { provider: 'google' }, PASSWORD);
  deps.cloud.uploads = [];
  return { deps, code: PASSWORD };
};

/**
 * Store with a short backup delay, already loaded.
 * @param deps Dependencies.
 */
const loadedStore = async (deps: TestAppDeps) => {
  const store = createAppStore(deps, { backupDelayMs: DELAY });
  await store.getState().load();
  await sleep(DELAY * 2);
  deps.cloud.uploads = [];
  return store;
};

describe('automatic backup', () => {
  it('backs up shortly after a change, once for several quick changes', async () => {
    const { deps } = await phoneWithBackup();
    const store = await loadedStore(deps);
    await store.getState().createSample();
    await store.getState().updateSettings({ theme: 'dark' });
    expect(deps.cloud.uploads).toEqual([]);
    await sleep(DELAY * 3);
    expect(deps.cloud.uploads.filter((n) => n === 'snapshot.fxb')).toHaveLength(1);
  });
  it('backs up at once when the app goes to the background', async () => {
    const { deps } = await phoneWithBackup();
    const store = await loadedStore(deps);
    await store.getState().createSample();
    store.getState().handleAppState('background');
    await sleep(5);
    expect(deps.cloud.uploads).toContain('snapshot.fxb');
  });
  it('does not back up while switched off', async () => {
    const deps = await createTestDependencies();
    const store = await loadedStore(deps);
    await store.getState().createSample();
    await sleep(DELAY * 3);
    expect(deps.cloud.uploads).toEqual([]);
  });
  it('tells the result of "Jetzt sichern"', async () => {
    const { deps } = await phoneWithBackup();
    const store = await loadedStore(deps);
    await store.getState().backupNow();
    expect(store.getState().toast).toBe('Gesichert');
    deps.network.online = false;
    await store.getState().backupNow();
    expect(store.getState().toast).toBe('Offline – die Sicherung folgt, sobald du online bist');
    deps.network.online = true;
    deps.cloud.error = new Error('Google Drive ist voll.');
    await store.getState().backupNow();
    expect(store.getState().toast).toBe('Google Drive ist voll.');
    expect(store.getState().settings.backup.lastError).toBe('Google Drive ist voll.');
  });
});

describe('restoreFromCloud', () => {
  it('returns the error text for a wrong password and keeps onboarding open', async () => {
    const old = await phoneWithBackup();
    const phone = await createTestDependencies();
    phone.cloud.files = old.deps.cloud.files;
    const store = await loadedStore(phone);
    expect(await store.getState().restoreFromCloud({ provider: 'google' }, 'falsch12345')).toBe('Der PIN passt nicht zu dieser Sicherung.');
    expect(store.getState().settings.onboardingDone).toBe(false);
  });
  it('restores, ends onboarding, signs in and opens unlocked', async () => {
    const old = await phoneWithBackup();
    await old.deps.repo.saveSettings({ ...(await old.deps.repo.getSettings()), lockEnabled: true });
    const store0 = createAppStore(old.deps, { backupDelayMs: DELAY });
    await store0.getState().createSample();
    await store0.getState().backupNow();

    const phone = await createTestDependencies();
    phone.cloud.files = old.deps.cloud.files;
    const store = await loadedStore(phone);
    expect(await store.getState().restoreFromCloud({ provider: 'google' }, old.code)).toBeNull();
    const s = store.getState();
    expect(s.settings.onboardingDone).toBe(true);
    expect(s.settings.signedIn).toBe(true);
    expect(s.locked).toBe(false);
    expect(s.letters.map((l) => l.title)).toEqual(['Muster: Kfz-Steuer 2027']);
    expect(s.toast).toBe('1 Brief wiederhergestellt');
  });
});

describe('KI-Schlüssel und Sicherung', () => {
  it('aenderung_ueber_run_loest_eine_sicherung_mit_dem_neuen_schluessel_aus', async () => {
    const { deps, code } = await phoneWithBackup();
    const store = await loadedStore(deps);
    await store.getState().run(async (d) => { await d.aiKey.set('sk-neu'); });
    await sleep(DELAY * 4);
    expect(deps.cloud.uploads).toContain('snapshot.fxb');
    const fresh = await createTestDependencies();
    fresh.mirror.files = new Map(deps.mirror.files);
    await restoreFromMirror(fresh, code);
    expect(fresh.aiKey.value).toBe('sk-neu');
  });
});
