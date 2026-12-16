/** @file groqProvider.test.ts — Tests that the free provider Groq works through the OpenAI-compatible adapter: request address, model list and error mapping. */
import { createAiClient } from '../ai';
import { listModels } from '../ai/listModels';
import { AiError } from '../ai/aiErrors';
import { analysisTask } from '../../domain/aiTasks';
import { testAiConnection } from '../../services/aiConnectionService';
import { answeringFetch } from '../fakes';
import { probeAnswer } from '../../domain/__tests__/fixtures';
import type { AiConnection } from '../../domain/aiConnection';

const GROQ: AiConnection = { provider: 'groq', model: 'openai/gpt-oss-20b', baseUrl: 'https://api.groq.com/openai/v1' };

type Call = { url: string; headers: Record<string, string>; body: Record<string, unknown> | null };

/**
 * Fetch fake that records each call and answers with the given status and body text.
 * @param status HTTP status. @param text Raw body text. @param calls Recorded calls.
 */
const fakeFetch = (status: number, text: string, calls: Call[] = []): typeof fetch =>
  (async (url: string, init: RequestInit) => {
    calls.push({ url, headers: init.headers as Record<string, string>, body: init.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : null });
    return { ok: status >= 200 && status < 300, status, text: async () => text } as Response;
  }) as unknown as typeof fetch;

/**
 * Error kind a failed generateJson call throws.
 * @param status HTTP status of the fake answer.
 */
const kindFor = async (status: number): Promise<string | null> => {
  const e = await createAiClient(GROQ, 'k', fakeFetch(status, '{}')).generateJson(analysisTask('x', 'de')).then(() => null, (err: unknown) => err);
  return e instanceof AiError ? e.kind : null;
};

describe('Groq as free provider', () => {
  it('chat_request_goes_to_groq', async () => {
    const calls: Call[] = [];
    const body = JSON.stringify({ choices: [{ message: { content: '{"a":1}' } }] });
    expect(await createAiClient(GROQ, 'k', fakeFetch(200, body, calls)).generateJson(analysisTask('x', 'de'))).toEqual({ a: 1 });
    expect(calls[0].url).toBe('https://api.groq.com/openai/v1/chat/completions');
    expect(calls[0].headers.Authorization).toBe('Bearer k');
    expect((calls[0].body?.response_format as { type: string }).type).toBe('json_schema');
  });
  it('list_models_groq_filters_non_chat', async () => {
    const calls: Call[] = [];
    const data = JSON.stringify({ data: [{ id: 'openai/gpt-oss-20b' }, { id: 'whisper-large-v3' }, { id: 'llama-3.3-70b-versatile' }] });
    const models = await listModels(GROQ, 'k', fakeFetch(200, data, calls));
    expect(calls[0].url).toBe('https://api.groq.com/openai/v1/models');
    expect(models).toEqual(['openai/gpt-oss-20b', 'llama-3.3-70b-versatile']);
  });
  it('status_401_is_auth', async () => {
    expect(await kindFor(401)).toBe('auth');
  });
  it('status_429_is_rate', async () => {
    expect(await kindFor(429)).toBe('rate');
  });
  it('probe_ok_with_groq', async () => {
    expect(await testAiConnection(GROQ, 'k', answeringFetch(probeAnswer()))).toEqual({ ok: true, model: 'openai/gpt-oss-20b' });
  });
});
