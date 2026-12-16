/** @file processLetter.test.ts — Tests the scan → OCR → redaction → analysis → save pipeline (spec E3, P6, A1, E9). */
import { decodeEvent } from '../../domain/eventText';
import { processLetter, retryWaiting } from '../processLetter';
import { createServiceTestDeps } from '../testing/testDeps';
import { makeSender, validAnalysis } from '../../domain/__tests__/fixtures';
import { AiError, AI_ERROR_MESSAGES } from '../../platform/ai/aiErrors';

const IBAN = 'DE89 3704 0044 0532 0130 00';
const input = { imagePaths: ['file://p1.jpg', 'file://p2.jpg'], source: 'Kamera' };

const setup = async () => {
  const deps = await createServiceTestDeps();
  deps.ocr.text = `Bescheid. Zahlung auf ${IBAN} bis zum 18.11.2026 zu entrichten.`;
  deps.ai.response = validAnalysis();
  return deps;
};

describe('processLetter', () => {
  it('sends redacted text and keeps the IBAN locally', async () => {
    const deps = await setup();
    const r = await processLetter(deps, input);
    expect(r.kind).toBe('letter');
    expect(deps.ai.received[0]).toContain('[IBAN_1]');
    expect(deps.ai.received[0]).not.toContain(IBAN);
    const letter = r.kind === 'letter' ? await deps.repo.getLetter(r.letterId) : null;
    expect(letter?.iban).toBe(IBAN);
    expect(letter?.originalText).toContain(IBAN);
    expect(letter?.privacyModeActive).toBe(true);
    expect(letter?.verified).toBe(false);
    expect(letter?.dueDate).toBe('2026-11-18');
    expect(letter?.aiAnalyzedAt).not.toBeNull();
  });
  it('asks for the explanation in the explanation language, not the app language', async () => {
    const deps = await setup();
    await deps.repo.saveSettings({ ...(await deps.repo.getSettings()), language: 'de', explanationLanguage: 'fa' });
    const r = await processLetter(deps, input);
    expect(deps.ai.tasks[0].system).toContain('Persisch');
    const letter = r.kind === 'letter' ? await deps.repo.getLetter(r.letterId) : null;
    expect(letter?.nativeLanguage).toBe('fa');
  });
  it('uses the app language when no explanation language is set', async () => {
    const deps = await setup();
    await deps.repo.saveSettings({ ...(await deps.repo.getSettings()), language: 'fr' });
    await processLetter(deps, input);
    expect(deps.ai.tasks[0].system).toContain('Französisch');
  });
  it('sends the original text when privacy mode is off', async () => {
    const deps = await setup();
    await deps.repo.saveSettings({ ...(await deps.repo.getSettings()), privacyMode: false });
    await processLetter(deps, input);
    expect(deps.ai.received[0]).toContain(IBAN);
  });
  it('stores all pages and a received event', async () => {
    const deps = await setup();
    const r = await processLetter(deps, input);
    const id = r.kind === 'letter' ? r.letterId : '';
    expect((await deps.repo.listPages(id)).map((p) => p.imagePath)).toEqual(input.imagePaths);
    // Copied out of the cache, so the images survive and can be backed up.
    expect(deps.files.persisted).toEqual(input.imagePaths);
    const first = (await deps.repo.listEvents(id))[0];
    expect(first.kind).toBe('received');
    expect(decodeEvent(first.text, 'de')).toBe('Gescannt (Kamera) · lokal geschwärzt');
  });
  it('refuses unreadable photos in privacy mode without calling the AI', async () => {
    const deps = await setup();
    deps.ocr.confidence = 0.5;
    expect((await processLetter(deps, input)).kind).toBe('unreadable');
    expect(deps.ai.received).toEqual([]);
    expect(await deps.repo.listLetters()).toEqual([]);
  });
  it('saves nothing for a non-letter', async () => {
    const deps = await setup();
    deps.ai.response = { ...validAnalysis(), isLetter: false };
    expect((await processLetter(deps, input)).kind).toBe('not_a_letter');
    expect(await deps.repo.listLetters()).toEqual([]);
  });
  it('flags advertising', async () => {
    const deps = await setup();
    deps.ai.response = { ...validAnalysis(), letterType: 'advertising' };
    expect((await processLetter(deps, input)).kind).toBe('advertising');
  });
  it('waits for a connection when offline but keeps the OCR text searchable', async () => {
    const deps = await setup();
    deps.network.online = false;
    const r = await processLetter(deps, input);
    expect(r.kind).toBe('waiting');
    const letter = r.kind === 'waiting' ? await deps.repo.getLetter(r.letterId) : null;
    expect(letter?.status).toBe('waiting_for_connection');
    expect(letter?.originalText).toContain('Bescheid');
    expect(deps.ai.received).toEqual([]);
  });
  it('invalid_ai_response_keeps_letter', async () => {
    const deps = await setup();
    deps.ai.response = {};
    const r = await processLetter(deps, input);
    expect(r.kind).toBe('waiting');
    expect(await deps.repo.listLetters()).toHaveLength(1);
  });
  it('keeps the letter when the AI fails', async () => {
    const deps = await setup();
    deps.ai.error = new Error('timeout');
    expect((await processLetter(deps, input)).kind).toBe('waiting');
  });
  it('uses the learned folder of a known sender and does not ask', async () => {
    const deps = await setup();
    await deps.repo.saveSender(makeSender({ id: 'known', defaultFolder: 'Steuern' }));
    const r = await processLetter(deps, input);
    expect(r).toMatchObject({ kind: 'letter', askFolder: false, learnedFolder: 'Steuern' });
    const letter = r.kind === 'letter' ? await deps.repo.getLetter(r.letterId) : null;
    expect(letter?.folder).toBe('Steuern');
    expect(letter?.senderId).toBe('known');
  });
  it('asks for the folder with a new sender', async () => {
    const deps = await setup();
    expect(await processLetter(deps, input)).toMatchObject({ kind: 'letter', askFolder: true });
    expect(await deps.repo.listSenders()).toHaveLength(1);
  });
  it('reports the four progress steps in order', async () => {
    const deps = await setup();
    const steps: number[] = [];
    await processLetter({ ...deps, onProgress: (s) => steps.push(s) }, input);
    expect(steps).toEqual([1, 2, 3, 4]);
  });
  it('derives the traffic-light inputs from the analysis', async () => {
    const deps = await setup();
    deps.ai.response = { ...validAnalysis(), due: { date: null, relativeDays: 21, source: 'innerhalb von drei Wochen' } };
    const r = await processLetter(deps, input);
    const letter = r.kind === 'letter' ? await deps.repo.getLetter(r.letterId) : null;
    expect(letter?.dueRelativeDays).toBe(21);
    expect(letter?.receivedOn).toBe('2026-11-15');
  });
});

