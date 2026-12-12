/** @file explainService.ts — Explains a stored letter again in another language (after the user changed the language). */
import type { Language } from '../i18n/languages';
import { explainTask, parseExplanation } from '../domain/aiTasks';
import { redact } from '../domain/redaction';
import { restoreText } from '../domain/restore';
import { requireLetter, type ServiceDeps } from './deps';

/**
 * Asks the AI for a short explanation in the given language and stores it on the letter.
 * @param deps Services. @param letterId Letter. @param lang Target language.
 */
export const explainInLanguage = async (deps: ServiceDeps, letterId: string, lang: Language): Promise<void> => {
  const letter = await requireLetter(deps, letterId);
  const settings = await deps.repo.getSettings();
  const { redacted, tokens } = settings.privacyMode ? redact(letter.originalText, settings.profile) : { redacted: letter.originalText, tokens: {} };
  const answer = parseExplanation(await deps.ai.generateJson(explainTask(redacted, lang)));
  await deps.repo.saveLetter({
    ...letter,
    explanationNative: restoreText(answer.explanationNative, tokens),
    todoNative: restoreText(answer.todoNative, tokens),
    nativeLanguage: lang,
  });
};
