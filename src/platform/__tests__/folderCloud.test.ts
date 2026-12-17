/** @file folderCloud.test.ts — The sync-folder provider replaces a file safely and leaves other files alone. */
import { createFolderCloud, type SafAccess } from '../folderCloud';

/** SAF folder in memory; writes can be made to fail. */
const fakeSaf = () => {
  const files = new Map<string, Uint8Array>([['snapshot.fxb', new Uint8Array([1])], ['urlaub.jpg', new Uint8Array([9])]]);
  const state = { failWrite: null as string | null };
  const saf: SafAccess = {
    list: async () => [...files.keys()].map((name) => ({ name, uri: `saf://${name}` })),
    read: async (uri) => files.get(uri.replace('saf://', '')) as Uint8Array,
    write: async (_dir, name, data) => {
      if (state.failWrite && name.includes(state.failWrite)) throw new Error('Schreiben fehlgeschlagen');
      files.set(name, data);
    },
    remove: async (uri) => { files.delete(uri.replace('saf://', '')); },
  };
  return { files, state, saf };
};

describe('folder cloud upload', () => {
  it('upload_keeps_old_when_write_fails: the existing file survives a failed replacement', async () => {
    const { files, state, saf } = fakeSaf();
    state.failWrite = 'snapshot';
    await expect(createFolderCloud(saf, 'saf://dir').upload('snapshot.fxb', new Uint8Array([2]))).rejects.toThrow('Schreiben fehlgeschlagen');
    expect(files.get('snapshot.fxb')).toEqual(new Uint8Array([1]));
  });
  it('replaces the file and leaves no temporary file or foreign file changed', async () => {
    const { files, saf } = fakeSaf();
    await createFolderCloud(saf, 'saf://dir').upload('snapshot.fxb', new Uint8Array([2]));
    expect([...files.keys()].sort()).toEqual(['snapshot.fxb', 'urlaub.jpg']);
    expect(files.get('snapshot.fxb')).toEqual(new Uint8Array([2]));
    expect(files.get('urlaub.jpg')).toEqual(new Uint8Array([9]));
  });
});

describe('folder cloud: interrupted replacement', () => {
  it('last_write_fails_restore_still_gets_the_new_snapshot', async () => {
    const { files, saf } = fakeSaf();
    let writes = 0;
    const flaky: SafAccess = { ...saf, write: async (dir, name, data) => { writes += 1; if (writes === 2) throw new Error('Abbruch'); return saf.write(dir, name, data); } };
    const cloud = createFolderCloud(flaky, 'saf://dir');
    await expect(cloud.upload('snapshot.fxb', new Uint8Array([2]))).rejects.toThrow('Abbruch');
    expect(files.has('snapshot.fxb')).toBe(false);
    expect(await cloud.list()).toContain('snapshot.fxb');
    expect(await cloud.list()).not.toContain('snapshot.fxb.neu');
    expect(await cloud.download('snapshot.fxb')).toEqual(new Uint8Array([2]));
  });
});
