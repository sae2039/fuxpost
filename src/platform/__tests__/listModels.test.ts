/** @file listModels.test.ts — Tests loading the model list from each provider's server. */
import { listModels } from '../ai/listModels';
import { AiError } from '../ai/aiErrors';
import type { AiConnection } from '../../domain/aiConnection';

type Call = { url: string; method: string; headers: Record<string, string> };

/**
 * Fetch fake that records calls and answers with a status and JSON body.
 * @param status HTTP status. @param body Body object. @param calls Recorded calls.
 */
const fakeFetch = (status: number, body: unknown, calls: Call[] = []): typeof fetch =>
  (async (url: string, init: RequestInit) => {
    calls.push({ url, method: init.method ?? 'GET', headers: (init.headers ?? {}) as Record<string, string> });
    return { ok: status >= 200 && status < 300, status, text: async () => JSON.stringify(body) } as Response;
  }) as unknown as typeof fetch;

const conn = (provider: AiConnection['provider'], baseUrl: string | null = null): AiConnection => ({ provider, model: '', baseUrl });

describe('listModels', () => {
  it('openai_listet_chatmodelle', async () => {
    const calls: Call[] = [];
    const body = { data: [{ id: 'text-embedding-3-small' }, { id: 'gpt-x-mini' }, { id: 'whisper-1' }, { id: 'gpt-y' }] };
    expect(await listModels(conn('openai'), 'k', fakeFetch(200, body, calls))).toEqual(['gpt-x-mini', 'gpt-y']);
    expect(calls[0].url).toBe('https://api.openai.com/v1/models');
    expect(calls[0].method).toBe('GET');
    expect(calls[0].headers.Authorization).toBe('Bearer k');
  });
  it('gemini_nur_generateContent', async () => {
    const calls: Call[] = [];
    const body = { models: [{ name: 'models/a', supportedGenerationMethods: ['embedContent'] }, { name: 'models/b', supportedGenerationMethods: ['generateContent'] }] };
    expect(await listModels(conn('gemini'), 'k', fakeFetch(200, body, calls))).toEqual(['b']);
    expect(calls[0].headers['x-goog-api-key']).toBe('k');
    expect(calls[0].url).toContain('https://generativelanguage.googleapis.com/v1beta/models');
  });
  it('anthropic_ids', async () => {
    const calls: Call[] = [];
    expect(await listModels(conn('anthropic'), 'k', fakeFetch(200, { data: [{ id: 'claude-a' }] }, calls))).toEqual(['claude-a']);
    expect(calls[0].url).toContain('https://api.anthropic.com/v1/models');
    expect(calls[0].headers['x-api-key']).toBe('k');
  });
  it('eigener_server_ohne_key', async () => {
    const calls: Call[] = [];
    expect(await listModels(conn('custom', 'http://h:1/v1/'), '', fakeFetch(200, { data: [{ id: 'llama3.1' }] }, calls))).toEqual(['llama3.1']);
    expect(calls[0].url).toBe('http://h:1/v1/models');
    expect(calls[0].headers.Authorization).toBeUndefined();
  });
  it('openai_neueste_chatmodelle_zuerst_ohne_unbrauchbare', async () => {
    const ids = ['gpt-3.5-turbo-instruct', 'gpt-4-0613', 'gpt-4o-mini', 'o1-pro', 'gpt-5', 'gpt-4.1', 'gpt-4o-search-preview', 'codex-mini-latest'];
    const body = { data: ids.map((id) => ({ id })) };
    expect(await listModels(conn('openai'), 'k', fakeFetch(200, body))).toEqual(['gpt-5', 'gpt-4.1', 'gpt-4o-mini', 'gpt-4-0613']);
  });
  it('leere_liste', async () => {
    expect(await listModels(conn('openai'), 'k', fakeFetch(200, { data: [] }))).toEqual([]);
  });
  it('401_wirft_auth', async () => {
    const e = await listModels(conn('openai'), 'k', fakeFetch(401, {})).then(() => null, (err: unknown) => err);
    expect(e).toBeInstanceOf(AiError);
    expect((e as AiError).kind).toBe('auth');
  });
  it('doppelte_ids_nur_einmal', async () => {
    expect(await listModels(conn('openai'), 'k', fakeFetch(200, { data: [{ id: 'gpt-a' }, { id: 'gpt-a' }] }))).toEqual(['gpt-a']);
  });
});
