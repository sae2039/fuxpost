/** @file server.test.ts — Tests routing, body limit, app token and rate limit of the HTTP server. */
import type { AddressInfo } from 'net';
import { createServer, type ServerOptions } from '../src/server';
import type { Upstream } from '../src/upstream';
import { validAnalysis } from '../../src/domain/__tests__/fixtures';

const upstream: Upstream = { complete: async () => JSON.stringify(validAnalysis()) };

/**
 * Starts the server on a free port, runs the check and always closes the server.
 * @param opts Server options. @param check Test body receiving the base URL.
 */
const withServer = async (opts: ServerOptions | undefined, check: (base: string) => Promise<void>) => {
  const server = createServer(upstream, opts);
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address() as AddressInfo;
  try {
    await check(`http://127.0.0.1:${port}`);
  } finally {
    server.closeAllConnections();
    await new Promise<void>((r) => server.close(() => r()));
  }
};

const body = JSON.stringify({ text: 'Brief' });

describe('createServer', () => {
  it('serves POST /v1/analyze', () => withServer(undefined, async (base) => {
    const res = await fetch(`${base}/v1/analyze`, { method: 'POST', body, headers: { 'Content-Type': 'application/json' } });
    expect(res.status).toBe(200);
    expect((await res.json()).title).toBe('Kfz-Steuer 2027');
  }));
  it('answers 404 for other routes', () => withServer(undefined, async (base) => {
    expect((await fetch(`${base}/v1/other`)).status).toBe(404);
    expect((await fetch(`${base}/v1/analyze`)).status).toBe(404);
  }));
  it('answers 400 for broken JSON', () => withServer(undefined, async (base) => {
    expect((await fetch(`${base}/v1/analyze`, { method: 'POST', body: '{' })).status).toBe(400);
  }));
  it('rejects requests without the app token', () => withServer({ token: 'geheim' }, async (base) => {
    expect((await fetch(`${base}/v1/analyze`, { method: 'POST', body })).status).toBe(401);
    expect((await fetch(`${base}/v1/analyze`, { method: 'POST', body, headers: { Authorization: 'Bearer falsch' } })).status).toBe(401);
    expect((await fetch(`${base}/v1/analyze`, { method: 'POST', body, headers: { Authorization: 'Bearer geheim' } })).status).toBe(200);
  }));
  it('limits requests per client and minute', () => withServer({ maxPerMinute: 2, now: () => 1_000 }, async (base) => {
    const send = async () => (await fetch(`${base}/v1/analyze`, { method: 'POST', body })).status;
    expect([await send(), await send(), await send()]).toEqual([200, 200, 429]);
  }));
  it('answers 413 for bodies over 100 KB', () => withServer(undefined, async (base) => {
    const res = await fetch(`${base}/v1/analyze`, { method: 'POST', body: JSON.stringify({ text: 'a'.repeat(110_000) }) });
    expect(res.status).toBe(413);
  }));
});
