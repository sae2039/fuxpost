/** @file mirrorService.ts — The local mirror: the same encrypted files that go to the cloud are also kept in a folder of the app, which the system backup brings back after a reinstall. */
import type { ServiceDeps } from './deps';

/** Name of the snapshot file (same in cloud, mirror and export). */
export const SNAPSHOT_FILE = 'snapshot.fxb';
/** The backup key wrapped with the recovery key (so the 24 words can open the mirror). */
export const RECOVERY_FILE = 'recovery.fxk';
/** Prefix of the page image files. */
export const PAGE_PREFIX = 'page-';

/**
 * Brings the mirror up to date: writes the given files, removes page files that no longer exist.
 * @param deps Services. @param files Files to write. @param keepPages Names of the page files that must stay.
 */
export const syncMirror = async (deps: ServiceDeps, files: { name: string; data: Uint8Array }[], keepPages: Set<string>): Promise<void> => {
  for (const f of files) await deps.mirror.write(f.name, f.data);
  for (const name of await deps.mirror.list()) if (name.startsWith(PAGE_PREFIX) && !keepPages.has(name)) await deps.mirror.remove(name);
};

/**
 * True when the app folder holds a local backup (found after a reinstall).
 * @param deps Services.
 */
export const hasLocalMirror = async (deps: ServiceDeps): Promise<boolean> => (await deps.mirror.list()).includes(SNAPSHOT_FILE);
