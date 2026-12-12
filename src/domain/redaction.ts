/** @file redaction.ts — On-device redaction of IBAN, tax id, social security number and birth date before any AI call (spec P6). */

/** Result of redaction: text for the AI plus the locally kept originals per token. */
export type RedactionResult = { redacted: string; tokens: Record<string, string> };

const IBAN = /\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){3,7}(?: ?[A-Z0-9]{1,3})?\b/g;
const SOCIAL_SECURITY = /\b\d{2} ?\d{6} ?[A-Z] ?\d{3}\b/g;
const TAX_ID = /\b\d{2} ?\d{3} ?\d{3} ?\d{3}\b/g;
const BIRTH_DATE = /((?:geb\.|geboren am|Geburtsdatum:?)\s*)\d{1,2}\.\d{1,2}\.\d{4}/gi;

/**
 * Replaces sensitive numbers with placeholders; the originals stay on the device.
 * @param text OCR text of the letter.
 */
export const redact = (text: string): RedactionResult => {
  const tokens: Record<string, string> = {};
  let ibanCount = 0;
  let out = text.replace(IBAN, (match) => {
    ibanCount += 1;
    const token = `[IBAN_${ibanCount}]`;
    tokens[token] = match;
    return token;
  });
  out = out.replace(SOCIAL_SECURITY, (match) => {
    tokens['[SV_NUMMER]'] = match;
    return '[SV_NUMMER]';
  });
  out = out.replace(TAX_ID, (match) => {
    tokens['[STEUER_ID]'] = match;
    return '[STEUER_ID]';
  });
  out = out.replace(BIRTH_DATE, (match, prefix: string) => {
    tokens['[GEBURTSDATUM]'] = match.slice(prefix.length);
    return `${prefix}[GEBURTSDATUM]`;
  });
  return { redacted: out, tokens };
};
