/** @file aiConnectionService.ts — Test, save and remove the user's own AI connection; the key goes only to the Keychain / Keystore. */
import type { ServiceDeps } from './deps';
import { validateConnection, type AiConnection } from '../domain/aiConnection';
import { parseAnalysis, type AnalysisResult } from '../domain/analysisSchema';
import { createAiClient } from '../platform/ai';
import { analysisTask } from '../domain/aiTasks';
import { AiError } from '../platform/ai/aiErrors';
import { retryWaiting } from './processLetter';
import { de } from '../i18n/de';
import type { MessageKey } from '../i18n/translate';
import { UserError } from '../domain/userError';

/** The connection test failed; carries the provider's short message (never the key) for the form. */
export class ConnectionTestError extends UserError {
  /** @param key Message key of the failure. @param detail Short provider message or null. @param tech Technical line (HTTP status, host) or null. */
  constructor(key: MessageKey, public readonly detail: string | null, public readonly tech: string | null = null) {
    super(key);
    this.name = 'ConnectionTestError';
  }
}

/** Fixed sample letter without any real person's data, used by "Verbindung testen". */
const PROBE_LETTER = [
  'Stadtwerke Musterstadt GmbH, Hauptstraße 1, 12345 Musterstadt',
  'Rechnung Nr. 2026-0815 vom 10.12.2026',
  'Sehr geehrte Kundin, sehr geehrter Kunde,',
  'für Ihren Stromverbrauch im November berechnen wir 42,10 €. Bitte überweisen Sie den Betrag bis zum 15.01.2027.',
  'Mit freundlichen Grüßen, Ihre Stadtwerke Musterstadt',
].join('\n');

/** Shown when the model answers in the right format but reads the sample letter wrongly. */
export const PROBE_MISREAD = de['ai.probeMisread'];

/** Outcome of the connection test; key names the message for the user's language, message is its German text. */
type TestResult = { ok: true; model: string } | { ok: false; message: string; key: MessageKey; detail: string | null; tech: string | null };

/** How many further models are tried when the chosen one is unknown to the provider or cannot do the task. */
const MAX_FALLBACK_MODELS = 3;

/**
 * Failed test result for a message key.
 * @param key Message key. @param detail Short provider message or null. @param tech Technical line or null.
 */
const failed = (key: MessageKey, detail: string | null = null, tech: string | null = null): TestResult => ({ ok: false, message: de[key], key, detail, tech });

/**
 * True when the answer found the facts of the sample letter: a letter, 42,10 € and the deadline 15.01.2027.
 * @param a Validated analysis of PROBE_LETTER.
 */
const readProbeCorrectly = (a: AnalysisResult): boolean =>
  a.isLetter && a.due.date === '2027-01-15' && a.amount.value !== null && Math.abs(a.amount.value - 42.1) < 0.005;

/**
 * Sends the sample letter with one model and checks the answer: the analysis schema and the facts of the letter.
 * @param conn Connection with the model to test. @param key API key as typed. @param fetchFn fetch implementation.
 */
const probeModel = async (conn: AiConnection, key: string, fetchFn: typeof fetch): Promise<TestResult> => {
  let answer: AnalysisResult;
  try {
    answer = parseAnalysis(await createAiClient(conn, key.trim(), fetchFn).generateJson(analysisTask(PROBE_LETTER, 'de')));
  } catch (e) {
    return e instanceof AiError ? failed(e.key, e.detail, e.tech) : failed('ai.invalid');
  }
  return readProbeCorrectly(answer) ? { ok: true, model: conn.model } : failed('ai.probeMisread');
};

/**
 * Tests the connection; when the provider does not know the chosen model or rejects the request for it (e.g. no structured output), the next models of the list are tried (at most 3).
 * @param conn Connection to test. @param key API key as typed. @param fetchFn fetch implementation.
 * @param candidates Models the provider listed; the chosen model is tried first, the rest in this order.
 */
export const testAiConnection = async (conn: AiConnection, key: string, fetchFn: typeof fetch = fetch, candidates: string[] = []): Promise<TestResult> => {
  const others = candidates.filter((m) => m !== conn.model).slice(0, MAX_FALLBACK_MODELS);
  let result = await probeModel(conn, key, fetchFn);
  for (const model of others) {
    if (result.ok || (result.key !== 'ai.model' && result.key !== 'ai.invalid')) break;
    result = await probeModel({ ...conn, model }, key, fetchFn);
  }
  return result;
};

/**
 * Tests the connection with the sample letter, and only when that works saves connection and key,
 * switches privacy mode on for the first connection, then analyses waiting letters.
 * Returns how many waiting letters were explained.
 * @param deps Services. @param conn Connection. @param key API key as typed ('' allowed for own servers).
 * @param candidates Models the provider listed (tried when the chosen one is unknown); the model that worked is saved.
 */
export const saveAiConnection = async (deps: ServiceDeps, conn: AiConnection, key: string, candidates: string[] = []): Promise<number> => {
  const error = validateConnection(conn, key);
  if (error) throw new UserError(error);
  const probe = await testAiConnection(conn, key, deps.fetch, candidates);
  if (!probe.ok) throw new ConnectionTestError(probe.key, probe.detail, probe.tech);
  const trimmed = key.trim();
  if (trimmed) await deps.aiKey.set(trimmed);
  else await deps.aiKey.clear();
  const settings = await deps.repo.getSettings();
  const clean: AiConnection = { provider: conn.provider, model: probe.model.trim(), baseUrl: conn.baseUrl?.trim() || null };
  await deps.repo.saveSettings({ ...settings, aiConnection: clean, aiLastError: null, privacyMode: settings.aiConnection === null ? true : settings.privacyMode });
  return retryWaiting(deps);
};

/**
 * Deletes the key and the connection; letters scanned afterwards wait until a new connection exists.
 * @param deps Services.
 */
export const removeAiConnection = async (deps: ServiceDeps): Promise<void> => {
  await deps.aiKey.clear();
  await deps.repo.saveSettings({ ...(await deps.repo.getSettings()), aiConnection: null });
};
