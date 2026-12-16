/** @file processLetter.ts — The capture pipeline: OCR on the device, redaction, analysis by the user's own AI, putting the originals back, saving (spec E3, P6). */
import type { Letter, Sender, Settings } from '../domain/types';
import { redact, type RedactionResult } from '../domain/redaction';
import { restoreAnalysis } from '../domain/restore';
import { parseAnalysis, type AnalysisResult } from '../domain/analysisSchema';
import { resolveFolder } from '../domain/folders';
import { toIsoDate } from '../domain/dates';
import { logEvent, type ServiceDeps } from './deps';
import { encodeEvent } from '../domain/eventText';
import { AiError, type AiErrorKind } from '../platform/ai/aiErrors';
import { analysisTask } from '../domain/aiTasks';
import { resolveExplanationLanguage, resolveLanguage, type Language } from '../i18n/languages';

/** Minimum OCR confidence before text may go to the AI in privacy mode. */
const MIN_OCR_CONFIDENCE = 0.55;

/** Outcome of processing a capture. */
export type ProcessResult =
  | { kind: 'letter'; letterId: string; askFolder: boolean; learnedFolder: string | null }
  | { kind: 'advertising'; letterId: string }
  | { kind: 'not_a_letter' }
  | { kind: 'unreadable' }
  | { kind: 'waiting'; letterId: string };

/** Captured pages and where they came from ("Kamera", "PDF", "Galerie"). */
type CaptureInput = { imagePaths: string[]; source: string };

/**
 * Runs OCR on all pages and joins the text; confidence is the weakest page.
 * @param deps Services. @param paths Page images.
 */
const recognizePages = async (deps: ServiceDeps, paths: string[]) => {
  const results = [];
  for (const p of paths) results.push(await deps.ocr.recognize(p));
  return { text: results.map((r) => r.text).join('\n\n'), confidence: Math.min(...results.map((r) => r.confidence)), perPage: results };
};

/** Validated analysis with real values put back, the field groups that kept unknown placeholders, and the language of the native texts. */
type Analysis = { result: AnalysisResult; unknownGroups: Set<'due' | 'amount' | 'other'>; native: Language };

/**
 * Builds the text that leaves the device: redacted (with the user's profile) in privacy mode, else the original.
 * @param text OCR text. @param settings Privacy mode and profile.
 */
const textForAi = (text: string, settings: Settings): RedactionResult => (settings.privacyMode ? redact(text, settings.profile) : { redacted: text, tokens: {} });

/**
 * Before the very first send to the user's own AI, the user sees the outgoing text and agrees; without a way
 * to ask (no confirmSend) the letter waits. The answer "Senden" is stored, so the preview appears only once.
 * @param deps Services. @param redacted Text that would leave the device. @param settings Settings of this run.
 */
const previewAccepted = async (deps: ServiceDeps, redacted: string, settings: Settings): Promise<boolean> => {
  if (settings.aiConnection === null) return true;
  // Read again: an earlier letter of the same run may already have shown the preview.
  const current = await deps.repo.getSettings();
  if (current.aiPreviewSeen) return true;
  if (!deps.confirmSend || !(await deps.confirmSend(redacted))) return false;
  await deps.repo.saveSettings({ ...(await deps.repo.getSettings()), aiPreviewSeen: true });
  return true;
};

/**
 * Asks the user's AI, validates the answer and puts the originals back; any failure means "try again later".
 * @param deps Services. @param text OCR text. @param settings Privacy mode and profile.
 */
const analyzeSafely = async (deps: ServiceDeps, text: string, settings: Settings): Promise<Analysis | null> => {
  if (!(await deps.network.isOnline())) return null;
  const { redacted, tokens } = textForAi(text, settings);
  if (!(await previewAccepted(deps, redacted, settings))) return null;
  try {
    const native = resolveExplanationLanguage(settings.explanationLanguage, settings.language, deps.locale);
    const task = analysisTask(redacted, native);
    const restored = restoreAnalysis(parseAnalysis(await deps.ai.generateJson(task)), tokens);
    await rememberAiError(deps, null);
    return { result: restored.analysis, unknownGroups: new Set(restored.unknown.map((u) => u.group)), native };
  } catch (e) {
    if (e instanceof AiError && !PASSING_ERRORS.includes(e.kind)) await rememberAiError(deps, e.key);
    return null;
  }
};

