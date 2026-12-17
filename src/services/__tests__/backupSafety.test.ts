/** @file backupSafety.test.ts — Portable export, safe restore, progress, work drafts, foreign files and failed key changes of the backup (A3–A11). */
import { setupBackup, runBackup, restoreBackup, restoreFromMirror, exportBackup, importBackup, deleteCloudBackup, type BackupProgress } from '../backupService';
import { keyFromPassword, readBackupSalt, decryptBackup, encryptBackup } from '../../domain/backupCrypto';
import { packBundle, unpackBundle } from '../../domain/backupBundle';
import { createEncryptedFiles } from '../../platform/encryptedFiles';
import type { ProviderConfig } from '../../platform/ports';
import type { WorkDraft } from '../../data/letterRepository';
import { createServiceTestDeps, type TestServiceDeps } from '../testing/testDeps';
import { makeLetter, makeSender } from '../../domain/__tests__/fixtures';

const PASSWORD = '1234';
const GOOGLE: ProviderConfig = { provider: 'google' };
const PAGE_BYTES = new Uint8Array([0xff, 0xd8, 1, 2, 3, 4]);

/**
 * Phone whose page images go through the real encrypting file port (own device key).
 * @param deviceKey Byte the 32-byte device key is filled with.
 */
const encryptedPhone = async (deviceKey: number) => {
  const deps = await createServiceTestDeps();
  const inner = deps.files;
  const cache = { writeView: async (name: string) => `view/${name}`, clearViews: async () => undefined };
  (deps as { files: unknown }).files = createEncryptedFiles(inner, new Uint8Array(32).fill(deviceKey), (n) => new Uint8Array(n).fill(deviceKey), cache);
  return { deps, inner };
};

/**
 * Phone with one letter and one stored page image.
 * @param deps Phone.
 */
const fillPhone = async (deps: TestServiceDeps | Awaited<ReturnType<typeof encryptedPhone>>['deps']) => {
  await deps.repo.saveSender(makeSender());
  await deps.repo.saveLetter(makeLetter({ dueDate: '2026-11-25' }));
  const path = await deps.files.write('p1.jpg', PAGE_BYTES);
  await deps.repo.savePage({ id: 'p1', letterId: 'l1', number: 1, imagePath: path, ocrConfidence: 0.9 });
  await deps.repo.saveSettings({ ...(await deps.repo.getSettings()), onboardingDone: true });
  return path;
};

/** Phone with plain fake files, one letter and one page. */
const plainPhone = async () => {
  const deps = await createServiceTestDeps();
  await fillPhone(deps);
  return deps;
};

/**
 * Bundle bytes of an export.
 * @param deps Phone.
 */
const exportBytes = async (deps: TestServiceDeps): Promise<Uint8Array> => {
  const { path } = await exportBackup(deps, PASSWORD);
  return deps.files.contents.get(path) as Uint8Array;
};

/**
 * Export bundle whose snapshot was changed by a function.
 * @param bytes Original bundle. @param change Edits the parsed snapshot.
 */
const withSnapshot = async (bytes: Uint8Array, change: (snap: Record<string, unknown>) => void): Promise<Uint8Array> => {
  const files = unpackBundle(bytes);
  const snapshot = files.find((f) => f.name === 'snapshot.fxb') as { name: string; data: Uint8Array };
  const salt = readBackupSalt(snapshot.data);
  const key = await keyFromPassword(PASSWORD, salt);
  const snap = JSON.parse(new TextDecoder().decode(decryptBackup(key, snapshot.data))) as Record<string, unknown>;
  change(snap);
  snapshot.data = encryptBackup(key, salt, new Uint8Array(12).fill(9), new TextEncoder().encode(JSON.stringify(snap)));
  return packBundle(files);
};

describe('portabler Export', () => {
  it('export_is_portable: the exported bytes open on a phone with another device key, only with the PIN', async () => {
    const a = await encryptedPhone(11);
    await fillPhone(a.deps);
    const { path, name } = await exportBackup(a.deps, PASSWORD);
    expect(name).toBe('FuxPost-Sicherung-2026-11-15-0900.fxb');
    expect(path.endsWith('.enc')).toBe(false);
    const raw = a.inner.contents.get(path) as Uint8Array;
    expect(unpackBundle(raw).map((f) => f.name)).toContain('snapshot.fxb');
    const b = await encryptedPhone(22);
    await importBackup(b.deps, raw, PASSWORD);
    const pages = await b.deps.repo.listPages('l1');
    expect(await b.deps.files.read(pages[0].imagePath)).toEqual(PAGE_BYTES);
  });
  it('export_fails_on_unreadable_page: no file is written', async () => {
    const deps = await createServiceTestDeps();
    await fillPhone(deps);
    deps.files.missing.add((await deps.repo.listPages('l1'))[0].imagePath);
    await expect(exportBackup(deps, PASSWORD)).rejects.toMatchObject({ key: 'error.backupIncomplete' });
    expect([...deps.files.contents.keys()].filter((p) => p.includes('export'))).toEqual([]);
  });
});