describe('processLetter with own AI connection', () => {
  const withProfile = async () => {
    const deps = await setup();
    await deps.repo.saveSettings({ ...(await deps.repo.getSettings()), profile: { firstName: '', lastName: '', zip: '', place: '', name: 'Anna Beispiel', street: 'Lindenweg 5', city: '80331 München', email: '', phone: '' } });
    deps.ocr.text = `Frau Anna Beispiel, Lindenweg 5. Zahlung auf ${IBAN} bis zum 18.11.2026.`;
    return deps;
  };
  it('ohne_verbindung_kein_aufruf', async () => {
    const deps = await setup();
    deps.ai.error = new AiError('noConnection');
    const r = await processLetter(deps, input);
    expect(r.kind).toBe('waiting');
    const letter = r.kind === 'waiting' ? await deps.repo.getLetter(r.letterId) : null;
    expect(letter?.status).toBe('waiting_for_connection');
  });
  it('profil_wird_gefiltert', async () => {
    const deps = await withProfile();
    await processLetter(deps, input);
    expect(deps.ai.received[0]).not.toMatch(/Anna|Beispiel|Lindenweg/);
    expect(deps.ai.received[0]).toContain('[NAME_1]');
  });
  it('antwort_wird_zusammengesetzt', async () => {
    const deps = await withProfile();
    deps.ai.response = { ...validAnalysis(), todo: 'Als [NAME_1] bis 18.11. überweisen.' };
    const r = await processLetter(deps, input);
    const letter = r.kind === 'letter' ? await deps.repo.getLetter(r.letterId) : null;
    expect(letter?.todo).toBe('Als Anna Beispiel bis 18.11. überweisen.');
    expect(letter?.iban).toBe(IBAN);
  });
  it('muttersprache_erklaerung_wird_gespeichert', async () => {
    const deps = await withProfile();
    await deps.repo.saveSettings({ ...(await deps.repo.getSettings()), language: 'fa' });
    deps.ai.response = { ...validAnalysis(), explanationNative: 'نامه برای [NAME_1]', todoNative: 'پرداخت کن' };
    const r = await processLetter(deps, input);
    const letter = r.kind === 'letter' ? await deps.repo.getLetter(r.letterId) : null;
    expect(deps.ai.tasks[0].system).toContain('Persisch');
    expect(letter).toMatchObject({ letterLanguage: 'de', explanationNative: 'نامه برای Anna Beispiel', todoNative: 'پرداخت کن', nativeLanguage: 'fa' });
  });
  it('ohne_spracheinstellung_geraetesprache', async () => {
    const deps = await setup();
    const r = await processLetter(deps, input);
    const letter = r.kind === 'letter' ? await deps.repo.getLetter(r.letterId) : null;
    expect(letter?.nativeLanguage).toBe('de');
  });
  it('unbekannter_platzhalter_frist', async () => {
    const deps = await setup();
    deps.ai.response = { ...validAnalysis(), due: { date: '2026-11-18', relativeDays: null, source: 'bis [X_9]' } };
    const r = await processLetter(deps, input);
    const letter = r.kind === 'letter' ? await deps.repo.getLetter(r.letterId) : null;
    expect(letter?.confidenceDue).toBe(0);
    expect(letter?.dueSource).toBe('bis [X_9]');
    expect(letter?.confidenceAmount).toBe(0.99);
  });
  const connected = async () => {
    const deps = await setup();
    await deps.repo.saveSettings({ ...(await deps.repo.getSettings()), aiConnection: { provider: 'openai', model: 'gpt-4.1-mini', baseUrl: null } });
    return deps;
  };
  it('vorschau_abgelehnt', async () => {
    const deps = await connected();
    const shown: string[] = [];
    const r = await processLetter({ ...deps, confirmSend: async (t) => { shown.push(t); return false; } }, input);
    expect(r.kind).toBe('waiting');
    expect(deps.ai.received).toEqual([]);
    expect(shown[0]).toContain('[IBAN_1]');
    expect((await deps.repo.getSettings()).aiPreviewSeen).toBe(false);
  });
  it('vorschau_bestaetigt', async () => {
    const deps = await connected();
    const r = await processLetter({ ...deps, confirmSend: async () => true }, input);
    expect(r.kind).toBe('letter');
    expect((await deps.repo.getSettings()).aiPreviewSeen).toBe(true);
  });
  it('ohne_vorschau_wird_nicht_gesendet', async () => {
    const deps = await connected();
    const r = await processLetter(deps, input);
    expect(r.kind).toBe('waiting');
    expect(deps.ai.received).toEqual([]);
  });
  it('ki_fehler_wird_gemerkt', async () => {
    const deps = await setup();
    deps.ai.error = new AiError('auth');
    await processLetter(deps, input);
    expect((await deps.repo.getSettings()).aiLastError).toBe('ai.auth');
    deps.ai.error = null;
    await processLetter(deps, input);
    expect((await deps.repo.getSettings()).aiLastError).toBeNull();
  });
  it('netzfehler_wird_nicht_gemerkt', async () => {
    const deps = await setup();
    deps.ai.error = new AiError('network');
    await processLetter(deps, input);
    expect((await deps.repo.getSettings()).aiLastError).toBeNull();
  });
  it('nachholen_zeigt_vorschau_einmal', async () => {
    const deps = await connected();
    deps.network.online = false;
    await processLetter(deps, input);
    await processLetter(deps, input);
    deps.network.online = true;
    expect(await retryWaiting(deps)).toBe(0);
    expect(deps.ai.received).toEqual([]);
    const shown: string[] = [];
    expect(await retryWaiting({ ...deps, confirmSend: async (t) => { shown.push(t); return true; } })).toBe(2);
    expect(shown).toHaveLength(1);
    expect(deps.ai.received).toHaveLength(2);
  });
});