/** Failures that pass by themselves; they are not shown in the profile. */
const PASSING_ERRORS: AiErrorKind[] = ['network', 'timeout', 'noConnection'];

/**
 * Stores (or clears) the message key of the last lasting AI failure, so the profile can tell why letters wait in the user's language.
 * @param deps Services. @param message Message key, or null after a success.
 */
const rememberAiError = async (deps: ServiceDeps, message: string | null): Promise<void> => {
  const settings = await deps.repo.getSettings();
  if (settings.aiLastError !== message) await deps.repo.saveSettings({ ...settings, aiLastError: message });
};

/**
 * Finds the sender by name or creates it from the analysis.
 * @param deps Services. @param a Analysis.
 */
const findOrCreateSender = async (deps: ServiceDeps, a: AnalysisResult): Promise<Sender> => {
  const known = await deps.repo.findSenderByName(a.sender.name);
  if (known) return known;
  const created: Sender = {
    id: deps.ids.next(),
    name: a.sender.name,
    shortName: a.sender.name.split(/\s+/).map((w) => w[0] ?? '').join('').slice(0, 3).toUpperCase(),
    address: a.sender.address,
    reference: a.reference,
    defaultFolder: null,
  };
  await deps.repo.saveSender(created);
  return created;
};

/**
 * Copies the analysis into a letter; the traffic light and deadline stay computed in app code.
 * A deadline or amount that kept an unknown placeholder counts as unchecked (confidence 0).
 * @param base Letter with OCR data. @param analysis Analysis. @param sender Sender. @param analyzedAt Time of analysis.
 */
const applyAnalysis = (base: Letter, analysis: Analysis, sender: Sender, analyzedAt: Date): Letter => {
  const a = analysis.result;
  return {
    ...fillFromAnalysis(base, a, sender, analyzedAt),
    nativeLanguage: analysis.native,
    confidenceDue: analysis.unknownGroups.has('due') ? 0 : a.confidence.due,
    confidenceAmount: analysis.unknownGroups.has('amount') ? 0 : a.confidence.amount,
  };
};

/**
 * Copies the analysis fields into a letter.
 * @param base Letter with OCR data. @param a Analysis. @param sender Sender. @param analyzedAt Time of analysis.
 */
const fillFromAnalysis = (base: Letter, a: AnalysisResult, sender: Sender, analyzedAt: Date): Letter => ({
  ...base,
  senderId: sender.id,
  title: a.title,
  letterType: a.letterType,
  folder: resolveFolder(a.folderSuggestion, sender),
  dueDate: a.due.date,
  dueRelativeDays: a.due.date ? null : a.due.relativeDays,
  dueSource: a.due.source,
  amountValue: a.amount.kind === 'none' ? null : a.amount.value,
  amountCurrency: a.amount.currency,
  amountKind: a.amount.kind,
  paymentMethod: a.amount.paymentMethod,
  amountSource: a.amount.source,
  paymentReference: a.amount.paymentReference,
  reference: a.reference,
  actionRequired: a.letterType === 'advertising' ? false : a.actionRequired,
  status: 'open',
  todo: a.todo,
  explanation: a.explanation,
  letterLanguage: a.letterLanguage,
  explanationNative: a.explanationNative,
  todoNative: a.todoNative,
  aiAnalyzedAt: analyzedAt.toISOString(),
});

/**
 * Creates the placeholder letter that holds OCR text until the analysis arrives.
 * @param deps Services. @param id Letter id. @param senderId Placeholder sender. @param text OCR text. @param privacy Privacy mode.
 */
const emptyLetter = (deps: ServiceDeps, id: string, senderId: string, text: string, privacy: boolean): Letter => ({
  id,
  senderId,
  title: 'Neuer Brief',
  letterType: 'info',
  folder: 'Behörden',
  receivedOn: toIsoDate(deps.clock.now()),
  dueDate: null,
  dueRelativeDays: null,
  dueSource: null,
  amountValue: null,
  amountCurrency: 'EUR',
  amountKind: 'none',
  paymentMethod: 'none',
  amountSource: null,
  iban: redact(text).tokens['[IBAN_1]'] ?? null,
  paymentReference: null,
  reference: null,
  actionRequired: true,
  trafficLightManual: null,
  status: 'waiting_for_connection',
  doneReason: null,
  verified: false,
  confidenceDue: 0,
  confidenceAmount: 0,
  originalText: text,
  todo: 'processing.waitingNote',
  explanation: '',
  letterLanguage: 'de',
  explanationNative: null,
  todoNative: null,
  nativeLanguage: null,
  isSample: false,
  aiAnalyzedAt: null,
  privacyModeActive: privacy,
});

