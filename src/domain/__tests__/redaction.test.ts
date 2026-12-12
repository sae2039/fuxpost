/** @file redaction.test.ts — Tests for on-device redaction of sensitive numbers before AI analysis (spec P6). */
import { redact } from '../redaction';

describe('redact', () => {
  it('replaces an IBAN and keeps it locally', () => {
    const r = redact('Bitte zahlen auf DE89 3704 0044 0532 0130 00 bis morgen.');
    expect(r.redacted).toBe('Bitte zahlen auf [IBAN_1] bis morgen.');
    expect(r.tokens['[IBAN_1]']).toBe('DE89 3704 0044 0532 0130 00');
  });
  it('numbers several IBANs', () => {
    const r = redact('DE89370400440532013000 oder DE02120300000000202051');
    expect(r.redacted).toBe('[IBAN_1] oder [IBAN_2]');
  });
  it('replaces a tax id', () => {
    expect(redact('Steuer-ID 12 345 678 901').redacted).toBe('Steuer-ID [STEUER_ID]');
  });
  it('replaces a birth date after "geb."', () => {
    expect(redact('Herr Ali E., geb. 03.04.1985').redacted).toBe('Herr Ali E., geb. [GEBURTSDATUM]');
  });
  it('replaces a social security number', () => {
    expect(redact('SV-Nr. 65 170839 J 003').redacted).toBe('SV-Nr. [SV_NUMMER]');
  });
  it('keeps amounts and deadlines', () => {
    const text = 'auf 187,00 EUR festgesetzt, bis zum 18.11.2026 zu entrichten';
    expect(redact(text).redacted).toBe(text);
  });
});
