/** @file server.ts — Minimal stateless HTTP server of the Fuxpost proxy (node:http, only POST /v1/analyze). */
import http from 'node:http';
import { handleAnalyze } from './analyzeHandler';
import { createOpenAiCompatibleUpstream, type Upstream } from './upstream';

const MAX_BODY_BYTES = 100 * 1024;

/** Raised when the request body exceeds the limit. */
class BodyTooLarge extends Error {}

/**
 * Reads the request body up to the byte limit.
 * @param req Incoming request.
 */
const readBody = (req: http.IncomingMessage): Promise<string> =>
  new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on('data', (c: Buffer) => {
      size += c.length;
      if (size > MAX_BODY_BYTES) {
        reject(new BodyTooLarge());
        req.resume();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });

/**
 * Writes a JSON response.
 * @param res Response. @param status HTTP status. @param json Body.
 */
const sendJson = (res: http.ServerResponse, status: number, json: unknown): void => {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(json));
};

/** Options: app token (Bearer), requests per client and minute, clock for tests. */
export type ServerOptions = { token?: string; maxPerMinute?: number; now?: () => number };

const DEFAULT_MAX_PER_MINUTE = 30;

/**
 * Creates a fixed-window counter per client address; only counts, stores no content.
 * @param max Allowed requests per minute. @param now Clock in ms.
 */
const createRateLimiter = (max: number, now: () => number) => {
  const windows = new Map<string, { minute: number; count: number }>();
  /** Returns true when the client may send one more request. */
  return (client: string): boolean => {
    const minute = Math.floor(now() / 60_000);
    const w = windows.get(client);
    if (!w || w.minute !== minute) {
      if (windows.size > 10_000) windows.clear();
      windows.set(client, { minute, count: 1 });
      return true;
    }
    w.count += 1;
    return w.count <= max;
  };
};

/**
 * Creates the HTTP server around an upstream.
 * @param upstream LLM adapter. @param opts Token and rate limit.
 */
export const createServer = (upstream: Upstream, opts: ServerOptions = {}): http.Server => {
  const allow = createRateLimiter(opts.maxPerMinute ?? DEFAULT_MAX_PER_MINUTE, opts.now ?? Date.now);

  /**
   * Returns the refusal for a request before its body is read, or null when it may pass.
   * @param req Incoming request.
   */
  const refusal = (req: http.IncomingMessage): { status: number; error: string } | null => {
    if (req.method !== 'POST' || req.url !== '/v1/analyze') return { status: 404, error: 'nicht gefunden' };
    if (opts.token && req.headers.authorization !== `Bearer ${opts.token}`) return { status: 401, error: 'nicht berechtigt' };
    if (!allow(req.socket.remoteAddress ?? 'unbekannt')) return { status: 429, error: 'zu viele Anfragen' };
    return null;
  };

  return http.createServer(async (req, res) => {
    const refused = refusal(req);
    if (refused) return sendJson(res, refused.status, { error: refused.error });
    let body: unknown;
    try {
      body = JSON.parse(await readBody(req));
    } catch (e) {
      const tooLarge = e instanceof BodyTooLarge;
      return sendJson(res, tooLarge ? 413 : 400, { error: tooLarge ? 'Text zu lang' : 'ungültiges JSON' });
    }
    const result = await handleAnalyze(body, upstream);
    sendJson(res, result.status, result.json);
  });
};

/**
 * Starts the server from environment variables (PORT, UPSTREAM_URL, UPSTREAM_MODEL, UPSTREAM_KEY, PROXY_TOKEN, MAX_PER_MINUTE).
 */
const main = (): void => {
  const { UPSTREAM_URL, UPSTREAM_MODEL, UPSTREAM_KEY, PROXY_TOKEN, MAX_PER_MINUTE, PORT } = process.env;
  if (!UPSTREAM_URL || !UPSTREAM_MODEL || !UPSTREAM_KEY || !PROXY_TOKEN) throw new Error('UPSTREAM_URL, UPSTREAM_MODEL, UPSTREAM_KEY und PROXY_TOKEN setzen');
  const port = Number(PORT ?? 8787);
  const opts: ServerOptions = { token: PROXY_TOKEN, maxPerMinute: MAX_PER_MINUTE ? Number(MAX_PER_MINUTE) : undefined };
  createServer(createOpenAiCompatibleUpstream({ UPSTREAM_URL, UPSTREAM_MODEL, UPSTREAM_KEY }), opts).listen(port, () => {
    process.stdout.write(`Fuxpost-Proxy läuft auf Port ${port}\n`);
  });
};

if (require.main === module) main();