describe('retryWaiting', () => {
  it('analyses waiting letters once online', async () => {
    const deps = await setup();
    deps.network.online = false;
    const r = await processLetter(deps, input);
    deps.network.online = true;
    expect(await retryWaiting(deps)).toBe(1);
    const letter = r.kind === 'waiting' ? await deps.repo.getLetter(r.letterId) : null;
    expect(letter?.status).toBe('open');
    expect(letter?.title).toBe('Kfz-Steuer 2027');
    expect(deps.ai.received[0]).toContain('[IBAN_1]');
  });
  it('removes a waiting scan that turns out not to be a letter, with its pages and placeholder sender', async () => {
    const deps = await setup();
    deps.network.online = false;
    await processLetter(deps, input);
    deps.network.online = true;
    deps.ai.response = { ...validAnalysis(), isLetter: false };
    expect(await retryWaiting(deps)).toBe(1);
    expect(await deps.repo.listLetters()).toEqual([]);
    expect(await deps.repo.listSenders()).toEqual([]);
    expect(deps.files.deleted).toEqual(['file://p1.jpg', 'file://p2.jpg']);
  });
  it('removes the placeholder sender after a successful analysis', async () => {
    const deps = await setup();
    deps.network.online = false;
    await processLetter(deps, input);
    deps.network.online = true;
    await retryWaiting(deps);
    expect((await deps.repo.listSenders()).map((s) => s.name)).not.toContain('Unbekannter Absender');
  });
  it('does nothing while offline', async () => {
    const deps = await setup();
    deps.network.online = false;
    await processLetter(deps, input);
    expect(await retryWaiting(deps)).toBe(0);
  });
});
