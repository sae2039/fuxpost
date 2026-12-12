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
  it('keeps every original when a kind occurs several times', () => {
    const r = redact('Steuer-ID 12 345 678 901, Ehepartner 98 765 432 109; geb. 03.04.1985 und geb. 07.08.1990');
    expect(r.redacted).toBe('Steuer-ID [STEUER_ID], Ehepartner [STEUER_ID_2]; geb. [GEBURTSDATUM] und geb. [GEBURTSDATUM_2]');
    expect(r.tokens['[STEUER_ID]']).toBe('12 345 678 901');
    expect(r.tokens['[STEUER_ID_2]']).toBe('98 765 432 109');
    expect(r.tokens['[GEBURTSDATUM_2]']).toBe('07.08.1990');
  });
  it('uses the same placeholder for the same number', () => {
    expect(redact('SV-Nr. 65 170839 J 003, nochmals 65 170839 J 003').redacted).toBe('SV-Nr. [SV_NUMMER], nochmals [SV_NUMMER]');
  });
  it('does not take phone, customer or invoice numbers for a tax id', () => {
    const text = 'Telefon +49 211 123 456, Fax 02111234567, Kundennummer 12345678901, Rechnungs-Nr. 31 234 567 890';
    expect(redact(text).redacted).toBe(text);
  });
  it('keeps amounts and deadlines', () => {
    const text = 'auf 187,00 EUR festgesetzt, bis zum 18.11.2026 zu entrichten';
    expect(redact(text).redacted).toBe(text);
  });
});
