/** @file index.ts — Picks the adapter for a connection, and the router the app uses: reads the active connection and key on every call. */
import type { AiClient, AiKeyPort } from '../ports';
import type { AiConnection } from '../../domain/aiConnection';
import type { Settings } from '../../domain/types';
import { createOpenAiCompatibleClient } from './openAiCompatible';
import { createGeminiClient } from './gemini';
import { createAnthropicClient } from './anthropic';
import { AiError } from './aiErrors';

/**
 * Creates the client for one connection.
 * @param conn Connection. @param key API key ('' for none). @param fetchFn fetch implementation.
 */
export const createAiClient = (conn: AiConnection, key: string, fetchFn: typeof fetch = fetch): AiClient => {
  if (conn.provider === 'gemini') return createGeminiClient(conn, key, fetchFn);
  if (conn.provider === 'anthropic') return createAnthropicClient(conn, key, fetchFn);
  return createOpenAiCompatibleClient(conn, key, fetchFn);
};

/**
 * Client that always uses the currently saved connection; throws AiError('noConnection') without one.
 * @param repo Settings source. @param aiKey Key store. @param fetchFn fetch implementation.
 */
export const createConfiguredAiClient = (repo: { getSettings(): Promise<Settings> }, aiKey: AiKeyPort, fetchFn: typeof fetch = fetch): AiClient => ({
  /** Loads connection and key, then sends. */
  async generateJson(task) {
    const conn = (await repo.getSettings()).aiConnection;
    if (!conn) throw new AiError('noConnection');
    return createAiClient(conn, (await aiKey.get()) ?? '', fetchFn).generateJson(task);
  },
});
