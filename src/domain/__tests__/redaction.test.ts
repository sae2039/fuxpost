/** @file redaction.test.ts — Tests for on-device redaction of sensitive numbers before AI analysis (spec P6). */
import { redact } from '../redaction';
import type { Profile } from '../types';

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
    expect(redact('Herr Ali E., geb. 03.04.1985').redacted).toBe('Herr [NAME_1], geb. [GEBURTSDATUM]');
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
    const r = redact(text);
    expect(r.redacted).not.toContain('STEUER_ID');
    expect(r.redacted).toContain('Rechnungs-Nr. 31 234 567 890');
  });
  it('keeps amounts and deadlines', () => {
    const text = 'auf 187,00 EUR festgesetzt, bis zum 18.11.2026 zu entrichten';
    expect(redact(text).redacted).toBe(text);
  });
});

const profile = (over: Partial<Profile> = {}): Profile => ({ firstName: '', lastName: '', zip: '', place: '', name: '', street: '', city: '', email: '', phone: '', ...over });

describe('redact with profile and new kinds', () => {
  it('name_aus_profil', () => {
    const r = redact('Sehr geehrte Frau Beispiel, Anna Beispiel', profile({ name: 'Anna Beispiel' }));
    expect(r.redacted).not.toMatch(/Beispiel|Anna/);
    expect(r.redacted).toContain('[NAME_1]');
    expect(Object.values(r.tokens)).toContain('Anna Beispiel');
  });
  it('adresse_aus_profil', () => {
    const r = redact('Lindenweg 5\n80331  München', profile({ street: 'Lindenweg 5', city: '80331 München' }));
    expect(r.redacted).not.toMatch(/Lindenweg|München/);
    expect(r.redacted).toContain('[ADRESSE_1]');
    expect(r.redacted).toContain('[ADRESSE_2]');
  });
  it('name_kurz_und_leer', () => {
    expect(redact('Alle Unterlagen', profile({ name: 'Al' })).redacted).toBe('Alle Unterlagen');
    expect(redact('Hallo Welt', profile()).redacted).toBe('Hallo Welt');
  });
  it('email', () => {
    expect(redact('Mail an a.b@example.de bitte').redacted).toBe('Mail an [EMAIL_1] bitte');
  });
  it('gleiches_original_gleicher_platzhalter', () => {
    expect(redact('a.b@example.de und a.b@example.de').redacted).toBe('[EMAIL_1] und [EMAIL_1]');
  });
  it('telefon', () => {
    const r = redact('Tel. 089 1234567 oder +49 170 1234567');
    expect(r.redacted).toBe('Tel. [TELEFON_1] oder [TELEFON_2]');
    expect(r.redacted).not.toContain('STEUER_ID');
  });
  it('bic_nach_stichwort', () => {
    expect(redact('BIC: COBADEFFXXX').redacted).toBe('BIC: [BIC_1]');
    expect(redact('BERLINER STADTWERKE').redacted).toBe('BERLINER STADTWERKE');
  });
  it('karte_luhn', () => {
    expect(redact('Karte 4111 1111 1111 1111').redacted).toBe('Karte [KARTE_1]');
    expect(redact('Karte 4111 1111 1111 1112').redacted).toBe('Karte 4111 1111 1111 1112');
  });
  it('kundennr', () => {
    expect(redact('Kundennummer: K-48151623').redacted).toBe('Kundennummer: [KUNDENNR_1]');
  });
  it('vertragsnr', () => {
    expect(redact('Vertrags-Nr. 2023/7781').redacted).toBe('Vertrags-Nr. [VERTRAGSNR_1]');
  });
  it('absender_bleibt', () => {
    expect(redact('Finanzamt München', profile({ name: 'Anna Beispiel' })).redacted).toBe('Finanzamt München');
  });
});

const BESCHEID = [
  'Kassenzeichen 88142069761260',
  'Aktenzeichen 6.976.126-0/Ma',
  'Stadt Beispielstadt Der Oberbürgermeister',
  'Bonner Straße 100 42648 Beispielstadt',
  'Herrn',
  'Max Muster',
  'Beispielweg 5',
  '12345 Beispielstadt',
  'Bußgeldbescheid',
  'Geburtsname: Muster',
  'Geburtsort: Teheran',
  'Geburtstag: 21.04.1989',
  'Verwendungszweck: 88142069761260',
  'Der Betroffene MUSTER hat die Geschwindigkeit überschritten.',
].join('\n');

