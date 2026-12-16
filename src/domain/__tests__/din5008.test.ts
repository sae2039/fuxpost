/** @file din5008.test.ts — Tests for the DIN 5008 letter HTML used for preview, PDF and print (spec W7). */
import { renderDin5008Html } from '../din5008';
import { sampleProfile, day } from './fixtures';

/** Visible text of the letter HTML: style block and tags removed, entities kept. */
const textOf = (html: string): string => html.replace(/<style>[\s\S]*?<\/style>/, '').replace(/<[^>]+>/g, '');

const draft = { to: 'Hauptzollamt Düsseldorf\nPostfach 10 12 51\n40003 Düsseldorf', subject: 'Antrag auf Ratenzahlung – KFZ 4711-26', body: 'Sehr geehrte Damen und Herren,\n\nText <b>fett</b>\n\nMit freundlichen Grüßen\nAli E.' };

describe('renderDin5008Html', () => {
  const html = renderDin5008Html(draft, sampleProfile, 'M0.0 0.0 L10.0 5.0', day(2026, 11, 15), 'KFZ 4711-26');
  it('contains the return line, address, reference, date and subject', () => {
    expect(textOf(html)).toContain('Ali E. · Musterstraße 1 · 40822 Mettmann');
    expect(html).toContain('Postfach 10 12 51');
    expect(textOf(html)).toContain('Ihr Zeichen: KFZ 4711-26');
    expect(textOf(html)).toContain('Mettmann, 15.11.2026');
    expect(html).toContain('Antrag auf Ratenzahlung');
  });
  it('embeds the drawn signature', () => {
    expect(html).toContain('d="M0.0 0.0 L10.0 5.0"');
  });
  it('escapes HTML in the text', () => {
    expect(html).toContain('&lt;b&gt;fett&lt;/b&gt;');
    expect(html).not.toContain('<b>fett</b>');
  });
  it('works without reference and signature', () => {
    const plain = renderDin5008Html(draft, sampleProfile, null, day(2026, 11, 15), null);
    expect(plain).not.toContain('Ihr Zeichen');
    expect(plain).not.toContain('<path');
  });
});

describe('Blattgröße im DIN-5008-HTML', () => {
  const render = (paper: { size: 'a4' | 'a5' | 'a3'; orientation: 'portrait' | 'landscape' }) => renderDin5008Html(draft, sampleProfile, null, day(2026, 11, 15), null, paper);
  it('a5_hochkant', () => {
    const html = render({ size: 'a5', orientation: 'portrait' });
    expect(html).toContain('A5 portrait');
    expect(html).toContain('width: 148mm');
    expect(html).toContain('box-sizing: border-box');
  });
  it('a4_hochkant', () => {
    expect(render({ size: 'a4', orientation: 'portrait' })).toContain('width: 210mm');
  });
});

const PERSIAN = { to: 'Meyer GmbH\nHauptstraße 12a\ninfo@example.de', subject: 'لغو قرارداد', body: 'سلام، لطفاً قرارداد را لغو کنید' };
const PROFILE = { ...sampleProfile, name: 'Meyer GmbH', street: 'Hauptstraße 12a', email: 'info@example.de' };
const html = (d: typeof draft, ref: string | null = null, paper: { size: 'a4' | 'a5'; orientation: 'portrait' } = { size: 'a4', orientation: 'portrait' }) => renderDin5008Html(d, PROFILE, null, day(2026, 11, 15), ref, paper);

describe('Richtung des DIN-5008-Briefs', () => {
  it('html_dir_follows_letter', () => {
    expect(html(draft)).toMatch(/<html dir="ltr" lang="de">/);
    expect(html(PERSIAN)).toMatch(/<html dir="rtl" lang="fa">/);
    expect(html({ to: 'X', subject: '', body: '' })).toMatch(/<html dir="ltr">/);
    expect(html({ to: 'X', subject: 'Hello', body: 'please cancel' })).not.toContain('lang=');
    expect(html({ to: 'X', subject: '', body: 'ا ب ج د' })).toMatch(/<html dir="rtl">/);
  });
  it.each([{ size: 'a4', orientation: 'portrait' }, { size: 'a5', orientation: 'portrait' }] as const)('din_blocks_stay_physical_%s', (paper) => {
    for (const d of [draft, PERSIAN]) {
      const out = html(d, null, paper);
      expect(out).toMatch(/\.return \{[^}]*left: \d+mm/);
      expect(out).toMatch(/\.address \{[^}]*left: \d+mm/);
      expect(out).toMatch(/\.info \{[^}]*right: \d+mm/);
      expect(out).toMatch(/\.info \{[^}]*text-align: start/);
    }
  });
  it('mixed_script_kept', () => {
    const out = textOf(html(PERSIAN, 'AZ-17/26'));
    for (const v of ['Meyer GmbH', 'Hauptstraße 12a', 'info@example.de', 'AZ-17/26']) expect(out).toContain(v);
    expect(html(PERSIAN, 'AZ-17/26')).toContain('<bdi>info@example.de</bdi>');
    expect(html(PERSIAN, 'AZ-17/26')).toContain('<bdi>AZ-17/26</bdi>');
  });
  it('reference_prefix_per_language', () => {
    expect(textOf(html(draft, 'AZ 1'))).toContain('Ihr Zeichen: AZ 1');
    expect(textOf(html(PERSIAN, 'AZ 1'))).toContain('شمارهٔ ارجاع شما: AZ 1');
    expect(textOf(html({ to: 'X', subject: '', body: 'ا ب ج د' }, 'AZ 1'))).toContain('Ref.: AZ 1');
  });
});