/**
 * Processes a capture end to end and stores the letter.
 * @param deps Services (onProgress receives steps 1–4). @param input Page images and source.
 */
export const processLetter = async (deps: ServiceDeps, input: CaptureInput): Promise<ProcessResult> => {
  const settings = await deps.repo.getSettings();
  deps.onProgress?.(1);
  const ocr = await recognizePages(deps, input.imagePaths);
  if (settings.privacyMode && ocr.confidence < MIN_OCR_CONFIDENCE) return { kind: 'unreadable' };

  deps.onProgress?.(2);
  const analysis = await analyzeSafely(deps, ocr.text, settings);
  deps.onProgress?.(3);
  if (analysis && !analysis.result.isLetter) return { kind: 'not_a_letter' };
  deps.onProgress?.(4);

  const letterId = deps.ids.next();
  const placeholderSender: Sender = { id: deps.ids.next(), name: 'Unbekannter Absender', shortName: '?', address: '', reference: null, defaultFolder: null };
  const base = emptyLetter(deps, letterId, placeholderSender.id, ocr.text, settings.privacyMode);
  const sender = analysis ? await findOrCreateSender(deps, analysis.result) : placeholderSender;
  if (!analysis) await deps.repo.saveSender(placeholderSender);
  const letter = analysis ? applyAnalysis(base, analysis, sender, deps.clock.now()) : base;

  await deps.repo.saveLetter(letter);
  for (const [i, path] of input.imagePaths.entries()) {
    const imagePath = await deps.files.persist(path);
    await deps.repo.savePage({ id: deps.ids.next(), letterId, number: i + 1, imagePath, ocrConfidence: ocr.perPage[i].confidence });
  }
  await logEvent(deps, letterId, 'received', encodeEvent('event.scan', settings.privacyMode ? { source: input.source, privacy: '', privacyKey: 'event.privacyLocal' } : { source: input.source, privacy: '' }));

  if (!analysis) return { kind: 'waiting', letterId };
  if (letter.letterType === 'advertising') return { kind: 'advertising', letterId };
  return { kind: 'letter', letterId, askFolder: !sender.defaultFolder, learnedFolder: sender.defaultFolder };
};

/**
 * Deletes the placeholder sender of an offline scan when no letter uses it any more.
 * @param deps Services. @param senderId Former sender of the letter.
 */
const dropUnusedPlaceholder = async (deps: ServiceDeps, senderId: string): Promise<void> => {
  const sender = await deps.repo.getSender(senderId);
  if (!sender || sender.shortName !== '?') return;
  if ((await deps.repo.listLetters()).some((l) => l.senderId === senderId)) return;
  await deps.repo.deleteSender(senderId);
};

/**
 * Analyses all letters that were saved offline; returns how many were resolved.
 * A scan that turns out not to be a letter is removed with its page images, like in processLetter.
 * @param deps Services.
 */
export const retryWaiting = async (deps: ServiceDeps): Promise<number> => {
  if (!(await deps.network.isOnline())) return 0;
  const settings = await deps.repo.getSettings();
  const waiting = (await deps.repo.listLetters()).filter((l) => l.status === 'waiting_for_connection');
  let done = 0;
  for (const l of waiting) {
    const analysis = await analyzeSafely(deps, l.originalText, settings);
    if (!analysis) continue;
    if (!analysis.result.isLetter) {
      // Replies the user already wrote stay: the letter is not removed behind their back.
      if (await deps.repo.hasReplies(l.id)) continue;
      for (const p of await deps.repo.listPages(l.id)) await deps.files.delete(p.imagePath);
      await deps.repo.deleteLetter(l.id);
    } else {
      const sender = await findOrCreateSender(deps, analysis.result);
      await deps.repo.saveLetter({ ...applyAnalysis(l, analysis, sender, deps.clock.now()), privacyModeActive: settings.privacyMode });
    }
    await dropUnusedPlaceholder(deps, l.senderId);
    done += 1;
  }
  return done;
};