describe('redact: Bescheid ohne Profil', () => {
  const r = redact(BESCHEID);
  it('anschrift_ersetzt', () => {
    for (const secret of ['Max', 'Muster', 'Beispielweg', '12345']) expect(r.redacted).not.toContain(secret);
    expect(r.redacted).toMatch(/\[NAME_\d\]/);
    expect(r.redacted).toMatch(/\[ADRESSE_\d\]/);
  });
  it('name_global_gelernt', () => {
    expect(r.redacted).toContain('Der Betroffene [NAME_');
    expect(r.redacted).not.toMatch(/muster/i);
  });
  it('beschriftete_werte', () => {
    expect(r.redacted).toMatch(/Geburtsort: \[GEBURTSORT_\d\]/);
    expect(r.redacted).toMatch(/Geburtstag: \[GEBURTSDATUM/);
    expect(r.redacted).toMatch(/Geburtsname: \[(NAME|GEBURTSNAME)_\d\]/);
    expect(r.redacted).toMatch(/Kassenzeichen \[KASSENZEICHEN_\d\]/);
    expect(r.redacted).toMatch(/Aktenzeichen \[AKTENZEICHEN_\d\]/);
    expect(r.redacted).toMatch(/Verwendungszweck: \[KASSENZEICHEN_\d\]/);
    for (const secret of ['Teheran', '21.04.1989', '88142069761260', '6.976.126']) expect(r.redacted).not.toContain(secret);
  });
  it('behoerde_bleibt', () => {
    expect(r.redacted).toContain('Stadt Beispielstadt Der Oberbürgermeister');
    expect(r.redacted).toContain('Bonner Straße 100 42648 Beispielstadt');
    expect(r.redacted).toContain('Bußgeldbescheid');
  });
  it('wiedereinsetzen', () => {
    const back = r.redacted.replace(/\[[A-Z_]+_?\d*\]/g, (m) => r.tokens[m] ?? m);
    for (const secret of ['Max Muster', 'Beispielweg 5', '12345 Beispielstadt', 'Teheran', '88142069761260']) expect(back).toContain(secret);
  });
});

describe('redact: Namen und Kennzeichen', () => {
  it('herr_mann_ist_name', () => {
    const r = redact('Sehr geehrter Herr Mann, bitte melden Sie sich.');
    expect(r.redacted).not.toContain('Mann');
    expect(r.redacted).toMatch(/Herr \[NAME_\d\]/);
  });
  it('titel_kein_name', () => {
    expect(redact('Bitte wenden Sie sich an Frau Doktor oder Herrn Professor.').redacted).toBe('Bitte wenden Sie sich an Frau Doktor oder Herrn Professor.');
  });
  it('kennzeichen', () => {
    const r = redact('Fahrzeug mit Kennzeichen SG-AB 123 wurde gemessen.');
    expect(r.redacted).toMatch(/\[KENNZEICHEN_1\]/);
    expect(r.redacted).not.toContain('SG-AB');
  });
  it('gewoehnliche_woerter_bleiben', () => {
    expect(redact('Die Frist endet bald. Herr der Ringe.').redacted).toBe('Die Frist endet bald. Herr der Ringe.');
  });
  it('grossgeschrieben_im_ganzen_text', () => {
    const r = redact('Frau Beispiel wohnt hier. BEISPIEL ist bekannt.');
    expect(r.redacted).not.toMatch(/beispiel/i);
  });
});

describe('redact: Werte in getrennten Zeilen', () => {
  it('geburtsdatum_und_ort_allein_in_zeile', () => {
    const r = redact('Datum\n06.07.2026\n21.04.1989\nTeheran\nTOYOTA EUROPE (B) / SB-N 710');
    expect(r.redacted).toContain('06.07.2026');
    expect(r.redacted).not.toContain('21.04.1989');
    expect(r.redacted).not.toContain('Teheran');
    expect(r.redacted).toContain('TOYOTA EUROPE (B) / SB-N 710');
  });
  it('leere_beschriftung_nimmt_naechste_zeile_nicht', () => {
    const text = 'Geburtsort:\nGeburtstag:\nZimmer:';
    expect(redact(text).redacted).toBe(text);
  });
  it('datum_im_satz_bleibt', () => {
    expect(redact('Rechnung vom 12.03.2008 ist offen.').redacted).toBe('Rechnung vom 12.03.2008 ist offen.');
  });
});
