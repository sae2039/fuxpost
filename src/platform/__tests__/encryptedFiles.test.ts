/** @file encryptedFiles.test.ts — Page images are encrypted on the phone and decrypted only for reading and viewing. */
import { createEncryptedFiles } from '../encryptedFiles';
import { FakeFiles } from '../fakes';

const KEY = new Uint8Array(32).fill(4);
const IMAGE = new Uint8Array([9, 8, 7, 6, 5]);

/** Encrypted files over a fake inner store and a fake view cache. */
const setup = () => {
  const inner = new FakeFiles();
  const cache = new Map<string, Uint8Array>();
  let counter = 0;
  const files = createEncryptedFiles(inner, KEY, (n) => new Uint8Array(n).fill(++counter % 255), {
    writeView: async (name, data) => { cache.set(`file://cache/${name}`, data); return `file://cache/${name}`; },
    clearViews: async () => { cache.clear(); },
  });
  return { inner, files, cache };
};

describe('createEncryptedFiles', () => {
  it('write_encrypts_and_read_decrypts', async () => {
    const { inner, files } = setup();
    const path = await files.write('p1.jpg', IMAGE);
    expect(path.endsWith('.enc')).toBe(true);
    expect(inner.contents.get(path)).not.toEqual(IMAGE);
    expect(await files.read(path)).toEqual(IMAGE);
  });
  it('persist_copies_a_scan_encrypted', async () => {
    const { inner, files } = setup();
    inner.contents.set('file://cache/scan.jpg', IMAGE);
    const path = await files.persist('file://cache/scan.jpg');
    expect(path.endsWith('.enc')).toBe(true);
    expect(await files.read(path)).toEqual(IMAGE);
  });
  it('view_gives_a_plain_copy_and_clearViews_removes_it', async () => {
    const { files, cache } = setup();
    const path = await files.write('p1.jpg', IMAGE);
    const uri = await files.view(path);
    expect(cache.get(uri)).toEqual(IMAGE);
    await files.clearViews();
    expect(cache.size).toBe(0);
  });
  it('tampered_file_fails', async () => {
    const { inner, files } = setup();
    const path = await files.write('p1.jpg', IMAGE);
    const bytes = inner.contents.get(path) as Uint8Array;
    bytes[bytes.length - 1] ^= 1;
    await expect(files.read(path)).rejects.toBeDefined();
  });
  it('delete_removes_the_file', async () => {
    const { inner, files } = setup();
    const path = await files.write('p1.jpg', IMAGE);
    await files.delete(path);
    expect(inner.contents.has(path)).toBe(false);
  });
});
