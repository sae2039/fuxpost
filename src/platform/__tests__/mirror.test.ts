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
  it('liest_und_listet_trotz_ausfall_des_secondary', async () => {
    const a = new FakeMirror();
    await a.write('snapshot.fxb', bytes('1'));
    const m = composeMirror(a, brokenMirror());
    expect(await m.list()).toEqual(['snapshot.fxb']);
    expect(await m.read('snapshot.fxb')).not.toBeNull();
  });
  it('clear_meldet_fehler_des_oeffentlichen_ordners_nach_dem_leeren_des_privaten', async () => {
    const a = new FakeMirror();
    await a.write('snapshot.fxb', bytes('1'));
    await expect(composeMirror(a, brokenMirror()).clear()).rejects.toThrow('kein Zugriff');
    expect(await a.list()).toEqual([]);
  });
  it('liest_den_neueren_stand_wenn_beide_ordner_die_datei_haben', async () => {
    const a = new FakeMirror(); const b = new FakeMirror();
    await a.write('snapshot.fxb', bytes('alt')); a.times.set('snapshot.fxb', 1000);
    await b.write('snapshot.fxb', bytes('neu')); b.times.set('snapshot.fxb', 2000);
    expect(new TextDecoder().decode((await composeMirror(a, b).read('snapshot.fxb'))!)).toBe('neu');
    a.times.set('snapshot.fxb', 3000);
    expect(new TextDecoder().decode((await composeMirror(a, b).read('snapshot.fxb'))!)).toBe('alt');
  });
  it('ohne_zeitangabe_gewinnt_der_private_ordner', async () => {
    const a = new FakeMirror(); const b = new FakeMirror();
    await a.write('snapshot.fxb', bytes('privat')); await b.write('snapshot.fxb', bytes('oeffentlich'));
    expect(new TextDecoder().decode((await composeMirror(a, b).read('snapshot.fxb'))!)).toBe('privat');
  });
});

describe('composeMirror.copyToSecondary (A13)', () => {
  it('kopiert_den_ganzen_privaten_bestand_und_restore_aus_dem_oeffentlichen_ordner_allein_geht', async () => {
    const a = new FakeMirror(); const b = new FakeMirror();
    await a.write('snapshot.fxb', bytes('s'));
    await a.write('page-p1.fxb', bytes('p'));
    await composeMirror(a, b).copyToSecondary?.();
    expect([...b.files.keys()].sort()).toEqual(['page-p1.fxb', 'snapshot.fxb']);
    a.files.clear();
    const alone = composeMirror(a, b);
    expect(await alone.read('page-p1.fxb')).toEqual(bytes('p'));
  });
  it('zugriff_entzogen_meldet_publicFolderDenied', async () => {
    const a = new FakeMirror();
    await a.write('snapshot.fxb', bytes('s'));
    await expect(composeMirror(a, brokenMirror()).copyToSecondary?.()).rejects.toMatchObject({ key: 'error.publicFolderDenied' });
  });
  it('unvollstaendige_kopie_meldet_backupIncomplete', async () => {
    const a = new FakeMirror(); const b = new FakeMirror();
    await a.write('snapshot.fxb', bytes('s'));
    b.write = async () => undefined;
    await expect(composeMirror(a, b).copyToSecondary?.()).rejects.toMatchObject({ key: 'error.backupIncomplete' });
  });
});
