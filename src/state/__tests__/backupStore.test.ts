/** @file backupStore.test.ts — Tests when the store backs up on its own (after changes, debounced; when the app goes to the background) and the restore action. */
import { createAppStore } from '../appStore';
import { createTestDependencies, type TestAppDeps } from '../testing/testAppDeps';
import { setupBackup, restoreFromMirror, runBackup, withBackupLock, exportBackup } from '../../services/backupService';
import { makeLetter, makeSender } from '../../domain/__tests__/fixtures';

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

describe('manual backup actions: progress and exclusion', () => {
  /** Phone with one letter and one page, so the export has something to count. */
  const phoneWithPage = async (): Promise<TestAppDeps> => {
    const deps = await createTestDependencies();
    await deps.repo.saveSettings({ ...(await deps.repo.getSettings()), onboardingDone: true, signedIn: true, lockEnabled: false });
    await deps.repo.saveSender(makeSender());
    await deps.repo.saveLetter(makeLetter());
    await deps.repo.savePage({ id: 'p1', letterId: 'l1', number: 1, imagePath: 'file://p1.jpg', ocrConfidence: 1 });
    return deps;
  };
  /** A promise that is settled from outside. */
  const gate = () => {
    let open: () => void = () => undefined;
    const promise = new Promise<void>((resolve) => { open = resolve; });
    return { promise, open };
  };

  it('progress_set_during_export_and_cleared', async () => {
    const deps = await phoneWithPage();
    const store = createAppStore(deps, { backupDelayMs: DELAY });
    const seen: ({ title: string; percent: number } | null)[] = [];
    store.subscribe((s) => seen.push(s.progress ? { title: s.progress.title, percent: s.progress.percent } : null));
    const result = await store.getState().exportBackupFile(PASSWORD, 'share');
    expect('path' in result).toBe(true);
    const percents = seen.flatMap((p) => (p ? [p.percent] : []));
    expect(seen.find((p) => p !== null)).toEqual({ title: 'progress.export', percent: 0 });
    expect(percents).toEqual([...percents].sort((a, b) => a - b));
    expect(percents).toContain(80);
    expect(percents).toContain(90);
    expect(Math.max(...percents)).toBe(100);
    expect(percents.indexOf(100)).toBeGreaterThan(percents.indexOf(90));
    expect(seen[seen.length - 1]).toBeNull();
    expect(store.getState().backupBusy).toBe(false);
  });
  it('share_export_reaches_100_only_after_the_share_call', async () => {
    const deps = await phoneWithPage();
    const store = createAppStore(deps, { backupDelayMs: DELAY });
    let atShare: number | undefined;
    deps.output.share = async (path: string) => { atShare = store.getState().progress?.percent; deps.output.calls.push({ kind: 'share', arg: path }); };
    await store.getState().exportBackupFile(PASSWORD, 'share');
    expect(atShare).toBe(90);
  });
  it('failed_export_clears_progress_and_frees_the_action', async () => {
    const deps = await phoneWithPage();
    const store = createAppStore(deps, { backupDelayMs: DELAY });
    deps.files.read = async () => { throw new Error('weg'); };
    const failed = await store.getState().exportBackupFile(PASSWORD, 'share');
    expect('error' in failed).toBe(true);
    expect(store.getState().progress).toBeNull();
    expect(store.getState().backupBusy).toBe(false);
  });
  it('second_manual_start_rejected_while_busy', async () => {
    const deps = await phoneWithPage();
    const store = createAppStore(deps, { backupDelayMs: DELAY });
    const picking = gate();
    deps.picker.pickSaveFolder = async () => { await picking.promise; return 'content://save-folder'; };
    const first = store.getState().exportBackupFile(PASSWORD, 'folder');
    const second = await store.getState().exportBackupFile(PASSWORD, 'share');
    expect(second).toEqual({ error: 'Es läuft schon ein Vorgang. Bitte warte, bis er fertig ist.' });
    expect(await store.getState().restoreFromFile(new Uint8Array([1]), PASSWORD)).toBe('Es läuft schon ein Vorgang. Bitte warte, bis er fertig ist.');
    picking.open();
    expect('name' in (await first)).toBe(true);
    expect('path' in (await store.getState().exportBackupFile(PASSWORD, 'share'))).toBe(true);
  });
  it('export_to_folder_keeps_existing_files_and_numbers_the_name', async () => {
    const deps = await phoneWithPage();
    const store = createAppStore(deps, { backupDelayMs: DELAY });
    deps.output.folderFiles['content://save-folder'] = ['FuxPost-Sicherung-2026-11-15-0900.fxb', 'Rechnung.pdf'];
    const result = await store.getState().exportBackupFile(PASSWORD, 'folder');
    expect(result).toMatchObject({ name: 'FuxPost-Sicherung-2026-11-15-0900 (2).fxb', folder: 'save-folder' });
    expect(deps.output.savedFiles.map((f) => f.name)).toEqual(['FuxPost-Sicherung-2026-11-15-0900 (2).fxb']);
    expect(deps.output.folderFiles['content://save-folder']).toEqual(['FuxPost-Sicherung-2026-11-15-0900.fxb', 'Rechnung.pdf', 'FuxPost-Sicherung-2026-11-15-0900 (2).fxb']);
  });
  it('export_cancelled_folder_pick_does_nothing', async () => {
    const deps = await phoneWithPage();
    const store = createAppStore(deps, { backupDelayMs: DELAY });
    deps.picker.saveFolder = null;
    expect(await store.getState().exportBackupFile(PASSWORD, 'folder')).toEqual({ cancelled: true });
    expect(deps.output.savedFiles).toEqual([]);
    expect(store.getState().backupBusy).toBe(false);
  });
  it('auto_backup_skipped_during_restore', async () => {
    const { deps } = await phoneWithBackup();
    const hold = gate();
    const restoring = withBackupLock(() => hold.promise);
    expect(await runBackup(deps)).toBe('busy');
    expect(deps.cloud.uploads).toEqual([]);
    hold.open();
    await restoring;
    expect(await runBackup(deps)).toBe('done');
  });
  it('provider_not_switched_by_auto_run', async () => {
    const { deps } = await phoneWithBackup();
    const hold = gate();
    const holding = withBackupLock(() => hold.promise);
    const before = deps.cloud.used;
    await runBackup(deps);
    expect(deps.cloud.used).toBe(before);
    hold.open();
    await holding;
  });
  it('setup_waits_for_a_running_lock_and_runs_afterwards', async () => {
    const deps = await phoneWithPage();
    const hold = gate();
    const holding = withBackupLock(() => hold.promise);
    let finished = false;
    const setup = setupBackup(deps, { provider: 'google' }, PASSWORD).then(() => { finished = true; });
    await sleep(10);
    expect(finished).toBe(false);
    expect(deps.cloud.uploads).toEqual([]);
    hold.open();
    await holding;
    await setup;
    expect(deps.cloud.uploads).toContain('snapshot.fxb');
  });
  it('lock_is_released_after_an_error', async () => {
    await expect(withBackupLock(async () => { throw new Error('kaputt'); })).rejects.toThrow('kaputt');
    expect(await withBackupLock(async () => 'weiter')).toBe('weiter');
  });
  it('offline_folder_backup_writes', async () => {
    const deps = await phoneWithPage();
    deps.network.online = false;
    expect(await setupBackup(deps, { provider: 'folder', folderUri: 'content://sync-folder' }, PASSWORD)).toBe('done');
    expect(deps.cloud.uploads).toContain('snapshot.fxb');
  });
  it('offline_google_backup_waits', async () => {
    const deps = await phoneWithPage();
    deps.network.online = false;
    expect(await setupBackup(deps, { provider: 'google' }, PASSWORD)).toBe('offline');
    expect(deps.cloud.uploads).toEqual([]);
  });
  it('setup_failure_is_returned_not_a_success', async () => {
    const deps = await phoneWithPage();
    const store = createAppStore(deps, { backupDelayMs: DELAY });
    await store.getState().load();
    deps.cloud.upload = async () => { throw new Error('Google Drive ist voll.'); };
    expect(await store.getState().enableBackup({ provider: 'google' }, PASSWORD)).toBe('Google Drive ist voll.');
    expect(store.getState().toast).not.toBe('Sicherung ist eingeschaltet');
  });
});

