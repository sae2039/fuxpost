/** @file aiTasks.ts — The jobs Fuxpost gives the user's AI (analyse, write a letter, explain), each with prompt and JSON schema, plus answer parsers. */
import type { DraftContent, Profile } from './types';
import { ANALYSIS_JSON_SCHEMA, strictObject } from './analysisSchema';
import { analysisSystemPrompt } from './analysisPrompt';
import { LANGUAGE_GERMAN_NAME, type Language } from '../i18n/languages';
import { AiError } from '../platform/ai/aiErrors';
import { toneInstruction, type Tone } from './tone';

/** One request to the AI: instruction, text and the JSON schema of the answer. */
export type AiTask = { name: 'letter_analysis' | 'letter_writing' | 'letter_revision' | 'letter_explanation'; system: string; user: string; schema: object };

const NO_LEGAL_ADVICE = 'Du gibst keine Rechtsberatung: keine Bewertung der Rechtslage, keine Erfolgsaussichten.';
const KEEP_PLACEHOLDERS = 'Platzhalter wie [NAME_1] oder [IBAN_1] übernimmst du unverändert und rätst nie die Originale.';

const str = { type: 'string' };

/** Schema of a written letter. */
const LETTER_SCHEMA = strictObject({ to: str, subject: str, body: str });

/** Schema of an explanation in another language. */
const EXPLANATION_SCHEMA = strictObject({ explanationNative: str, todoNative: str });

/**
 * Analysis of a scanned letter with a second explanation in the user's language.
 * @param text OCR text (redacted in privacy mode). @param native User's language.
 */
export const analysisTask = (text: string, native: Language): AiTask => ({ name: 'letter_analysis', system: analysisSystemPrompt(native), user: text, schema: ANALYSIS_JSON_SCHEMA });

/** The received letter a reply refers to (already redacted by the caller). */
type ReplyContext = { letterTitle: string; letterText: string };

/**
 * A complete German business letter from a short description.
 * @param description What the user wants (any language). @param profile Sender (name, address).
 * @param context The received letter the reply answers, or undefined for a new letter.
 * @param tone Wanted tone, or undefined for the neutral business tone.
 */
export const writeLetterTask = (description: string, profile: Profile, context?: ReplyContext, tone?: Tone): AiTask => ({
  name: 'letter_writing',
  system: [
    'Du schreibst für die App Fuxpost einen sachlichen, höflichen Geschäftsbrief auf Deutsch und antwortest nur mit JSON nach dem Schema.',
    'to: Empfänger mit Anschrift, soweit bekannt, eine Angabe pro Zeile. subject: kurzer Betreff ohne das Wort „Betreff“.',
    'body: Anrede, klarer Text in einfachen Sätzen, Grußformel „Mit freundlichen Grüßen“ und darunter der Name des Absenders.',
    'Die Beschreibung kann in jeder Sprache und in einfachen Worten geschrieben sein; der Brief ist immer auf Deutsch. Erfinde keine Fakten, die nicht in der Beschreibung oder im Brief stehen, auf den geantwortet wird.',
    ...(tone ? [toneInstruction(tone)] : []),
    KEEP_PLACEHOLDERS,
    NO_LEGAL_ADVICE,
  ].join('\n'),
  user: [
    `Absender: ${[profile.name, profile.street, profile.city].filter(Boolean).join(', ')}`,
    ...(context ? [`Brief, auf den geantwortet wird: ${context.letterTitle}\n${context.letterText}`] : []),
    `Anliegen: ${description}`,
  ].join('\n'),
  schema: LETTER_SCHEMA,
});

/**
 * The user's own letter, corrected or rewritten in another tone; the content stays the same.
 * @param draft Recipient, subject and body as typed (already redacted by the caller in privacy mode).
 * @param mode 'correct' fixes spelling and grammar; 'tone' rewrites in the given tone.
 * @param tone Wanted tone for mode 'tone'.
 */
export const reviseLetterTask = (draft: DraftContent, mode: 'correct' | 'tone', tone?: Tone): AiTask => ({
  name: 'letter_revision',
  system: [
    'Du überarbeitest für die App Fuxpost einen vom Nutzer selbst geschriebenen Brief und antwortest nur mit JSON nach dem Schema.',
    mode === 'correct'
      ? 'Korrigiere Rechtschreibung, Grammatik und Zeichensetzung. Ändere Inhalt, Aufbau und Wortwahl nur, wo es für die Korrektur nötig ist.'
      : `Schreibe den Brief um, ohne Fakten zu ändern oder zu erfinden. ${tone ? toneInstruction(tone) : ''}`.trim(),
    'to, subject und body behalten ihre Bedeutung; der Brief bleibt in seiner Sprache.',
    KEEP_PLACEHOLDERS,
    NO_LEGAL_ADVICE,
  ].join('\n'),
  user: [`Empfänger: ${draft.to}`, `Betreff: ${draft.subject}`, `Text:\n${draft.body}`].join('\n'),
  schema: LETTER_SCHEMA,
});

/**
 * A short, simple explanation of a letter in another language.
 * @param text Letter text (redacted in privacy mode). @param native Target language.
 */
export const explainTask = (text: string, native: Language): AiTask => ({
  name: 'letter_explanation',
  system: [
    `Du erklärst einen Brief für die App Fuxpost kurz und einfach auf ${LANGUAGE_GERMAN_NAME[native]} und antwortest nur mit JSON nach dem Schema.`,
    'explanationNative: 3–4 kurze einfache Sätze. todoNative: genau ein klarer Handlungssatz.',
    KEEP_PLACEHOLDERS,
    NO_LEGAL_ADVICE,
  ].join('\n'),
  user: text,
  schema: EXPLANATION_SCHEMA,
});

/**
 * Reads the string fields of an answer object or throws AiError('invalid').
 * @param json Answer. @param keys Required string fields.
 */
const readStrings = <K extends string>(json: unknown, keys: K[]): Record<K, string> => {
  if (typeof json !== 'object' || json === null) throw new AiError('invalid');
  const o = json as Record<string, unknown>;
  const out = {} as Record<K, string>;
  for (const k of keys) {
    if (typeof o[k] !== 'string') throw new AiError('invalid');
    out[k] = o[k] as string;
  }
  return out;
};

/**
 * Validates the answer of writeLetterTask.
 * @param json Parsed answer.
 */
export const parseWrittenLetter = (json: unknown): DraftContent => readStrings(json, ['to', 'subject', 'body']);

/**
 * Validates the answer of explainTask.
 * @param json Parsed answer.
 */
export const parseExplanation = (json: unknown): { explanationNative: string; todoNative: string } => readStrings(json, ['explanationNative', 'todoNative']);
