/** @file redaction.ts — On-device redaction before any AI call: the user's own name and address, the private person of the letter (names, address, birth data, case and file numbers), contact data, bank and card data, tax, social security, customer and contract numbers (spec P6). */
import type { Profile } from './types';
import { redactPersonal } from './redactionPersonal';

/** Result of redaction: text for the AI plus the locally kept originals per token. */
export type RedactionResult = { redacted: string; tokens: Record<string, string> };

/** Matches every placeholder the app creates, e.g. [IBAN_1], [STEUER_ID], [SV_NUMMER_2]. */
export const PLACEHOLDER_PATTERN = /\[[A-Z]+(?:_[A-Z]+)*(?:_\d+)?\]/g;

const IBAN = /\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){3,7}(?: ?[A-Z0-9]{1,3})?\b/g;
const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
const CARD = /(?<!\d)\d(?:[ -]?\d){12,18}(?!\d)/g;
const BIC = /\b(BIC|SWIFT)(\s*:?\s*)([A-Z]{6}[A-Z0-9]{2}(?:[A-Z0-9]{3})?)\b/g;
/** Label (kept) and value (redacted) of a number the label names; the value must contain a digit. */
const labelled = (label: string): RegExp => new RegExp(`(${label})(\\s*:?\\s*)([A-Z0-9][A-Z0-9/-]*\\d[A-Z0-9/-]*)`, 'gi');
const CUSTOMER_NO = labelled('Kunden-?\\s?(?:nummer|nr\\.?)|Kd\\.?-?\\s?Nr\\.?');
const CONTRACT_NO = labelled('Vertrags-?\\s?(?:nummer|nr\\.?)');
const PHONE_LABELLED = /(Tel\.?|Telefon|Fon|Mobil|Handy|Fax)(\s*:?\s*)(\+?\d[\d /-]{5,}\d)/gi;
const PHONE_FREE = /(?<![\w+])(?:\+49 ?|0)[1-9]\d{1,4}(?:[ /-]?\d{2,}){1,3}/g;
const SOCIAL_SECURITY = /\b\d{2} ?\d{6} ?[A-Z] ?\d{3}\b/g;
/** Tax id: 11 digits, never starting with 0, not after "+" (phone numbers). */
const TAX_ID = /(?<![+\d] ?)\b[1-9]\d ?\d{3} ?\d{3} ?\d{3}\b/g;
const BIRTH_DATE = /((?:geb\.|geboren am|Geburtsdatum:?|Geburtstag:?)\s*)(\d{1,2}\.\d{1,2}\.\d{4})/gi;
/** Words right before a number that say it is not a tax id. */
const NOT_TAX_CONTEXT = /(kunden|rechnung|vertrag|telefon|tel\.|fax|mobil|bestell|auftrag)[\w.-]*\s*:?\s*$/i;
const CONTEXT_CHARS = 25;
/** Profile parts shorter than this are not searched (they would hit ordinary words). */
const MIN_TERM_LENGTH = 3;
const MIN_PHONE_DIGITS = 7;

/**
 * Returns the placeholder for an original: the same original keeps its token, further originals get _2, _3 ….
 * The first token of the old kinds keeps the spec form ("[STEUER_ID]"); all other kinds are always numbered ("[IBAN_1]").
 */
const createTokenizer = (tokens: Record<string, string>) => {
  const byKind = new Map<string, Map<string, string>>();
  /**
   * @param kind Token name. @param original Matched text. @param alwaysNumber Number from the first match on.
   */
  return (kind: string, original: string, alwaysNumber = true): string => {
    const seen = byKind.get(kind) ?? new Map<string, string>();
    byKind.set(kind, seen);
    const known = seen.get(original);
    if (known) return known;
    const n = seen.size + 1;
    const token = alwaysNumber || n > 1 ? `[${kind}_${n}]` : `[${kind}]`;
    seen.set(original, token);
    tokens[token] = original;
    return token;
  };
};

type Tokenize = ReturnType<typeof createTokenizer>;

