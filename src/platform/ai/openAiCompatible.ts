/** @file openAiCompatible.ts — Adapter for OpenAI, Mistral and any OpenAI-compatible server (chat completions with strict JSON schema; no temperature, newer models reject 0). */
import type { AiClient } from '../ports';
import type { AiConnection } from '../../domain/aiConnection';
import { AI_PROVIDERS } from '../../domain/aiConnection';
import { postJson, parseModelJson } from './aiErrors';

type ChatResponse = { choices?: { message?: { content?: unknown } }[] };

/**
 * Creates the client; a key is optional for own servers.
 * @param conn Connection. @param key API key ('' for none). @param fetchFn fetch implementation.
 */
export const createOpenAiCompatibleClient = (conn: AiConnection, key: string, fetchFn: typeof fetch = fetch): AiClient => ({
  /** Sends one chat completion and returns the parsed JSON answer. */
  async generateJson(task) {
    const base = (conn.baseUrl ?? AI_PROVIDERS[conn.provider].baseUrl ?? '').trim().replace(/\/+$/, '');
    const data = (await postJson(fetchFn, `${base}/chat/completions`, key ? { Authorization: `Bearer ${key}` } : {}, {
      model: conn.model,
      messages: [{ role: 'system', content: task.system }, { role: 'user', content: task.user }],
      response_format: { type: 'json_schema', json_schema: { name: task.name, strict: true, schema: task.schema } },
    }, key)) as ChatResponse;
    return parseModelJson(data.choices?.[0]?.message?.content);
  },
});