describe('sicherer Restore', () => {
  it('import_rejects_incomplete: a bundle without a page file changes nothing', async () => {
    const old = await plainPhone();
    const bytes = await exportBytes(old);
    const incomplete = packBundle(unpackBundle(bytes).filter((f) => f.name === 'snapshot.fxb'));
    const phone = await createServiceTestDeps();
    await phone.repo.saveLetter(makeLetter({ id: 'local', title: 'Lokaler Brief' }));
    await expect(importBackup(phone, incomplete, PASSWORD)).rejects.toMatchObject({ key: 'error.backupIncomplete' });
    expect((await phone.repo.listLetters()).map((l) => l.title)).toEqual(['Lokaler Brief']);
  });
  it('rejects a snapshot of a newer version and a snapshot with duplicate ids', async () => {
    const bytes = await exportBytes(await plainPhone());
    const phone = await createServiceTestDeps();
    const newer = await withSnapshot(bytes, (s) => { s.version = 2; });
    await expect(importBackup(phone, newer, PASSWORD)).rejects.toMatchObject({ key: 'error.backupUnsupported' });
    const twice = await withSnapshot(bytes, (s) => { s.letters = [...(s.letters as unknown[]), ...(s.letters as unknown[])]; });
    await expect(importBackup(phone, twice, PASSWORD)).rejects.toMatchObject({ key: 'error.backupIncomplete' });
    expect(await phone.repo.listLetters()).toEqual([]);
  });
  it('rejects an encryption format that this app does not know as unsupported, not as wrong PIN', async () => {
    const bytes = await exportBytes(await plainPhone());
    const files = unpackBundle(bytes);
    const snap = files.find((f) => f.name === 'snapshot.fxb') as { data: Uint8Array };
    snap.data[0] = 9;
    await expect(importBackup(await createServiceTestDeps(), packBundle(files), PASSWORD)).rejects.toMatchObject({ key: 'error.backupUnsupported' });
  });
  it('restore_twice_keeps_pages: the same backup twice gives the same readable pages', async () => {
    const bytes = await exportBytes(await plainPhone());
    const phone = await createServiceTestDeps();
    await importBackup(phone, bytes, PASSWORD);
    await importBackup(phone, bytes, PASSWORD);
    const pages = await phone.repo.listPages('l1');
    expect(pages).toHaveLength(1);
    expect(phone.files.contents.get(pages[0].imagePath)).toBeDefined();
  });
  it('restore_failure_keeps_old: a failure while writing leaves letters, page bytes, account and drafts as they were', async () => {
    const bytes = await exportBytes(await plainPhone());
    const phone = await createServiceTestDeps();
    await phone.repo.saveLetter(makeLetter({ id: 'local', title: 'Lokaler Brief' }));
    const oldPath = await phone.files.write('alt.jpg', new Uint8Array([7, 7, 7]));
    await phone.repo.savePage({ id: 'alt', letterId: 'local', number: 1, imagePath: oldPath, ocrConfidence: 0.9 });
    await phone.account.set({ email: 'lokal@example.com', provider: 'email', hash: 'h', salt: 's' });
    await phone.repo.saveWorkDraft(workDraft('d-alt'));
    jest.spyOn(phone.repo, 'saveLetter').mockRejectedValueOnce(new Error('Datenbank voll'));
    await expect(importBackup(phone, bytes, PASSWORD)).rejects.toThrow('Datenbank voll');
    expect((await phone.repo.listLetters()).map((l) => l.title)).toEqual(['Lokaler Brief']);
    expect((await phone.repo.listPages('local')).map((p) => p.imagePath)).toEqual([oldPath]);
    expect(phone.files.contents.get(oldPath)).toEqual(new Uint8Array([7, 7, 7]));
    expect(phone.account.account?.email).toBe('lokal@example.com');
    expect((await phone.repo.listWorkDrafts()).map((d) => d.id)).toEqual(['d-alt']);
  });
  it('folder_restore_incomplete: a missing page file in the cloud is reported before anything changes', async () => {
    const old = await plainPhone();
    await setupBackup(old, GOOGLE, PASSWORD);
    for (const name of [...old.cloud.files.keys()]) if (name.startsWith('page-')) old.cloud.files.delete(name);
    const phone = await createServiceTestDeps();
    phone.cloud.files = old.cloud.files;
    await phone.repo.saveLetter(makeLetter({ id: 'local', title: 'Lokaler Brief' }));
    await expect(restoreBackup(phone, GOOGLE, PASSWORD)).rejects.toMatchObject({ key: 'error.backupIncomplete' });
    expect((await phone.repo.listLetters()).map((l) => l.title)).toEqual(['Lokaler Brief']);
  });
});

