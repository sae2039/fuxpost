/** @file aiConnectionService.test.ts — Tests testing, saving and removing the user's own AI connection. */
import { testAiConnection, saveAiConnection, removeAiConnection, PROBE_MISREAD } from '../aiConnectionService';
import { processLetter } from '../processLetter';
import { AI_ERROR_MESSAGES } from '../../platform/ai/aiErrors';
import { answeringFetch } from '../../platform/fakes';
import { createServiceTestDeps } from '../testing/testDeps';
import { probeAnswer, validAnalysis } from '../../domain/__tests__/fixtures';
import type { AiConnection } from '../../domain/aiConnection';

const OPENAI: AiConnection = { provider: 'openai', model: 'gpt-5.4-mini', baseUrl: null };

/**
 * Fetch fake for an OpenAI-compatible answer; records the user messages.
 * @param status HTTP status. @param content Message content. @param sent Recorded user texts.
 */
const fetchAnswer = (status: number, content: unknown, sent: string[] = []): typeof fetch =>
  (async (_url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body)) as { messages: { role: string; content: string }[] };
    sent.push(body.messages[1].content);
    return { ok: status === 200, status, text: async () => JSON.stringify({ choices: [{ message: { content: JSON.stringify(content) } }] }) } as Response;
  }) as unknown as typeof fetch;

/** Service deps whose fetch answers the probe letter correctly. */
const probedDeps = async () => {
  const deps = await createServiceTestDeps();
  deps.fetch = answeringFetch(probeAnswer());
  return deps;
};

describe('testAiConnection', () => {
  it('test_ok', async () => {
    const sent: string[] = [];
    expect(await testAiConnection(OPENAI, 'k', fetchAnswer(200, probeAnswer(), sent))).toEqual({ ok: true, model: 'gpt-5.4-mini' });
    expect(sent[0]).toContain('Stadtwerke Musterstadt');
  });
  it('test_alle_formate', async () => {
    for (const provider of ['mistral', 'openai', 'gemini', 'anthropic'] as const) {
      expect(await testAiConnection({ provider, model: 'm', baseUrl: null }, 'k', answeringFetch(probeAnswer()))).toEqual({ ok: true, model: 'm' });
    }
  });
  it('test_meldung', async () => {
    expect(await testAiConnection(OPENAI, 'k', fetchAnswer(401, {}))).toEqual({ ok: false, message: AI_ERROR_MESSAGES.auth, key: 'ai.auth', detail: null, tech: 'HTTP 401 · api.openai.com' });
  });
  it('test_schema_falsch', async () => {
    expect(await testAiConnection(OPENAI, 'k', fetchAnswer(200, {}))).toEqual({ ok: false, message: AI_ERROR_MESSAGES.invalid, key: 'ai.invalid', detail: null, tech: null });
  });
  it('test_inhalt_falsch', async () => {
    // Valid format, but the model read another letter: wrong amount and deadline.
    expect(await testAiConnection(OPENAI, 'k', fetchAnswer(200, validAnalysis()))).toEqual({ ok: false, message: PROBE_MISREAD, key: 'ai.probeMisread', detail: null, tech: null });
    const noLetter = { ...probeAnswer(), isLetter: false };
    expect(await testAiConnection(OPENAI, 'k', fetchAnswer(200, noLetter))).toEqual({ ok: false, message: PROBE_MISREAD, key: 'ai.probeMisread', detail: null, tech: null });
  });
});

/**
 * Fetch fake that answers per model name: models in `failing` get 404, all others the probe answer.
 * @param failing Model names that are unknown. @param used Recorded model names in call order.
 */
const modelFetch = (failing: string[], used: string[] = []): typeof fetch =>
  (async (_url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body)) as { model: string };
    used.push(body.model);
    if (failing.includes(body.model)) return { ok: false, status: 404, text: async () => '{"error":{"message":"model not found"}}' } as Response;
    return { ok: true, status: 200, text: async () => JSON.stringify({ choices: [{ message: { content: JSON.stringify(probeAnswer()) } }] }) } as Response;
  }) as unknown as typeof fetch;

describe('testAiConnection mit Kandidaten', () => {
  it('modellfehler_probiert_naechstes', async () => {
    const used: string[] = [];
    expect(await testAiConnection(OPENAI, 'k', modelFetch(['gpt-5.4-mini'], used), ['gpt-5.4-mini', 'gpt-b'])).toEqual({ ok: true, model: 'gpt-b' });
    expect(used).toEqual(['gpt-5.4-mini', 'gpt-b']);
  });
  it('maximal_drei_weitere', async () => {
    const used: string[] = [];
    const r = await testAiConnection(OPENAI, 'k', modelFetch(['gpt-5.4-mini', 'a', 'b', 'c', 'd'], used), ['gpt-5.4-mini', 'a', 'b', 'c', 'd', 'e']);
    expect(r).toMatchObject({ ok: false, key: 'ai.model' });
    expect(used).toEqual(['gpt-5.4-mini', 'a', 'b', 'c']);
  });
  it('ungueltige_anfrage_probiert_naechstes', async () => {
    const used: string[] = [];
    const f = (async (_u: string, init: RequestInit) => {
      const model = (JSON.parse(String(init.body)) as { model: string }).model;
      used.push(model);
      if (model === 'gpt-4-0613') return { ok: false, status: 400, text: async () => '{"error":{"message":"json_schema not supported"}}' } as Response;
      return { ok: true, status: 200, text: async () => JSON.stringify({ choices: [{ message: { content: JSON.stringify(probeAnswer()) } }] }) } as Response;
    }) as unknown as typeof fetch;
    expect(await testAiConnection({ ...OPENAI, model: 'gpt-4-0613' }, 'k', f, ['gpt-4-0613', 'gpt-4o'])).toEqual({ ok: true, model: 'gpt-4o' });
    expect(used).toEqual(['gpt-4-0613', 'gpt-4o']);
  });
  it('fehler_traegt_detail', async () => {
    const r = await testAiConnection(OPENAI, 'k', modelFetch(['gpt-5.4-mini']));
    expect(r).toMatchObject({ ok: false, key: 'ai.model', detail: 'model not found' });
  });
  it('anderer_fehler_probiert_nicht_weiter', async () => {
    const used: string[] = [];
    const f = (async (_u: string, init: RequestInit) => {
      used.push((JSON.parse(String(init.body)) as { model: string }).model);
      return { ok: false, status: 401, text: async () => '{}' } as Response;
    }) as unknown as typeof fetch;
    expect(await testAiConnection(OPENAI, 'k', f, ['gpt-5.4-mini', 'b'])).toMatchObject({ ok: false, key: 'ai.auth' });
    expect(used).toEqual(['gpt-5.4-mini']);
  });
});

