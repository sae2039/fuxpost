/** @file analyzeHandler.ts — POST /v1/analyze: redacted letter text in, validated analysis JSON out; nothing is stored or logged. */
import { ANALYSIS_JSON_SCHEMA, parseAnalysis } from '../../src/domain/analysisSchema';
import { SYSTEM_PROMPT } from './prompt';
import type { Upstream } from './upstream';

/** Longest accepted letter text in characters. */
export const MAX_TEXT_LENGTH = 100_000;

/** HTTP status plus JSON body. */
export type HandlerResult = { status: number; json: unknown };

/**
 * Validates the request, asks the upstream and checks its answer against the shared schema.
 * @param body Parsed request body. @param upstream LLM adapter.
 */
export const handleAnalyze = async (body: unknown, upstream: Upstream): Promise<HandlerResult> => {
  const text = typeof body === 'object' && body !== null ? (body as { text?: unknown }).text : undefined;
  if (typeof text !== 'string' || !text.trim()) return { status: 400, json: { error: 'text fehlt' } };
  if (text.length > MAX_TEXT_LENGTH) return { status: 413, json: { error: 'Text zu lang' } };
  try {
    const raw = await upstream.complete(SYSTEM_PROMPT, text, ANALYSIS_JSON_SCHEMA);
    return { status: 200, json: parseAnalysis(JSON.parse(raw)) };
  } catch {
    return { status: 502, json: { error: 'Analyse fehlgeschlagen' } };
  }
};
