/** @file letterWriter.ts — The user's AI writes a complete German letter from a short description; personal data stays on the phone in privacy mode. */
import type { DraftContent } from '../domain/types';
import { parseWrittenLetter, writeLetterTask } from '../domain/aiTasks';
import { redact } from '../domain/redaction';
import { restoreText } from '../domain/restore';
import { AiError } from '../platform/ai/aiErrors';
import type { ServiceDeps } from './deps';

/**
 * Asks the AI for a letter; in privacy mode the description is redacted and the answer filled back in.
 * @param deps Services. @param description What the user wants to write.
 */
export const writeLetterWithAi = async (deps: ServiceDeps, description: string): Promise<DraftContent> => {
  const settings = await deps.repo.getSettings();
  if (!settings.aiConnection) throw new AiError('noConnection');
  const { redacted, tokens } = settings.privacyMode ? redact(description, settings.profile) : { redacted: description, tokens: {} };
  const profile = settings.privacyMode ? { ...settings.profile, name: tokenFor(tokens, settings.profile.name), street: '', city: '' } : settings.profile;
  const letter = parseWrittenLetter(await deps.ai.generateJson(writeLetterTask(redacted, profile)));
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
