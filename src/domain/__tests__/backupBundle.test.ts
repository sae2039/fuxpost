/** @file backupBundle.test.ts — Tests packing all backup files into one export file. */
import { packBundle, unpackBundle } from '../backupBundle';

describe('backup bundle', () => {
  it('round-trips three files including an empty one and an umlaut name', () => {
    const files = [
      { name: 'snapshot.fxb', data: new Uint8Array([1, 2, 3]) },
      { name: 'page-ä1.fxb', data: new Uint8Array(0) },
      { name: 'page-2.fxb', data: new Uint8Array(300).fill(9) },
    ];
    expect(unpackBundle(packBundle(files))).toEqual(files);
  });
  it('rejects bytes that are no bundle', () => {
    expect(() => unpackBundle(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]))).toThrow();
    expect(() => unpackBundle(new Uint8Array(0))).toThrow();
  });
  it('rejects a truncated bundle', () => {
    const b = packBundle([{ name: 'a', data: new Uint8Array(50) }]);
    expect(() => unpackBundle(b.slice(0, b.length - 10))).toThrow();
  });
});
