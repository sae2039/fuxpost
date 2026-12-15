/** @file letterWriter.ts — The user's AI writes a complete German letter from a short description; personal data stays on the phone in privacy mode. */
import type { DraftContent } from '../domain/types';
import { parseWrittenLetter, reviseLetterTask, writeLetterTask } from '../domain/aiTasks';
import type { Tone } from '../domain/tone';
import { UserError } from '../domain/userError';
import { redact } from '../domain/redaction';
import { restoreText } from '../domain/restore';
import { AiError } from '../platform/ai/aiErrors';
import type { ServiceDeps } from './deps';

/** Separator that cannot occur in typed or scanned text; lets description and letter text share one redaction. */
const PART_SEPARATOR = '\u0001';

/**
 * Asks the AI for a letter; in privacy mode description and letter text are redacted together and the answer filled back in.
 * @param deps Services. @param description What the user wants to write (any language).
 * @param reply The received letter this answers (title and text), if any. @param tone Wanted tone, if any.
 */
export const writeLetterWithAi = async (deps: ServiceDeps, description: string, reply?: { title: string; text: string }, tone?: Tone): Promise<DraftContent> => {
  const settings = await deps.repo.getSettings();
  if (!settings.aiConnection) throw new AiError('noConnection');
  const joined = [description, reply?.title ?? '', reply?.text ?? ''].join(PART_SEPARATOR);
  const { redacted, tokens } = settings.privacyMode ? redact(joined, settings.profile) : { redacted: joined, tokens: {} };
  const [shownDescription, shownTitle, shownText] = redacted.split(PART_SEPARATOR);
  const profile = settings.privacyMode ? { ...settings.profile, name: tokenFor(tokens, settings.profile.name), street: '', city: '' } : settings.profile;
  const context = reply ? { letterTitle: shownTitle, letterText: shownText } : undefined;
  const letter = parseWrittenLetter(await deps.ai.generateJson(writeLetterTask(shownDescription, profile, context, tone)));
  return { to: restoreText(letter.to, tokens), subject: restoreText(letter.subject, tokens), body: restoreText(letter.body, tokens) };
};

/**
 * Asks the AI to correct the user's own letter or to rewrite it in a tone; in privacy mode the text is redacted first and the answer filled back in.
 * @param deps Services. @param draft The letter as typed. @param mode 'correct' or 'tone'. @param tone Wanted tone for mode 'tone'.
 */
export const reviseLetterWithAi = async (deps: ServiceDeps, draft: DraftContent, mode: 'correct' | 'tone', tone?: Tone): Promise<DraftContent> => {
  if (!draft.body.trim()) throw new UserError('letter.emptyText');
  const settings = await deps.repo.getSettings();
  if (!settings.aiConnection) throw new AiError('noConnection');
  const joined = [draft.to, draft.subject, draft.body].join(PART_SEPARATOR);
  const { redacted, tokens } = settings.privacyMode ? redact(joined, settings.profile) : { redacted: joined, tokens: {} };
  const [to, subject, body] = redacted.split(PART_SEPARATOR);
  const letter = parseWrittenLetter(await deps.ai.generateJson(reviseLetterTask({ to, subject, body }, mode, tone)));
  return { to: restoreText(letter.to, tokens), subject: restoreText(letter.subject, tokens), body: restoreText(letter.body, tokens) };
};

/**
 * The placeholder that stands for a value, adding [NAME_1] for the sender's name when the description did not contain it.
 * @param tokens Placeholder → original (extended in place). @param name Sender name.
 */
const tokenFor = (tokens: Record<string, string>, name: string): string => {
  if (!name.trim()) return '';
  const known = Object.entries(tokens).find(([, v]) => v === name)?.[0];
  if (known) return known;
  tokens['[NAME_1]'] ??= name;
  return tokens['[NAME_1]'] === name ? '[NAME_1]' : '';
};
