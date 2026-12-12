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
type TestResult = { ok: true } | { ok: false; message: string; key: MessageKey };

/**
 * Failed test result for a message key.
 * @param key Message key.
 */
const failed = (key: MessageKey): TestResult => ({ ok: false, message: de[key], key });

/**
 * True when the answer found the facts of the sample letter: a letter, 42,10 € and the deadline 15.01.2027.
 * @param a Validated analysis of PROBE_LETTER.
 */
const readProbeCorrectly = (a: AnalysisResult): boolean =>
  a.isLetter && a.due.date === '2027-01-15' && a.amount.value !== null && Math.abs(a.amount.value - 42.1) < 0.005;

/**
 * Sends the sample letter and checks the answer: the analysis schema and the facts of the letter.
 * @param conn Connection to test. @param key API key as typed. @param fetchFn fetch implementation.
 */
export const testAiConnection = async (conn: AiConnection, key: string, fetchFn: typeof fetch = fetch): Promise<TestResult> => {
  let answer: AnalysisResult;
  try {
    answer = parseAnalysis(await createAiClient(conn, key.trim(), fetchFn).generateJson(analysisTask(PROBE_LETTER, 'de')));
  } catch (e) {
    return failed(e instanceof AiError ? e.key : 'ai.invalid');
  }
  return readProbeCorrectly(answer) ? { ok: true } : failed('ai.probeMisread');
};

/**
 * Tests the connection with the sample letter, and only when that works saves connection and key,
 * switches privacy mode on for the first connection, then analyses waiting letters.
 * Returns how many waiting letters were explained.
 * @param deps Services. @param conn Connection. @param key API key as typed ('' allowed for own servers).
 */
export const saveAiConnection = async (deps: ServiceDeps, conn: AiConnection, key: string): Promise<number> => {
  const error = validateConnection(conn, key);
  if (error) throw new Error(error);
  const probe = await testAiConnection(conn, key, deps.fetch);
  if (!probe.ok) throw new UserError(probe.key);
  const trimmed = key.trim();
  if (trimmed) await deps.aiKey.set(trimmed);
  else await deps.aiKey.clear();
  const settings = await deps.repo.getSettings();
  const clean: AiConnection = { provider: conn.provider, model: conn.model.trim(), baseUrl: conn.baseUrl?.trim() || null };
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