/**
 * Work draft for tests.
 * @param id Draft id. @param letterId Linked letter or null (free letter).
 */
const workDraft = (id: string, letterId: string | null = null): WorkDraft => ({
  id, letterId, content: { to: 'Amt', subject: 'Betreff', body: 'Text' }, layout: 'din5008', source: { kind: 'ai', draft: { to: 'Amt', subject: 'Betreff', body: 'Text' } }, updatedAt: '2026-11-15T09:00:00.000Z',
});

describe('Arbeitsentwürfe im Backup', () => {
  it('work_drafts_roundtrip: a free draft and a reply draft come back editable', async () => {
    const old = await plainPhone();
    await old.repo.saveWorkDraft(workDraft('w-frei'));
    await old.repo.saveWorkDraft(workDraft('w-antwort', 'l1'));
    const phone = await createServiceTestDeps();
    await importBackup(phone, await exportBytes(old), PASSWORD);
    expect((await phone.repo.listWorkDrafts()).map((d) => d.id).sort()).toEqual(['w-antwort', 'w-frei']);
    expect((await phone.repo.getWorkDraft('w-frei'))?.content.subject).toBe('Betreff');
  });
  it('old_snapshot_without_drafts: a backup without the draft field restores with no drafts', async () => {
    const old = await plainPhone();
    await old.repo.saveWorkDraft(workDraft('w1'));
    const bytes = await withSnapshot(await exportBytes(old), (s) => { delete s.workDrafts; });
    const phone = await createServiceTestDeps();
    await importBackup(phone, bytes, PASSWORD);
    expect(await phone.repo.listWorkDrafts()).toEqual([]);
  });
});

describe('Fortschritt', () => {
  /**
   * Collects progress reports.
   * @param run Starts the action with the callback.
   */
  const collect = async (run: (cb: (p: BackupProgress) => void) => Promise<unknown>): Promise<BackupProgress[]> => {
    const seen: BackupProgress[] = [];
    await run((p) => seen.push(p));
    return seen;
  };
  const rises = (seen: BackupProgress[]) => seen.every((p, i) => i === 0 || p.percent >= seen[i - 1].percent);

  it('progress_percent: the export counts pages and stops at 90 so the delivery can finish it', async () => {
    const deps = await createServiceTestDeps();
    await fillPhone(deps);
    for (const id of ['p2', 'p3']) await deps.repo.savePage({ id, letterId: 'l1', number: 2, imagePath: await deps.files.write(`${id}.jpg`, PAGE_BYTES), ocrConfidence: 0.9 });
    const seen = await collect((cb) => exportBackup(deps, PASSWORD, cb));
    expect(rises(seen)).toBe(true);
    expect(seen.at(-1)?.percent).toBe(90);
    expect(seen.filter((p) => p.step === 'pages').map((p) => `${p.page}/${p.pages}`)).toEqual(['0/3', '1/3', '2/3', '3/3']);
  });
  it('progress_zero_pages: import without pages still ends at 100', async () => {
    const old = await createServiceTestDeps();
    await old.repo.saveLetter(makeLetter());
    const bytes = await exportBytes(old);
    const phone = await createServiceTestDeps();
    const seen = await collect((cb) => importBackup(phone, bytes, PASSWORD, undefined, cb));
    expect(rises(seen)).toBe(true);
    expect(seen.at(-1)).toMatchObject({ percent: 100, step: 'finish' });
  });
  it('run_backup_incremental_progress: a run with nothing new still ends at 100', async () => {
    const deps = await plainPhone();
    await setupBackup(deps, GOOGLE, PASSWORD);
    const seen = await collect((cb) => runBackup(deps, cb));
    expect(rises(seen)).toBe(true);
    expect(seen.at(-1)?.percent).toBe(100);
  });
  it('restore reports pages, then the database, and ends at 100', async () => {
    const old = await plainPhone();
    await setupBackup(old, GOOGLE, PASSWORD);
    const phone = await createServiceTestDeps();
    phone.cloud.files = old.cloud.files;
    const seen = await collect((cb) => restoreBackup(phone, GOOGLE, PASSWORD, undefined, cb));
    expect(rises(seen)).toBe(true);
    expect(seen.map((p) => p.step)).toEqual(expect.arrayContaining(['pages', 'data', 'finish']));
    expect(seen.at(-1)?.percent).toBe(100);
  });
});