describe('round trip per way (A13)', () => {
  /** Old phone with one letter, one page, and the given way set up. */
  const oldPhone = async (): Promise<TestAppDeps> => {
    const deps = await createTestDependencies();
    await deps.repo.saveSettings({ ...(await deps.repo.getSettings()), onboardingDone: true, signedIn: true, lockEnabled: false });
    await deps.repo.saveSender(makeSender());
    await deps.repo.saveLetter(makeLetter());
    deps.files.contents.set('file://p1.jpg', new Uint8Array([0xff, 0xd8, 7, 7]));
    await deps.repo.savePage({ id: 'p1', letterId: 'l1', number: 1, imagePath: 'file://p1.jpg', ocrConfidence: 1 });
    return deps;
  };
  /** Checks that the new phone holds the letter and a readable page image. */
  const expectRestored = async (phone: TestAppDeps): Promise<void> => {
    expect((await phone.repo.listLetters()).map((l) => l.id)).toEqual(['l1']);
    const [page] = await phone.repo.listPages('l1');
    expect([...(await phone.files.read(page.imagePath))]).toEqual([0xff, 0xd8, 7, 7]);
  };

  it.each([
    ['google', { provider: 'google' as const }],
    ['folder', { provider: 'folder' as const, folderUri: 'content://sync-folder' }],
    ['webdav', { provider: 'webdav' as const, webdavUrl: 'https://x.de/dav', webdavUser: 'ali', webdavPassword: 'pw' }],
  ])('roundtrip_%s', async (_way, config) => {
    const old = await oldPhone();
    await setupBackup(old, config, PASSWORD);
    const phone = await createTestDependencies();
    phone.cloud.files = old.cloud.files;
    const store = createAppStore(phone, { backupDelayMs: DELAY });
    await store.getState().load();
    expect(await store.getState().restoreFromCloud(config, PASSWORD)).toBeNull();
    await expectRestored(phone);
  });
  it('roundtrip_file_offline_second_device_with_other_key', async () => {
    const old = await oldPhone();
    old.network.online = false;
    const exported = await exportBackup(old, PASSWORD);
    const bytes = old.files.contents.get(exported.path) as Uint8Array;
    const phone = await createTestDependencies();
    phone.network.online = false;
    phone.dataKey.fill(9);
    const store = createAppStore(phone, { backupDelayMs: DELAY });
    await store.getState().load();
    expect(await store.getState().restoreFromFile(bytes, PASSWORD)).toBeNull();
    await expectRestored(phone);
  });
  it('roundtrip_local_copy', async () => {
    const old = await oldPhone();
    await setupBackup(old, { provider: 'google' }, PASSWORD);
    const phone = await createTestDependencies();
    phone.mirror.files = new Map(old.mirror.files);
    phone.network.online = false;
    const store = createAppStore(phone, { backupDelayMs: DELAY });
    await store.getState().load();
    expect(await store.getState().restoreFromMirror(PASSWORD)).toBeNull();
    await expectRestored(phone);
  });
});

