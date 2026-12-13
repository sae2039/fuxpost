/** @file aiAdapters.test.ts — Tests the provider adapters (OpenAI-compatible, Gemini, Anthropic) and the router: request shape, error mapping, timeout, answer parsing. */
import { createAiClient, createConfiguredAiClient } from '../ai';
import { AiError, type AiErrorKind } from '../ai/aiErrors';
import { ANALYSIS_JSON_SCHEMA } from '../../domain/analysisSchema';
import { analysisTask, writeLetterTask } from '../../domain/aiTasks';
import { sampleProfile } from '../../domain/__tests__/fixtures';
import { DEFAULT_SETTINGS } from '../../data/letterRepository';
import { FakeAiKey } from '../fakes';
import type { AiConnection } from '../../domain/aiConnection';
import type { Settings } from '../../domain/types';

type Call = { url: string; headers: Record<string, string>; body: Record<string, unknown> };

/**
 * Fetch fake that records each call and answers with the given status and body text.
 * @param status HTTP status. @param text Raw body text. @param calls Recorded calls.
 */
const fakeFetch = (status: number, text: string, calls: Call[] = []): typeof fetch =>
  (async (url: string, init: RequestInit) => {
    calls.push({ url, headers: init.headers as Record<string, string>, body: JSON.parse(String(init.body)) as Record<string, unknown> });
    return { ok: status >= 200 && status < 300, status, text: async () => text } as Response;
  }) as unknown as typeof fetch;

const ANSWER = { isLetter: true, title: 'x' };
/** Analysis task for a text in German. @param text User text. */
const t = (text: string) => analysisTask(text, 'de');
const SYSTEM_PROMPT = t('').system;
const openAiBody = (content: string) => JSON.stringify({ choices: [{ message: { content } }] });
const geminiBody = (content: string) => JSON.stringify({ candidates: [{ content: { parts: [{ text: content }] } }] });
const anthropicBody = (content: string, stop = 'end_turn') => JSON.stringify({ stop_reason: stop, content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: content }] });

const CONNECTIONS: Record<'openai' | 'gemini' | 'anthropic', { conn: AiConnection; ok: (c: string) => string }> = {
  openai: { conn: { provider: 'openai', model: 'gpt-4.1-mini', baseUrl: null }, ok: openAiBody },
  gemini: { conn: { provider: 'gemini', model: 'gemini-2.5-flash', baseUrl: null }, ok: geminiBody },
  anthropic: { conn: { provider: 'anthropic', model: 'claude-opus-5-5', baseUrl: null }, ok: anthropicBody },
};

/**
 * Expects the promise to reject with an AiError of the given kind.
 * @param p Promise. @param kind Expected kind.
 */
const expectKind = async (p: Promise<unknown>, kind: AiErrorKind) => {
  const e = await p.then(() => null, (err: unknown) => err);
  expect(e).toBeInstanceOf(AiError);
  expect((e as AiError).kind).toBe(kind);
};

describe('OpenAI-compatible adapter', () => {
  it('openai_anfrageform', async () => {
    const calls: Call[] = [];
    const client = createAiClient(CONNECTIONS.openai.conn, 'k', fakeFetch(200, openAiBody(JSON.stringify(ANSWER)), calls));
    expect(await client.generateJson(t('[NAME_1] Text'))).toEqual(ANSWER);
    expect(calls[0].url).toBe('https://api.openai.com/v1/chat/completions');
    expect(calls[0].headers.Authorization).toBe('Bearer k');
    expect(calls[0].body.model).toBe('gpt-4.1-mini');
    expect(calls[0].body.response_format).toEqual({ type: 'json_schema', json_schema: { name: 'letter_analysis', strict: true, schema: ANALYSIS_JSON_SCHEMA } });
    expect(calls[0].body.messages).toEqual([{ role: 'system', content: SYSTEM_PROMPT }, { role: 'user', content: '[NAME_1] Text' }]);
  });
  it('openai_ohne_temperature', async () => {
    const calls: Call[] = [];
    await createAiClient(CONNECTIONS.openai.conn, 'k', fakeFetch(200, openAiBody('{}'), calls)).generateJson(t('x'));
    expect(calls[0].body).not.toHaveProperty('temperature');
  });
  it('mistral_basis_url', async () => {
    const calls: Call[] = [];
    await createAiClient({ provider: 'mistral', model: 'mistral-small-latest', baseUrl: null }, 'k', fakeFetch(200, openAiBody('{}'), calls)).generateJson(t('x'));
    expect(calls[0].url).toBe('https://api.mistral.ai/v1/chat/completions');
  });
  it('url_mit_schraegstrich', async () => {
    const calls: Call[] = [];
    await createAiClient({ provider: 'custom', model: 'llama3.1', baseUrl: 'http://h:1/v1/' }, '', fakeFetch(200, openAiBody('{}'), calls)).generateJson(t('x'));
    expect(calls[0].url).toBe('http://h:1/v1/chat/completions');
    expect(calls[0].headers.Authorization).toBeUndefined();
  });
  it('schema_name_aus_aufgabe', async () => {
    const calls: Call[] = [];
    const task = writeLetterTask('Kündigung', sampleProfile);
    await createAiClient(CONNECTIONS.openai.conn, 'k', fakeFetch(200, openAiBody('{}'), calls)).generateJson(task);
    expect(calls[0].body.response_format).toEqual({ type: 'json_schema', json_schema: { name: 'letter_writing', strict: true, schema: task.schema } });
    expect(calls[0].body.messages).toEqual([{ role: 'system', content: task.system }, { role: 'user', content: task.user }]);
  });
  it('codeblock_wird_entpackt', async () => {
    const client = createAiClient(CONNECTIONS.openai.conn, 'k', fakeFetch(200, openAiBody('```json\n{"isLetter":true,"title":"x"}\n```')));
    expect(await client.generateJson(t('x'))).toEqual(ANSWER);
  });
});

