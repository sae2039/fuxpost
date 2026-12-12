/** @file analyzeHandler.test.ts — Tests the stateless analysis endpoint with a fake LLM upstream. */
import { handleAnalyze, MAX_TEXT_LENGTH } from '../src/analyzeHandler';
import { SYSTEM_PROMPT } from '../src/prompt';
import { createOpenAiCompatibleUpstream, type Upstream } from '../src/upstream';
import { validAnalysis } from '../../src/domain/__tests__/fixtures';

/** Upstream that records its input and returns a preset answer. */
const fakeUpstream = (answer: string | Error) => {
  const calls: { system: string; user: string }[] = [];
  const upstream: Upstream = {
    async complete(system, user) {
      calls.push({ system, user });
      if (answer instanceof Error) throw answer;
      return answer;
    },
  };
  return { upstream, calls };
};

describe('handleAnalyze', () => {
  it('returns the validated analysis', async () => {
    const { upstream, calls } = fakeUpstream(JSON.stringify(validAnalysis()));
    const res = await handleAnalyze({ text: 'Brief [IBAN_1]' }, upstream);
    expect(res.status).toBe(200);
    expect(res.json).toMatchObject({ title: 'Kfz-Steuer 2027' });
    expect(calls[0].user).toBe('Brief [IBAN_1]');
  });
  it('rejects a body without text', async () => {
    expect((await handleAnalyze({}, fakeUpstream('{}').upstream)).status).toBe(400);
    expect((await handleAnalyze(null, fakeUpstream('{}').upstream)).status).toBe(400);
  });
  it('rejects too long text', async () => {
    expect((await handleAnalyze({ text: 'a'.repeat(MAX_TEXT_LENGTH + 1) }, fakeUpstream('{}').upstream)).status).toBe(413);
  });
  it('answers 502 for invalid upstream JSON', async () => {
    expect((await handleAnalyze({ text: 'x' }, fakeUpstream('not json').upstream)).status).toBe(502);
    expect((await handleAnalyze({ text: 'x' }, fakeUpstream('{"title":1}').upstream)).status).toBe(502);
  });
  it('answers 502 when the upstream fails', async () => {
    expect((await handleAnalyze({ text: 'x' }, fakeUpstream(new Error('down')).upstream)).status).toBe(502);
  });
});

describe('SYSTEM_PROMPT', () => {
  it('forbids legal advice and asks for extraction only', () => {
    expect(SYSTEM_PROMPT).toContain('keine Rechtsberatung');
    expect(SYSTEM_PROMPT).toContain('[IBAN_1]');
  });
});

describe('createOpenAiCompatibleUpstream', () => {
  it('sends a strict JSON-schema request with store false and returns the message content', async () => {
    const seen: { url: string; body: Record<string, unknown>; auth: string }[] = [];
    const fetchFn = (async (url: string, init: RequestInit) => {
      seen.push({ url, body: JSON.parse(String(init.body)), auth: String((init.headers as Record<string, string>).Authorization) });
      return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: '{"a":1}' } }] }) } as Response;
    }) as unknown as typeof fetch;
    const up = createOpenAiCompatibleUpstream({ UPSTREAM_URL: 'https://llm.example/v1', UPSTREAM_MODEL: 'small', UPSTREAM_KEY: 'k' }, fetchFn);
    expect(await up.complete('sys', 'user', { type: 'object' })).toBe('{"a":1}');
    expect(seen[0].url).toBe('https://llm.example/v1/chat/completions');
    expect(seen[0].auth).toBe('Bearer k');
    expect(seen[0].body).toMatchObject({ model: 'small', store: false, response_format: { type: 'json_schema', json_schema: { strict: true } } });
  });
  it('throws on an error status', async () => {
    const fetchFn = (async () => ({ ok: false, status: 500, json: async () => ({}) }) as Response) as unknown as typeof fetch;
    const up = createOpenAiCompatibleUpstream({ UPSTREAM_URL: 'https://llm.example/v1', UPSTREAM_MODEL: 'm', UPSTREAM_KEY: 'k' }, fetchFn);
    await expect(up.complete('s', 'u', {})).rejects.toThrow('500');
  });
});