describe('forgotten PIN deletes only the named target', () => {
  it('start_over_uses_the_confirmed_target_not_the_saved_one', async () => {
    const deps = await createTestDependencies();
    deps.cloud.files.set('snapshot.fxb', new Uint8Array([1]));
    const removedAt: string[] = [];
    const remove = deps.cloud.remove.bind(deps.cloud);
    deps.cloud.remove = async (name: string) => { removedAt.push(deps.cloud.used?.provider ?? 'none'); return remove(name); };
    const store = createAppStore(deps, { backupDelayMs: DELAY });
    await store.getState().load();
    await store.getState().startOverWithNewPin(PASSWORD, { provider: 'webdav', webdavUrl: 'https://x.de/dav', webdavUser: 'u', webdavPassword: 'p' });
    expect(removedAt[0]).toBe('webdav');
  });
  it('start_over_waits_for_a_running_backup_action', async () => {
    const deps = await createTestDependencies();
    deps.cloud.files.set('snapshot.fxb', new Uint8Array([1]));
    const hold = withBackupLock(() => new Promise<void>((r) => setTimeout(r, 40)));
    const store = createAppStore(deps, { backupDelayMs: DELAY });
    await store.getState().load();
    const started = Date.now();
    await store.getState().startOverWithNewPin(PASSWORD, { provider: 'google' });
    expect(Date.now() - started).toBeGreaterThanOrEqual(30);
    await hold;
  });
});
