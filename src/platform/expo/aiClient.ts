/** @file aiClient.ts — HTTP client of the stateless analysis proxy (POST /v1/analyze), with timeout. */
import type { AiClient } from '../ports';

const TIMEOUT_MS = 20_000;

/** Thrown when the proxy answers with an error status. */
export class ProxyError extends Error {
  /** @param status HTTP status code. */
  constructor(public readonly status: number) {
    super(`Analyse-Dienst antwortet mit ${status}`);
    this.name = 'ProxyError';
  }
}

/**
 * Creates the proxy client; only redacted text is ever passed in.
 * @param baseUrl Proxy base URL (EXPO_PUBLIC_PROXY_URL). @param fetchFn fetch implementation (injectable for tests).
 */
export const createProxyAiClient = (baseUrl: string, fetchFn: typeof fetch = fetch): AiClient => ({
  /** Sends the text and returns the raw JSON answer. */
  async analyze(redactedText: string) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const res = await fetchFn(`${baseUrl.replace(/\/$/, '')}/v1/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: redactedText }),
        signal: controller.signal,
      });
      if (!res.ok) throw new ProxyError(res.status);
      return (await res.json()) as unknown;
    } finally {
      clearTimeout(timer);
    }
  },
});