describe('Gemini adapter', () => {
  it('gemini_anfrageform', async () => {
    const calls: Call[] = [];
    const client = createAiClient(CONNECTIONS.gemini.conn, 'k', fakeFetch(200, geminiBody(JSON.stringify(ANSWER)), calls));
    expect(await client.generateJson(t('Text'))).toEqual(ANSWER);
    expect(calls[0].url).toBe('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent');
    expect(calls[0].headers['x-goog-api-key']).toBe('k');
    expect(calls[0].body.systemInstruction).toEqual({ parts: [{ text: SYSTEM_PROMPT }] });
    expect(calls[0].body.contents).toEqual([{ role: 'user', parts: [{ text: 'Text' }] }]);
    expect(calls[0].body.generationConfig).toMatchObject({ responseMimeType: 'application/json', responseJsonSchema: ANALYSIS_JSON_SCHEMA });
  });
});

describe('Anthropic adapter', () => {
  it('anthropic_anfrageform', async () => {
    const calls: Call[] = [];
    const client = createAiClient(CONNECTIONS.anthropic.conn, 'k', fakeFetch(200, anthropicBody(JSON.stringify(ANSWER)), calls));
    expect(await client.generateJson(t('Text'))).toEqual(ANSWER);
    expect(calls[0].url).toBe('https://api.anthropic.com/v1/messages');
    expect(calls[0].headers['x-api-key']).toBe('k');
    expect(calls[0].headers['anthropic-version']).toBe('2023-06-01');
    expect(calls[0].body).toMatchObject({ model: 'claude-opus-5-5', system: SYSTEM_PROMPT, messages: [{ role: 'user', content: 'Text' }] });
    expect(calls[0].body.output_config).toEqual({ format: { type: 'json_schema', schema: ANALYSIS_JSON_SCHEMA } });
    expect(calls[0].body).not.toHaveProperty('temperature');
  });
  it('anthropic_refusal', async () => {
    await expectKind(createAiClient(CONNECTIONS.anthropic.conn, 'k', fakeFetch(200, anthropicBody('', 'refusal'))).generateJson(t('x')), 'invalid');
  });
});

