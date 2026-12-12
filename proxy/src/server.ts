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

/**
 * Creates the HTTP server around an upstream.
 * @param upstream LLM adapter.
 */
export const createServer = (upstream: Upstream): http.Server =>
  http.createServer(async (req, res) => {
    if (req.method !== 'POST' || req.url !== '/v1/analyze') return sendJson(res, 404, { error: 'nicht gefunden' });
    let body: unknown;
    try {
      body = JSON.parse(await readBody(req));
    } catch (e) {
      return sendJson(res, e instanceof BodyTooLarge ? 413 : 400, { error: e instanceof BodyTooLarge ? 'Text zu lang' : 'ungültiges JSON' });
    }
    const result = await handleAnalyze(body, upstream);
    sendJson(res, result.status, result.json);
  });

/**
 * Starts the server from environment variables (PORT, UPSTREAM_URL, UPSTREAM_MODEL, UPSTREAM_KEY).
 */
const main = (): void => {
  const { UPSTREAM_URL, UPSTREAM_MODEL, UPSTREAM_KEY, PORT } = process.env;
  if (!UPSTREAM_URL || !UPSTREAM_MODEL || !UPSTREAM_KEY) throw new Error('UPSTREAM_URL, UPSTREAM_MODEL und UPSTREAM_KEY setzen');
  const port = Number(PORT ?? 8787);
  createServer(createOpenAiCompatibleUpstream({ UPSTREAM_URL, UPSTREAM_MODEL, UPSTREAM_KEY })).listen(port, () => {
    process.stdout.write(`Fuxpost-Proxy läuft auf Port ${port}\n`);
  });
};

if (require.main === module) main();