describe('PIN-Wechsel und fremde Dateien', () => {
  /** Makes the next upload of the snapshot fail. */
  const failSnapshotUpload = (deps: TestServiceDeps) => {
    const original = deps.cloud.upload.bind(deps.cloud);
    deps.cloud.upload = async (name, data) => { if (name === 'snapshot.fxb') throw new Error('Netz weg'); return original(name, data); };
  };

  it('setup_reports_failure: a failed first run is returned, not thrown', async () => {
    const deps = await plainPhone();
    deps.cloud.error = new Error('Drive ist voll.');
    expect(await setupBackup(deps, GOOGLE, PASSWORD)).toBe('failed');
  });
  it('setup_keeps_old_on_failure: after a failed PIN change the old PIN still restores from the cloud and the new PIN from the mirror', async () => {
    const deps = await plainPhone();
    await setupBackup(deps, GOOGLE, PASSWORD);
    const cloudBefore = new Map(deps.cloud.files);
    failSnapshotUpload(deps);
    expect(await setupBackup(deps, GOOGLE, '5678')).toBe('failed');
    for (const [name, data] of cloudBefore) expect(deps.cloud.files.get(name)).toEqual(data);
    const fromCloud = await createServiceTestDeps();
    fromCloud.cloud.files = deps.cloud.files;
    await restoreBackup(fromCloud, GOOGLE, PASSWORD);
    expect(await fromCloud.files.read((await fromCloud.repo.listPages('l1'))[0].imagePath)).toEqual(PAGE_BYTES);
    const fromMirror = await createServiceTestDeps();
    fromMirror.mirror.files = new Map(deps.mirror.files);
    await restoreFromMirror(fromMirror, '5678');
    expect(await fromMirror.files.read((await fromMirror.repo.listPages('l1'))[0].imagePath)).toEqual(PAGE_BYTES);
  });
  it('after a successful PIN change everything opens with the new PIN and old page files are gone', async () => {
    const deps = await plainPhone();
    await setupBackup(deps, GOOGLE, PASSWORD);
    expect(await setupBackup(deps, GOOGLE, '5678')).toBe('done');
    expect([...deps.cloud.files.keys()].filter((n) => n.startsWith('page-'))).toHaveLength(1);
    const phone = await createServiceTestDeps();
    phone.cloud.files = deps.cloud.files;
    await restoreBackup(phone, GOOGLE, '5678');
    expect(await phone.files.read((await phone.repo.listPages('l1'))[0].imagePath)).toEqual(PAGE_BYTES);
  });
  it('foreign_files_untouched: files of other programs in the target survive backup, clean-up and delete', async () => {
    const deps = await plainPhone();
    const fremd = new Uint8Array([1]);
    deps.cloud.files.set('page-fremd.fxb', fremd);
    deps.cloud.files.set('notizen.txt', fremd);
    await setupBackup(deps, GOOGLE, PASSWORD);
    await deps.repo.deleteLetter('l1');
    await runBackup(deps);
    expect(deps.cloud.files.get('page-fremd.fxb')).toEqual(fremd);
    expect(deps.cloud.files.get('notizen.txt')).toEqual(fremd);
    await deleteCloudBackup(deps);
    expect([...deps.cloud.files.keys()].sort()).toEqual(['notizen.txt', 'page-fremd.fxb']);
  });
});

