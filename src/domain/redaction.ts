/** @file redaction.ts — On-device redaction of IBAN, tax id, social security number and birth date before any AI call (spec P6). */

/** Result of redaction: text for the AI plus the locally kept originals per token. */
export type RedactionResult = { redacted: string; tokens: Record<string, string> };

const IBAN = /\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){3,7}(?: ?[A-Z0-9]{1,3})?\b/g;
const SOCIAL_SECURITY = /\b\d{2} ?\d{6} ?[A-Z] ?\d{3}\b/g;
/** Tax id: 11 digits, never starting with 0, not after "+" (phone numbers). */
const TAX_ID = /(?<![+\d] ?)\b[1-9]\d ?\d{3} ?\d{3} ?\d{3}\b/g;
const BIRTH_DATE = /((?:geb\.|geboren am|Geburtsdatum:?)\s*)(\d{1,2}\.\d{1,2}\.\d{4})/gi;
/** Words right before a number that say it is not a tax id. */
const NOT_TAX_CONTEXT = /(kunden|rechnung|vertrag|telefon|tel\.|fax|mobil|bestell|auftrag)[\w.-]*\s*:?\s*$/i;
const CONTEXT_CHARS = 25;

/**
 * Returns the placeholder for an original: the same original keeps its token, further originals get _2, _3 ….
 * The first token of a kind keeps the spec form ("[STEUER_ID]"); IBANs are always numbered ("[IBAN_1]").
 */
const createTokenizer = (tokens: Record<string, string>) => {
  const byKind = new Map<string, Map<string, string>>();
  /**
   * @param kind Token name. @param original Matched text. @param alwaysNumber Number from the first match on.
   */
  return (kind: string, original: string, alwaysNumber = false): string => {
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

/**
 * Replaces sensitive numbers with placeholders; the originals stay on the device.
 * @param text OCR text of the letter.
 */
export const redact = (text: string): RedactionResult => {
  const tokens: Record<string, string> = {};
  const token = createTokenizer(tokens);
  let out = text.replace(IBAN, (m) => token('IBAN', m, true));
  out = out.replace(SOCIAL_SECURITY, (m) => token('SV_NUMMER', m));
  out = out.replace(TAX_ID, (m, offset: number, all: string) =>
    NOT_TAX_CONTEXT.test(all.slice(Math.max(0, offset - CONTEXT_CHARS), offset)) ? m : token('STEUER_ID', m));
  out = out.replace(BIRTH_DATE, (_m, prefix: string, date: string) => `${prefix}${token('GEBURTSDATUM', date)}`);
  return { redacted: out, tokens };
};
