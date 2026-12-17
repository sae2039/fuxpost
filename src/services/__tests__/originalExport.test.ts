/** @file originalExport.test.ts — Share or save the scanned original as PDF without OCR text (K1, K2, A1). */
import { buildOriginalPdf, shareOriginal, saveOriginal, printOriginal } from '../originalExport';
import { createServiceTestDeps } from '../testing/testDeps';
import { makeLetter } from '../../domain/__tests__/fixtures';

const setup = async () => {
  const deps = await createServiceTestDeps();
  await deps.repo.saveLetter(makeLetter({ originalText: 'GEHEIMER OCR TEXT' }));
  await deps.repo.savePage({ id: 'p2', letterId: 'l1', number: 2, imagePath: 'file://p2.jpg', ocrConfidence: 1 });
  await deps.repo.savePage({ id: 'p1', letterId: 'l1', number: 1, imagePath: 'file://p1.jpg', ocrConfidence: 1 });
  return deps;
};

describe('original export', () => {
  it('buildOriginalPdf_enthaelt_alle_seiten_ohne_ocr_text', async () => {
    const deps = await setup();
    const path = await buildOriginalPdf(deps, 'l1');
    const html = deps.output.calls.find((c) => c.kind === 'pdf')!.arg;
    expect(path).toBe('file://letter.pdf');
    expect(html.match(/src="data:image\/jpeg;base64,/g)).toHaveLength(2);
    expect(html).not.toContain('GEHEIMER OCR TEXT');
    expect(html).not.toContain('file://');
  });
  it('pdf_has_each_page_once_in_letter_order', async () => {
    const deps = await setup();
    deps.files.contents.set('file://p1.jpg', new Uint8Array([1]));
    deps.files.contents.set('file://p2.jpg', new Uint8Array([2]));
    await buildOriginalPdf(deps, 'l1');
    const html = deps.output.calls.find((c) => c.kind === 'pdf')!.arg;
    expect(html.split('AQ==')).toHaveLength(2);
    expect(html.split('Ag==')).toHaveLength(2);
    expect(html.indexOf('AQ==')).toBeLessThan(html.indexOf('Ag=='));
  });
  it('single_page_is_a_pdf_too', async () => {
    const deps = await createServiceTestDeps();
    await deps.repo.saveLetter(makeLetter());
    await deps.repo.savePage({ id: 'p1', letterId: 'l1', number: 1, imagePath: 'file://p1.jpg', ocrConfidence: 1 });
    expect(await buildOriginalPdf(deps, 'l1')).toBe('file://letter.pdf');
  });
  it('no_pages_throws_and_makes_no_pdf', async () => {
    const deps = await createServiceTestDeps();
    await deps.repo.saveLetter(makeLetter());
    await expect(buildOriginalPdf(deps, 'l1')).rejects.toMatchObject({ key: 'error.noPages' });
    expect(deps.output.calls).toEqual([]);
  });
  it('unreadable_page_throws_and_makes_no_pdf', async () => {
    const deps = await setup();
    deps.files.missing.add('file://p2.jpg');
    await expect(shareOriginal(deps, 'l1')).rejects.toMatchObject({ key: 'error.pageUnreadable' });
    expect(deps.output.calls).toEqual([]);
  });
  it('empty_page_file_counts_as_unreadable', async () => {
    const deps = await setup();
    deps.files.contents.set('file://p1.jpg', new Uint8Array([]));
    await expect(buildOriginalPdf(deps, 'l1')).rejects.toMatchObject({ key: 'error.pageUnreadable' });
  });
  it('print_original_prints_all_pages_without_ocr_text', async () => {
    const deps = await setup();
    await printOriginal(deps, 'l1');
    const print = deps.output.calls.find((c) => c.kind === 'print')!;
    expect(print.arg.match(/src="data:image\/jpeg;base64,/g)).toHaveLength(2);
    expect(print.arg).not.toContain('GEHEIMER OCR TEXT');
    expect(deps.output.calls.map((c) => c.kind)).toEqual(['print']);
  });
  it('shareOriginal_teilt_und_loescht_temp', async () => {
    const deps = await setup();
    await shareOriginal(deps, 'l1');
    expect(deps.output.calls.map((c) => c.kind)).toEqual(['pdf', 'share']);
    expect(deps.files.deleted).toEqual(['file://letter.pdf']);
  });
  it('shareOriginal_loescht_temp_bei_fehler', async () => {
    const deps = await setup();
    deps.output.share = async () => { throw new Error('cancelled'); };
    await expect(shareOriginal(deps, 'l1')).rejects.toThrow('cancelled');
    expect(deps.files.deleted).toEqual(['file://letter.pdf']);
  });
  it('saveOriginal_schreibt_in_ordner_und_loescht_temp', async () => {
    const deps = await setup();
    const name = await saveOriginal(deps, 'l1', 'content://folder');
    expect(name).toBe('Original-Kfz-Steuer 2027.pdf');
    expect(deps.output.saved).toEqual([{ dirUri: 'content://folder', name, pdfPath: 'file://letter.pdf' }]);
    expect(deps.files.deleted).toEqual(['file://letter.pdf']);
  });
});
