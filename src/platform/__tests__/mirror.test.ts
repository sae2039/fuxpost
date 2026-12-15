/** @file mirror.test.ts — The composed mirror writes the encrypted backup files to the private and the public folder; the public one may fail without harm. */
import { composeMirror } from '../composeMirror';
import { FakeMirror } from '../fakes';
import type { MirrorPort } from '../ports';

/** Mirror whose every call fails (folder not granted or not writable). */
const brokenMirror = (): MirrorPort => {
  const fail = async (): Promise<never> => { throw new Error('kein Zugriff'); };
  return { write: fail, read: fail, list: fail, remove: fail, clear: fail };
};

const bytes = (s: string) => new TextEncoder().encode(s);

describe('composeMirror', () => {
  it('schreibt_in_beide', async () => {
    const a = new FakeMirror(); const b = new FakeMirror();
    await composeMirror(a, b).write('snapshot.fxb', bytes('x'));
    expect(await a.list()).toEqual(['snapshot.fxb']);
    expect(await b.list()).toEqual(['snapshot.fxb']);
  });
  it('write_laeuft_weiter_wenn_secondary_ausfaellt', async () => {
    const a = new FakeMirror();
    await expect(composeMirror(a, brokenMirror()).write('snapshot.fxb', bytes('x'))).resolves.toBeUndefined();
    expect(await a.list()).toEqual(['snapshot.fxb']);
  });
  it('liest_aus_secondary_wenn_primary_leer', async () => {
    const a = new FakeMirror(); const b = new FakeMirror();
    await b.write('snapshot.fxb', bytes('aus-oeffentlichem-ordner'));
    const m = composeMirror(a, b);
    expect(new TextDecoder().decode((await m.read('snapshot.fxb'))!)).toBe('aus-oeffentlichem-ordner');
    expect(await m.list()).toEqual(['snapshot.fxb']);
  });
  it('liste_ist_vereinigung_ohne_doppelte', async () => {
    const a = new FakeMirror(); const b = new FakeMirror();
    await a.write('snapshot.fxb', bytes('1')); await a.write('page-p1.fxb', bytes('2')); await b.write('snapshot.fxb', bytes('1'));
    expect((await composeMirror(a, b).list()).sort()).toEqual(['page-p1.fxb', 'snapshot.fxb']);
  });
  it('remove_und_clear_leeren_beide', async () => {
    const a = new FakeMirror(); const b = new FakeMirror();
    const m = composeMirror(a, b);
    await m.write('snapshot.fxb', bytes('1')); await m.write('page-p1.fxb', bytes('2'));
    await m.remove('page-p1.fxb');
    expect(await b.list()).toEqual(['snapshot.fxb']);
    await m.clear();
    expect(await a.list()).toEqual([]);
    expect(await b.list()).toEqual([]);
  });
  it('liest_trotz_ausfall_des_secondary', async () => {
    const a = new FakeMirror();
    await a.write('snapshot.fxb', bytes('1'));
    const m = composeMirror(a, brokenMirror());
    expect(await m.list()).toEqual(['snapshot.fxb']);
    expect(await m.read('snapshot.fxb')).not.toBeNull();
    await expect(m.clear()).resolves.toBeUndefined();
  });
});
