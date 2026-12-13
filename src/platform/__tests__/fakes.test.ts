/** @file fakes.test.ts — The backup cloud fake behaves like a real store: upload, download, list, remove, preset error. */
import { FakeBackupCloud } from '../fakes';

describe('FakeBackupCloud', () => {
  it('returns what was uploaded and null for a missing file, then forgets removed files', async () => {
    const cloud = new FakeBackupCloud();
    await cloud.upload('a.fxb', new Uint8Array([1, 2]));
    expect(Array.from((await cloud.download('a.fxb')) ?? [])).toEqual([1, 2]);
    expect(await cloud.download('b.fxb')).toBeNull();
    await cloud.remove('a.fxb');
    expect(await cloud.list()).toEqual([]);
  });
  it('hands out the preset Google name', () => {
    const cloud = new FakeBackupCloud();
    expect(cloud.signedInName()).toEqual({ firstName: 'Ali', lastName: 'Eskandary' });
  });
  it('throws the preset error on download', async () => {
    const cloud = new FakeBackupCloud();
    cloud.error = new Error('offline');
    await expect(cloud.download('a.fxb')).rejects.toThrow('offline');
  });
});