/**
 * Escapes a literal for a regular expression and lets any run of spaces match any whitespace.
 * @param term Literal text.
 */
const termPattern = (term: string): string => term.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');

/**
 * Replaces whole-word occurrences of the given terms (longest first, case ignored).
 * @param text Text. @param terms Literal terms. @param kind Token kind. @param token Tokenizer.
 */
const replaceTerms = (text: string, terms: string[], kind: string, token: Tokenize): string => {
  const usable = [...new Set(terms.map((t) => t.trim()).filter((t) => t.length >= MIN_TERM_LENGTH))].sort((a, b) => b.length - a.length);
  return usable.reduce(
    (out, term) => out.replace(new RegExp(`(?<![\\p{L}\\p{N}])${termPattern(term)}(?![\\p{L}\\p{N}])`, 'giu'), (m) => token(kind, m)),
    text,
  );
};

/**
 * Replaces the user's own name and address from the profile.
 * @param text Text. @param profile Profile of the user. @param token Tokenizer.
 */
const redactProfile = (text: string, profile: Profile, token: Tokenize): string => {
  const nameWords = profile.name.split(/\s+/);
  const withName = replaceTerms(text, [profile.name, ...nameWords], 'NAME', token);
  return replaceTerms(withName, [profile.street, profile.city], 'ADRESSE', token);
};

/**
 * True when the digits pass the Luhn check of payment cards.
 * @param digits Digits only.
 */
const luhn = (digits: string): boolean => {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
  }
  return sum % 10 === 0;
};

/**
 * Replaces the value of a labelled number and keeps the label.
 * @param text Text. @param pattern Regex with groups label, separator, value. @param kind Token kind. @param token Tokenizer.
 */
const replaceLabelled = (text: string, pattern: RegExp, kind: string, token: Tokenize): string =>
  text.replace(pattern, (_m, label: string, sep: string, value: string) => `${label}${sep}${token(kind, value)}`);

/**
 * Replaces contact, bank and card data.
 * @param text Text. @param token Tokenizer.
 */
const redactContactAndBank = (text: string, token: Tokenize): string => {
  let out = text.replace(IBAN, (m) => token('IBAN', m));
  out = out.replace(CARD, (m) => (luhn(m.replace(/\D/g, '')) ? token('KARTE', m) : m));
  out = replaceLabelled(out, BIC, 'BIC', token);
  out = replaceLabelled(out, CUSTOMER_NO, 'KUNDENNR', token);
  out = replaceLabelled(out, CONTRACT_NO, 'VERTRAGSNR', token);
  out = replaceLabelled(out, PHONE_LABELLED, 'TELEFON', token);
  return out.replace(PHONE_FREE, (m) => (m.replace(/\D/g, '').length >= MIN_PHONE_DIGITS ? token('TELEFON', m) : m));
};

/**
 * Replaces tax id, social security number and birth date (first token without number, as before).
 * @param text Text. @param token Tokenizer.
 */
const redactOfficialNumbers = (text: string, token: Tokenize): string => {
  let out = text.replace(SOCIAL_SECURITY, (m) => token('SV_NUMMER', m, false));
  out = out.replace(TAX_ID, (m, offset: number, all: string) =>
    NOT_TAX_CONTEXT.test(all.slice(Math.max(0, offset - CONTEXT_CHARS), offset)) ? m : token('STEUER_ID', m, false));
  return out.replace(BIRTH_DATE, (_m, prefix: string, date: string) => `${prefix}${token('GEBURTSDATUM', date, false)}`);
};

/**
 * Replaces confidential data with placeholders; the originals stay on the device.
 * @param text OCR text of the letter. @param profile The user's own data, searched as name and address.
 */
export const redact = (text: string, profile?: Profile): RedactionResult => {
  const tokens: Record<string, string> = {};
  const token = createTokenizer(tokens);
  let out = text.replace(EMAIL, (m) => token('EMAIL', m));
  if (profile) out = redactProfile(out, profile, token);
  out = redactPersonal(out, token);
  out = redactContactAndBank(out, token);
  return { redacted: redactOfficialNumbers(out, token), tokens };
};
