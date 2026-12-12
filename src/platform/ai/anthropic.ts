/** @file anthropic.ts — Adapter for Anthropic Claude (Messages API with structured output; no temperature and no effort setting, because not every model accepts them). */
import type { AiClient } from '../ports';
import type { AiConnection } from '../../domain/aiConnection';
import { AiError, postJson, parseModelJson } from './aiErrors';

const URL = 'https://api.anthropic.com/v1/messages';
const MAX_TOKENS = 4096;

type MessagesResponse = { stop_reason?: string; content?: { type?: string; text?: unknown }[] };

/**
 * Creates the client.
 * @param conn Connection. @param key API key. @param fetchFn fetch implementation.
 */
export const createAnthropicClient = (conn: AiConnection, key: string, fetchFn: typeof fetch = fetch): AiClient => ({
  /** Sends one message and returns the parsed JSON answer; a refusal counts as an invalid answer. */
  async generateJson(task) {
    const data = (await postJson(fetchFn, URL, { 'x-api-key': key, 'anthropic-version': '2023-06-01' }, {
      model: conn.model,
      max_tokens: MAX_TOKENS,
      system: task.system,
      messages: [{ role: 'user', content: task.user }],
      output_config: { format: { type: 'json_schema', schema: task.schema } },
    }, key)) as MessagesResponse;
    if (data.stop_reason === 'refusal') throw new AiError('invalid');
    return parseModelJson(data.content?.find((b) => b.type === 'text')?.text);
  },
});
