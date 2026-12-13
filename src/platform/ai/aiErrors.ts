/** @file aiErrors.ts — Error kinds of the AI connection with user-facing messages (keys ai.<kind>), plus the shared HTTP call with timeout. */
import { de } from '../../i18n/de';
import { UserError } from '../../domain/userError';
import { isLocalHost, urlHost } from '../../domain/localHost';

/** What went wrong talking to the user's AI model. */
export type AiErrorKind = 'auth' | 'model' | 'network' | 'timeout' | 'rate' | 'quota' | 'server' | 'invalid' | 'noConnection';

/** German message for each error kind. */
export const AI_ERROR_MESSAGES: Record<AiErrorKind, string> = {
  auth: de['ai.auth'],
  model: de['ai.model'],
  network: de['ai.network'],
  timeout: de['ai.timeout'],
  rate: de['ai.rate'],
  quota: de['ai.quota'],
  server: de['ai.server'],
  invalid: de['ai.invalid'],
  noConnection: de['ai.noConnection'],
};

/** Thrown by every AI adapter; the message is safe to show (never contains the key). */
export class AiError extends UserError {
  /** @param kind Error kind. @param detail Short message of the provider (key removed), or null. @param tech Technical line (HTTP status or network cause, plus host) for the form, or null. */
  constructor(public readonly kind: AiErrorKind, public readonly detail: string | null = null, public readonly tech: string | null = null) {
    super(`ai.${kind}`);
    this.name = 'AiError';
  }
}

/** Longest wait for one answer from a cloud provider. */
const TIMEOUT_MS = 30_000;

/** Longest wait on a server in the own network: a model on a PC without graphics card needs minutes for a long letter. */
const LOCAL_TIMEOUT_MS = 300_000;

/**
 * Longest wait for one answer from this address.
 * @param url Endpoint.
 */
const timeoutFor = (url: string): number => (isLocalHost(urlHost(url) ?? '') ? LOCAL_TIMEOUT_MS : TIMEOUT_MS);

/** Longest provider message that is kept. */
const DETAIL_MAX = 160;

/** What the error body of a provider tells: its message and error code. */
type ErrorBody = { message: string | null; code: string | null };

/**
 * Reads message and code from an error body ({"error":{"message","code"}} or {"error":"text"}); never throws.
 * @param text Raw body text.
 */
const readErrorBody = (text: string): ErrorBody => {
  try {
    const error = (JSON.parse(text) as { error?: unknown }).error;
    if (typeof error === 'string') return { message: error, code: null };
    if (typeof error !== 'object' || error === null) return { message: null, code: null };
    const e = error as { message?: unknown; code?: unknown; type?: unknown };
    const code = typeof e.code === 'string' ? e.code : typeof e.type === 'string' ? e.type : null;
    return { message: typeof e.message === 'string' && e.message.trim() ? e.message.trim() : null, code };
  } catch {
    return { message: null, code: null };
  }
};

/**
 * Shortens a provider message and removes the API key.
 * @param message Provider message or null. @param key API key to hide ('' for none).
 */
const safeDetail = (message: string | null, key: string): string | null => {
  if (!message) return null;
  const hidden = key.length >= 4 ? message.split(key).join('***') : message;
  return hidden.slice(0, DETAIL_MAX);
};

/**
 * Maps an HTTP error status (and the provider's error code) to an error kind.
 * @param status HTTP status. @param code Provider error code or null.
 */
const kindForStatus = (status: number, code: string | null): AiErrorKind => {
  if (status === 401 || status === 403) return 'auth';
  if (status === 404) return 'model';
  if (status === 429) return code !== null && /quota|billing|credit/i.test(code) ? 'quota' : 'rate';
  if (status >= 500) return 'server';
  return 'invalid';
};

/**
 * Host of a URL, for the technical line of an error ('' when it cannot be read).
 * @param url Endpoint.
 */
const hostOf = (url: string): string => /^https?:\/\/([^/?#]+)/i.exec(url)?.[1] ?? '';

/**
 * Technical line "what · where" shown to the user, with the key removed.
 * @param what Status or cause. @param url Endpoint. @param key API key to hide.
 */
const techLine = (what: string, url: string, key: string): string => {
  const hidden = key.length >= 4 ? what.split(key).join('***') : what;
  return `${hidden.slice(0, DETAIL_MAX)} · ${hostOf(url)}`;
};

/**
 * Sends one request and returns the parsed response body; every failure becomes an AiError.
 * @param fetchFn fetch implementation. @param url Endpoint. @param init Method, headers and body. @param key API key to hide in messages.
 */
const request = async (fetchFn: typeof fetch, url: string, init: RequestInit, key: string): Promise<unknown> => {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; controller.abort(); }, timeoutFor(url));
  let res: Response;
  try {
    res = await fetchFn(url, { ...init, signal: controller.signal });
  } catch (e) {
    const aborted = timedOut || (e instanceof Error && e.name === 'AbortError');
    throw new AiError(aborted ? 'timeout' : 'network', null, techLine(aborted ? 'Zeitüberschreitung' : e instanceof Error ? `${e.name}: ${e.message}` : String(e), url, key));
  } finally {
    clearTimeout(timer);
  }
  const text = await res.text().catch(() => '');
  if (!res.ok) {
    const body = readErrorBody(text);
    throw new AiError(kindForStatus(res.status, body.code), safeDetail(body.message, key), techLine(`HTTP ${res.status}`, url, key));
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new AiError('invalid', null, techLine(`HTTP ${res.status}, keine lesbare Antwort`, url, key));
  }
};

/**
 * Posts JSON and returns the parsed response body; every failure becomes an AiError.
 * @param fetchFn fetch implementation. @param url Endpoint. @param headers Extra headers. @param body Request body.
 * @param key API key to hide in error details ('' for none).
 */
export const postJson = (fetchFn: typeof fetch, url: string, headers: Record<string, string>, body: unknown, key = ''): Promise<unknown> =>
  request(fetchFn, url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) }, key);

/**
 * Gets JSON and returns the parsed response body; every failure becomes an AiError.
 * @param fetchFn fetch implementation. @param url Endpoint. @param headers Extra headers. @param key API key to hide in error details.
 */
export const getJson = (fetchFn: typeof fetch, url: string, headers: Record<string, string>, key = ''): Promise<unknown> =>
  request(fetchFn, url, { method: 'GET', headers }, key);

/**
 * Parses the model's JSON text; a surrounding ```json code block is removed first.
 * @param content Text the model produced.
 */
export const parseModelJson = (content: unknown): unknown => {
  if (typeof content !== 'string') throw new AiError('invalid');
  const unfenced = content.trim().replace(/^```(?:json)?\s*([\s\S]*?)\s*```$/i, '$1');
  try {
    return JSON.parse(unfenced) as unknown;
  } catch {
    throw new AiError('invalid');
  }
};
