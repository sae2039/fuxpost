/** @file gemini.ts — Adapter for Google Gemini (generateContent with JSON response schema). */
import type { AiClient } from '../ports';
import type { AiConnection } from '../../domain/aiConnection';
import { ANALYSIS_JSON_SCHEMA } from '../../domain/analysisSchema';
import { SYSTEM_PROMPT } from '../../domain/analysisPrompt';
import { postJson, parseModelJson } from './aiErrors';

const BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/models';

type GeminiResponse = { candidates?: { content?: { parts?: { text?: unknown }[] } }[] };

/**
 * Creates the client.
 * @param conn Connection. @param key API key. @param fetchFn fetch implementation.
 */
export const createGeminiClient = (conn: AiConnection, key: string, fetchFn: typeof fetch = fetch): AiClient => ({
  /** Sends one generateContent request and returns the parsed JSON answer. */
  async analyze(text) {
    const data = (await postJson(fetchFn, `${BASE_URL}/${encodeURIComponent(conn.model)}:generateContent`, { 'x-goog-api-key': key }, {
      systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents: [{ role: 'user', parts: [{ text }] }],
      generationConfig: { temperature: 0, responseMimeType: 'application/json', responseJsonSchema: ANALYSIS_JSON_SCHEMA },
    })) as GeminiResponse;
    return parseModelJson(data.candidates?.[0]?.content?.parts?.[0]?.text);
  },
});
