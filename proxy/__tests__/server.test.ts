/** @file server.test.ts — Tests routing and body limits of the HTTP server. */
import type { AddressInfo } from 'net';
import { createServer } from '../src/server';
import type { Upstream } from '../src/upstream';
import { validAnalysis } from '../../src/domain/__tests__/fixtures';

const upstream: Upstream = { complete: async () => JSON.stringify(validAnalysis()) };

/**
 * Starts the server on a free port and returns its base URL and a closer.
 */
const start = async () => {
  const server = createServer(upstream);
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address() as AddressInfo;
  return { base: `http://127.0.0.1:${port}`, close: () => new Promise<void>((r) => server.close(() => r())) };
};

describe('createServer', () => {
  it('serves POST /v1/analyze', async () => {
    const s = await start();
    const res = await fetch(`${s.base}/v1/analyze`, { method: 'POST', body: JSON.stringify({ text: 'Brief' }), headers: { 'Content-Type': 'application/json' } });
    expect(res.status).toBe(200);
    expect((await res.json()).title).toBe('Kfz-Steuer 2027');
    await s.close();
  });
  it('answers 404 for other routes', async () => {
    const s = await start();
    expect((await fetch(`${s.base}/v1/other`)).status).toBe(404);
    expect((await fetch(`${s.base}/v1/analyze`)).status).toBe(404);
    await s.close();
  });
  it('answers 400 for broken JSON', async () => {
    const s = await start();
    expect((await fetch(`${s.base}/v1/analyze`, { method: 'POST', body: '{' })).status).toBe(400);
    await s.close();
  });
  it('answers 413 for bodies over 100 KB', async () => {
    const s = await start();
    const res = await fetch(`${s.base}/v1/analyze`, { method: 'POST', body: JSON.stringify({ text: 'a'.repeat(110_000) }) });
    expect(res.status).toBe(413);
    await s.close();
  });
});
