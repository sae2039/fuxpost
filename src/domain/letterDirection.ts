/** @file letterDirection.ts — Writing direction, language and "Ihr Zeichen" label of a letter, derived from its own text (not from the app language). */
import type { DraftContent } from './types';

/** Writing direction. */
export type Dir = 'ltr' | 'rtl';

/** Language a letter is recognisably written in; null when the text gives no proof. */
export type LetterLanguage = 'de' | 'fa' | 'ar';

const ARABIC_LETTER = /\p{Script=Arabic}/u;
const LETTER = /\p{L}/u;
const PERSIAN_ONLY = /[پچژگکی]/;
const ARABIC_ONLY = /[ةيكى]/;
const GERMAN_MARK = /[äöüßÄÖÜ]|\b(Sehr geehrte|Mit freundlichen|Damen und Herren|und|der|die|das|nicht)\b/;

/**
 * Direction of a text: more letters of Arabic script than of all others means right to left.
 * Digits, spaces and punctuation do not count; a tie or no letters gives the fallback.
 * @param text Any text. @param fallback Direction when the letters decide nothing.
 */
export const contentDirection = (text: string, fallback: Dir = 'ltr'): Dir => {
  let arabic = 0;
  let other = 0;
  for (const ch of text) {
    if (!LETTER.test(ch)) continue;
    if (ARABIC_LETTER.test(ch)) arabic += 1;
    else other += 1;
  }
  if (arabic === other) return fallback;
  return arabic > other ? 'rtl' : 'ltr';
};

/** Subject and body: the parts that carry the language (recipient, profile and reference do not). */
type LetterText = Pick<DraftContent, 'subject' | 'body'>;

const textOf = (d: LetterText): string => `${d.subject}\n${d.body}`;

/**
 * Writing direction of the whole letter.
 * @param d Draft (subject and body count).
 */
export const letterDirection = (d: LetterText): Dir => contentDirection(textOf(d), 'ltr');

/**
 * Language of the letter when its text proves one, else null.
 * @param d Draft (subject and body count).
 */
export const letterLanguage = (d: LetterText): LetterLanguage | null => {
  const text = textOf(d);
  if (letterDirection(d) === 'rtl') {
    if (PERSIAN_ONLY.test(text)) return 'fa';
    return ARABIC_ONLY.test(text) ? 'ar' : null;
  }
  return GERMAN_MARK.test(text) ? 'de' : null;
};

const REFERENCE_LABEL: Record<LetterLanguage, string> = { de: 'Ihr Zeichen', fa: 'شمارهٔ ارجاع شما', ar: 'مرجعكم' };

/**
 * Word before the reference of the answered letter, in the language of the letter ("Ref." when it is not known).
 * @param d Draft (subject and body count).
 */
export const referenceLabel = (d: LetterText): string => {
  const language = letterLanguage(d);
  return language ? REFERENCE_LABEL[language] : 'Ref.';
};

/**
 * Attributes of the html element of a printed letter: direction always, language only when the text proves one.
 * @param d Draft (subject and body count).
 */
export const htmlAttributes = (d: LetterText): string => {
  const language = letterLanguage(d);
  return `dir="${letterDirection(d)}"${language ? ` lang="${language}"` : ''}`;
};
