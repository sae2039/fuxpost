/** @file aiErrors.ts — Error kinds of the AI connection with user-facing messages (keys ai.<kind>), plus the shared HTTP call with timeout. */
import { de } from '../../i18n/de';
import { UserError } from '../../domain/userError';

/** What went wrong talking to the user's AI model. */
export type AiErrorKind = 'auth' | 'model' | 'network' | 'timeout' | 'rate' | 'server' | 'invalid' | 'noConnection';

/** German message for each error kind. */
export const AI_ERROR_MESSAGES: Record<AiErrorKind, string> = {
  auth: de['ai.auth'],
  model: de['ai.model'],
  network: de['ai.network'],
  timeout: de['ai.timeout'],
  rate: de['ai.rate'],
  server: de['ai.server'],
  invalid: de['ai.invalid'],
  noConnection: de['ai.noConnection'],
};

/** Thrown by every AI adapter; the message is safe to show (never contains the key). */
export class AiError extends UserError {
  /** @param kind Error kind. */
  constructor(public readonly kind: AiErrorKind) {
    super(`ai.${kind}`);
    this.name = 'AiError';
  }
}

/** Longest wait for one answer. */
const TIMEOUT_MS = 30_000;

/**
 * Maps an HTTP error status to an error kind.
 * @param status HTTP status.
 */
const kindForStatus = (status: number): AiErrorKind => {
  if (status === 401 || status === 403) return 'auth';
  if (status === 404) return 'model';
  if (status === 429) return 'rate';
  if (status >= 500) return 'server';
  return 'invalid';
};

/**
 * Posts JSON and returns the parsed response body; every failure becomes an AiError.
 * @param fetchFn fetch implementation. @param url Endpoint. @param headers Extra headers. @param body Request body.
 */
export const postJson = async (fetchFn: typeof fetch, url: string, headers: Record<string, string>, body: unknown): Promise<unknown> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetchFn(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body), signal: controller.signal });
  } catch (e) {
    throw new AiError(e instanceof Error && e.name === 'AbortError' ? 'timeout' : 'network');
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok) throw new AiError(kindForStatus(res.status));
  try {
    return JSON.parse(await res.text()) as unknown;
  } catch {
    throw new AiError('invalid');
  }
};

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
