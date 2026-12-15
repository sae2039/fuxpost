/** @file reviewFixes.test.ts — Fixes from the external review: nothing of the user's work is lost silently, paper and tone stay with the draft, sending is all-or-nothing (K2, W4, W6, W8, W9). */
import { processLetter, retryWaiting } from '../processLetter';
import { recordSent } from '../sendService';
import { editLetterDetails } from '../letterActions';
import { buildOriginalPdf } from '../originalExport';
import { reopenSentAsDraft } from '../workDrafts';
import { createServiceTestDeps } from '../testing/testDeps';
import { makeLetter, makeSender, validAnalysis } from '../../domain/__tests__/fixtures';

const draft = { letterId: 'l1', to: 'Frau A\nStraße 1\n12345 Ort', subject: 'Betreff', body: 'Text' };

describe('K2 automatic cleanup keeps the user\'s work', () => {
  it('wartender_scan_mit_antwort_wird_nicht_geloescht', async () => {
    const deps = await createServiceTestDeps();
    deps.ocr.text = 'Bescheid';
    deps.ai.response = validAnalysis();
    deps.network.online = false;
    const r = await processLetter(deps, { imagePaths: ['file://p1.jpg'], source: 'Kamera' });
    const id = r.kind === 'waiting' ? r.letterId : '';
    await deps.repo.saveWorkDraft({ id: 'w1', letterId: id, content: draft, layout: 'din5008', source: { kind: 'ai', draft }, updatedAt: '' });
    deps.network.online = true;
    deps.ai.response = { ...validAnalysis(), isLetter: false };
    await retryWaiting(deps);
    expect(await deps.repo.getLetter(id)).not.toBeNull();
    expect(await deps.repo.getWorkDraft('w1')).not.toBeNull();
    expect(deps.files.deleted).toEqual([]);
  });
});

describe('W8 recordSent is all or nothing', () => {
  it('fehler_nach_dem_ersten_schreiben_hinterlaesst_nichts_und_der_entwurf_bleibt', async () => {
    const deps = await createServiceTestDeps();
    await deps.repo.saveLetter(makeLetter());
    await deps.repo.saveWorkDraft({ id: 'w1', letterId: 'l1', content: draft, layout: 'din5008', source: { kind: 'ai', draft }, updatedAt: '' });
    deps.repo.addEvent = async () => { throw new Error('disk full'); };
    await expect(recordSent(deps, draft, 'print', 'din5008', 'w1')).rejects.toThrow('disk full');
    expect(await deps.repo.listSentDrafts()).toEqual([]);
    expect(await deps.repo.getWorkDraft('w1')).not.toBeNull();
    expect((await deps.repo.getLetter('l1'))?.status).toBe('open');
  });
});

describe('W9 corrected todo drops the old translation', () => {
  it('todoNative_wird_geleert_wenn_die_aufgabe_sich_aendert', async () => {
    const deps = await createServiceTestDeps();
    await deps.repo.saveSender(makeSender());
    await deps.repo.saveLetter(makeLetter({ todoNative: 'Alt übersetzt', nativeLanguage: 'tr' }));
    await editLetterDetails(deps, 'l1', { title: 'T', todo: 'Neue Aufgabe', senderName: 'Hauptzollamt Düsseldorf' });
    expect((await deps.repo.getLetter('l1'))?.todoNative).toBeNull();
  });
  it('todoNative_bleibt_wenn_die_aufgabe_gleich_bleibt', async () => {
    const deps = await createServiceTestDeps();
    await deps.repo.saveSender(makeSender());
    const l = makeLetter({ todoNative: 'Alt übersetzt', nativeLanguage: 'tr' });
    await deps.repo.saveLetter(l);
    await editLetterDetails(deps, 'l1', { title: 'Neuer Titel', todo: l.todo, senderName: 'Hauptzollamt Düsseldorf' });
    expect((await deps.repo.getLetter('l1'))?.todoNative).toBe('Alt übersetzt');
  });
});

describe('W4 paper stays with the letter', () => {
  it('papier_wird_beim_protokollieren_gespeichert_und_beim_zurueckholen_wiederhergestellt', async () => {
    const deps = await createServiceTestDeps();
    await deps.repo.saveSettings({ ...(await deps.repo.getSettings()), paper: { size: 'a5', orientation: 'landscape' } });
    const rec = await recordSent(deps, { ...draft, letterId: null }, 'print', 'din5008');
    expect(rec.paper).toEqual({ size: 'a5', orientation: 'landscape' });
    expect((await deps.repo.listSentDrafts())[0].paper).toEqual({ size: 'a5', orientation: 'landscape' });
    await deps.repo.saveSettings({ ...(await deps.repo.getSettings()), paper: { size: 'a4', orientation: 'portrait' } });
    expect((await reopenSentAsDraft(deps, rec.id)).paper).toEqual({ size: 'a5', orientation: 'landscape' });
  });
  it('alte_eintraege_ohne_papier_lesen_sich_ohne_papier', async () => {
    const deps = await createServiceTestDeps();
    await deps.repo.saveSentDraft({ id: 'd1', letterId: null, way: 'pdf', to: 'A', subject: 'S', body: 'B', sentAt: '2026-11-16T09:00:00.000Z', layout: 'din5008' });
    expect((await deps.repo.listSentDrafts())[0].paper).toBeUndefined();
  });
});

describe('W6 one sheet per scan', () => {
  it('jedes_bild_liegt_in_einem_blattgrossen_block_und_nur_zwischen_den_bloecken_ist_ein_umbruch', async () => {
    const deps = await createServiceTestDeps();
    await deps.repo.saveLetter(makeLetter());
    await deps.repo.savePage({ id: 'p1', letterId: 'l1', number: 1, imagePath: 'file://p1.jpg', ocrConfidence: 1 });
    await deps.repo.savePage({ id: 'p2', letterId: 'l1', number: 2, imagePath: 'file://p2.jpg', ocrConfidence: 1 });
    await buildOriginalPdf(deps, 'l1');
    const html = deps.output.calls.find((c) => c.kind === 'pdf')!.arg;
    expect(html.match(/class="sheet"/g)).toHaveLength(2);
    expect(html).toContain('height: 297mm');
    expect(html).toContain('object-fit: contain');
    expect(html.match(/break-after: page/g)).toHaveLength(1);
  });
});
