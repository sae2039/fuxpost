/** @file cloudRouter.test.ts — Tests the router that forwards backup calls to the chosen provider, and the folder provider. */
import { createCloudRouter, createSwitchableCloud } from '../cloudRouter';
import { createFolderCloud, type SafAccess } from '../folderCloud';
import type { BackupCloudPort } from '../ports';

const named = (name: string, log: string[]): BackupCloudPort => ({
  signIn: async () => { log.push(`${name}:signIn`); return name; },
  signOut: async () => { log.push(`${name}:signOut`); },
  signedInName: () => null,
  list: async () => { log.push(`${name}:list`); return [name]; },
  upload: async () => { log.push(`${name}:upload`); },
  download: async () => { log.push(`${name}:download`); return null; },
  remove: async () => { log.push(`${name}:remove`); },
});

describe('cloud router', () => {
  it('asks for the provider at call time', async () => {
    const log: string[] = [];
    const a = named('a', log);
    const b = named('b', log);
    let current = a;
    const router = createCloudRouter(() => current);
    expect(await router.list()).toEqual(['a']);
    current = b;
    expect(await router.list()).toEqual(['b']);
    expect(await router.signIn()).toBe('b');
    await router.upload('x', new Uint8Array(1));
    await router.download('x');
    await router.remove('x');
    await router.signOut();
    expect(log).toEqual(['a:list', 'b:list', 'b:signIn', 'b:upload', 'b:download', 'b:remove', 'b:signOut']);
  });
});

const fakeSaf = (): { saf: SafAccess; files: Map<string, Uint8Array> } => {
  const files = new Map<string, Uint8Array>();
  const saf: SafAccess = {
    list: async (dir) => [...files.keys()].filter((u) => u.startsWith(`${dir}/`)).map((uri) => ({ name: uri.slice(dir.length + 1), uri })),
    read: async (uri) => files.get(uri) ?? new Uint8Array(0),
    write: async (dir, name, data) => { files.set(`${dir}/${name}`, data); },
    remove: async (uri) => { files.delete(uri); },
  };
  return { saf, files };
};

describe('folder cloud', () => {
  it('lists only names, uploads, replaces an existing file and downloads', async () => {
    const { saf, files } = fakeSaf();
    const cloud = createFolderCloud(saf, 'content://dir');
    await cloud.upload('snapshot.fxb', new Uint8Array([1]));
    await cloud.upload('snapshot.fxb', new Uint8Array([2, 3]));
    expect(await cloud.list()).toEqual(['snapshot.fxb']);
    expect(files.size).toBe(1);
    expect(await cloud.download('snapshot.fxb')).toEqual(new Uint8Array([2, 3]));
  });
  it('returns null for a missing file and removes files', async () => {
    const { saf } = fakeSaf();
    const cloud = createFolderCloud(saf, 'content://dir');
    expect(await cloud.download('nope.fxb')).toBeNull();
    await cloud.upload('a.fxb', new Uint8Array(1));
    await cloud.remove('a.fxb');
    expect(await cloud.list()).toEqual([]);
  });
});

describe('switchable cloud', () => {
  it('starts on Google and switches with use(); incomplete targets fall back to Google', async () => {
    const log: string[] = [];
    const cloud = createSwitchableCloud({
      google: named('google', log),
      folder: (uri) => named(`folder:${uri}`, log),
      webdav: (cfg) => named(`webdav:${cfg.url}|${cfg.user}|${cfg.password}`, log),
    });
    expect(await cloud.signIn()).toBe('google');
    cloud.use({ provider: 'folder', folderUri: 'content://f' });
    expect(await cloud.signIn()).toBe('folder:content://f');
    cloud.use({ provider: 'webdav', webdavUrl: 'https://x.de/d', webdavUser: 'u', webdavPassword: 'p' });
    expect(await cloud.signIn()).toBe('webdav:https://x.de/d|u|p');
    cloud.use({ provider: 'folder', folderUri: null });
    expect(await cloud.signIn()).toBe('google');
  });
});