describe.each(Object.entries(CONNECTIONS))('errors of %s', (_name, { conn, ok }) => {
  it.each([[401, 'auth'], [403, 'auth'], [404, 'model'], [429, 'rate'], [500, 'server']] as const)('fehlerstatus %i', async (status, kind) => {
    await expectKind(createAiClient(conn, 'k', fakeFetch(status, '{"error":{}}')).generateJson(t('x')), kind);
  });
  it('netzfehler', async () => {
    const failing = (async () => { throw new TypeError('Network request failed'); }) as unknown as typeof fetch;
    await expectKind(createAiClient(conn, 'k', failing).generateJson(t('x')), 'network');
  });
  it('ungueltige_antwort', async () => {
    await expectKind(createAiClient(conn, 'k', fakeFetch(200, ok('kein json'))).generateJson(t('x')), 'invalid');
    await expectKind(createAiClient(conn, 'k', fakeFetch(200, 'kaputt')).generateJson(t('x')), 'invalid');
  });
  it('timeout', async () => {
    jest.useFakeTimers();
    try {
      const hanging = ((_url: string, init: RequestInit) => new Promise((_res, reject) => {
        init.signal?.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })));
      })) as unknown as typeof fetch;
      const p = createAiClient(conn, 'k', hanging).generateJson(t('x'));
      jest.advanceTimersByTime(30_000);
      await expectKind(p, 'timeout');
    } finally {
      jest.useRealTimers();
    }
  });
  it('timeout_eigener_server_erst_nach_fuenf_minuten', async () => {
    jest.useFakeTimers();
    try {
      const hanging = ((_url: string, init: RequestInit) => new Promise((_res, reject) => {
        init.signal?.addEventListener('abort', () => reject(new Error('Fetch request has been canceled')));
      })) as unknown as typeof fetch;
      const local = { provider: 'custom', model: 'm', baseUrl: 'http://192.168.178.45:11434/v1' } as const;
      const p = createAiClient(local, '', hanging).generateJson(t('x'));
      const settled = jest.fn();
      p.catch(settled);
      jest.advanceTimersByTime(60_000);
      await Promise.resolve();
      expect(settled).not.toHaveBeenCalled();
      jest.advanceTimersByTime(240_000);
      await expectKind(p, 'timeout');
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('Fehlerdetails', () => {
  const generate = (status: number, body: string) => createAiClient(CONNECTIONS.openai.conn, 'sk-secret', fakeFetch(status, body)).generateJson(t('x'));
  it('429_insufficient_quota', async () => {
    await expectKind(generate(429, '{"error":{"code":"insufficient_quota","message":"You exceeded your current quota"}}'), 'quota');
  });
  it('429_sonst_rate', async () => {
    await expectKind(generate(429, '{"error":{"code":"rate_limit_exceeded","message":"slow down"}}'), 'rate');
  });
  it('400_mit_meldung_hat_detail', async () => {
    const e = await generate(400, '{"error":{"message":"bad param"}}').then(() => null, (err: unknown) => err);
    expect((e as AiError).kind).toBe('invalid');
    expect((e as AiError).detail).toBe('bad param');
  });
  it('schluessel_wird_aus_detail_entfernt', async () => {
    const e = await generate(401, '{"error":{"message":"Incorrect API key provided: sk-secret."}}').then(() => null, (err: unknown) => err);
    expect((e as AiError).detail).not.toContain('sk-secret');
    expect((e as AiError).detail).toContain('***');
  });
  it('detail_wird_gekuerzt', async () => {
    const e = await generate(400, JSON.stringify({ error: { message: 'x'.repeat(500) } })).then(() => null, (err: unknown) => err);
    expect((e as AiError).detail?.length).toBeLessThanOrEqual(160);
  });
  it('technik_status_und_host', async () => {
    const e = await generate(401, '{}').then(() => null, (err: unknown) => err);
    expect((e as AiError).tech).toBe('HTTP 401 · api.openai.com');
  });
  it('technik_netzfehler_mit_ursache', async () => {
    const failing = (async () => { throw new TypeError('Network request failed'); }) as unknown as typeof fetch;
    const e = await createAiClient(CONNECTIONS.openai.conn, 'k', failing).generateJson(t('x')).then(() => null, (err: unknown) => err);
    expect((e as AiError).tech).toBe('TypeError: Network request failed · api.openai.com');
  });
  it('ohne_koerper_kein_detail', async () => {
    const e = await generate(500, 'kaputt').then(() => null, (err: unknown) => err);
    expect((e as AiError).detail).toBeNull();
  });
});

describe('createConfiguredAiClient', () => {
  const repoWith = (aiConnection: AiConnection | null) => ({ getSettings: async (): Promise<Settings> => ({ ...structuredClone(DEFAULT_SETTINGS), aiConnection }) });
  it('router_ohne_verbindung', async () => {
    const calls: Call[] = [];
    await expectKind(createConfiguredAiClient(repoWith(null), new FakeAiKey(), fakeFetch(200, '{}', calls)).generateJson(t('x')), 'noConnection');
    expect(calls).toEqual([]);
  });
  it('router_liest_schluessel', async () => {
    const calls: Call[] = [];
    const key = new FakeAiKey();
    key.value = 'k';
    await createConfiguredAiClient(repoWith(CONNECTIONS.openai.conn), key, fakeFetch(200, openAiBody('{}'), calls)).generateJson(t('x'));
    expect(calls[0].headers.Authorization).toBe('Bearer k');
  });
});
