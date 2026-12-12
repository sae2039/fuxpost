/** @file listModels.ts — Asks the provider's server which models the account can use (so the app never relies on a fixed model list). */
import type { AiConnection } from '../../domain/aiConnection';
import { AI_PROVIDERS } from '../../domain/aiConnection';
import { getJson } from './aiErrors';

const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/models';
const ANTHROPIC_URL = 'https://api.anthropic.com/v1/models';
/** Model ids that are not chat models. */
const NOT_CHAT = /embed|tts|whisper|image|dall|moderation|realtime|audio|transcribe|rerank|instruct|davinci|babbage|codex|search|computer-use|deep-research|-pro\b|ocr|guard/i;
/** Newer chat model families first (OpenAI lists models in no useful order; old ones cannot return a JSON schema). */
const PREFERRED = [/^gpt-5/i, /^gpt-4\.1/i, /^gpt-4o/i, /^o\d/i];
/** Models per request page (Gemini lists 50 by default). */
const PAGE_SIZE = 200;

/**
 * Keeps the string ids, without duplicates and non-chat models, in server order.
 * @param ids Candidate ids.
 */
const chatModels = (ids: unknown[]): string[] => [...new Set(ids.filter((id): id is string => typeof id === 'string' && id.length > 0 && !NOT_CHAT.test(id)))];

/**
 * Puts newer model families first; the order inside a family stays as the server sent it.
 * @param ids Chat model ids.
 */
const preferNewer = (ids: string[]): string[] => {
  const rank = (id: string): number => {
    const i = PREFERRED.findIndex((p) => p.test(id));
    return i === -1 ? PREFERRED.length : i;
  };
  return ids.map((id, order) => ({ id, order })).sort((a, b) => rank(a.id) - rank(b.id) || a.order - b.order).map((e) => e.id);
};

/**
 * Array behind a key of an answer, or [] when the shape is unexpected.
 * @param data Parsed answer. @param field Key of the list.
 */
const listOf = (data: unknown, field: string): unknown[] => {
  const value = typeof data === 'object' && data !== null ? (data as Record<string, unknown>)[field] : null;
  return Array.isArray(value) ? value : [];
};

/**
 * Loads the chat models of the account from the provider's server; throws AiError (e.g. auth for a wrong key).
 * @param conn Connection (provider and address). @param key API key ('' for none). @param fetchFn fetch implementation.
 */
export const listModels = async (conn: AiConnection, key: string, fetchFn: typeof fetch = fetch): Promise<string[]> => {
  if (conn.provider === 'gemini') {
    const data = await getJson(fetchFn, `${GEMINI_URL}?pageSize=${PAGE_SIZE}`, { 'x-goog-api-key': key }, key);
    const usable = listOf(data, 'models').filter((m) => {
      const methods = (m as { supportedGenerationMethods?: unknown }).supportedGenerationMethods;
      return Array.isArray(methods) && methods.includes('generateContent');
    });
    return chatModels(usable.map((m) => (m as { name?: unknown }).name).map((n) => (typeof n === 'string' ? n.replace(/^models\//, '') : n)));
  }
  if (conn.provider === 'anthropic') {
    const data = await getJson(fetchFn, `${ANTHROPIC_URL}?limit=100`, { 'x-api-key': key, 'anthropic-version': '2023-06-01' }, key);
    return chatModels(listOf(data, 'data').map((m) => (m as { id?: unknown }).id));
  }
  const base = (conn.baseUrl ?? AI_PROVIDERS[conn.provider].baseUrl ?? '').trim().replace(/\/+$/, '');
  const data = await getJson(fetchFn, `${base}/models`, key ? { Authorization: `Bearer ${key}` } : {}, key);
  return preferNewer(chatModels(listOf(data, 'data').map((m) => (m as { id?: unknown }).id)));
};
