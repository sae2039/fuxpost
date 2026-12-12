/** @file upstream.ts — Adapter to any OpenAI-compatible chat endpoint (Mistral, Azure OpenAI, Vertex AI) with strict JSON schema and no storage. */

/** A language model that completes a system + user message under a JSON schema. */
export type Upstream = { complete(system: string, user: string, schema: object): Promise<string> };

/** Environment of the upstream LLM. */
export type UpstreamEnv = { UPSTREAM_URL: string; UPSTREAM_MODEL: string; UPSTREAM_KEY: string };

type ChatResponse = { choices?: { message?: { content?: string } }[] };

/**
 * Creates the upstream; requests use store: false so the provider keeps nothing.
 * @param env Endpoint, model and key. @param fetchFn fetch implementation (injectable for tests).
 */
export const createOpenAiCompatibleUpstream = (env: UpstreamEnv, fetchFn: typeof fetch = fetch): Upstream => ({
  /** Sends one chat completion and returns the message content. */
  async complete(system, user, schema) {
    const res = await fetchFn(`${env.UPSTREAM_URL.replace(/\/$/, '')}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.UPSTREAM_KEY}` },
      body: JSON.stringify({
        model: env.UPSTREAM_MODEL,
        store: false,
        temperature: 0,
        messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
        response_format: { type: 'json_schema', json_schema: { name: 'letter_analysis', strict: true, schema } },
      }),
    });
    if (!res.ok) throw new Error(`Upstream antwortet mit ${res.status}`);
    const data = (await res.json()) as ChatResponse;
    const content = data.choices?.[0]?.message?.content;
    if (typeof content !== 'string') throw new Error('Upstream ohne Inhalt');
    return content;
  },
});