describe('saveAiConnection', () => {
  it('speichert_funktionierendes_modell', async () => {
    const deps = await createServiceTestDeps();
    deps.fetch = modelFetch(['gpt-5.4-mini']);
    await saveAiConnection(deps, OPENAI, 'k', ['gpt-5.4-mini', 'gpt-b']);
    expect((await deps.repo.getSettings()).aiConnection?.model).toBe('gpt-b');
  });
  it('speichern_validiert', async () => {
    const deps = await probedDeps();
    await expect(saveAiConnection(deps, OPENAI, '')).rejects.toThrow('Bitte gib deinen API-Schlüssel ein.');
    expect((await deps.repo.getSettings()).aiConnection).toBeNull();
    expect(deps.aiKey.value).toBeNull();
  });
  it('speichern_nur_nach_erfolgreichem_test', async () => {
    const deps = await createServiceTestDeps();
    deps.fetch = fetchAnswer(404, {});
    await expect(saveAiConnection(deps, OPENAI, 'k')).rejects.toThrow(AI_ERROR_MESSAGES.model);
    deps.fetch = fetchAnswer(200, validAnalysis());
    await expect(saveAiConnection(deps, OPENAI, 'k')).rejects.toThrow(PROBE_MISREAD);
    expect((await deps.repo.getSettings()).aiConnection).toBeNull();
    expect(deps.aiKey.value).toBeNull();
  });
  it('speichern_erste_verbindung', async () => {
    const deps = await probedDeps();
    await deps.repo.saveSettings({ ...(await deps.repo.getSettings()), privacyMode: false });
    await saveAiConnection(deps, OPENAI, ' k ');
    const s = await deps.repo.getSettings();
    expect(s.aiConnection).toEqual(OPENAI);
    expect(s.privacyMode).toBe(true);
    expect(deps.aiKey.value).toBe('k');
    expect(JSON.stringify(s)).not.toContain('"k"');
  });
  it('speichern_loescht_alten_fehler', async () => {
    const deps = await probedDeps();
    await deps.repo.saveSettings({ ...(await deps.repo.getSettings()), aiLastError: 'Der API-Schlüssel stimmt nicht.' });
    await saveAiConnection(deps, OPENAI, 'k');
    expect((await deps.repo.getSettings()).aiLastError).toBeNull();
  });
  it('aendern_laesst_datenschutz', async () => {
    const deps = await probedDeps();
    await saveAiConnection(deps, OPENAI, 'k');
    await deps.repo.saveSettings({ ...(await deps.repo.getSettings()), privacyMode: false });
    await saveAiConnection(deps, { ...OPENAI, model: 'gpt-5.4-nano' }, 'k2');
    expect((await deps.repo.getSettings()).privacyMode).toBe(false);
  });
  it('custom_ohne_schluessel_loescht_alten', async () => {
    const deps = await probedDeps();
    await saveAiConnection(deps, OPENAI, 'k');
    await saveAiConnection(deps, { provider: 'custom', model: 'llama3.1', baseUrl: 'http://h:1/v1' }, '');
    expect(deps.aiKey.value).toBeNull();
  });
  it('speichern_holt_wartende_nach', async () => {
    const deps = await probedDeps();
    deps.ocr.text = 'Bescheid bis zum 18.11.2026.';
    deps.ai.error = new Error('noConnection');
    await processLetter(deps, { imagePaths: ['file://p1.jpg'], source: 'Kamera' });
    deps.ai.error = null;
    deps.ai.response = validAnalysis();
    expect(await saveAiConnection(deps, OPENAI, 'k')).toBe(0);
    expect(await saveAiConnection({ ...deps, confirmSend: async () => true }, OPENAI, 'k')).toBe(1);
    expect((await deps.repo.listLetters())[0].status).toBe('open');
  });
});

describe('removeAiConnection', () => {
  it('entfernen', async () => {
    const deps = await probedDeps();
    await saveAiConnection(deps, OPENAI, 'k');
    await removeAiConnection(deps);
    expect(deps.aiKey.value).toBeNull();
    expect((await deps.repo.getSettings()).aiConnection).toBeNull();
  });
});