describe('review: ownership, atomic restore, unreadable page on key change', () => {
  it('own_files_only_by_record: a look-alike foreign file survives clean-up, key change and delete', async () => {
    const deps = await plainPhone();
    const fremd = new Uint8Array([1]);
    deps.cloud.files.set('page-urlaub.2026.fxb', fremd);
    deps.mirror.files.set('page-urlaub.2026.fxb', fremd);
    await setupBackup(deps, GOOGLE, PASSWORD);
    expect(await setupBackup(deps, GOOGLE, '5678')).toBe('done');
    await deps.repo.deleteLetter('l1');
    await runBackup(deps);
    expect(deps.cloud.files.get('page-urlaub.2026.fxb')).toEqual(fremd);
    expect(deps.mirror.files.get('page-urlaub.2026.fxb')).toEqual(fremd);
    expect([...deps.cloud.files.keys()].filter((n) => n.startsWith('page-') && n !== 'page-urlaub.2026.fxb')).toEqual([]);
    await deleteCloudBackup(deps);
    expect([...deps.cloud.files.keys()]).toEqual(['page-urlaub.2026.fxb']);
  });
  it('delete_on_a_new_phone_with_confirmed_target_keeps_foreign_files', async () => {
    const old = await plainPhone();
    await setupBackup(old, GOOGLE, PASSWORD);
    const uuidPage = 'page-123e4567-e89b-12d3-a456-426614174000.abcd.fxb';
    old.cloud.files.set(uuidPage, new Uint8Array([2]));
    old.cloud.files.set('page-urlaub.2026.fxb', new Uint8Array([1]));
    const fresh = await createServiceTestDeps();
    fresh.cloud.files = old.cloud.files;
    await deleteCloudBackup(fresh, GOOGLE);
    expect([...fresh.cloud.files.keys()].filter((n) => n !== 'snapshot.fxb').sort()).toEqual(expect.arrayContaining(['page-urlaub.2026.fxb']));
    expect(fresh.cloud.files.has(uuidPage)).toBe(false);
    expect(fresh.cloud.files.has('snapshot.fxb')).toBe(false);
  });
  it('restore_is_atomic: when writing fails and even putting back fails, the old data is still there', async () => {
    const old = await plainPhone();
    const bytes = await exportBytes(old);
    const phone = await createServiceTestDeps();
    await phone.repo.saveSender(makeSender({ id: 'sOld' }));
    await phone.repo.saveLetter(makeLetter({ id: 'lOld', senderId: 'sOld' }));
    phone.repo.saveLetter = async () => { throw new Error('Platte voll'); };
    await expect(importBackup(phone, bytes, PASSWORD)).rejects.toThrow();
    expect((await phone.repo.listLetters()).map((l) => l.id)).toEqual(['lOld']);
  });
  it('cloud_restore_failure_after_the_data_step_keeps_the_old_phone', async () => {
    const old = await plainPhone();
    await setupBackup(old, GOOGLE, PASSWORD);
    const phone = await createServiceTestDeps();
    await phone.repo.saveSender(makeSender({ id: 'sOld' }));
    await phone.repo.saveLetter(makeLetter({ id: 'lOld', senderId: 'sOld' }));
    const pageBefore = await phone.files.write('old.jpg', PAGE_BYTES);
    await phone.repo.savePage({ id: 'pOld', letterId: 'lOld', number: 1, imagePath: pageBefore, ocrConfidence: 1 });
    phone.cloud.files = old.cloud.files;
    phone.backupKey.set = async () => { throw new Error('Schlüsselspeicher gesperrt'); };
    await expect(restoreBackup(phone, GOOGLE, PASSWORD)).rejects.toThrow();
    expect((await phone.repo.listLetters()).map((l) => l.id)).toEqual(['lOld']);
    expect(await phone.files.read(pageBefore)).toEqual(PAGE_BYTES);
  });
  it('pin_change_with_unreadable_local_page_keeps_the_old_generation', async () => {
    const deps = await plainPhone();
    const path = (await deps.repo.listPages('l1'))[0].imagePath;
    await setupBackup(deps, GOOGLE, PASSWORD);
    const read = deps.files.read.bind(deps.files);
    deps.files.read = async (p: string) => { if (p === path) throw new Error('weg'); return read(p); };
    expect(await setupBackup(deps, GOOGLE, '5678')).toBe('failed');
    const phone = await createServiceTestDeps();
    phone.cloud.files = deps.cloud.files;
    await restoreBackup(phone, GOOGLE, PASSWORD);
    expect(await phone.files.read((await phone.repo.listPages('l1'))[0].imagePath)).toEqual(PAGE_BYTES);
    const fromMirror = await createServiceTestDeps();
    fromMirror.mirror.files = new Map(deps.mirror.files);
    await restoreFromMirror(fromMirror, PASSWORD);
    expect(await fromMirror.repo.listPages('l1')).toHaveLength(1);
  });
});
