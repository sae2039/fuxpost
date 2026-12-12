/** @file aiClient.test.ts — Tests the proxy client: request shape, error status, JSON passthrough. */
import { createProxyAiClient, ProxyError } from '../expo/aiClient';

type Call = { url: string; init: RequestInit };

const fakeFetch = (status: number, body: unknown, calls: Call[]): typeof fetch =>
  (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return { ok: status >= 200 && status < 300, status, json: async () => body } as Response;
  }) as unknown as typeof fetch;

describe('createProxyAiClient', () => {
  it('posts the text as JSON to /v1/analyze', async () => {
    const calls: Call[] = [];
    const client = createProxyAiClient('https://proxy.example/', fakeFetch(200, { ok: 1 }, calls));
    expect(await client.analyze('[IBAN_1] Text')).toEqual({ ok: 1 });
    expect(calls[0].url).toBe('https://proxy.example/v1/analyze');
    expect(calls[0].init.method).toBe('POST');
    expect(JSON.parse(String(calls[0].init.body))).toEqual({ text: '[IBAN_1] Text' });
  });
  it('sends the app token as bearer header', async () => {
    const calls: Call[] = [];
    const client = createProxyAiClient('https://proxy.example', fakeFetch(200, {}, calls), 'geheim');
    await client.analyze('x');
    expect((calls[0].init.headers as Record<string, string>).Authorization).toBe('Bearer geheim');
  });
  it('throws ProxyError on error status', async () => {
    const client = createProxyAiClient('https://proxy.example', fakeFetch(502, {}, []));
    await expect(client.analyze('x')).rejects.toBeInstanceOf(ProxyError);
  });
});
