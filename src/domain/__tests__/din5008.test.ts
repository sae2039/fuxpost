/** @file din5008.test.ts — Tests for the DIN 5008 letter HTML used for preview, PDF and print (spec W7). */
import { renderDin5008Html } from '../din5008';
import { sampleProfile, day } from './fixtures';

const draft = { to: 'Hauptzollamt Düsseldorf\nPostfach 10 12 51\n40003 Düsseldorf', subject: 'Antrag auf Ratenzahlung – KFZ 4711-26', body: 'Sehr geehrte Damen und Herren,\n\nText <b>fett</b>\n\nMit freundlichen Grüßen\nAli E.' };

describe('renderDin5008Html', () => {
  const html = renderDin5008Html(draft, sampleProfile, 'M0.0 0.0 L10.0 5.0', day(2026, 11, 15), 'KFZ 4711-26');
  it('contains the return line, address, reference, date and subject', () => {
    expect(html).toContain('Ali E. · Musterstraße 1 · 40822 Mettmann');
    expect(html).toContain('Postfach 10 12 51');
    expect(html).toContain('Ihr Zeichen: KFZ 4711-26');
    expect(html).toContain('Mettmann, 15.11.2026');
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
