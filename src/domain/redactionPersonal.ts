/** @file redactionPersonal.ts — Redaction of a private person in a letter without relying on the profile: names after "Herr/Frau", their address block, labelled personal values, birth data and number plates. */

/** Creates the placeholder of an original (the tokenizer of redaction.ts). */
export type Tokenize = (kind: string, original: string, alwaysNumber?: boolean) => string;

const WORD = "[A-ZÄÖÜ][\\p{L}'’-]+";
const INITIAL = '[A-ZÄÖÜ]\\.';
/** "Herr/Frau/Familie", optionally the name on the next line, then up to 4 capitalised words (the name). */
const SALUTATION_NAME = new RegExp(`\\b(?:Herrn?|Frau|Familie|Eheleute)\\b[ \\t]*\\n?[ \\t]*(${WORD}(?:[ \\t]+(?:${WORD}|${INITIAL})){0,3})`, 'gu');
/** After a name: street line with house number, then "PLZ Ort", or only "PLZ Ort". */
const ADDRESS_AFTER_NAME = /^[ \t]*\n((?:[A-ZÄÖÜ][\p{L}.\- ]*\s\d+\s?[a-z]?(?:[ \t]*[-/][ \t]*\d+)?)[ \t]*)\n(\d{5}[ \t]+[A-ZÄÖÜ][\p{L}.\- ]+)|^[ \t]*\n(\d{5}[ \t]+[A-ZÄÖÜ][\p{L}.\- ]+)/u;
/** Titles and offices that follow "Herr/Frau" but are not a name. */
const NOT_A_NAME = new Set(['doktor', 'dr', 'prof', 'professor', 'bürgermeister', 'oberbürgermeister', 'direktor', 'richter', 'richterin', 'anwalt', 'rechtsanwalt', 'rechtsanwältin', 'ärztin', 'arzt', 'kollege', 'kollegin', 'mustermann', 'musterfrau']);
const MIN_TERM_LENGTH = 3;
const BIRTH_YEAR_LIMIT = 2010;

/** Label (kept), separator and the one-token value (redacted) that contains a digit. */
const labelledValue = (label: string): RegExp => new RegExp(`(\\b(?:${label}))([ \\t]*:?[ \\t]*)([A-Z0-9][A-Z0-9/.-]*\\d[A-Z0-9/.-]*)`, 'gi');
const CASE_NUMBER = labelledValue('Kassenzeichen|Verwendungszweck');
const FILE_NUMBER = labelledValue('Aktenzeichen|Geschäftszeichen|Az\\.?|Gz\\.?');
const BIRTH_PLACE = /(\bGeburtsort)([ \t]*:[ \t]*)([^\n]+)/gi;
const BIRTH_NAME = /(\bGeburtsname)([ \t]*:[ \t]*)([^\n]+)/gi;
const PLATE = /(\b(?:Kfz-?)?Kennzeichen)([ \t]*:?[ \t]*)([A-ZÄÖÜ]{1,3}[- ][A-Z]{1,2} ?\d{1,4}[EH]?)\b/g;
/** A date alone on its line, old enough to be a birth date, and the place alone on the next line. */
const LONE_BIRTH_DATE = /^(\d{1,2}\.\d{1,2}\.(?:19\d\d|200\d))[ \t]*$(\n([A-ZÄÖÜ][\p{L}-]+(?: [A-ZÄÖÜ][\p{L}-]+)?)[ \t]*$)?/gmu;

/**
 * Escapes a literal for a regular expression; spaces match any white space.
 * @param term Literal.
 */
const termPattern = (term: string): string => term.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');

/**
 * Replaces whole-word occurrences of the terms (longest first, case ignored, white space flexible).
 * @param text Text. @param terms Literals. @param kind Token kind. @param token Tokenizer.
 */
const replaceTerms = (text: string, terms: string[], kind: string, token: Tokenize): string => {
  const usable = [...new Set(terms.map((t) => t.trim()).filter((t) => t.length >= MIN_TERM_LENGTH))].sort((a, b) => b.length - a.length);
  return usable.reduce((out, term) => out.replace(new RegExp(`(?<![\\p{L}\\p{N}])${termPattern(term)}(?![\\p{L}\\p{N}])`, 'giu'), (m) => token(kind, m)), text);
};

/**
 * Replaces the value of a labelled field and keeps the label.
 * @param text Text. @param pattern Regex with groups label, separator, value. @param kind Token kind. @param token Tokenizer.
 */
const replaceValue = (text: string, pattern: RegExp, kind: string, token: Tokenize): string =>
  text.replace(pattern, (_m, label: string, sep: string, value: string) => `${label}${sep}${token(kind, value.trim())}`);

/**
 * Name words of a match without leading titles; empty when only a title or office was there.
 * @param raw Captured words after "Herr/Frau".
 */
const personName = (raw: string): string => {
  const words = raw.split(/\s+/).filter(Boolean);
  while (words.length > 0 && NOT_A_NAME.has(words[0].replace(/\.$/, '').toLowerCase())) words.shift();
  return words.join(' ');
};

/**
 * Finds the names after "Herr/Frau/Familie" and the address lines that follow a name.
 * @param text Letter text.
 */
const findNamesAndAddresses = (text: string): { names: string[]; addresses: string[] } => {
  const names: string[] = [];
  const addresses: string[] = [];
  for (const m of text.matchAll(SALUTATION_NAME)) {
    const name = personName(m[1]);
    if (!name) continue;
    names.push(name);
    const after = ADDRESS_AFTER_NAME.exec(text.slice((m.index ?? 0) + m[0].length));
    if (after) addresses.push(...[after[1], after[2], after[3]].filter((a): a is string => Boolean(a)).map((a) => a.trim()));
  }
  return { names, addresses };
};

/**
 * Replaces names (also everywhere else in the text) and their address block.
 * @param text Text. @param token Tokenizer.
 */
const redactNamesAndAddresses = (text: string, token: Tokenize): string => {
  const birthNames = [...text.matchAll(BIRTH_NAME)].map((m) => m[3].trim());
  const { names, addresses } = findNamesAndAddresses(text);
  const parts = [...names, ...birthNames].flatMap((n) => [n, ...n.split(/\s+/).filter((w) => !/\.$/.test(w))]);
  return replaceTerms(replaceTerms(text, addresses, 'ADRESSE', token), parts, 'NAME', token);
};

/**
 * Replaces a birth date alone on its line (and the place on the next line).
 * @param text Text. @param token Tokenizer.
 */
const redactLoneBirthDates = (text: string, token: Tokenize): string =>
  text.replace(LONE_BIRTH_DATE, (m, date: string, placeLine: string | undefined, place: string | undefined) => {
    if (Number(date.slice(-4)) >= BIRTH_YEAR_LIMIT) return m;
    return `${token('GEBURTSDATUM', date, false)}${placeLine && place ? `\n${token('GEBURTSORT', place)}` : (placeLine ?? '')}`;
  });

/**
 * Replaces everything that identifies the private person of a letter: labelled case, file and birth data, number plates, names, address and lone birth dates.
 * @param text Text. @param token Tokenizer.
 */
export const redactPersonal = (text: string, token: Tokenize): string => {
  let out = replaceValue(text, CASE_NUMBER, 'KASSENZEICHEN', token);
  out = replaceValue(out, FILE_NUMBER, 'AKTENZEICHEN', token);
  out = replaceValue(out, BIRTH_PLACE, 'GEBURTSORT', token);
  out = replaceValue(out, PLATE, 'KENNZEICHEN', token);
  return redactLoneBirthDates(redactNamesAndAddresses(out, token), token);
};
