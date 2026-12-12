/** @file letterLayouts.test.ts — Tests the three letter layouts used for preview, PDF and print. */
import { LETTER_LAYOUTS, LAYOUT_LABEL, renderLetterHtml } from '../letterLayouts';
import { renderDin5008Html } from '../din5008';
import { sampleProfile } from './fixtures';

const DRAFT = { to: 'Firma\nStraße 1', subject: 'Betreff <b>', body: 'Text & mehr' };
const DATE = new Date(2026, 11, 12);

describe('renderLetterHtml', () => {
  it('zehn_layouts', () => {
    expect(LETTER_LAYOUTS).toHaveLength(10);
    expect(new Set(LETTER_LAYOUTS).size).toBe(10);
    expect(LETTER_LAYOUTS.slice(0, 3)).toEqual(['din5008', 'modern', 'minimal']);
  });
  it('jedes_layout_hat_label', () => {
    for (const l of LETTER_LAYOUTS) expect(LAYOUT_LABEL[l].length).toBeGreaterThan(2);
  });
  it.each(LETTER_LAYOUTS)('%s_escapt_eingaben', (layout) => {
    const html = renderLetterHtml(layout, DRAFT, sampleProfile, null, DATE, null);
    expect(html).toContain('Betreff &lt;b&gt;');
    expect(html).toContain('Text &amp; mehr');
    expect(html).not.toContain('<b>');
  });
  it('din5008_wie_bisher', () => {
    expect(renderLetterHtml('din5008', DRAFT, sampleProfile, null, DATE, 'AZ 1')).toBe(renderDin5008Html(DRAFT, sampleProfile, null, DATE, 'AZ 1'));
  });
  it('modern_nicht_orange', () => {
    const html = renderLetterHtml('modern', DRAFT, sampleProfile, null, DATE, null);
    expect(html).not.toContain('#F26B1D');
    expect(html).toContain('#1F4E79');
  });
  it.each(LETTER_LAYOUTS)('%s_zeigt_alle_teile', (layout) => {
    const html = renderLetterHtml(layout, DRAFT, sampleProfile, 'M 0 0 L 1 1', DATE, 'AZ 1');
    expect(html).toContain('Firma');
    expect(html).toContain(sampleProfile.name);
    expect(html).toContain('<svg');
  });
  it('kein_layout_ausser_din5008_mit_orangem_kopf', () => {
    for (const l of LETTER_LAYOUTS) expect(renderLetterHtml(l, DRAFT, sampleProfile, null, DATE, null)).not.toContain('#F26B1D');
  });
  it('minimal_ohne_ruecksendezeile', () => {
    const html = renderLetterHtml('minimal', DRAFT, sampleProfile, null, DATE, null);
    expect(html).not.toContain('class="return"');
    expect(html).toContain(sampleProfile.name);
  });
});
